// YouTube-afdeling: productieritme op de klok (eigenaar 8 dec 2026: zelfstandig, proactief, zonder akkoord;
// 9 dec 2026: "per channel dagelijks minimaal 3 video's, zowel losse scripts als verhaallijnen").
// Per Belgische dag, per kanaal PER_DAY video's:
//  * verhaalkanaal (YouTube, TikTok, Instagram, Facebook): om de dag een reeks van 3 delen, de andere dag 3 losse
//    verhalen; de premisses schrijft de AI elke dag nieuw (production/premises.ts);
//  * kinderkanaal (alleen YouTube): 3 kindervideo's, de generieke thema's om beurten.
// Per tik hoogstens één opdracht, zolang
//  * de voorraad klaarstaande video's per kanaal onder VOORRAAD blijft (niet produceren wat niet gepost kan worden);
//  * de YouTube-kosten van vandaag onder het dagplafond blijven (standaard USD 4, instelbaar, hoogstens USD 20);
//  * het agencybudget (USD 200/maand, noodrem USD 5/uur) het toelaat: dat controleert reserveBudget zelf.
import { query, one } from "../db";
import { YOUTUBE_COMPANY } from "../ventures-company";
import { KIDS_THEMES } from "./kids-themes";

export const PER_DAY = 3;
/** Ready videos per channel: three days of posting. */
export const VOORRAAD = 9;
/** Measured 8 Dec 2026: a story part costs about USD 0.65, a kids video about USD 0.58. 3 + 3 a day is about USD 3.7. */
export const DEFAULT_DAILY_CAP_USD = 4;
export type ProductionSetting = { enabled: boolean; dailyCapUsd: number; lang: "en" | "nl"; by?: string; at?: string };
const KEY = "youtube_production";

export async function productionSetting(): Promise<ProductionSetting> {
  const r = await one<{ value: ProductionSetting }>("SELECT value FROM settings WHERE key=$1", [KEY]);
  const s = { enabled: true, dailyCapUsd: DEFAULT_DAILY_CAP_USD, lang: "en" as const, ...(r?.value || {}) };
  // The USD 2 of 8 Dec (one series + kids) cannot carry 3 + 3 a day; an older stored 2 follows the new default.
  if (!r?.value?.by || r.value.by === "systeem") s.dailyCapUsd = Math.max(s.dailyCapUsd, DEFAULT_DAILY_CAP_USD);
  return s;
}
export async function setProductionSetting(v: Partial<ProductionSetting>, by: string) {
  const next = { ...(await productionSetting()), ...v, by, at: new Date().toISOString() };
  next.dailyCapUsd = Math.min(20, Math.max(0, Number(next.dailyCapUsd) || 0));
  await query("INSERT INTO settings(key,value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value", [KEY, JSON.stringify(next)]);
  return next;
}

/** YouTube AI spend of today's Belgian day, from the booked usage records. */
export async function spentTodayMicroUsd() {
  const r = await one<{ s: string }>("SELECT COALESCE(sum(cost_micro_usd),0)::text s FROM usage_records WHERE company_id=$1 AND created_at>=(date_trunc('day',now() AT TIME ZONE 'Europe/Brussels') AT TIME ZONE 'Europe/Brussels')", [YOUTUBE_COMPANY]);
  return Number(r?.s || 0);
}

/** Days since 1 Jan 1970 in Brussels: even days a series, odd days standalone stories. */
export function brusselsDay(now: Date) {
  const d = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return Math.floor(Date.parse(d + "T00:00:00Z") / 86_400_000);
}

export type Plan = { kind: "reeks" | "los" | "kids" | "niets"; reason: string; themeId?: string; themeIndex?: number; capMicroUsd?: number };
export type Facts = { enabled: boolean; hasKey: boolean; storyStock: number; kidsStock: number; spentToday: number; capToday: number;
  storiesToday: number; kidsToday: number; kidsSoFar: number; day: number };

/** Pure decision, so it can be tested without a provider. */
export function nextJob(f: Facts): Plan {
  if (!f.enabled) return { kind: "niets", reason: "productie staat uit" };
  if (!f.hasKey) return { kind: "niets", reason: "koppeling nodig: OPENAI_API_KEY" };
  const left = f.capToday - f.spentToday;
  if (left < 300_000) return { kind: "niets", reason: "dagplafond YouTube bereikt" };
  const storyDue = f.storiesToday < PER_DAY && f.storyStock < VOORRAAD;
  const kidsDue = f.kidsToday < PER_DAY && f.kidsStock < VOORRAAD;
  if (storyDue) {
    // A series is made in one go (one plan, parts in order); if it fell short, standalone stories fill the day.
    if (f.day % 2 === 0 && f.storiesToday === 0 && left >= 1_200_000) return { kind: "reeks", reason: "reeks van vandaag (3 delen)", capMicroUsd: Math.min(left, 2_400_000) };
    if (left >= 450_000) return { kind: "los", reason: `los verhaal ${f.storiesToday + 1}/${PER_DAY}`, capMicroUsd: Math.min(left, 900_000) };
  }
  if (kidsDue) {
    const theme = KIDS_THEMES[f.kidsSoFar % KIDS_THEMES.length];
    return { kind: "kids", reason: `kindervideo ${f.kidsToday + 1}/${PER_DAY}`, themeId: theme.id, themeIndex: Math.floor(f.kidsSoFar / KIDS_THEMES.length), capMicroUsd: Math.min(left, 900_000) };
  }
  if (f.storiesToday >= PER_DAY && f.kidsToday >= PER_DAY) return { kind: "niets", reason: "dagdoel gehaald" };
  return { kind: "niets", reason: storyDue ? "te weinig dagbudget over voor een verhaal" : "voorraad vol: wacht tot er gepost wordt" };
}

const TODAY = "created_at>=(date_trunc('day',now() AT TIME ZONE 'Europe/Brussels') AT TIME ZONE 'Europe/Brussels')";
export async function productionFacts(now: Date): Promise<Facts> {
  const setting = await productionSetting();
  const { ensureVideoLibrary } = await import("./video-library");
  await ensureVideoLibrary();
  const c = await one<Record<string, string>>(
    `SELECT (SELECT count(*) FROM youtube_videos WHERE test_data=false AND line<>'kids' AND status IN ('klaar','deels_gepubliceerd'))::text storystock,
      (SELECT count(*) FROM youtube_videos WHERE test_data=false AND line='kids' AND status IN ('klaar','deels_gepubliceerd'))::text kidsstock,
      (SELECT count(*) FROM youtube_videos WHERE test_data=false AND line='verhaal' AND ${TODAY})::text stories,
      (SELECT count(*) FROM youtube_videos WHERE test_data=false AND line='kids' AND ${TODAY})::text kids,
      (SELECT count(*) FROM youtube_videos WHERE test_data=false AND line='kids')::text kidsall`);
  return { enabled: setting.enabled, hasKey: Boolean(process.env.OPENAI_API_KEY), storyStock: Number(c?.storystock || 0), kidsStock: Number(c?.kidsstock || 0),
    spentToday: await spentTodayMicroUsd(), capToday: Math.round(setting.dailyCapUsd * 1e6), storiesToday: Number(c?.stories || 0),
    kidsToday: Number(c?.kids || 0), kidsSoFar: Number(c?.kidsall || 0), day: brusselsDay(now) };
}

let running = false;
export async function productionTick(now: Date): Promise<{ note: string } | null> {
  if (running) return null;
  running = true;
  try {
    const setting = await productionSetting();
    const plan = nextJob(await productionFacts(now));
    if (plan.kind === "niets") return { note: "" };
    const { openAiProviders } = await import("./production/providers");
    const { RunCap, ensureYoutubeTeam } = await import("./production/costs");
    const P = await import("./production/pipeline");
    await ensureYoutubeTeam();
    const ctx = { providers: openAiProviders(), cap: new RunCap(plan.capMicroUsd!), lang: setting.lang, imageQuality: "medium" as const, openverseFallback: true,
      testData: false, observedImageOutput: 0, log: (m: string) => console.log("YouTube productie:", m) };
    if (plan.kind === "reeks" || plan.kind === "los") {
      const { takePremise } = await import("./production/premises");
      const premise = await takePremise(ctx);
      const r = await P.produceStorySeries(ctx, { premise, parts: 3, standalone: plan.kind === "los" });
      return { note: `${plan.reason}: ${r.results.filter(x => x.status === "klaar").length}/${r.results.length} klaar` };
    }
    const r = await P.produceKidsVideo(ctx, { themeId: plan.themeId!, index: plan.themeIndex! });
    return { note: `${plan.reason} (${plan.themeId}): ${r.status}` };
  } finally { running = false; }
}
