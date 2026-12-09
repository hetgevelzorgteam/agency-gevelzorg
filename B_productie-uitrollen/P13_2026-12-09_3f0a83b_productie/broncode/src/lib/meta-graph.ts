// Meta Graph API voor de Facebookpagina PunchSite (eigenaar 30 nov 2026: posten en adverteren automatisch vanuit
// de agency, los van Claude). Plant berichten bij Meta zelf (published=false + scheduled_publish_time): ligt de agency
// een dag stil, dan verschijnen de al geplande berichten toch. De sleutel staat alleen in de serveromgeving
// (META_PAGE_TOKEN) en wordt nooit gelogd of teruggegeven.
export type MetaConfig = { pageId: string; token: string; version: string };
export type Fetcher = typeof fetch;

export function metaConfig(env = process.env): MetaConfig | null {
  const pageId = (env.META_PAGE_ID || "").trim(), token = (env.META_PAGE_TOKEN || "").trim();
  if (!/^\d+$/.test(pageId) || !token) return null;
  return { pageId, token, version: (env.META_GRAPH_VERSION || "v27.0").trim() };
}

/** Eén sleutel volstaat: met alleen META_ACCESS_TOKEN (systeemgebruiker van het portfolio, met de pagina als
 *  bedrijfsmiddel) vraagt de agency zelf de paginasleutel op. Een aparte META_PAGE_TOKEN gaat voor. */
export async function resolveMetaConfig(env = process.env, f: Fetcher = fetch): Promise<MetaConfig | null> {
  const direct = metaConfig(env); if (direct) return direct;
  const pageId = (env.META_PAGE_ID || "").trim(), system = (env.META_ACCESS_TOKEN || "").trim();
  if (!/^\d+$/.test(pageId) || !system) return null;
  const base: MetaConfig = { pageId, token: system, version: (env.META_GRAPH_VERSION || "v27.0").trim() };
  const r = await call<{ access_token?: string }>(base, f, "GET", pageId, { fields: "access_token" });
  return r.access_token ? { ...base, token: r.access_token } : null;
}

/** Een Graph-fout zonder sleutel of volledige URL in de melding. */
export class MetaError extends Error { constructor(message: string, readonly status: number) { super(message); } }

export async function call<T>(cfg: MetaConfig, f: Fetcher, method: "GET" | "POST", path: string, params: Record<string, string>, host = "graph.facebook.com"): Promise<T> {
  const body = new URLSearchParams({ ...params, access_token: cfg.token });
  const url = `https://${host}/${cfg.version}/${path}` + (method === "GET" ? "?" + body : "");
  const r = await f(url, { method, body: method === "POST" ? body : undefined, signal: AbortSignal.timeout(60000) });
  const data = await r.json().catch(() => ({})) as { error?: { message?: string; code?: number } } & T;
  if (!r.ok || data.error) throw new MetaError("Meta antwoordde " + r.status + ": " + String(data.error?.message || "onbekende fout").replace(/access_token=[^&\s]+/g, "access_token=***").slice(0, 200), r.status);
  return data;
}

/** Plant een bericht bij Meta op een vast tijdstip. Met video: als video (Meta maakt er een reel van); met foto: als
 *  fotobericht; anders een linkbericht. */
export async function scheduleFacebookPost(cfg: MetaConfig, p: { body: string; link?: string | null; videoUrl?: string | null; photoUrl?: string | null; publishAt: Date }, f: Fetcher = fetch): Promise<{ ref: string }> {
  const when = String(Math.floor(p.publishAt.getTime() / 1000));
  if (p.videoUrl) {
    const r = await call<{ id: string }>(cfg, f, "POST", `${cfg.pageId}/videos`, { file_url: p.videoUrl, description: p.body, published: "false", scheduled_publish_time: when }, "graph-video.facebook.com");
    return { ref: "video:" + r.id };
  }
  if (p.photoUrl) {
    const r = await call<{ id: string; post_id?: string }>(cfg, f, "POST", `${cfg.pageId}/photos`, { url: p.photoUrl, caption: p.body, published: "false", scheduled_publish_time: when });
    return { ref: "photo:" + (r.post_id || r.id) };
  }
  const params: Record<string, string> = { message: p.body, published: "false", scheduled_publish_time: when };
  if (p.link) params.link = p.link;
  const r = await call<{ id: string }>(cfg, f, "POST", `${cfg.pageId}/feed`, params);
  return { ref: "post:" + r.id };
}

export type PlannedOnMeta = { ref: string; text: string; at: Date | null };
/** Alles wat al bij Meta gepland staat (berichten en video's), ook wat iemand met de hand in Business Suite plande. */
export async function plannedOnMeta(cfg: MetaConfig, f: Fetcher = fetch): Promise<PlannedOnMeta[]> {
  const out: PlannedOnMeta[] = [];
  const posts = await call<{ data: { id: string; message?: string; scheduled_publish_time?: number | string }[] }>(cfg, f, "GET", `${cfg.pageId}/scheduled_posts`, { fields: "id,message,scheduled_publish_time", limit: "100" });
  for (const p of posts.data || []) out.push({ ref: "post:" + p.id, text: p.message || "", at: toDate(p.scheduled_publish_time) });
  const videos = await call<{ data: { id: string; description?: string; scheduled_publish_time?: number | string; published?: boolean }[] }>(cfg, f, "GET", `${cfg.pageId}/videos`, { fields: "id,description,scheduled_publish_time,published", limit: "100" });
  for (const v of videos.data || []) if (v.scheduled_publish_time && v.published === false) out.push({ ref: "video:" + v.id, text: v.description || "", at: toDate(v.scheduled_publish_time) });
  return out;
}
const toDate = (v: number | string | undefined) => v === undefined ? null : new Date(typeof v === "number" ? v * 1000 : /^\d+$/.test(v) ? Number(v) * 1000 : v);

/** Het Instagram-account dat aan de pagina hangt (@punchsite.be). META_IG_USER_ID gaat voor; anders vraagt de agency
 *  het aan de pagina. Geen gekoppeld account: null, dan slaat de automaat Instagram over. */
export async function instagramAccount(cfg: MetaConfig, env = process.env, f: Fetcher = fetch): Promise<string | null> {
  const direct = (env.META_IG_USER_ID || "").trim(); if (/^\d+$/.test(direct)) return direct;
  const r = await call<{ instagram_business_account?: { id: string } }>(cfg, f, "GET", cfg.pageId, { fields: "instagram_business_account" });
  return r.instagram_business_account?.id || null;
}

/** Instagram kent geen planning via de API: de agency plaatst op het moment zelf, in twee stappen. Stap 1 maakt een
 *  container (Reel of foto; foto moet JPEG zijn). */
export async function createInstagramContainer(cfg: MetaConfig, igUserId: string, p: { mediaUrl: string; caption: string }, f: Fetcher = fetch): Promise<string> {
  const params: Record<string, string> = /\.mp4$/i.test(p.mediaUrl)
    ? { media_type: "REELS", video_url: p.mediaUrl, caption: p.caption, share_to_feed: "true" }
    : { image_url: p.mediaUrl, caption: p.caption };
  return (await call<{ id: string }>(cfg, f, "POST", `${igUserId}/media`, params)).id;
}
/** Stap 2: publiceren zodra Meta de container verwerkt heeft. "bezig" betekent: volgende ronde opnieuw proberen. */
export async function publishInstagramContainer(cfg: MetaConfig, igUserId: string, containerId: string, f: Fetcher = fetch): Promise<{ state: "geplaatst"; ref: string } | { state: "bezig" } | { state: "fout"; reason: string }> {
  const s = await call<{ status_code?: string; status?: string }>(cfg, f, "GET", containerId, { fields: "status_code,status" });
  if (s.status_code === "IN_PROGRESS") return { state: "bezig" };
  if (s.status_code && s.status_code !== "FINISHED") return { state: "fout", reason: `container ${s.status_code}: ${s.status || ""}`.slice(0, 200) };
  const r = await call<{ id: string }>(cfg, f, "POST", `${igUserId}/media_publish`, { creation_id: containerId });
  return { state: "geplaatst", ref: "ig:" + r.id };
}

/** Controle van de koppeling: leest alleen de paginanaam. */
export async function checkMeta(cfg: MetaConfig, f: Fetcher = fetch) {
  const r = await call<{ id: string; name: string }>(cfg, f, "GET", cfg.pageId, { fields: "id,name" });
  return { status: "connected" as const, message: "Pagina " + r.name + " bereikbaar. Plannen van berichten mogelijk zodra de sleutel pages_manage_posts heeft." };
}
