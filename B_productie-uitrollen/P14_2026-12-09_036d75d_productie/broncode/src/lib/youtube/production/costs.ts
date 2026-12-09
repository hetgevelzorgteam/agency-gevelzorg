// YouTube-afdeling, productie: kosten via het bestaande agencybudget (USD 200 per maand, noodrem USD 5 per uur).
// Per video één opdracht in company 'youtube', afdeling 'ventures-media', uitgevoerd door 'ventures-media-executor'.
//  * Tekst: reserveBudget met de gewone bovengrens, daarna settleBudget met de echte tokens.
//  * Beeld en stem: reserveBudget met een voorzichtige bovengrens uit de officiële prijzen, geboekt met
//    settleReservationAtBound (we rekenen nooit lager dan de bovengrens). Meldt de aanbieder meer tokens dan de
//    bovengrens, dan wordt het verschil apart gereserveerd en geboekt: te weinig tellen kan niet.
// Daarbovenop een plafond per run (RunCap): de run stopt vóór een aanroep die het plafond zou overschrijden.
import { randomUUID } from "node:crypto";
import { query, one } from "../../db";
import { ensureSeed } from "../../seed";
import { reserveBudget, settleBudget, settleReservationAtBound, releaseBudget, reservationBound, tokenCost } from "../../budget";
import { event } from "../../store";
import { YOUTUBE_COMPANY } from "../../ventures-company";
import type { Usage } from "./providers";

export const YT_DEPARTMENT = "ventures-media";
export const YT_AGENT = "ventures-media-executor";
export const YT_MANAGER = "ventures-media-manager";

// Officiële prijzen (developers.openai.com/api/docs/pricing, nagekeken 8 dec 2026), in micro-USD per token.
export const IMAGE_PRICE = { textInput: 5, imageOutput: 30 };
export const TTS_PRICE = { textInput: 0.6, audioOutput: 12 };

/** Upper bound for one image: prompt tokens at the text rate plus a generous output-token allowance. */
export function imageBound(prompt: string, quality: "low" | "medium" | "high", observedMaxOutput = 0) {
  const allowance = { low: 800, medium: 2_400, high: 7_000 }[quality];
  const out = Math.max(allowance, Math.ceil(observedMaxOutput * 1.25));
  const promptTokens = Math.ceil(prompt.length / 3) + 50;
  return Math.ceil(promptTokens * IMAGE_PRICE.textInput + out * IMAGE_PRICE.imageOutput);
}
export const imageCost = (u: Usage) => Math.ceil(u.inputTokens * IMAGE_PRICE.textInput + u.outputTokens * IMAGE_PRICE.imageOutput);

/** Upper bound for one spoken sentence: generous speaking time (0.6 s per word + 3 s) at 50 audio tokens per second. */
export function speechBound(text: string, instructions: string) {
  const words = text.trim().split(/\s+/).length;
  const seconds = words * 0.6 + 3;
  const textTokens = Math.ceil((text.length + instructions.length) / 3) + 20;
  return Math.max(2_000, Math.ceil(textTokens * TTS_PRICE.textInput + seconds * 50 * TTS_PRICE.audioOutput));
}

export class RunCapError extends Error { code = "RUN_CAP"; }

/** Per-run ceiling on top of the agency budget; counts what is booked plus what is reserved right now. */
export class RunCap {
  booked = 0; held = 0;
  constructor(readonly limitMicroUsd: number) {}
  take(amount: number, what: string) {
    if (this.booked + this.held + amount > this.limitMicroUsd)
      throw new RunCapError(`Runplafond USD ${(this.limitMicroUsd / 1e6).toFixed(2)} bereikt vóór ${what} (geboekt USD ${(this.booked / 1e6).toFixed(3)}, lopend USD ${(this.held / 1e6).toFixed(3)}). Gestopt.`);
    this.held += amount;
  }
  done(reserved: number, booked: number) { this.held -= reserved; this.booked += booked; }
  release(reserved: number) { this.held -= reserved; }
}

/** Makes sure the YouTube company, its media department and the executor exist (the app normally does this). */
export async function ensureYoutubeTeam() {
  await ensureSeed();
  if (!await one("SELECT id FROM employees WHERE id=$1 AND company_id=$2", [YT_AGENT, YOUTUBE_COMPANY])) {
    const { ensureVenturesCompany } = await import("../../ventures-company");
    const { applyCompanySplit, applyVenturesRetirement } = await import("../../split-companies");
    await ensureVenturesCompany("youtube-productie"); await applyCompanySplit("youtube-productie"); await applyVenturesRetirement("youtube-productie");
  }
  if (!await one("SELECT id FROM employees WHERE id=$1 AND company_id=$2 AND department_id=$3", [YT_AGENT, YOUTUBE_COMPANY, YT_DEPARTMENT]))
    throw new Error("Het YouTube-team (ventures-media-executor) bestaat niet in deze database.");
}

/** One assignment per video, so cost, progress and result are visible per video in the agency. */
export async function createVideoTask(input: { title: string; brief: string; line: "verhaal" | "kids" }) {
  await ensureYoutubeTeam();
  const id = randomUUID();
  await query("INSERT INTO assignments(id,company_id,department_id,agent_id,manager_id,created_by,title,brief,status,phase,run_limit_micro_usd,started_at) VALUES($1,$2,$3,$4,$5,'youtube-productie',$6,$7,'running','youtube_production',2000000,now())",
    [id, YOUTUBE_COMPANY, YT_DEPARTMENT, YT_AGENT, YT_MANAGER, input.title.slice(0, 160), input.brief]);
  await event({ companyId: YOUTUBE_COMPANY, taskId: id, agentId: YT_AGENT, kind: "youtube_production_started", message: `Productie gestart (${input.line}): ${input.title}` });
  return id;
}

export async function finishVideoTask(taskId: string, outcome: { ok: boolean; message: string; code?: string; detail?: Record<string, unknown> }) {
  if (outcome.ok) await query("UPDATE assignments SET status='completed',phase='done',completed_at=now(),updated_at=now() WHERE id=$1", [taskId]);
  else await query("UPDATE assignments SET status='cancelled',phase='done',error_code=$2,error_message=$3,completed_at=now(),updated_at=now() WHERE id=$1", [taskId, outcome.code || "YOUTUBE_PRODUCTION", outcome.message.slice(0, 900)]);
  await event({ companyId: YOUTUBE_COMPANY, taskId, agentId: YT_AGENT, kind: outcome.ok ? "youtube_production_done" : "youtube_production_stopped", message: outcome.message, detail: outcome.detail });
}

/** Books every paid call of one video and keeps the running total for registerVideo({costMicroUsd}). */
export class VideoLedger {
  totalMicroUsd = 0;
  lines: { what: string; model: string; microUsd: number; basis: "tokens" | "bovengrens" }[] = [];
  constructor(readonly taskId: string, readonly cap: RunCap) {}

  /** Text call: reserve the usual bound, settle with the measured tokens. */
  async text<T>(what: string, model: string, inputBytes: number, maxOutputTokens: number, call: () => Promise<{ data: T; usage: Usage; responseId: string }>) {
    const bound = reservationBound(model, inputBytes, maxOutputTokens, 1);
    this.cap.take(bound, what);
    let reservation: string;
    try { reservation = await reserveBudget(this.taskId, YT_AGENT, bound); } catch (e) { this.cap.release(bound); throw e; }
    try {
      const r = await call();
      await settleBudget(reservation, { taskId: this.taskId, agentId: YT_AGENT, model, inputTokens: r.usage.inputTokens, outputTokens: r.usage.outputTokens, responseId: r.responseId, source: "YouTube-productie: " + what + ". Gemeten tokens tegen standaardtarief." });
      const cost = tokenCost(model, r.usage.inputTokens, r.usage.outputTokens);
      this.cap.done(bound, cost); this.add(what, model, cost, "tokens");
      return r.data;
    } catch (e) {
      // A failed call may still have used tokens: book what the provider reported, otherwise the full bound.
      const u = (e as { usage?: Usage; responseId?: string }).usage;
      if (u) {
        await settleBudget(reservation, { taskId: this.taskId, agentId: YT_AGENT, model, inputTokens: u.inputTokens, outputTokens: u.outputTokens, responseId: (e as { responseId?: string }).responseId, source: "YouTube-productie: " + what + " (onvolledig)." });
        const cost = tokenCost(model, u.inputTokens, u.outputTokens); this.cap.done(bound, cost); this.add(what + " (onvolledig)", model, cost, "tokens");
      } else if ((e as { status?: number }).status && (e as { status: number }).status < 500 && (e as { status: number }).status !== 408) {
        // Rejected before any work (4xx): nothing used.
        await releaseBudget(reservation); this.cap.release(bound);
      } else {
        await settleReservationAtBound(reservation, { taskId: this.taskId, agentId: YT_AGENT, model, note: "YouTube-productie: " + what + " mislukt zonder gemeten verbruik; volledige bovengrens geboekt." });
        this.cap.done(bound, bound); this.add(what + " (mislukt)", model, bound, "bovengrens");
      }
      throw e;
    }
  }

  /** Image or speech call: reserve the bound, book the bound; a reported excess is booked on top. */
  async bounded<R>(what: string, model: string, bound: number, call: () => Promise<R>, actual?: (r: R) => number | null) {
    this.cap.take(bound, what);
    let reservation: string;
    try { reservation = await reserveBudget(this.taskId, YT_AGENT, bound); } catch (e) { this.cap.release(bound); throw e; }
    let result: R;
    try { result = await call(); } catch (e) {
      const status = (e as { status?: number }).status;
      if (status && status < 500 && status !== 408) { await releaseBudget(reservation); this.cap.release(bound); }
      else { await this.settle(reservation, what + " (mislukt)", model, bound); this.cap.done(bound, bound); }
      throw e;
    }
    await this.settle(reservation, what, model, bound);
    this.cap.done(bound, bound);
    const real = actual?.(result) ?? null;
    if (real !== null && real > bound) {
      const extra = real - bound;
      this.cap.take(extra, what + " (meerverbruik)");
      const r2 = await reserveBudget(this.taskId, YT_AGENT, extra);
      await this.settle(r2, what + " (meerverbruik boven de bovengrens)", model, extra);
      this.cap.done(extra, extra);
    }
    return result;
  }

  private async settle(reservation: string, what: string, model: string, amount: number) {
    await settleReservationAtBound(reservation, { taskId: this.taskId, agentId: YT_AGENT, model, note: "YouTube-productie: " + what + ". Voorzichtige bovengrens volgens de officiële OpenAI-prijzen; geen bevestigde factuur." });
    this.add(what, model, amount, "bovengrens");
  }
  private add(what: string, model: string, microUsd: number, basis: "tokens" | "bovengrens") { this.totalMicroUsd += microUsd; this.lines.push({ what, model, microUsd, basis }); }

  summary() {
    const by: Record<string, number> = {};
    for (const l of this.lines) { const k = l.what.split(" ")[0]; by[k] = (by[k] || 0) + l.microUsd; }
    return { totalMicroUsd: this.totalMicroUsd, byKind: by, calls: this.lines.length };
  }
}
