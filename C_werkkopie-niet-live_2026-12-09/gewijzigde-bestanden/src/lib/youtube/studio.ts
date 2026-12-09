// YouTube-studio: alles wat de agencypagina toont, uit bewaarde gegevens (nooit gesimuleerd).
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { query } from "../db";
import { allCampaigns, campaignPriority } from "./clip-campaigns";
import { connectionStatus } from "./publishers";
import { youtubeAutopilot, postsLast24h } from "./autopilot";
import { listVideos, youtubeMediaDir } from "./video-library";
import { DAILY_LIMITS, PLATFORMS } from "./publish-rules";
import { YOUTUBE_COMPANY } from "../ventures-company";

export type Stand = "werkt" | "getest" | "koppeling" | "eigenaar";
export type Lijn = { id: string; naam: string; wie: string; stand: Stand; uitleg: string };

/** The honest state of every link in the department, for the board. */
function lines(conn: ReturnType<typeof connectionStatus>, hasVideos: boolean, hasMoments: boolean, activeCampaigns: number): Lijn[] {
  const anyPlatform = PLATFORMS.some(p => conn[p].ready);
  // Online hosting (Vercel) has no ffmpeg and no long jobs: rendering needs the always-on server, said plainly.
  const hosted = Boolean(process.env.VERCEL);
  const render = (naam: string, uitleg: string): Pick<Lijn, "stand" | "uitleg"> => hosted
    ? { stand: hasVideos ? "werkt" : "eigenaar", uitleg: hasVideos ? uitleg : naam + " rendert niet op de online hosting: vraagt de altijd-aan server (eigenaar)" }
    : { stand: hasVideos ? "werkt" : "getest", uitleg };
  return [
    { id: "scout", naam: "Campagnescout", wie: "Wout Claes", stand: activeCampaigns ? "werkt" : "eigenaar", uitleg: activeCampaigns ? `${activeCampaigns} campagnes actief` : "Kandidaten gevonden. Aanmelden bij Content Rewards en de brief lezen zet ze op actief." },
    { id: "watch", naam: "Stream Watchers", wie: "Fien Maes (servercode)", stand: hasMoments ? "werkt" : "getest", uitleg: hasMoments ? "Echte livechat gemeten; opnemen wacht op een actieve campagne" : "Getest; wacht op een actieve campagne" },
    { id: "clip", naam: "Clipper betaalde campagnes", wie: "Lars Wouters", stand: activeCampaigns ? "werkt" : "getest", uitleg: activeCampaigns ? "Knipt momenten van de actieve campagnes" : "9:16, hook, ondertitels, vermelding; start zodra een campagne actief is en beeld aanlevert" },
    { id: "verhaal", naam: "Verhaal-shorts", wie: "Jasper Nys", ...render("Verhaal-shorts", "Elke dag 3: om de dag een reeks van 3 delen, anders 3 losse verhalen; premisses schrijft de AI elke dag nieuw") },
    { id: "kids", naam: "Kinderkanaal", wie: "Jasper Nys", ...render("Kinderkanaal", "Elke dag 3, generieke thema's om beurten, kinderpoort, Made for Kids") },
    { id: "poort", naam: "Compliance- en kinderpoort", wie: "Ilse Coene + servercode", stand: "werkt", uitleg: "Keurt of blokkeert elke video met een reden" },
    { id: "publish", naam: "Publisher", wie: "Robbe Peeters (servercode)", stand: anyPlatform ? "werkt" : "koppeling", uitleg: anyPlatform ? "Post binnen de daglimieten" : "Wacht op de kanaalkoppelingen van de eigenaar" },
  ];
}

async function moments() {
  const dir = path.join(youtubeMediaDir(), "moments");
  const files = await readdir(dir).catch(() => [] as string[]);
  // clip-watch.ts writes one 'samenvatting' row per session plus one row per moment found.
  type Row = { type?: string; score?: number; minuten?: number; berichten?: number; momenten?: number; hoogsteScores?: { score: number }[] };
  const out: { file: string; count: number; top: number; minutes: number; messages: number }[] = [];
  for (const f of files.filter(f => f.endsWith(".jsonl") && !f.endsWith("-ticks.jsonl")).sort().reverse().slice(0, 10)) {
    const rows = (await readFile(path.join(dir, f), "utf8").catch(() => "")).split("\n").filter(Boolean).map(l => { try { return JSON.parse(l) as Row; } catch { return null; } }).filter(Boolean) as Row[];
    const sums = rows.filter(r => r.type === "samenvatting"), found = rows.filter(r => r.type !== "samenvatting");
    const scores = [...found.map(r => Number(r.score) || 0), ...sums.flatMap(s => (s.hoogsteScores || []).map(h => Number(h.score) || 0))];
    out.push({ file: f, count: sums.reduce((a, s) => a + (s.momenten || 0), 0) || found.length, top: Math.max(0, ...scores),
      minutes: Math.round(sums.reduce((a, s) => a + (s.minuten || 0), 0)), messages: sums.reduce((a, s) => a + (s.berichten || 0), 0) });
  }
  return out;
}

export async function youtubeStudio() {
  // The scout's first real round (8 Dec 2026) is stored once; later rounds refresh it.
  if (!(await allCampaigns()).length) { const { saveScoutRound } = await import("./campaign-scout"); await saveScoutRound(); }
  const [videos, campaigns, autopilot, measured] = await Promise.all([listVideos({ limit: 200 }), allCampaigns(), youtubeAutopilot(), moments()]);
  const conn = connectionStatus();
  const now = new Date();
  const used = postsLast24h(videos, now);
  const cost = await query<{ month: string }>(
    "SELECT COALESCE(sum(cost_micro_usd),0)::text month FROM usage_records WHERE company_id=$1 AND created_at>=(date_trunc('month',now() AT TIME ZONE 'Europe/Brussels') AT TIME ZONE 'Europe/Brussels')", [YOUTUBE_COMPANY]).catch(() => [{ month: "0" }]);
  const active = campaigns.filter(c => c.status === "actief" && !c.blockers.length).length;
  return {
    autopilot,
    videos: videos.map(v => ({ id: v.id, line: v.line, channel: v.channel, title: v.title, status: v.status, blockers: v.blockers, posts: v.posts, platforms: v.job.platforms,
      durationSeconds: v.job.durationSeconds, width: v.job.width, height: v.job.height, description: v.job.description, tags: v.job.tags,
      costUsd: v.cost_micro_usd / 1e6, created_at: v.created_at, hasThumb: Boolean(v.thumbnail) })),
    campaigns: campaigns.map(c => ({ ...c.data, status: c.status, blockers: c.blockers, checked_at: c.checked_at, priorityUsd: Math.round(campaignPriority(c.data)) })),
    platforms: PLATFORMS.map(p => ({ platform: p, ready: conn[p].ready, missing: conn[p].missing, today: used[p], limit: DAILY_LIMITS[p] })),
    lines: lines(conn, videos.length > 0, measured.some(m => m.messages > 0 || m.count > 0), active),
    moments: measured,
    costMonthUsd: Number(cost[0]?.month || 0) / 1e6,
  };
}
