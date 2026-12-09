// Functions per company (owner 29 Nov 2026: "stem de AI-medewerkers binnen elke onderneming functioneel op elkaar af:
// geen overtollige opdrachten, maar ook geen enkele opdracht te weinig").
// Three things, all without extra AI requests:
//  1. a function map per team: which function is needed, which one employee does it, in which step, and to whom the
//     result goes. auditTeam() finds gaps (a function without an active person) and doubles (two people, one function);
//  2. who takes part in manager rounds: helpers and the PunchSite sector builders keep their fixed job (mail triage,
//     address check, paid orders) but get no round work, so a manager cannot hand them a duplicate of a colleague's job;
//  3. an input fingerprint per manager round: an automatic round starts only when the team's input changed since the
//     last round (new leads, mail, goals, measurements or finished work), with one refresh per week at most.
import { createHash } from "node:crypto";
import { query, one } from "./db";
import { VENTURES_COMPANY, PUNCHSITE_COMPANY, IRONDEAL_COMPANY, YOUTUBE_COMPANY, SHARED_COMPANY, isVenturesFamily } from "./ventures-company";

export type Step = "vinden" | "uitzoeken" | "controleren" | "schrijven" | "beslissen";
export type Func = { functie: string; agent: string; step: Step; geeftDoorAan: string; levert: string };
export type TeamMap = { company: string; team: string; manager: string; functions: Func[] };

/** Rank per step. Checking and writing share a rank: IronDeal checks the supplier before the deal is written,
 *  YouTube checks the script after it is written. Finding comes first and the manager always decides last. */
const STEP_RANK: Record<Step, number> = { vinden: 0, uitzoeken: 1, controleren: 2, schrijven: 2, beslissen: 3 };

/** B2B chain of a brand (full or lean); same ids as brands.ts. */
function brandB2B(id: string, name: string, lean: boolean): TeamMap {
  const s = id + "-b2b";
  return { company: id, team: name + " B2B", manager: s + "-manager", functions: [
    { functie: "Opspoorder", agent: s + "-prospector", step: "vinden", geeftDoorAan: lean ? s + "-closer" : s + "-research", levert: "bedrijven met eigen website, regio, rechtsvorm en algemeen adres" },
    ...(lean ? [] : [{ functie: "Benaderingsonderzoeker", agent: s + "-research", step: "uitzoeken" as Step, geeftDoorAan: s + "-closer", levert: "per bedrijf de passende dienst en één haakje" }]),
    { functie: "Closer", agent: s + "-closer", step: "schrijven", geeftDoorAan: s + "-manager", levert: "persoonlijke mailconcepten met één vraag" },
    { functie: "B2B-manager", agent: s + "-manager", step: "beslissen", geeftDoorAan: "eigenaar", levert: "goedkeuring of bijsturing en de volgende actie per persoon" },
  ] };
}
function brandMarketing(id: string, name: string, lean: boolean): TeamMap {
  const m = id + "-marketing";
  return { company: id, team: name + " marketing", manager: m + "-manager", functions: lean ? [
    { functie: "Marketeer", agent: m + "-google-ads", step: "uitzoeken", geeftDoorAan: m + "-manager", levert: "zoekcampagnevoorstel, posts en één websiteverbetering" },
    { functie: "Marketingmanager", agent: m + "-manager", step: "beslissen", geeftDoorAan: "eigenaar", levert: "drie acties per week" },
  ] : [
    { functie: "Website-analist", agent: m + "-website", step: "vinden", geeftDoorAan: m + "-google-ads", levert: "bezoekers, zoekvragen en pagina's die bezoekers verliezen" },
    { functie: "Google Ads-analist", agent: m + "-google-ads", step: "uitzoeken", geeftDoorAan: m + "-social", levert: "zoekwoorden, uitsluitingen en drie wijzigingen" },
    { functie: "Social media", agent: m + "-social", step: "schrijven", geeftDoorAan: m + "-manager", levert: "weekplanning met kant-en-klare posts" },
    { functie: "Marketingmanager", agent: m + "-manager", step: "beslissen", geeftDoorAan: "eigenaar", levert: "drie acties per week" },
  ] };
}

/** The intended functions of every company. Brands are added by the caller from brands.ts (no import cycle). */
export const CORE_TEAMS: TeamMap[] = [
  { company: "gevelzorg", team: "GevelZorg marketing", manager: "marketing-manager", functions: [
    { functie: "Website-analist", agent: "marketing-analyst", step: "vinden", geeftDoorAan: "marketing-google-ads", levert: "bezoekers, bronnen en aanvragen op gevelzorg.be" },
    { functie: "Google Ads-analist", agent: "marketing-google-ads", step: "uitzoeken", geeftDoorAan: "marketing-meta-ads", levert: "verspilling, uitsluitingen en hoogstens drie wijzigingen" },
    { functie: "Social media", agent: "marketing-meta-ads", step: "schrijven", geeftDoorAan: "marketing-manager", levert: "publicatieplanning met kant-en-klare posts" },
    { functie: "Marketingmanager", agent: "marketing-manager", step: "beslissen", geeftDoorAan: "eigenaar", levert: "drie acties en de volgende actie per persoon" },
  ] },
  { company: "gevelzorg", team: "GevelZorg B2B", manager: "b2b-manager", functions: [
    { functie: "Opspoorder", agent: "b2b-prospector", step: "vinden", geeftDoorAan: "b2b-company-research", levert: "bouw- en vastgoedbedrijven per regio uit KBO en web" },
    { functie: "Benaderingsonderzoeker", agent: "b2b-company-research", step: "uitzoeken", geeftDoorAan: "b2b-sales-writer", levert: "invalshoek, dienst en haakje per bedrijf" },
    { functie: "Closer", agent: "b2b-sales-writer", step: "schrijven", geeftDoorAan: "b2b-manager", levert: "persoonlijke eerste mails en één opvolging" },
    { functie: "B2B-manager", agent: "b2b-manager", step: "beslissen", geeftDoorAan: "eigenaar", levert: "goedkeuring of bijsturing en de volgende actie per persoon" },
  ] },
  { company: PUNCHSITE_COMPANY, team: "PunchSite", manager: "ventures-online-manager", functions: [
    // Owner 30 Nov 2026: the full chain lives in punchsite-team.ts; this is the weekly round of the team.
    { functie: "Postvak, intake en klantcontact", agent: "ventures-online-sales", step: "vinden", geeftDoorAan: "ventures-online-be-prospector", levert: "wat klanten bestellen, vragen en laten aanpassen, zodat de klantenzoekers gelijkaardige zaken zoeken" },
    { functie: "Klantenzoeker België", agent: "ventures-online-be-prospector", step: "vinden", geeftDoorAan: "ventures-online-nl-prospector", levert: "Belgische rechtspersonen met een oude of geen site, met bron en algemeen adres" },
    { functie: "Klantenzoeker Nederland", agent: "ventures-online-nl-prospector", step: "vinden", geeftDoorAan: "ventures-online-google-ads", levert: "Nederlandse BV's en NV's met een oude of geen site, met bron" },
    { functie: "Google Ads, Bedrijfsprofiel en SEO", agent: "ventures-online-google-ads", step: "uitzoeken", geeftDoorAan: "ventures-online-executor", levert: "zoekwoorden en Ads-voorstel per land, SEO-pagina per sector" },
    { functie: "Copywriter voorstellen en opleveringen", agent: "ventures-online-executor", step: "schrijven", geeftDoorAan: "ventures-online-social", levert: "voorstellen, teksten en testversies" },
    { functie: "Sociale media", agent: "ventures-online-social", step: "schrijven", geeftDoorAan: "ventures-online-fb-ads", levert: "7-dagenplanning per kanaal en hoogstens één advertentievoorstel" },
    // Owner 30 Nov 2026: one AI for Facebook ads, one for Instagram ads, one that measures the website.
    { functie: "Facebook-advertenties", agent: "ventures-online-fb-ads", step: "schrijven", geeftDoorAan: "ventures-online-ig-ads", levert: "advertentievoorstellen en de cijfers per advertentie, als concept voor Brecht" },
    { functie: "Instagram-advertenties en Reels", agent: "ventures-online-ig-ads", step: "schrijven", geeftDoorAan: "ventures-online-analytics", levert: "Reels- en advertentievoorstellen, afgestemd met Noor" },
    { functie: "Websiteanalist punchsite.be", agent: "ventures-online-analytics", step: "controleren", geeftDoorAan: "ventures-online-manager", levert: "bezoekers, afhakers in de bestelschermen, conversie en 3 verbeteringen met cijfers, of 'Koppeling nodig'" },
    { functie: "Bedrijfsleider PunchSite", agent: "ventures-online-manager", step: "beslissen", geeftDoorAan: "eigenaar", levert: "besluiten en de volgende actie per persoon" },
  ] },
  { company: IRONDEAL_COMPANY, team: "IronDeal", manager: "ventures-trading-manager", functions: [
    { functie: "Aanbodscanner en dealrekenaar", agent: "ventures-trading-executor", step: "vinden", geeftDoorAan: "ventures-trading-supplier-check", levert: "vraag, aanbod, bronnen, kostprijs en marge per kans" },
    { functie: "Leverancierscontroleur", agent: "ventures-trading-supplier-check", step: "controleren", geeftDoorAan: "ventures-trading-deals", levert: "geslaagd, onvolledig of afgewezen, met reden" },
    { functie: "Klanten en deals", agent: "ventures-trading-deals", step: "schrijven", geeftDoorAan: "ventures-trading-manager", levert: "dossier en dealvoorstel als concept" },
    { functie: "Bedrijfsleider IronDeal", agent: "ventures-trading-manager", step: "beslissen", geeftDoorAan: "eigenaar", levert: "besluiten en de volgende actie per persoon" },
  ] },
  // Owner 9 Dec 2026: scout, stream watcher and publisher are visible (server code, fixed job, see youtube/team.ts).
  { company: YOUTUBE_COMPANY, team: "YouTube", manager: "ventures-media-manager", functions: [
    { functie: "Campagnescout", agent: "youtube-campagnescout", step: "vinden", geeftDoorAan: "youtube-streamwatcher", levert: "betaalde clipcampagnes als kandidaat, met tarief en brief" },
    { functie: "Streamwatcher", agent: "youtube-streamwatcher", step: "vinden", geeftDoorAan: "youtube-clipper", levert: "gemeten momenten met score en tijdstip" },
    { functie: "Clipper betaalde campagnes", agent: "youtube-clipper", step: "schrijven", geeftDoorAan: "ventures-media-executor", levert: "verticale campagneclips met hook, ondertitels en vermelding" },
    { functie: "Videomaker", agent: "ventures-media-executor", step: "schrijven", geeftDoorAan: "ventures-controller", levert: "verhaalreeksen, kindervideo's en clips als MP4 met ondertitels" },
    { functie: "Controleur", agent: "ventures-controller", step: "controleren", geeftDoorAan: "youtube-publisher", levert: "go, no-go of eerst nodig (auteursrecht, platformregels)" },
    { functie: "Publisher", agent: "youtube-publisher", step: "controleren", geeftDoorAan: "ventures-media-manager", levert: "posts op YouTube, TikTok, Instagram en Facebook, of 'koppeling nodig'" },
    { functie: "Bedrijfsleider YouTube", agent: "ventures-media-manager", step: "beslissen", geeftDoorAan: "eigenaar", levert: "besluiten en de volgende actie per persoon" },
  ] },
  // Shared service since 30 Nov 2026: finds tenders for every company of the agency (sidebar item Aanbestedingsradar).
  { company: SHARED_COMPANY, team: "Aanbestedingsradar", manager: "ventures-sales-manager", functions: [
    { functie: "Aanbestedingsanalist", agent: "ventures-sales-executor", step: "vinden", geeftDoorAan: "ventures-controller", levert: "radar van de week met bronlinks" },
    { functie: "Controleur", agent: "ventures-controller", step: "controleren", geeftDoorAan: "ventures-sales-manager", levert: "go, no-go of eerst nodig" },
    { functie: "Manager aanbestedingsradar", agent: "ventures-sales-manager", step: "beslissen", geeftDoorAan: "eigenaar", levert: "besluiten en de volgende actie per persoon" },
  ] },
];

export function brandTeams(brands: { id: string; name: string; lean?: boolean }[]): TeamMap[] {
  return brands.flatMap(b => [brandMarketing(b.id, b.name, !!b.lean), brandB2B(b.id, b.name, !!b.lean)]);
}

/** Helpers and builders: fixed job elsewhere, never round work (no duplicate of a colleague's function). */
// The PunchSite sector researcher has a fixed job every 3 weeks (punchsite-team.ts), no round work.
const NO_ROUND_WORK = [/^b2b-(contact-research|qualification|communications|follow-up)$/, /^ventures-online-build-/, /^ventures-online-research$/, /^youtube-(campagnescout|streamwatcher|clipper|publisher)$/];
export const inRounds = (agentId: string) => !NO_ROUND_WORK.some(p => p.test(agentId));

export type Person = { id: string; role: string; department_id: string | null };
export type Audit = { team: string; gaps: string[]; paused: string[]; doubles: string[]; orderErrors: string[]; brokenHandoffs: string[]; chain: Func[] };

/** The chain as it runs today: functions the owner paused (role reserve) drop out and their work passes straight on. */
export function effectiveChain(map: TeamMap, people: Person[]): Func[] {
  const active = new Set(people.filter(p => p.role !== "reserve").map(p => p.id));
  const live = map.functions.filter(f => active.has(f.agent));
  return live.map((f, i) => ({ ...f, geeftDoorAan: live[i + 1]?.agent || f.geeftDoorAan }));
}

/** Pure: checks one team map against the people of that company.
 *  gap = a function nobody can do (missing person, or the manager or every worker paused); paused = owner's choice. */
export function auditTeam(map: TeamMap, people: Person[]): Audit {
  const all = new Map(people.map(p => [p.id, p]));
  const active = new Map(people.filter(p => p.role !== "reserve").map(p => [p.id, p]));
  const chain = effectiveChain(map, people);
  const gaps = map.functions.filter(f => !all.has(f.agent)).map(f => f.functie + " (" + f.agent + ")");
  if (all.has(map.manager) && !active.has(map.manager)) gaps.push("manager gepauzeerd (" + map.manager + ")");
  if (!chain.some(f => f.step !== "beslissen")) gaps.push("geen actieve uitvoerder");
  const paused = map.functions.filter(f => all.get(f.agent)?.role === "reserve").map(f => f.functie + " (" + f.agent + ")");
  // A double: an active round member of the team's department that has no function in the map.
  const department = active.get(map.manager)?.department_id;
  const mapped = new Set(map.functions.map(f => f.agent));
  const doubles = [...active.values()].filter(p => p.department_id && p.department_id === department && !mapped.has(p.id) && inRounds(p.id) && p.role === "specialist").map(p => p.id);
  const orderErrors: string[] = [];
  map.functions.forEach((f, i) => { if (i && STEP_RANK[f.step] < STEP_RANK[map.functions[i - 1].step]) orderErrors.push(f.functie + " staat vóór " + map.functions[i - 1].functie); });
  if (map.functions.at(-1)?.agent !== map.manager) orderErrors.push("de manager sluit niet af");
  const brokenHandoffs = map.functions.filter((f, i) => i < map.functions.length - 1 && f.geeftDoorAan !== map.functions[i + 1].agent).map(f => f.functie + " geeft door aan " + f.geeftDoorAan);
  return { team: map.team, gaps, paused, doubles, orderErrors, brokenHandoffs, chain };
}

// ---- Input fingerprint per manager round ----

export const ROUND_REFRESH_DAYS = 7;
export type RoundMemory = { fingerprint: string; day: string; skippedDay?: string };
export const fingerprintOf = (inputs: unknown) => createHash("sha256").update(JSON.stringify(inputs)).digest("hex");

/** Pure rule: a new round only with new input, or once the last round is a week old. */
export function roundIsNew(previous: RoundMemory | null | undefined, fingerprint: string, day: string): boolean {
  if (!previous) return true;
  if (previous.fingerprint !== fingerprint) return true;
  return (Date.parse(day + "T12:00:00Z") - Date.parse(previous.day + "T12:00:00Z")) / 86_400_000 >= ROUND_REFRESH_DAYS;
}

/** What the team works from: leads, mail, goals, measurements and finished non-round work. Not the round's own report. */
export async function roundInputs(managerId: string) {
  const m = await one<{ company_id: string; department_id: string }>("SELECT company_id,department_id FROM employees WHERE id=$1", [managerId]);
  if (!m) return null;
  const byDepartment = m.company_id === VENTURES_COMPANY || m.company_id === SHARED_COMPANY;
  const [leads, events, cases, goals, snapshots, work] = await Promise.all([
    one("SELECT count(*)::int n,max(updated_at)::text t FROM leads WHERE company_id=$1", [m.company_id]),
    one("SELECT count(*)::int n,max(occurred_at)::text t FROM lead_events WHERE company_id=$1", [m.company_id]),
    one("SELECT count(*)::int n,max(received_at)::text t FROM communication_cases WHERE company_id=$1 AND ($2 OR department_id=$3)", [m.company_id, !byDepartment, m.department_id]),
    query("SELECT id,status,updated_at::text t FROM manager_goals WHERE manager_id=$1 ORDER BY id", [managerId]),
    isVenturesFamily(m.company_id) ? Promise.resolve(null) : one("SELECT max(checked_at)::text t FROM provider_snapshots"),
    one("SELECT count(*)::int n,max(updated_at)::text t FROM assignments WHERE department_id=$1 AND status='completed' AND COALESCE(work_kind,'')<>'office_initiative'", [m.department_id]),
  ]);
  return { leads, events, cases, goals, snapshots, work };
}

/** Decides whether today's automatic round may start, and remembers the inputs it starts from. */
export async function claimRoundInputs(managerId: string, day: string): Promise<{ start: boolean; firstSkipToday: boolean }> {
  const inputs = await roundInputs(managerId);
  if (!inputs) return { start: true, firstSkipToday: false };
  const fingerprint = fingerprintOf(inputs), key = "round_inputs:" + managerId;
  const previous = (await one<{ value: RoundMemory }>("SELECT value FROM settings WHERE key=$1", [key]))?.value;
  if (roundIsNew(previous, fingerprint, day)) {
    await query("INSERT INTO settings(key,value) VALUES($1,$2::jsonb) ON CONFLICT(key) DO UPDATE SET value=$2::jsonb", [key, JSON.stringify({ fingerprint, day })]);
    return { start: true, firstSkipToday: false };
  }
  if (previous!.skippedDay === day) return { start: false, firstSkipToday: false };
  await query("UPDATE settings SET value=$2::jsonb WHERE key=$1", [key, JSON.stringify({ ...previous, skippedDay: day })]);
  return { start: false, firstSkipToday: true };
}
