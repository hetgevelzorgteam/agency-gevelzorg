// YouTube-afdeling: de videobibliotheek. Elke afgewerkte video (clip, verhaal of kindervideo) komt hier terecht,
// gaat door de compliance-poort en wacht dan op de Publisher. Gedeeld contract voor de cliplijn, de productielijn
// en de agencypagina: registerVideo() is de enige weg naar binnen.
import { randomUUID } from "node:crypto";
import path from "node:path";
import { mkdir } from "node:fs/promises";
import { query, one, database } from "../db";
import { complianceGate, type Platform, type VideoJob } from "./publish-rules";

export type VideoStatus = "klaar" | "geblokkeerd" | "gepubliceerd" | "deels_gepubliceerd" | "mislukt";
export type PlatformPost = { platform: Platform; state: "geplaatst" | "fout" | "koppeling_nodig"; ref?: string; reason?: string; at: string };

export type VideoRecord = {
  id: string; line: VideoJob["line"]; channel: VideoJob["channel"]; title: string; status: VideoStatus;
  job: VideoJob; file: string; thumbnail: string | null; cost_micro_usd: number; blockers: string[];
  posts: PlatformPost[]; created_at: string; test_data: boolean;
};

/** Where rendered MP4s and thumbnails live. Outside public/, served only through the owner-guarded route. */
export function youtubeMediaDir(env: Record<string, string | undefined> = process.env) {
  if (env.YOUTUBE_MEDIA_DIR) return env.YOUTUBE_MEDIA_DIR;
  if (env.AGENCY_DATA_DIR) return path.join(path.dirname(env.AGENCY_DATA_DIR), "youtube");
  return path.join(process.cwd(), ".agency-data", "youtube");
}
export async function ensureMediaDir(sub = "") { const d = path.join(youtubeMediaDir(), sub); await mkdir(d, { recursive: true }); return d; }

const SCHEMA = `
CREATE TABLE IF NOT EXISTS youtube_videos(
 id text PRIMARY KEY, line text NOT NULL CHECK(line IN ('clip','verhaal','kids')), channel text NOT NULL,
 title text NOT NULL, status text NOT NULL CHECK(status IN ('klaar','geblokkeerd','gepubliceerd','deels_gepubliceerd','mislukt')),
 job jsonb NOT NULL, file text NOT NULL, thumbnail text, cost_micro_usd integer NOT NULL DEFAULT 0,
 blockers jsonb NOT NULL DEFAULT '[]'::jsonb, posts jsonb NOT NULL DEFAULT '[]'::jsonb,
 created_at timestamptz NOT NULL DEFAULT now(), test_data boolean NOT NULL DEFAULT false);`;
export async function ensureVideoLibrary() { await (await database()).exec(SCHEMA); }

/** The only way in: the gate decides 'klaar' or 'geblokkeerd'. File paths are relative to youtubeMediaDir(). */
export async function registerVideo(input: { job: VideoJob; file: string; thumbnail?: string | null; costMicroUsd?: number; testData?: boolean }) {
  await ensureVideoLibrary();
  if (path.isAbsolute(input.file) || input.file.includes("..")) throw new Error("Videobestand moet relatief zijn binnen de YouTube-map.");
  const blockers = complianceGate(input.job);
  const id = input.job.id || randomUUID();
  await query(
    `INSERT INTO youtube_videos(id,line,channel,title,status,job,file,thumbnail,cost_micro_usd,blockers,test_data) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     ON CONFLICT(id) DO NOTHING`,
    [id, input.job.line, input.job.channel, input.job.title, blockers.length ? "geblokkeerd" : "klaar", JSON.stringify({ ...input.job, id }),
      input.file, input.thumbnail ?? null, Math.max(0, Math.round(input.costMicroUsd ?? 0)), JSON.stringify(blockers), Boolean(input.testData)]);
  return (await getVideo(id))!;
}

export async function getVideo(id: string) { await ensureVideoLibrary(); return one<VideoRecord>("SELECT * FROM youtube_videos WHERE id=$1", [id]); }

export async function listVideos(opts: { limit?: number; includeTest?: boolean } = {}) {
  await ensureVideoLibrary();
  return query<VideoRecord>(`SELECT * FROM youtube_videos ${opts.includeTest ? "" : "WHERE test_data=false"} ORDER BY created_at DESC LIMIT $1`, [opts.limit ?? 100]);
}

/** Records one platform result; the video status follows from all its posts. */
export async function recordPost(id: string, post: Omit<PlatformPost, "at">) {
  const v = await getVideo(id); if (!v) throw new Error("Video niet gevonden.");
  const posts = [...v.posts.filter(p => p.platform !== post.platform), { ...post, at: new Date().toISOString() }];
  const placed = posts.filter(p => p.state === "geplaatst").length;
  const status: VideoStatus = placed === v.job.platforms.length ? "gepubliceerd" : placed > 0 ? "deels_gepubliceerd" : v.status;
  await query("UPDATE youtube_videos SET posts=$2,status=$3 WHERE id=$1", [id, JSON.stringify(posts), status]);
  return getVideo(id);
}
