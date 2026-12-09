// Masterprompt deel 1, taak 2 (30 nov 2026): one trial order of a FICTIONAL Flemish renovation company through the real
// PunchSite-studio line (intake, sector builder, two AI supervisors, technical check, Basic checks), in an ISOLATED
// TEST DATABASE. Only fictional data; no images (placeholders). Nothing is sent: no mailbox is connected in the test
// database and the test-view mail only waits in the local outbox. Mollie is a local fixture in TEST mode (no invoice).
//
// Real AI only with PROEF_ECHTE_AI=1: then OPENAI_API_KEY is read from .env.local at runtime (never printed, never
// written). Each run registers input, result, time per step, tokens and cost (from the agency's own usage ledger),
// and writes them to PROEF_RECORD (JSON). The preview link goes to PROEF_LINK_FILE (scratch, not in the repo).
// Usage: AGENCY_DATA_DIR=.agency-data/claude-proefsite-test/postgres PROEF_ECHTE_AI=1 PROEF_REF=PSA0000001 tsx scripts/punchsite-proefsite.ts
import { randomUUID } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const dir = process.env.AGENCY_DATA_DIR || "";
if (process.env.DATABASE_URL || process.env.VERCEL || !/test|demo/i.test(dir)) throw new Error("Alleen in een lokale testdatabase (AGENCY_DATA_DIR met 'test' of 'demo', geen DATABASE_URL).");
const REF = (process.env.PROEF_REF || "PSA0000001").toUpperCase();
if (!/^PS[A-Z0-9]{8}$/.test(REF)) throw new Error("PROEF_REF: PS gevolgd door 8 tekens.");
/** Hard ceiling for this trial; the agency's own monthly limit and hourly brake still apply on top. */
const MAX_USD = 1;

/** Fictional company: name, phone and mail are made up; no street address (owner rule: never addresses online). */
export const FICTIEVE_BESTELLING = {
  name: "Renovaties Lindeveld",
  customer: "klant-lindeveld@example.test",
  fields: [
    "zaak_naam: Renovaties Lindeveld",
    "zaak_omschrijving: Klein renovatiebedrijf uit de Denderstreek. Wij doen binnenrenovatie: badkamers vernieuwen, vloeren en tegelwerk, zolders isoleren en afwerken, gyproc en plafonds.",
    "zaak_klanten: particulieren en kleine verhuurders in de regio Aalst, Dendermonde en Ninove",
    "zaak_doel: meer offerteaanvragen via de website, minder telefoontjes buiten de werkuren",
    "zaak_paginas: home, diensten, realisaties, contact",
    "zaak_stijl: sober, eerlijk en betrouwbaar, geen poespas",
    "zaak_domein: lindeveld.example",
    "zaak_uren: maandag tot vrijdag van 8 tot 17 uur",
    "zaak_moet: werkgebied duidelijk tonen, offerte aanvragen via een formulier",
    "opmerking: foto's van onze werven volgen later. Telefoon 0470 00 00 00, mail info@lindeveld.example",
  ].join("\n"),
};

function loadKey(text: string) {
  const line = text.split(/\r?\n/).find(l => /^\s*OPENAI_API_KEY\s*=/.test(l));
  return line ? line.replace(/^\s*OPENAI_API_KEY\s*=\s*/, "").replace(/^["']|["']$/g, "").trim() : "";
}

/** PROEF_RENDER=<record.json> PROEF_HTML_DIR=<dir>: write the preview pages of a recorded run, no database, no AI. */
async function renderRecord(file: string, out: string) {
  const record = JSON.parse(await readFile(file, "utf8")) as { site: import("../src/lib/punchsite-studio").Site; result: { sector: import("../src/lib/punchsite-studio").SectorId } };
  const { renderPage } = await import("../src/lib/punchsite-render");
  await mkdir(out, { recursive: true });
  for (const p of record.site.pages) await writeFile(path.join(out, p.slug === "home" ? "index.html" : p.slug + ".html"),
    renderPage(record.site, record.result.sector, p.slug, { kind: "export" })!);
  console.log(record.site.pages.length + " pagina's naar " + out);
}

async function main() {
  if (process.env.PROEF_RENDER) return renderRecord(process.env.PROEF_RENDER, process.env.PROEF_HTML_DIR || "proef-html");
  delete process.env.MOLLIE_API_KEY;
  if (process.env.PROEF_ECHTE_AI === "1") {
    process.env.OPENAI_API_KEY = loadKey(await readFile(".env.local", "utf8").catch(() => ""));
    if (!process.env.OPENAI_API_KEY) throw new Error("Geen OpenAI-sleutel in .env.local; de echte proef kan niet starten.");
  } else throw new Error("Zet PROEF_ECHTE_AI=1 voor de echte proef (kost een paar cent AI).");
  // Mollie fixture in TEST mode: the paid check passes, a test payment never takes an invoice number.
  process.env.MOLLIE_API_KEY = "test_proefsite_fixture_only";
  process.env.AGENCY_PUBLIC_URL = "https://proef.punchsite.test";
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.startsWith("https://api.mollie.com/")) return new Response(JSON.stringify({ status: "paid", paidAt: new Date().toISOString(), mode: "test",
      amount: { currency: "EUR", value: "211.75" }, amountRefunded: { value: "0.00" }, metadata: { merk: "punchsite", ref: REF, pakket: "basic", naam: "Lien (fictief)", extras: [] } }), { status: 200 });
    return realFetch(input, init);
  }) as typeof fetch;

  const { query, one, closeDatabase } = await import("../src/lib/db");
  const { ensureCommunications, ingestMail } = await import("../src/lib/communications");
  const { ensureVenturesCompany } = await import("../src/lib/ventures-company");
  const { officePolicy } = await import("../src/lib/office-controls");
  const { processStage } = await import("../src/lib/agent-engine");
  const studio = await import("../src/lib/punchsite-studio");
  const { renderPage } = await import("../src/lib/punchsite-render");
  const { basicChecks } = await import("../src/lib/punchsite-basic-checks");
  try {
    await ensureCommunications(); await ensureVenturesCompany("test-owner"); await ensureCommunications(); await studio.ensureStudio();
    await query("UPDATE settings SET value=$1::jsonb WHERE key='office_policy'", [JSON.stringify({ ...await officePolicy(), enabled: true, infrastructureApproved: true })]);
    // PROEF_ALLEEN_VERSLAG=1: only (re)collect the record of an earlier run, no AI call.
    let resumed: unknown = null;
    const reportOnly = process.env.PROEF_ALLEEN_VERSLAG === "1" || process.env.PROEF_HERVAT === "1";
    // PROEF_HERVAT=1: requeue a task the provider broke off, exactly as the office scheduler does, and continue it.
    // Checkpointed steps are reused; only the failed step calls the AI again.
    if (process.env.PROEF_HERVAT === "1") {
      const t = (await one<{ id: string; generation: number }>("UPDATE assignments SET generation=generation+1,attempts=attempts+1,status='queued',error_code=NULL,error_message=NULL,updated_at=now() WHERE work_key=$1 AND status='failed' RETURNING id,generation", ["punchsite-order:" + REF]));
      if (!t) throw new Error("Geen mislukte opdracht om te hervatten voor " + REF + ".");
      await query("UPDATE punchsite_builds SET status='queued' WHERE reference=$1 AND status IN ('checking','revising','building')", [REF]);
      resumed = await processStage(t.id, t.generation, undefined);
    }
    if (!reportOnly && await studio.getBuild(REF)) throw new Error(REF + " bestaat al in deze testdatabase; kies een nieuwe PROEF_REF of PROEF_ALLEEN_VERSLAG=1.");
    let result: unknown = resumed ? { hervat: resumed } : "alleen verslag";
    if (!reportOnly) {
      const box = (await one<import("../src/lib/communications").Mailbox>("SELECT * FROM agency_mailboxes WHERE id='mail-punchsite-orders'"))!;
      const mail = (subject: string, body: string) => ({ externalId: "proef:" + randomUUID(), sender: "bestellingen@punchsite.be", subject, body, messageId: "<proef-" + randomUUID() + "@punchsite.be>", inReplyTo: "", receivedAt: new Date().toISOString(), automatic: false, uid: 1, recipients: ["bestellingen@punchsite.be"], replyTo: FICTIEVE_BESTELLING.customer });
      await ingestMail(box, mail(`Bestelling ${REF} (wacht op betaling): Basic (€175)`, FICTIEVE_BESTELLING.fields));
      await ingestMail(box, mail(`Betaalde bestelling ${REF}: Basic (€175)`, "Betaald via Mollie tr_proef" + REF.slice(2).toLowerCase() + "\n" + FICTIEVE_BESTELLING.fields));
      const queued = await one<{ id: string }>("SELECT id FROM assignments WHERE work_key=$1", ["punchsite-order:" + REF]);
      if (!queued) throw new Error("Geen opdracht aangemaakt; zie de activiteiten in de testdatabase.");
      result = await processStage(queued.id, 0, undefined);
    }
    const task = await one<{ id: string }>("SELECT id FROM assignments WHERE work_key=$1", ["punchsite-order:" + REF]);
    if (!task) throw new Error("Geen opdracht in de testdatabase voor " + REF + ".");

    const build = (await studio.getBuild(REF))!;
    const usage = await query<{ agent_id: string; model: string; input_tokens: number; output_tokens: number; cost_micro_usd: number; created_at: string }>(
      "SELECT agent_id,model,input_tokens,output_tokens,cost_micro_usd,created_at::text FROM usage_records WHERE task_id=$1 ORDER BY created_at", [task.id]);
    const steps = await query<{ kind: string; agent_id: string | null; message: string; created_at: string }>(
      "SELECT kind,agent_id,message,created_at::text FROM activities WHERE task_id=$1 OR detail->>'reference'=$2 OR message LIKE $3 ORDER BY created_at", [task.id, REF, "%" + REF + "%"]);
    const started = steps.length ? Date.parse(steps[0].created_at) : Date.now(), finished = steps.length ? Date.parse(steps[steps.length - 1].created_at) : started;
    const costUsd = usage.reduce((s, u) => s + Number(u.cost_micro_usd), 0) / 1e6;
    const pages = build.site ? build.site.pages.map(p => ({ slug: p.slug, html: renderPage(build.site!, build.sector!, p.slug, { kind: "export" })! })) : [];
    const checks = build.site ? basicChecks({ site: build.site, sector: build.sector!, pkg: build.package, extras: build.extras, order: await (await import("../src/lib/punchsite-orders")).orderBrief(REF), pages, paid: true, customer: build.customer }) : [];
    // The customer's link when the line sent one; otherwise (build waits for review) a private link for the owner's
    // own look in this test database only. The token itself never goes into the record.
    const token = (await one<{ body: string }>("SELECT body FROM communication_outbox WHERE purpose='site_preview' AND idempotency_key LIKE $1 ORDER BY created_at DESC", ["%" + REF + "%"]))?.body.match(/\/site\/([A-Za-z0-9_-]+)/)?.[1]
      || (build.site && process.env.PROEF_LINK_FILE ? await studio.newPreviewToken(REF) : undefined);
    const record = {
      reference: REF, at: new Date(started).toISOString(), testdata: true, input: { package: "basic", fields: FICTIEVE_BESTELLING.fields },
      result: { stage: result, status: build.status, blocker: build.blocker, sector: build.sector, builder: build.builder_id, revisions: build.revisions, pages: build.site?.pages.map(p => p.slug) || [], openPoints: build.site?.openPoints || [],
        supervisors: build.checks.map(c => ({ name: c.name, approved: c.approved, issues: c.issues })), basicChecks: checks },
      time: { totalSeconds: Math.round((finished - started) / 1000), steps: steps.map(s => ({ at: s.created_at, kind: s.kind, agent: s.agent_id, message: s.message.slice(0, 240) })) },
      ai: { calls: usage.length, inputTokens: usage.reduce((s, u) => s + u.input_tokens, 0), outputTokens: usage.reduce((s, u) => s + u.output_tokens, 0), costUsd, ceilingUsd: MAX_USD, withinCeiling: costUsd <= MAX_USD,
        perCall: usage.map(u => ({ agent: u.agent_id, model: u.model, input: u.input_tokens, output: u.output_tokens, usd: u.cost_micro_usd / 1e6 })) },
      // Human changes between runs (code or input), written by whoever runs the trial; none during a run.
      manualInterventions: (process.env.PROEF_INGREPEN || "").split("|").map(s => s.trim()).filter(Boolean),
      site: build.site,
    };
    if (process.env.PROEF_RECORD) { await mkdir(path.dirname(process.env.PROEF_RECORD), { recursive: true }); await writeFile(process.env.PROEF_RECORD, JSON.stringify(record, null, 2)); }
    if (token && process.env.PROEF_LINK_FILE) await writeFile(process.env.PROEF_LINK_FILE, "/site/" + token + "\n");
    console.log(JSON.stringify({ ...record, site: undefined, time: { totalSeconds: record.time.totalSeconds } }, null, 2));
  } finally { await closeDatabase(); }
}
main().catch(e => { console.error(e); process.exit(1); });
