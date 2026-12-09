// Advertentie-automaat PunchSite op Meta (eigenaar 30 nov 2026: "maak genoeg advertenties, 2 per dag, automatisch").
// Budget: één bron, src/lib/punchsite-ads-budget.ts. Binnen het testvenster de Meta-test van de eigenaar (30 nov:
// €5 per dag, 14 dagen, hoogstens €70, pauze na €50 zonder bestelling); daarbuiten de verdienregel (€0 zonder betaalde
// bestelling, anders hoogstens 50% van de omzet van de vorige maand, nooit meer dan €150 per maand).
//
// Elke ronde (hoogstens 1 per uur): budget berekenen, uitgaven van deze maand lezen bij Meta, het dagbudget van de
// advertentieset zo zetten dat zelfs Meta's dagelijkse overschrijding (tot 75%) binnen het maandbudget blijft, en de
// nieuwe Facebookberichten van de automaat (2 per dag) als advertentie toevoegen. Is er geen budget over, dan pauzeert
// de automaat de campagne. Zonder schakelaar van de eigenaar, of zonder sleutel en advertentieaccount, gebeurt niets.
// Betaalgegevens en de identiteitscontrole van de adverteerder blijven bij de eigenaar in Meta zelf.
import { query, one, database } from "./db";
import { event } from "./store";
import { PUNCHSITE_COMPANY } from "./ventures-company";
import { PACKAGES } from "./punchsite-economics";
import { trackingLink } from "./social-drafts";
import { PUNCHSITE_POSTS } from "./punchsite-content";
import { call, type MetaConfig, type Fetcher } from "./meta-graph";
import { punchsiteAdsBudget, budgetDecision, type AdsBudget } from "./punchsite-ads-budget";

/** Conceptcampagne en advertentieset van 29 nov (facebook.md); te overschrijven via de omgeving. */
const IDS = { account: "1304764451207511", campaign: "120254328794050514", adset: "120254328794060514" };
const SETTING = "punchsite_ads_autopilot", ACTOR = "advertentie-automaat";

export { allowedMonthlyCents } from "./punchsite-ads-budget";

/** Betaalde omzet excl. btw van de vorige kalendermaand: echte bouwopdrachten (die bestaan pas na betaling bij Mollie). */
export async function previousMonthRevenueCents(now = new Date()) {
  const { OWNER_CONTROL_ORDERS } = await import("./punchsite-studio");
  const rows = await query<{ package: string }>(
    "SELECT package FROM punchsite_builds WHERE NOT (reference = ANY($1)) AND status NOT IN ('stopped','sample_ready') AND date_trunc('month', created_at AT TIME ZONE 'Europe/Brussels') = date_trunc('month', ($2::timestamptz AT TIME ZONE 'Europe/Brussels') - interval '1 month')",
    [OWNER_CONTROL_ORDERS as string[], now.toISOString()]).catch(() => [] as { package: string }[]);
  return rows.reduce((sum, r) => sum + (PACKAGES[r.package as keyof typeof PACKAGES] || 0), 0);
}

export async function adsSetting() { return (await one<{ value: { enabled: boolean; by?: string; at?: string } }>("SELECT value FROM settings WHERE key=$1", [SETTING]))?.value || { enabled: false }; }
export async function setAdsAutopilot(enabled: boolean, by: string) {
  const value = { enabled, by, at: new Date().toISOString() };
  await query("INSERT INTO settings(key,value) VALUES($1,$2::jsonb) ON CONFLICT(key) DO UPDATE SET value=$2::jsonb", [SETTING, JSON.stringify(value)]);
  await event({ companyId: PUNCHSITE_COMPANY, kind: "ads_autopilot", message: `Advertentie-automaat PunchSite ${enabled ? "aangezet" : "uitgezet"} door ${by}. Budget volgt punchsite-ads-budget.ts: de Meta-test van de eigenaar binnen haar venster, daarna de verdienregel.` });
  return value;
}

/** Is er sinds deze Brusselse dag een echte betaalde bestelling (bouwopdracht bestaat pas na betaling)? */
async function paidOrderSince(day: string) {
  const { OWNER_CONTROL_ORDERS } = await import("./punchsite-studio");
  return Boolean(await one("SELECT reference FROM punchsite_builds WHERE NOT (reference = ANY($1)) AND status NOT IN ('stopped','sample_ready') AND (created_at AT TIME ZONE 'Europe/Brussels')::date >= $2::date LIMIT 1", [OWNER_CONTROL_ORDERS as string[], day]).catch(() => undefined));
}

type Deps = { cfg?: MetaConfig | null; fetcher?: Fetcher; firstPaid?: boolean; paidSinceStart?: boolean; revenue?: number; budget?: AdsBudget; force?: boolean };
export async function runAdsAutopilot(now = new Date(), deps: Deps = {}) {
  if (!(await adsSetting()).enabled) return { status: "uit" as const };
  const token = (process.env.META_ACCESS_TOKEN || "").trim(), pageId = (process.env.META_PAGE_ID || "").trim();
  const cfg: MetaConfig | null = deps.cfg !== undefined ? deps.cfg : token && pageId ? { pageId, token, version: (process.env.META_GRAPH_VERSION || "v27.0").trim() } : null;
  if (!cfg) return { status: "koppeling_nodig" as const };
  const ids = { account: (process.env.META_AD_ACCOUNT_ID || IDS.account).replace(/^act_/, ""), campaign: process.env.META_PUNCHSITE_CAMPAIGN_ID || IDS.campaign, adset: process.env.META_PUNCHSITE_ADSET_ID || IDS.adset };
  await (await database()).exec(`CREATE TABLE IF NOT EXISTS social_autopilot_ads(slot text PRIMARY KEY, ad_id text, creative_id text, status text NOT NULL, detail text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now());`);
  const last = await one<{ value: { at: string } }>("SELECT value FROM settings WHERE key=$1", [SETTING + "_ronde"]);
  if (!deps.force && last && now.getTime() - Date.parse(last.value.at) < 55 * 60000) return { status: "net_gedaan" as const };
  await query("INSERT INTO settings(key,value) VALUES($1,$2::jsonb) ON CONFLICT(key) DO UPDATE SET value=$2::jsonb", [SETTING + "_ronde", JSON.stringify({ at: now.toISOString() })]);
  const f = deps.fetcher || fetch;
  const { firstPaidOrder } = await import("./punchsite-growth");
  const budget = deps.budget ?? await punchsiteAdsBudget();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(now);
  try {
    const spend = async (params: Record<string, string>) => Math.round(Number((await call<{ data: { spend?: string }[] }>(cfg, f, "GET", `act_${ids.account}/insights`, { fields: "spend", ...params })).data?.[0]?.spend || 0) * 100);
    const spentThisMonth = await spend({ date_preset: "this_month" });
    const spentSinceStart = budget.startAt ? await spend({ time_range: JSON.stringify({ since: budget.startAt, until: today }) }) : 0;
    const [y, m, d] = today.split("-").map(Number);
    const decision = budgetDecision({
      budget, today, firstPaid: deps.firstPaid ?? await firstPaidOrder(),
      paidOrderSinceStart: deps.paidSinceStart ?? (budget.startAt ? await paidOrderSince(budget.startAt) : false),
      previousMonthRevenueCents: deps.revenue ?? await previousMonthRevenueCents(now),
      spentSinceStartCents: spentSinceStart, spentThisMonthCents: spentThisMonth, daysLeftInMonth: new Date(Date.UTC(y, m, 0)).getUTCDate() - d + 1,
    });
    if (decision.dailyCents === 0) {
      await call(cfg, f, "POST", ids.campaign, { status: "PAUSED" });
      if (decision.capCents > 0) await note(`Campagne gepauzeerd (${decision.reason}). Uitgegeven deze maand €${(spentThisMonth / 100).toFixed(2)}${budget.startAt ? `, sinds de teststart €${(spentSinceStart / 100).toFixed(2)}` : ""}.`);
      return { status: decision.capCents === 0 ? "gepauzeerd_geen_budget" as const : "gepauzeerd" as const, decision };
    }
    await call(cfg, f, "POST", ids.adset, { daily_budget: String(decision.dailyCents) });
    // During the test the owner compares two fixed ads (w01 and w02): no extra post ads in between.
    const added = decision.mode === "test" ? 0 : await addNewAds(cfg, f, ids, now);
    await call(cfg, f, "POST", ids.campaign, { status: "ACTIVE" });
    await event({ companyId: PUNCHSITE_COMPANY, agentId: "ventures-online-social", kind: "ads_round", message: `Advertentie-automaat (${decision.mode === "test" ? "Meta-test" : "verdienregel"}): dagbudget €${(decision.dailyCents / 100).toFixed(2)}, maximum €${(decision.capCents / 100).toFixed(2)}, uitgegeven deze maand €${(spentThisMonth / 100).toFixed(2)}, ${added} nieuwe advertentie(s).` });
    return { status: "actief" as const, decision, added };
  } catch (error) {
    await note("Ronde mislukt: " + String(error instanceof Error ? error.message : error).slice(0, 200));
    return { status: "fout" as const };
  }
}

/** Elk Facebookbericht van de automaat dat al online staat, wordt één keer een advertentie (2 per dag). Oudere
 *  advertenties dan 3 dagen gaan op pauze, zodat het budget naar de nieuwste berichten gaat. */
async function addNewAds(cfg: MetaConfig, f: Fetcher, ids: { account: string; adset: string }, now: Date) {
  const due = await query<{ slot: string; content_key: string; platform_ref: string }>(
    "SELECT s.slot,s.content_key,s.platform_ref FROM social_autopilot_slots s LEFT JOIN social_autopilot_ads a ON a.slot=s.slot WHERE s.status='gepland' AND s.publish_at<$1 AND s.publish_at>$1::timestamptz - interval '2 days' AND a.slot IS NULL ORDER BY s.slot LIMIT 2", [now.toISOString()]);
  let added = 0;
  for (const s of due) {
    const item = PUNCHSITE_POSTS.find(p => p.key === s.content_key); if (!item) continue;
    await query("INSERT INTO social_autopilot_ads(slot,status) VALUES($1,'bezig') ON CONFLICT DO NOTHING", [s.slot]);
    try {
      const link = trackingLink(item.link, "facebook", "ads-" + s.slot.replace(":", "-"));
      const cta = { type: "ORDER_NOW", value: { link } };
      let spec: Record<string, unknown>;
      if (s.platform_ref.startsWith("video:")) {
        const id = s.platform_ref.slice(6), v = await call<{ picture?: string }>(cfg, f, "GET", id, { fields: "picture" });
        spec = { page_id: cfg.pageId, video_data: { video_id: id, message: item.text, image_url: v.picture, call_to_action: cta } };
      } else spec = { page_id: cfg.pageId, link_data: { link, message: item.text, call_to_action: cta } };
      const creative = await call<{ id: string }>(cfg, f, "POST", `act_${ids.account}/adcreatives`, { name: "PunchSite " + s.slot + " " + item.key, object_story_spec: JSON.stringify(spec) });
      const ad = await call<{ id: string }>(cfg, f, "POST", `act_${ids.account}/ads`, { name: "PunchSite " + s.slot + " " + item.key, adset_id: ids.adset, creative: JSON.stringify({ creative_id: creative.id }), status: "ACTIVE" });
      await query("UPDATE social_autopilot_ads SET ad_id=$2,creative_id=$3,status='actief' WHERE slot=$1", [s.slot, ad.id, creative.id]);
      added++;
    } catch (error) {
      await query("UPDATE social_autopilot_ads SET status='mislukt',detail=$2 WHERE slot=$1", [s.slot, String(error instanceof Error ? error.message : error).slice(0, 240)]);
      await note(`Advertentie voor ${s.slot} niet gemaakt: ${String(error instanceof Error ? error.message : error).slice(0, 160)}`);
    }
  }
  for (const old of await query<{ slot: string; ad_id: string }>("SELECT slot,ad_id FROM social_autopilot_ads WHERE status='actief' AND created_at<$1::timestamptz - interval '3 days'", [now.toISOString()])) {
    try { await call(cfg, f, "POST", old.ad_id, { status: "PAUSED" }); await query("UPDATE social_autopilot_ads SET status='gepauzeerd' WHERE slot=$1", [old.slot]); } catch { /* next round */ }
  }
  return added;
}
const note = (message: string) => event({ companyId: PUNCHSITE_COMPANY, agentId: "ventures-online-social", kind: "ads_autopilot_issue", message: "Advertentie-automaat: " + message, actorId: ACTOR });
