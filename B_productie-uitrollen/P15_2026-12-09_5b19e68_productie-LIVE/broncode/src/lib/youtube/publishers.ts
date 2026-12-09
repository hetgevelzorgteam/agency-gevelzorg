// YouTube-afdeling: de Publisher. Post goedgekeurde video's via de officiële API's, zonder akkoord per video
// (eigenaar 8 dec 2026), binnen de daglimieten, met de labels die publish-rules.ts zet.
//
// Sleutels staan alleen in de omgeving (de eigenaar vult ze zelf in). Aparte namen dan PunchSite, zodat er nooit
// een YouTube-video op een PunchSite-pagina belandt. Zonder sleutel: 'koppeling_nodig', er wordt niets verzonnen.
//
// Gecontroleerd tegen de documentatie op 8 dec 2026, nog niet tegen een echt account (geen sleutels):
//  * YouTube Data API v3: resumable upload (videos.insert), status.selfDeclaredMadeForKids, status.containsSyntheticMedia,
//    paidProductPlacementDetails.hasPaidProductPlacement. Project zonder audit: video's blijven privé.
//  * TikTok Content Posting API: creator_info/query, video/init met FILE_UPLOAD, daarna PUT in stukken.
//  * Instagram: media_type=REELS met upload_type=resumable, bytes naar rupload.facebook.com, daarna media_publish.
//  * Facebook Pagina: video_reels start, bytes naar rupload.facebook.com, finish met video_state=PUBLISHED.
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { publishSettings, type Platform, type VideoJob } from "./publish-rules";

export type Fetcher = typeof fetch;
export type PublishResult = { state: "geplaatst"; ref: string } | { state: "fout"; reason: string } | { state: "koppeling_nodig"; reason: string };
type Env = Record<string, string | undefined>;

export function connectionStatus(env: Env = process.env): Record<Platform, { ready: boolean; missing: string[] }> {
  const need = (keys: string[]) => { const missing = keys.filter(k => !env[k]); return { ready: missing.length === 0, missing }; };
  return {
    youtube: need(["YOUTUBE_CLIENT_ID", "YOUTUBE_CLIENT_SECRET", "YOUTUBE_REFRESH_TOKEN"]),
    tiktok: need(["TIKTOK_ACCESS_TOKEN"]),
    instagram: need(["YT_META_PAGE_TOKEN", "YT_INSTAGRAM_USER_ID"]),
    facebook: need(["YT_META_PAGE_TOKEN", "YT_META_PAGE_ID"]),
  };
}

const META_VERSION = (env: Env) => env.YT_META_GRAPH_VERSION || "v23.0";
const caption = (v: VideoJob) => [v.title, v.description, v.tags.map(t => (t.startsWith("#") ? t : "#" + t.replace(/\s+/g, ""))).join(" ")].filter(Boolean).join("\n\n").slice(0, 2200);

async function ok<T>(r: Response, what: string): Promise<T> {
  const text = await r.text();
  if (!r.ok) throw new Error(`${what}: HTTP ${r.status} ${text.slice(0, 300)}`);
  return (text ? JSON.parse(text) : {}) as T;
}

// ---------- YouTube ----------
async function youtubeToken(env: Env, f: Fetcher, kids: boolean) {
  const refresh = kids && env.YOUTUBE_KIDS_REFRESH_TOKEN ? env.YOUTUBE_KIDS_REFRESH_TOKEN : env.YOUTUBE_REFRESH_TOKEN!;
  const body = new URLSearchParams({ client_id: env.YOUTUBE_CLIENT_ID!, client_secret: env.YOUTUBE_CLIENT_SECRET!, refresh_token: refresh, grant_type: "refresh_token" });
  const j = await ok<{ access_token: string }>(await f("https://oauth2.googleapis.com/token", { method: "POST", body }), "YouTube-token");
  return j.access_token;
}

export async function publishYouTube(v: VideoJob, file: string, env: Env = process.env, f: Fetcher = fetch): Promise<PublishResult> {
  const c = connectionStatus(env).youtube; if (!c.ready) return { state: "koppeling_nodig", reason: "ontbreekt: " + c.missing.join(", ") };
  // The kids channel has its own refresh token; without it a kids video never goes to the general channel.
  if (v.channel === "kids" && !env.YOUTUBE_KIDS_REFRESH_TOKEN) return { state: "koppeling_nodig", reason: "ontbreekt: YOUTUBE_KIDS_REFRESH_TOKEN (kinderkanaal)" };
  try {
    const token = await youtubeToken(env, f, v.channel === "kids");
    const s = publishSettings(v, "youtube") as { privacyStatus: string; selfDeclaredMadeForKids: boolean; containsSyntheticMedia: boolean; hasPaidProductPlacement: boolean };
    const bytes = await readFile(file);
    const meta = {
      snippet: { title: v.title, description: v.description, tags: v.tags.map(t => t.replace(/^#/, "")), categoryId: v.line === "kids" ? "27" : "24" },
      status: { privacyStatus: s.privacyStatus, selfDeclaredMadeForKids: s.selfDeclaredMadeForKids, containsSyntheticMedia: s.containsSyntheticMedia },
      paidProductPlacementDetails: { hasPaidProductPlacement: s.hasPaidProductPlacement },
    };
    const init = await f("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status,paidProductPlacementDetails", {
      method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": String(bytes.length) }, body: JSON.stringify(meta) });
    if (!init.ok) return { state: "fout", reason: `YouTube init: HTTP ${init.status} ${(await init.text()).slice(0, 300)}` };
    const where = init.headers.get("location"); if (!where) return { state: "fout", reason: "YouTube gaf geen uploadadres terug" };
    const done = await ok<{ id?: string; status?: { privacyStatus?: string } }>(await f(where, { method: "PUT", headers: { "Content-Type": "video/mp4" }, body: bytes }), "YouTube upload");
    if (!/^[A-Za-z0-9_-]{11}$/.test(done.id || "")) return { state: "fout", reason: "YouTube gaf geen geldige video-ID terug" };
    // An unaudited API project forces private: that is a post, but not a public one. Say so instead of hiding it.
    if (done.status?.privacyStatus && done.status.privacyStatus !== "public") return { state: "fout", reason: `geüpload als ${done.status.privacyStatus} (${done.id}): API-project nog niet geauditeerd` };
    return { state: "geplaatst", ref: done.id! };
  } catch (e) { return { state: "fout", reason: (e as Error).message }; }
}

// ---------- TikTok ----------
export async function publishTikTok(v: VideoJob, file: string, env: Env = process.env, f: Fetcher = fetch): Promise<PublishResult> {
  const c = connectionStatus(env).tiktok; if (!c.ready) return { state: "koppeling_nodig", reason: "ontbreekt: " + c.missing.join(", ") };
  if (v.line === "kids") return { state: "fout", reason: "kindervideo's niet op TikTok (13+)" };
  const auth = { Authorization: `Bearer ${env.TIKTOK_ACCESS_TOKEN}`, "Content-Type": "application/json; charset=UTF-8" };
  try {
    const info = await ok<{ data?: { privacy_level_options?: string[] } }>(await f("https://open.tiktokapis.com/v2/post/publish/creator_info/query/", { method: "POST", headers: auth }), "TikTok creator_info");
    const options = info.data?.privacy_level_options || [];
    if (!options.includes("PUBLIC_TO_EVERYONE")) return { state: "fout", reason: "TikTok laat alleen privé toe: app nog niet geauditeerd (" + options.join(", ") + ")" };
    const size = (await stat(file)).size, chunk = Math.min(size, 10_000_000), count = Math.max(1, Math.floor(size / chunk));
    const s = publishSettings(v, "tiktok") as { is_aigc: boolean; brand_content_toggle: boolean };
    const init = await ok<{ data?: { publish_id?: string; upload_url?: string } }>(await f("https://open.tiktokapis.com/v2/post/publish/video/init/", { method: "POST", headers: auth, body: JSON.stringify({
      post_info: { title: caption(v).slice(0, 2200), privacy_level: "PUBLIC_TO_EVERYONE", disable_comment: false,is_aigc: s.is_aigc, brand_content_toggle: s.brand_content_toggle },
      source_info: { source: "FILE_UPLOAD", video_size: size, chunk_size: chunk, total_chunk_count: count } }) }), "TikTok init");
    if (!init.data?.upload_url || !init.data.publish_id) return { state: "fout", reason: "TikTok gaf geen uploadadres terug" };
    const bytes = await readFile(file);
    for (let i = 0; i < count; i++) {
      const start = i * chunk, end = i === count - 1 ? size : start + chunk;
      const r = await f(init.data.upload_url, { method: "PUT", headers: { "Content-Type": "video/mp4", "Content-Range": `bytes ${start}-${end - 1}/${size}` }, body: bytes.subarray(start, end) });
      if (!r.ok) return { state: "fout", reason: `TikTok upload stuk ${i + 1}: HTTP ${r.status}` };
    }
    return { state: "geplaatst", ref: init.data.publish_id };
  } catch (e) { return { state: "fout", reason: (e as Error).message }; }
}

// ---------- Instagram (Reels) ----------
export async function publishInstagram(v: VideoJob, file: string, env: Env = process.env, f: Fetcher = fetch, wait = (ms: number) => new Promise(r => setTimeout(r, ms))): Promise<PublishResult> {
  const c = connectionStatus(env).instagram; if (!c.ready) return { state: "koppeling_nodig", reason: "ontbreekt: " + c.missing.join(", ") };
  if (v.line === "kids") return { state: "fout", reason: "kindervideo's niet op Instagram (geen Made for Kids-instelling, publiek 13+)" };
  const ver = META_VERSION(env), token = env.YT_META_PAGE_TOKEN!, ig = env.YT_INSTAGRAM_USER_ID!;
  try {
    const s = publishSettings(v, "instagram") as { is_ai_generated: boolean };
    const params = new URLSearchParams({ media_type: "REELS", upload_type: "resumable", caption: caption(v), is_ai_generated: String(s.is_ai_generated), access_token: token });
    const cont = await ok<{ id: string; uri?: string }>(await f(`https://graph.facebook.com/${ver}/${ig}/media`, { method: "POST", body: params }), "Instagram container");
    const bytes = await readFile(file);
    const up = await f(cont.uri || `https://rupload.facebook.com/ig-api-upload/${ver}/${cont.id}`, { method: "POST", headers: { Authorization: `OAuth ${token}`, offset: "0", file_size: String(bytes.length) }, body: bytes });
    if (!up.ok) return { state: "fout", reason: `Instagram upload: HTTP ${up.status}` };
    for (let i = 0; i < 30; i++) {
      const st = await ok<{ status_code?: string }>(await f(`https://graph.facebook.com/${ver}/${cont.id}?fields=status_code&access_token=${encodeURIComponent(token)}`), "Instagram status");
      if (st.status_code === "FINISHED") break;
      if (st.status_code === "ERROR" || st.status_code === "EXPIRED") return { state: "fout", reason: "Instagram verwerking: " + st.status_code };
      await wait(10_000);
    }
    const pub = await ok<{ id?: string }>(await f(`https://graph.facebook.com/${ver}/${ig}/media_publish`, { method: "POST", body: new URLSearchParams({ creation_id: cont.id, access_token: token }) }), "Instagram publish");
    return pub.id ? { state: "geplaatst", ref: pub.id } : { state: "fout", reason: "Instagram gaf geen media-ID terug" };
  } catch (e) { return { state: "fout", reason: (e as Error).message }; }
}

// ---------- Facebook Pagina (Reels) ----------
export async function publishFacebook(v: VideoJob, file: string, env: Env = process.env, f: Fetcher = fetch): Promise<PublishResult> {
  const c = connectionStatus(env).facebook; if (!c.ready) return { state: "koppeling_nodig", reason: "ontbreekt: " + c.missing.join(", ") };
  if (v.line === "kids") return { state: "fout", reason: "kindervideo's niet op Facebook (geen Made for Kids-instelling)" };
  const ver = META_VERSION(env), token = env.YT_META_PAGE_TOKEN!, page = env.YT_META_PAGE_ID!;
  try {
    const start = await ok<{ video_id: string; upload_url?: string }>(await f(`https://graph.facebook.com/${ver}/${page}/video_reels`, { method: "POST", body: new URLSearchParams({ upload_phase: "start", access_token: token }) }), "Facebook start");
    const bytes = await readFile(file);
    const up = await f(start.upload_url || `https://rupload.facebook.com/video-upload/${ver}/${start.video_id}`, { method: "POST", headers: { Authorization: `OAuth ${token}`, offset: "0", file_size: String(bytes.length) }, body: bytes });
    if (!up.ok) return { state: "fout", reason: `Facebook upload: HTTP ${up.status}` };
    const fin = await ok<{ success?: boolean }>(await f(`https://graph.facebook.com/${ver}/${page}/video_reels`, { method: "POST", body: new URLSearchParams({ upload_phase: "finish", video_id: start.video_id, video_state: "PUBLISHED", description: caption(v), access_token: token }) }), "Facebook finish");
    return fin.success === false ? { state: "fout", reason: "Facebook weigerde de publicatie" } : { state: "geplaatst", ref: start.video_id };
  } catch (e) { return { state: "fout", reason: (e as Error).message }; }
}

export const PUBLISHERS: Record<Platform, (v: VideoJob, file: string, env?: Env, f?: Fetcher) => Promise<PublishResult>> = {
  youtube: publishYouTube, tiktok: publishTikTok, instagram: (v, file, env, f) => publishInstagram(v, file, env, f), facebook: publishFacebook,
};

export const absoluteMedia = (root: string, rel: string) => path.join(root, rel);
