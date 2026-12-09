// YouTube-afdeling: productieritme op de lokale klok (eigenaar 8 dec 2026: zelfstandig, proactief, zonder akkoord).
// Per tik hoogstens één opdracht: een verhaalreeks (3 delen) of een kindervideo, om beurten, zolang
//  * de voorraad klaarstaande video's onder VOORRAAD blijft (niet produceren wat niet gepost kan worden);
//  * de YouTube-kosten van vandaag onder het dagplafond blijven (standaard USD 2, instelbaar);
//  * het agencybudget (USD 200/maand, noodrem USD 5/uur) het toelaat: dat controleert reserveBudget zelf.
import { query, one } from "../db";
import { YOUTUBE_COMPANY } from "../ventures-company";
import { KIDS_THEMES } from "./kids-themes";

export const VOORRAAD = 12;
export type ProductionSetting = { enabled: boolean; dailyCapUsd: number; lang: "en" | "nl"; by?: string; at?: string };
const KEY = "youtube_production";

export async function productionSetting(): Promise<ProductionSetting> {
  const r = await one<{ value: ProductionSetting }>("SELECT value FROM settings WHERE key=$1", [KEY]);
  return { enabled: true, dailyCapUsd: 2, lang: "en", ...(r?.value || {}) };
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

export type Plan = { kind: "verhaal" | "kids" | "niets"; reason: string; premiseIndex?: number; themeId?: string; themeIndex?: number; capMicroUsd?: number };

/** Pure decision, so it can be tested without a provider. */
export function nextJob(f: { enabled: boolean; hasKey: boolean; stock: number; spentToday: number; capToday: number; storiesToday: number; kidsToday: number; seriesSoFar: number; kidsSoFar: number }): Plan {
  if (!f.enabled) return { kind: "niets", reason: "productie staat uit" };
  if (!f.hasKey) return { kind: "niets", reason: "koppeling nodig: OPENAI_API_KEY" };
  if (f.stock >= VOORRAAD) return { kind: "niets", reason: `voorraad vol (${f.stock} klaar)` };
  const left = f.capToday - f.spentToday;
  if (left < 300_000) return { kind: "niets", reason: "dagplafond YouTube bereikt" };
  // A series costs about three videos, so stories first each day, then kids videos with what is left.
  if (f.storiesToday === 0 && left >= 1_200_000) return { kind: "verhaal", reason: "eerste reeks van vandaag", premiseIndex: f.seriesSoFar, capMicroUsd: Math.min(left, 2_000_000) };
  const theme = KIDS_THEMES[f.kidsSoFar % KIDS_THEMES.length];
  return { kind: "kids", reason: "kindervideo", themeId: theme.id, themeIndex: Math.floor(f.kidsSoFar / KIDS_THEMES.length), capMicroUsd: Math.min(left, 800_000) };
}

let running = false;
export async function productionTick(_now: Date): Promise<{ note: string } | null> {
  if (running) return null;
  running = true;
  try {
    const setting = await productionSetting();
    const { ensureVideoLibrary } = await import("./video-library");
    await ensureVideoLibrary();
    const c = await one<{ stock: string; stories: string; kids: string; series: string; kidsall: string }>(
      `SELECT (SELECT count(*) FROM youtube_videos WHERE test_data=false AND status IN ('klaar','deels_gepubliceerd'))::text stock,
        (SELECT count(*) FROM youtube_videos WHERE test_data=false AND line='verhaal' AND created_at>=(date_trunc('day',now() AT TIME ZONE 'Europe/Brussels') AT TIME ZONE 'Europe/Brussels'))::text stories,
        (SELECT count(*) FROM youtube_videos WHERE test_data=false AND line='kids' AND created_at>=(date_trunc('day',now() AT TIME ZONE 'Europe/Brussels') AT TIME ZONE 'Europe/Brussels'))::text kids,
        (SELECT count(DISTINCT job->'series'->>'title') FROM youtube_videos WHERE test_data=false AND line='verhaal')::text series,
        (SELECT count(*) FROM youtube_videos WHERE test_data=false AND line='kids')::text kidsall`);
    const plan = nextJob({ enabled: setting.enabled, hasKey: Boolean(process.env.OPENAI_API_KEY), stock: Number(c?.stock || 0), spentToday: await spentTodayMicroUsd(),
      capToday: Math.round(setting.dailyCapUsd * 1e6), storiesToday: Number(c?.stories || 0), kidsToday: Number(c?.kids || 0), seriesSoFar: Number(c?.series || 0), kidsSoFar: Number(c?.kidsall || 0) });
    if (plan.kind === "niets") return { note: "" };
    const { openAiProviders } = await import("./production/providers");
    const { RunCap, ensureYoutubeTeam } = await import("./production/costs");
    const P = await import("./production/pipeline");
    const W = await import("./production/writer");
    await ensureYoutubeTeam();
    const ctx = { providers: openAiProviders(), cap: new RunCap(plan.capMicroUsd!), lang: setting.lang, imageQuality: "medium" as const, openverseFallback: true,
      testData: false, observedImageOutput: 0, log: (m: string) => console.log("YouTube productie:", m) };
    if (plan.kind === "verhaal") {
      const premise = W.STORY_PREMISES[plan.premiseIndex! % W.STORY_PREMISES.length];
      const r = await P.produceStorySeries(ctx, { premise, parts: 3 });
      return { note: `verhaalreeks: ${r.results.filter(x => x.status === "klaar").length}/3 klaar` };
    }
    const r = await P.produceKidsVideo(ctx, { themeId: plan.themeId!, index: plan.themeIndex! });
    return { note: `kindervideo ${plan.themeId}: ${r.status}` };
  } finally { running = false; }
}
