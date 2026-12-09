// YouTube-afdeling: de automaat die klaarstaande video's publiceert (eigenaar 8 dec 2026: geen akkoord per video).
// Elke tik: per platform hoogstens één post, binnen de daglimiet, oudste video eerst. Een NOODSTOP in de
// instellingen stopt alle publicatie meteen. Zonder sleutel wordt 'koppeling_nodig' genoteerd, niets verzonnen.
import { query, one } from "../db";
import { PLATFORMS, remainingToday, type Platform } from "./publish-rules";
import { PUBLISHERS, connectionStatus, type Fetcher, type PublishResult } from "./publishers";
import { listVideos, recordPost, youtubeMediaDir, type VideoRecord } from "./video-library";
import path from "node:path";

export type YoutubeAutopilot = { enabled: boolean; noodstop: boolean; by?: string; at?: string };
const KEY = "youtube_autopilot";

export async function youtubeAutopilot(): Promise<YoutubeAutopilot> {
  const r = await one<{ value: YoutubeAutopilot }>("SELECT value FROM settings WHERE key=$1", [KEY]);
  return { enabled: true, noodstop: false, ...(r?.value || {}) };
}
export async function setYoutubeAutopilot(v: Partial<YoutubeAutopilot>, by: string) {
  const next = { ...(await youtubeAutopilot()), ...v, by, at: new Date().toISOString() };
  await query("INSERT INTO settings(key,value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value", [KEY, JSON.stringify(next)]);
  return next;
}

/** Posts placed in the last 24 hours, per platform, read from the stored results (never guessed). */
export function postsLast24h(videos: VideoRecord[], now: Date): Record<Platform, number> {
  const out = { youtube: 0, tiktok: 0, instagram: 0, facebook: 0 } as Record<Platform, number>;
  for (const v of videos) for (const p of v.posts) if (p.state === "geplaatst" && now.getTime() - new Date(p.at).getTime() < 86_400_000) out[p.platform]++;
  return out;
}

/** Minimum time between two posts on one platform: spreads a series over the day instead of dumping it at once. */
export const MIN_GAP_HOURS: Record<Platform, number> = { youtube: 4, tiktok: 3, instagram: 3, facebook: 3 };
export function lastPostAt(videos: VideoRecord[], platform: Platform) {
  let last = 0;
  for (const v of videos) for (const p of v.posts) if (p.platform === platform && p.state === "geplaatst") last = Math.max(last, new Date(p.at).getTime());
  return last;
}

type Deps ={ env?: Record<string, string | undefined>; fetch?: Fetcher; publishers?: typeof PUBLISHERS; mediaDir?: string };

export async function runYoutubePublisher(now = new Date(), deps: Deps = {}) {
  const env = deps.env ?? process.env, publishers = deps.publishers ?? PUBLISHERS, media = deps.mediaDir ?? youtubeMediaDir(env);
  const setting = await youtubeAutopilot();
  if (setting.noodstop) return { status: "noodstop" as const, results: [] };
  if (!setting.enabled) return { status: "uit" as const, results: [] };
  const videos = await listVideos({ limit: 500 });
  const used = postsLast24h(videos, now);
  const conn = connectionStatus(env);
  const results: { video: string; platform: Platform; result: PublishResult }[] = [];
  for (const platform of PLATFORMS) {
    if (remainingToday(platform, used[platform]) <= 0) continue;
    const next = videos
      .filter(v => (v.status === "klaar" || v.status === "deels_gepubliceerd") && v.job.platforms.includes(platform))
      .filter(v => !v.posts.some(p => p.platform === platform && (p.state === "geplaatst" || (p.state === "fout" && v.posts.filter(q => q.platform === platform).length >= 3))))
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())[0];
    if (!next) continue;
    if (conn[platform].ready && now.getTime() - lastPostAt(videos, platform) < MIN_GAP_HOURS[platform] * 3_600_000) continue;
    if (!conn[platform].ready) {
      // Note it once per video, so the board shows what waits on the owner without hammering the database.
      if (!next.posts.some(p => p.platform === platform && p.state === "koppeling_nodig")) await recordPost(next.id, { platform, state: "koppeling_nodig", reason: "ontbreekt: " + conn[platform].missing.join(", ") });
      results.push({ video: next.id, platform, result: { state: "koppeling_nodig", reason: conn[platform].missing.join(", ") } });
      continue;
    }
    const result = await publishers[platform](next.job, path.join(media, next.file), env, deps.fetch ?? fetch);
    await recordPost(next.id, { platform, state: result.state, ...(result.state === "geplaatst" ? { ref: result.ref } : { reason: result.reason }) });
    results.push({ video: next.id, platform, result });
  }
  return { status: "gelopen" as const, results };
}
