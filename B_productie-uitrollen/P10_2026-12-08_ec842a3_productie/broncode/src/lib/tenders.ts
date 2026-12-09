// Masterprompt 30 nov 2026, punt 17: de aanbestedingsradar met echte, controleerbare records.
//
// Oorzaak: de radar (components/tender-radar.tsx) toont alleen vrije tekst uit AI-resultaten. Er is geen bron-ID,
// deadline, opdrachtgever, regio, categorie of matchreden, geen bewaren of afwijzen, en geen ontdubbeling. Ventures
// (ted.ts) kan één TED-publicatie opvragen, maar niet zoeken of bewaren. TED publiceert dezelfde opdracht vaak meermaals
// (rechtzetting, nieuwe deadline): in de steekproef van 30 nov waren 16 publicaties samen 7 opdrachten.
//
// Deze module: zoeken in de officiële TED Search API (publiek, alleen lezen), classificatie op CPV-code en trefwoorden
// voor gevelrenovatie, gevelreiniging, betonherstel en restauratie, ontdubbeling op opdrachtgever en titel, en per
// opdracht bewaren, afwijzen en intern toewijzen. Alleen de eigenaar wijzigt; een kijker leest. Er wordt niets
// ingediend: indienen blijft de eigenaar.
import { createHash } from "node:crypto";
import { query, database } from "./db";

export const CATEGORIES = {
  gevelrenovatie: { cpv: ["45443000", "45262690"], words: /\b(gevelrenovatie|gevelwerk\w*|gevelherstel|gevelisolatie|buitenschil|r[ée]novation (?:des|de la|de) fa[cç]ades?|isolation des fa[cç]ades|restauration des fa[cç]ades)\b/i },
  gevelreiniging: { cpv: ["45452000"], words: /\b(gevelreiniging|reiniging van (?:de )?gevel\w*|nettoyage des fa[cç]ades|nettoyage de fa[cç]ade\w*|hogedrukreiniging)\b/i },
  betonherstel: { cpv: ["45262330"], words: /\b(betonherstel\w*|betonrenovatie|r[ée]paration (?:du |de )?b[ée]ton|r[ée]novation (?:du )?b[ée]ton|betonrot)\b/i },
  restauratie: { cpv: ["45454100", "45453000"], words: /\b(restauratie\w*|restauration\w*|monument\w*|erfgoed|patrimoine class[ée])\b/i },
} as const;
export type Category = keyof typeof CATEGORIES;

const NUTS: [string, string][] = [["BE1", "Brussel"], ["BE21", "Antwerpen"], ["BE22", "Limburg"], ["BE23", "Oost-Vlaanderen"], ["BE24", "Vlaams-Brabant"], ["BE25", "West-Vlaanderen"],
  ["BE31", "Waals-Brabant"], ["BE32", "Henegouwen"], ["BE33", "Luik"], ["BE34", "Luxemburg"], ["BE35", "Namen"]];
export const regionOf = (codes: string[]) => [...new Set(codes.map(c => NUTS.find(([p]) => c.startsWith(p))?.[1]).filter(Boolean))].join(", ") || "België (niet nader bepaald)";

export type Notice = { source: "ted" | "e-procurement"; sourceId: string; title: string; buyer: string; deadline: string | null; places: string[]; cpv: string[]; url: string; publishedAt: string };
type Translations = Record<string, string | string[]>;
const text = (t: Translations | undefined) => { const v = t && (t.nld || t.fra || t.eng || t.deu || Object.values(t)[0]); return (Array.isArray(v) ? v[0] : v || "").trim(); };

/** One TED search result as a notice. The title drops TED's "België – <CPV-label> –" prefix. */
export function fromTed(n: Record<string, unknown>): Notice {
  const id = String(n["publication-number"]);
  return { source: "ted", sourceId: id, title: text(n["notice-title"] as Translations).replace(/^(?:België|Belgique|Belgium)\s+–\s+[^–]+–\s+/, "").slice(0, 400),
    buyer: text(n["buyer-name"] as Translations).slice(0, 200), deadline: ((n["deadline-receipt-tender-date-lot"] as string[] | undefined) || [])[0]?.slice(0, 10) || null,
    places: [...new Set((n["place-of-performance"] as string[] | undefined) || [])], cpv: [...new Set((n["classification-cpv"] as string[] | undefined) || [])],
    url: "https://ted.europa.eu/nl/notice/-/detail/" + id, publishedAt: String(n["publication-date"] || "").slice(0, 10) };
}

/** Categories and a readable match reason; no category means not relevant for now. */
export function classify(n: Pick<Notice, "title" | "cpv">) {
  const hits: { category: Category; why: string }[] = [];
  for (const [category, rule] of Object.entries(CATEGORIES) as [Category, typeof CATEGORIES[Category]][]) {
    const code = n.cpv.find(c => (rule.cpv as readonly string[]).includes(c));
    const word = n.title.match(rule.words)?.[0];
    if (code || word) hits.push({ category, why: [code && "CPV " + code, word && "'" + word + "' in de titel"].filter(Boolean).join(" en ") });
  }
  return { categories: hits.map(h => h.category), reason: hits.map(h => h.category + ": " + h.why).join("; ") };
}

/** Same buyer and same title is the same assignment, whichever publication or source it came from. */
export function dedupKey(n: Pick<Notice, "buyer" | "title">) {
  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  return "aanb-" + createHash("sha256").update(norm(n.buyer) + "|" + norm(n.title)).digest("hex").slice(0, 16);
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS tenders(
 id text PRIMARY KEY, title text NOT NULL, buyer text NOT NULL, region text NOT NULL, deadline date, categories jsonb NOT NULL,
 match_reason text NOT NULL, status text NOT NULL DEFAULT 'nieuw' CHECK(status IN ('nieuw','bewaard','afgewezen','toegewezen')),
 status_reason text NOT NULL DEFAULT '', assigned_company text, assigned_by text, test_data boolean NOT NULL DEFAULT false,
 first_seen timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS tender_publications(
 source text NOT NULL, source_id text NOT NULL, tender_id text NOT NULL REFERENCES tenders(id), url text NOT NULL,
 published_at text NOT NULL, deadline date, seen_at timestamptz NOT NULL DEFAULT now(), verified_at timestamptz, PRIMARY KEY(source, source_id));
CREATE TABLE IF NOT EXISTS tender_actions(id bigserial PRIMARY KEY, tender_id text NOT NULL, actor text NOT NULL, action text NOT NULL, detail text NOT NULL, at timestamptz NOT NULL DEFAULT now());`;
export async function ensureTenders() { await query("SELECT 1"); await (await database()).exec(SCHEMA); }

/** Stores relevant notices. A repeated publication is linked to the existing tender; the latest deadline wins. */
export async function storeNotices(notices: Notice[], options: { testData?: boolean } = {}) {
  await ensureTenders();
  const counts = { publicaties: notices.length, relevant: 0, nieuw: 0, dubbel: 0, al_bekend: 0, niet_relevant: 0 };
  for (const n of notices) {
    const c = classify(n);
    if (!c.categories.length) { counts.niet_relevant++; continue; }
    counts.relevant++;
    const id = dedupKey(n);
    await (await database()).transaction(async tx => {
      if ((await tx.query("SELECT 1 FROM tender_publications WHERE source=$1 AND source_id=$2", [n.source, n.sourceId])).rows.length) { counts.al_bekend++; return; }
      const created = (await tx.query("INSERT INTO tenders(id,title,buyer,region,deadline,categories,match_reason,test_data) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7,$8) ON CONFLICT(id) DO NOTHING RETURNING id",
        [id, n.title, n.buyer, regionOf(n.places), n.deadline, JSON.stringify(c.categories), c.reason, Boolean(options.testData)])).rows.length;
      if (created) counts.nieuw++; else {
        counts.dubbel++;
        await tx.query("UPDATE tenders SET deadline=GREATEST(deadline,$2::date),updated_at=now() WHERE id=$1", [id, n.deadline]);
      }
      await tx.query("INSERT INTO tender_publications(source,source_id,tender_id,url,published_at,deadline) VALUES($1,$2,$3,$4,$5,$6)", [n.source, n.sourceId, id, n.url, n.publishedAt, n.deadline]);
    });
  }
  return counts;
}

/** Owner only: save, reject with a reason, or hand to a company. A viewer reads. Every action is logged. */
export async function decideTender(id: string, user: { id: string; role: string }, input: { action: "bewaren" | "afwijzen" | "toewijzen"; reason?: string; companyId?: string }) {
  if (user.role !== "owner") throw Object.assign(new Error("Alleen de eigenaar mag een aanbesteding bewaren, afwijzen of toewijzen."), { status: 403 });
  if (input.action === "afwijzen" && !input.reason?.trim()) throw Object.assign(new Error("Geef een reden bij afwijzen."), { status: 400 });
  if (input.action === "toewijzen" && !(await query("SELECT id FROM companies WHERE id=$1", [input.companyId || ""])).length) throw Object.assign(new Error("Onbekende onderneming."), { status: 400 });
  const status = { bewaren: "bewaard", afwijzen: "afgewezen", toewijzen: "toegewezen" }[input.action];
  const changed = await query("UPDATE tenders SET status=$2,status_reason=$3,assigned_company=$4,assigned_by=$5,updated_at=now() WHERE id=$1 RETURNING id",
    [id, status, (input.reason || "").slice(0, 500), input.action === "toewijzen" ? input.companyId : null, user.id]);
  if (!changed.length) throw Object.assign(new Error("Aanbesteding niet gevonden."), { status: 404 });
  await query("INSERT INTO tender_actions(tender_id,actor,action,detail) VALUES($1,$2,$3,$4)", [id, user.id, input.action, input.companyId || input.reason || ""]);
  return { id, status };
}

export async function listTenders(options: { includeRejected?: boolean; testData?: boolean } = {}) {
  await ensureTenders();
  return query<{ id: string; title: string; buyer: string; region: string; deadline: string | null; categories: Category[]; match_reason: string; status: string; status_reason: string; assigned_company: string | null; publications: { source: string; source_id: string; url: string; verified_at: string | null }[] }>(
    `SELECT t.id,t.title,t.buyer,t.region,t.deadline::text,t.categories,t.match_reason,t.status,t.status_reason,t.assigned_company,
      (SELECT jsonb_agg(jsonb_build_object('source',p.source,'source_id',p.source_id,'url',p.url,'verified_at',p.verified_at) ORDER BY p.published_at) FROM tender_publications p WHERE p.tender_id=t.id) publications
     FROM tenders t WHERE t.test_data=$2 AND ($1 OR t.status<>'afgewezen') ORDER BY t.deadline NULLS LAST, t.title`, [Boolean(options.includeRejected), Boolean(options.testData)]);
}

const TED_QUERY = "buyer-country=BEL AND classification-cpv IN (" + [...new Set(Object.values(CATEGORIES).flatMap(c => c.cpv))].join(" ") + ")";
const TED_FIELDS = ["publication-number", "notice-title", "buyer-name", "deadline-receipt-tender-date-lot", "classification-cpv", "place-of-performance", "publication-date"];
/** One read-only search at TED for Belgian notices since a date (YYYYMMDD). */
export async function searchTed(since: string, request: typeof fetch = fetch) {
  const response = await request("https://api.ted.europa.eu/v3/notices/search", { method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(20000),
    headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query: TED_QUERY + " AND publication-date>=" + since.replace(/\D/g, ""), fields: TED_FIELDS, limit: 100 }) });
  if (!response.ok) throw new Error("TED niet bereikbaar (" + response.status + ").");
  return ((await response.json()) as { notices?: Record<string, unknown>[] }).notices?.map(fromTed) || [];
}

/** Sample check at the primary publication: the stored buyer and title must match what TED returns now. */
export async function verifyAtSource(sourceId: string, request: typeof fetch = fetch) {
  const response = await request("https://api.ted.europa.eu/v3/notices/search", { method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(20000),
    headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query: "publication-number=" + sourceId, fields: TED_FIELDS, limit: 1 }) });
  if (!response.ok) return { ok: false, reason: "TED niet bereikbaar (" + response.status + ")" };
  const found = ((await response.json()) as { notices?: Record<string, unknown>[] }).notices?.[0];
  const stored = (await query<{ tender_id: string; title: string; buyer: string }>("SELECT p.tender_id,t.title,t.buyer FROM tender_publications p JOIN tenders t ON t.id=p.tender_id WHERE p.source='ted' AND p.source_id=$1", [sourceId]))[0];
  if (!found || !stored) return { ok: false, reason: !found ? "niet gevonden bij TED" : "niet in de radar" };
  const live = fromTed(found), ok = dedupKey(live) === stored.tender_id;
  if (ok) await query("UPDATE tender_publications SET verified_at=now() WHERE source='ted' AND source_id=$1", [sourceId]);
  return { ok, reason: ok ? "opdrachtgever en titel komen overeen met TED" : "afwijking tussen radar en TED" };
}
