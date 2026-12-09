// YouTube-afdeling, pijplijn A (eigenaar 8 dec 2026): alleen clippen voor streamers die het toelaten, bij voorkeur
// streamers die ons per view betalen via een clipcampagne (Content Rewards, Clyper, Ssemble, rechtstreeks ...).
//
// De server beslist of een campagne mag, niet de AI: de Campagnescout stelt campagnes voor, deze module keurt ze.
// Harde grenzen:
//  * geen gokken, casino, weddenschappen, crypto-promotie of 18+ (gokreclame is in België sinds 2023 grotendeels verboden);
//  * tarief minstens MIN_RATE_PER_1K_USD per 1.000 goedgekeurde views;
//  * minstens één van onze platformen moet in de campagne toegelaten zijn;
//  * alleen status 'actief' levert clipwerk op. Een gepauzeerde campagne schrapt de geplande clips (zie Publisher).
import { query, database } from "../db";
import type { Platform } from "./publish-rules";

export const MIN_RATE_PER_1K_USD = 0.75;

export type CampaignSource = "content-rewards" | "clyper" | "ssemble" | "rechtstreeks" | "andere";
/** 'kandidaat': publiek gevonden, maar de brief (de eigenlijke toelating) is nog niet gelezen; dat vraagt een
 *  aanmelding van de eigenaar bij de campagnemarkt. Een kandidaat levert nooit clipwerk op. */
export type CampaignStatus = "kandidaat" | "actief" | "gepauzeerd" | "afgelopen";

export type ClipCampaign = {
  id: string;
  source: CampaignSource;
  streamer: string;
  url: string;
  /** per_1k: vast bedrag per 1.000 goedgekeurde views. pool: een vaste pot verdeeld naar views. */
  payModel?: "per_1k" | "pool";
  ratePer1kUsd: number;
  poolUsd?: number | null;
  maxPerClipUsd: number | null;
  budgetLeftUsd: number | null;
  platforms: Platform[];
  minSeconds: number;
  maxSeconds: number;
  requiredMention: string;
  requiredTags: string[];
  description: string;
  status: CampaignStatus;
};

const BLOCKED_TOPICS: { label: string; pattern: RegExp }[] = [
  { label: "gokken of casino", pattern: /\b(casino|gambl\w*|slots?|roulette|blackjack|poker|sportsbook|betting|wedden|weddenschap\w*|gok\w*|stake\.com|roobet|rollbit|shuffle\.com)\b/i },
  { label: "crypto-promotie", pattern: /\b(crypto|memecoin|token presale|airdrop|nft drop)\b/i },
  { label: "18+", pattern: /\b(18\+|nsfw|onlyfans|adult)\b/i },
];

/** Every reason a campaign may not be used, in plain words. Empty list = allowed. */
export function campaignBlockers(c: ClipCampaign): string[] {
  const reasons: string[] = [];
  const text = [c.streamer, c.description, c.url, c.requiredMention, ...c.requiredTags].join(" ");
  for (const t of BLOCKED_TOPICS) if (t.pattern.test(text)) reasons.push(`verboden onderwerp: ${t.label}`);
  if (c.payModel === "pool") { if (!(Number(c.poolUsd) > 0)) reasons.push("pot zonder bedrag"); }
  else if (!(c.ratePer1kUsd >= MIN_RATE_PER_1K_USD)) reasons.push(`tarief onder $${MIN_RATE_PER_1K_USD} per 1.000 views`);
  if (!c.platforms.length) reasons.push("geen van onze platformen toegelaten");
  if (c.minSeconds > c.maxSeconds || c.maxSeconds < 5) reasons.push("onmogelijke cliplengte");
  if (c.budgetLeftUsd !== null && c.budgetLeftUsd <= 0) reasons.push("campagnebudget is op");
  if (c.status === "kandidaat") reasons.push("brief nog niet gelezen: eigenaar moet zich aanmelden bij " + c.source);
  else if (c.status !== "actief") reasons.push(`campagne is ${c.status}`);
  if (!/^https:\/\//.test(c.url)) reasons.push("geen geldige campagnelink");
  return reasons;
}

/**
 * Order in which campaigns get clip work. Not raw views but paid dollars: the rate, capped by what one clip can still
 * earn. A campaign with a $150 cap and $2/1k is worth more than $4/1k with a $20 cap once clips go viral.
 */
export function campaignPriority(c: ClipCampaign, expectedViewsPerClip = 50_000): number {
  // A pool has no fixed rate; count it as $1 per 1,000, the market median (Content Rewards, Dec 2026).
  const rate = c.payModel === "pool" ? 1 : c.ratePer1kUsd;
  const gross = (rate * expectedViewsPerClip) / 1000;
  const capped = c.maxPerClipUsd === null ? gross : Math.min(gross, c.maxPerClipUsd);
  return c.budgetLeftUsd === null ? capped : Math.min(capped, c.budgetLeftUsd);
}

export function usableCampaigns(all: ClipCampaign[]): ClipCampaign[] {
  return all.filter(c => campaignBlockers(c).length === 0).sort((a, b) => campaignPriority(b) - campaignPriority(a));
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS youtube_clip_campaigns(
 id text PRIMARY KEY, source text NOT NULL, streamer text NOT NULL, data jsonb NOT NULL,
 status text NOT NULL CHECK(status IN ('kandidaat','actief','gepauzeerd','afgelopen')), blockers jsonb NOT NULL DEFAULT '[]'::jsonb,
 checked_at timestamptz NOT NULL DEFAULT now(), test_data boolean NOT NULL DEFAULT false);`;

export async function ensureClipCampaigns() { await (await database()).exec(SCHEMA); }

/** Stores what the scout found, together with the server's verdict, so the board shows why a campaign is skipped. */
export async function saveCampaign(c: ClipCampaign, testData = false) {
  await ensureClipCampaigns();
  const blockers = campaignBlockers(c);
  await query(
    `INSERT INTO youtube_clip_campaigns(id,source,streamer,data,status,blockers,test_data) VALUES($1,$2,$3,$4,$5,$6,$7)
     ON CONFLICT(id) DO UPDATE SET data=EXCLUDED.data,status=EXCLUDED.status,blockers=EXCLUDED.blockers,checked_at=now()`,
    [c.id, c.source, c.streamer, JSON.stringify(c), c.status, JSON.stringify(blockers), testData]);
  return blockers;
}

export type CampaignRow = { data: ClipCampaign; status: CampaignStatus; blockers: string[]; checked_at: string; test_data: boolean };
/** Everything the scout knows, usable or not, for the board. */
export async function allCampaigns(includeTest = false): Promise<CampaignRow[]> {
  await ensureClipCampaigns();
  return query<CampaignRow>(`SELECT data,status,blockers,checked_at,test_data FROM youtube_clip_campaigns ${includeTest ? "" : "WHERE test_data=false"} ORDER BY status='actief' DESC, checked_at DESC`);
}

export async function activeCampaigns(): Promise<ClipCampaign[]> {
  await ensureClipCampaigns();
  const rows = await query<{ data: ClipCampaign }>("SELECT data FROM youtube_clip_campaigns WHERE status='actief' AND blockers='[]'::jsonb");
  return usableCampaigns(rows.map(r => r.data));
}
