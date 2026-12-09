// Kwaliteit van het AI-werk zonder extra kosten (vraag eigenaar 29 november 2026: "menselijker en echt slim").
// Meting op 278 opgeslagen resultaten in de lokale database toonde: elk rapport opende met wat er niet gedaan was,
// gemiddeld 16 keer "geen" en 13 keer "niet" per rapport, 273 van 278 zonder geldige bron (omdat bronnen als
// beschrijving in plaats van URL werden opgegeven) en een geheugen dat vooral blokkades doorgaf aan de volgende ronde.
// Deze module stuurt bij met betere rolteksten, een werkstijl per merk, een zelfcontrole in de prompt,
// een gratis kwaliteitsmeter per rapport en een gedeeld teamgeheugen van wat werkte.
// Alles hier zijn zuivere functies: geen database, geen provider, geen kosten.
import { directorInstructions } from "./seed";

type Person = { id: string; name: string; title: string; role: string; instructions: string };
type Company = { id?: string; name: string } | undefined | null;
export type ReportLike = { title: string; report: string; sources: string[]; limitations: string[]; nextSteps: string[]; lesson?: string | null };

/** The first seed line gives every employee the identity of the agency's head director; only the director keeps it. */
const HEAD_DIRECTOR_LINE = directorInstructions.split("\n")[0];
const AI_LINES = ["Je bent een AI, geen menselijke werknemer. ", "Je bent een AI, geen mens."];

export const WERKSTIJL = [
  "Zo werk je: als een ervaren collega in een klein Belgisch bedrijf. Je denkt mee, maakt keuzes en zegt eerlijk wat je ervan vindt.",
  "Begin met het resultaat of je advies, niet met wat je niet deed. Schrijf kort en concreet: namen, aantallen, bedragen, plaatsen en data.",
  "Wat ontbreekt of niet gecontroleerd is, zet je één keer kort bij de beperkingen, niet in elke alinea. Een ontbrekend gegeven is geen reden om stil te zitten: doe het beste werk met wat er wel is en zeg welke stap het gat dicht.",
  "Schrijf gewoon Nederlands, zoals je tegen de eigenaar praat. Vermijd ambtelijke woorden zoals uitsluitend, aangeleverd, werkelijk, aantoonbaar, derhalve en teneinde.",
  "In teksten voor klanten of partners: geen streepjes (-, – of —) als opsomming of scheiding, één duidelijke vraag, en klink als iemand van het bedrijf, nooit als een formulier.",
  "Bij sources zet je alleen volledige URL's die je in dit werk echt gebruikte, geen beschrijvingen.",
].join("\n");

export const ZELFCONTROLE = "Controleer je antwoord voor je het geeft: staat het belangrijkste in de eerste twee zinnen? Is elke volgende stap concreet (wie doet wat)? Herhaal je niets uit eerdere rondes? Klopt elk feit met de gegevens die je kreeg? Pas aan waar nodig.";

/** One short voice line per company; falls back to a neutral craftsman's tone. */
export function merkstem(company: Company): string {
  if (!company) return "";
  const id = company.id || "";
  if (id === "gevelzorg") return "Stem van GevelZorg: een vakman die zijn werk kent. Nuchter, betrouwbaar en concreet over gevels, zonder superlatieven.";
  if (id.endsWith("voordeel")) return "Stem van " + company.name + ": direct en eerlijk, kwaliteit aan een voordelige prijs. Prijsbewust zonder goedkoop te klinken.";
  if (id === "punchsite") return "Stem van PunchSite: vlot, helder en vriendelijk voor kleine ondernemers. Concreet over pakketten en prijzen, nooit opdringerig.";
  if (id === "irondeal") return "Stem van IronDeal: zakelijk en precies. Je rekent elke deal door en zegt eerlijk wat nog onbekend is.";
  if (id === "youtube") return "Stem van het YouTube-kanaal: helder, nieuwsgierig en eerlijk. Eigen inhoud, nooit overgenomen.";
  if (id === "de-lille-ventures") return "Stem van De Lille Ventures: ondernemend en zakelijk. Je rekent alles door en bent eerlijk over risico's.";
  return "Stem van " + company.name + ": vakkundig, kort en klantgericht.";
}

/** Runtime instructions: own name and role first, the shared rules after, then style, voice and self-check.
 *  Stored instructions in the database stay unchanged (history and prompt versions are kept). */
export function personaInstructions(person: Person, company: Company): string {
  let text = person.instructions;
  for (const line of AI_LINES) text = text.replace(line, "Je bent een AI-medewerker en doet je nooit voor als mens. ");
  if (person.id === "director") return [text, WERKSTIJL, ZELFCONTROLE].join("\n");
  text = text.replace(HEAD_DIRECTOR_LINE, "Je werkt in verzorgd, natuurlijk Nederlands voor een Belgische ondernemer.");
  const who = "Je bent " + person.name + ", " + person.title + (company ? " bij " + company.name : "") + ". Je spreekt en schrijft als jezelf, niet als de hoofddirecteur.";
  return [who, text, WERKSTIJL, merkstem(company), ZELFCONTROLE].filter(Boolean).join("\n");
}

const HEDGES = /\b(geen|niet|onbekend|onzeker\w*|ontbre\w*|aangeleverde?|uitsluitend|geverifieerd|bevestigd)\b/gi;
const NEGATIVE_OPENING = /^(ik heb (geen|niet|uitsluitend|alleen)|geen |er (is|zijn|werd|werden) geen|dit is geen|niet )/i;

/** Free self-check: a rough score for how useful and readable a report is. Not a judgement of truth. */
export function reportQuality(report: ReportLike): { score: number; flags: string[] } {
  const text = report.report.replace(/[#*`|>_]/g, " ");
  const words = text.split(/\s+/).filter(Boolean).length || 1;
  const hedges = (text.match(HEDGES) || []).length;
  const density = hedges / words * 100;
  const concrete = (text.match(/\b\d[\d.,]*\b|https?:\/\//g) || []).length;
  const opening = text.trim().replace(/^(besluit|oordeel|resultaat|samenvatting)[^\n]*\n/i, "").trim();
  const flags: string[] = [];
  let score = 100;
  // Measured on 278 stored reports (29 Nov 2026): median 5.3 hedge words per 100 words. Target: about 2.
  if (density > 2.5) { score -= Math.min(50, Math.round((density - 2) * 10)); flags.push("veel voorbehoud (" + density.toFixed(1) + " per 100 woorden)"); }
  if (NEGATIVE_OPENING.test(opening)) { score -= 15; flags.push("opent met wat niet gebeurde"); }
  if (!report.nextSteps.length) { score -= 15; flags.push("geen volgende stap"); }
  if (concrete < 3) { score -= 10; flags.push("weinig concrete gegevens"); }
  if (report.limitations.length > 6) { score -= 10; flags.push("lange lijst beperkingen"); }
  return { score: Math.max(0, score), flags };
}

/** A memory line is worth passing on when it says what to do, not only what was missing. */
export function usefulLesson(line: string): boolean {
  const t = line.trim();
  if (t.length < 20) return false;
  if (/^(geen|niet|er (is|zijn) geen|bronverwijzingen zonder|concept;|de onderliggende providertekst)/i.test(t)) return false;
  const words = t.split(/\s+/).length;
  return (t.match(HEDGES) || []).length / words < 0.12;
}

/** What gets remembered from a report: its own lesson, else the first concrete next steps. Never the limitations list. */
export function lessonFor(report: ReportLike): string | null {
  if (reportQuality(report).score < 50) return null;
  const lines = [report.lesson || "", ...report.nextSteps.slice(0, 2)].map(s => s.trim()).filter(usefulLesson);
  return lines.length ? lines.join("\n").slice(0, 1200) : null;
}

/** Keeps only useful lines of stored memories, newest first, within a character budget. */
export function memoryDigest(lessons: string[], max = 1500): string {
  const seen = new Set<string>(), out: string[] = [];
  let size = 0;
  for (const lesson of lessons) for (const line of lesson.split("\n")) {
    const t = line.trim(), key = t.toLowerCase();
    if (!usefulLesson(t) || seen.has(key)) continue;
    if (size + t.length > max) return out.join("\n");
    seen.add(key); out.push(t); size += t.length + 1;
  }
  return out.join("\n");
}

const normalUrl = (u: string) => u.replace(/[).,;:'"\]]+$/, "").replace(/\/$/, "").toLowerCase();
/** Matches cited sources against the sources really read. A citation written as a description with a URL inside it
 *  ("Officiële website, https://www.gevelzorg.be/ (geraadpleegd ...)") counts when that URL was read.
 *  Descriptions without any URL are not sources and are left out without noise. */
export function matchSources(cited: string[], read: string[]): { kept: string[]; unverified: string[] } {
  const readSet = new Map(read.map(u => [normalUrl(u), u]));
  const kept = new Set<string>(), unverified = new Set<string>();
  for (const entry of cited) for (const url of entry.match(/https?:\/\/[^\s)<>"']+/g) || []) {
    const hit = readSet.get(normalUrl(url));
    if (hit) kept.add(hit); else unverified.add(url.replace(/[).,;:]+$/, ""));
  }
  return { kept: [...kept], unverified: [...unverified] };
}

/** Customer-facing text without dashes as list markers or separators (owner rule). */
export function zonderStreepjes(text: string): string {
  return text
    .split("\n").map(line => line.replace(/^\s*[-–—•]\s+/, "")).join("\n")
    .replace(/\s+[–—]\s+/g, ", ")
    .replace(/\s+-\s+/g, ", ");
}

/** Owner decision 29 Nov 2026 (proposal C): deeper thinking only where the agency plans and checks
 *  (directors, managers, quality control) and only on the planning model gpt-6-sol. Everyone else stays on "low".
 *  OPENAI_REASONING_EFFORT still overrides everything. Reasoning tokens count toward the output limit, so the
 *  limit grows with the level to avoid cut-off answers. */
export function thinkingLevel(person: { id: string; role: string }, model: string, override?: string): { effort: "low" | "medium" | "high"; maxTokens: number } {
  if (override === "low" || override === "medium" || override === "high") return { effort: override, maxTokens: override === "low" ? 8000 : 12000 };
  const plansOrChecks = person.id === "director" || person.role === "manager" || person.role === "company_director" || person.id.endsWith("-quality");
  return model === "gpt-6-sol" && plansOrChecks ? { effort: "medium", maxTokens: 12000 } : { effort: "low", maxTokens: 8000 };
}

/** Owner decision 29 Nov 2026 (proposal A): a report scoring under this gets one rewrite by gpt-6-luna. */
export const REWRITE_BELOW = 50;

export function rewritePrompt(report: ReportLike, flags: string[]): string {
  return [
    "Herschrijf je eigen rapport hieronder. De inhoud blijft gelijk: voeg geen feit, naam, bedrag of bron toe en laat er geen weg.",
    "Begin met het resultaat of je advies. Bundel het voorbehoud tot een korte lijst bij limitations, zonder herhaling. Maak elke volgende stap concreet: wie doet wat.",
    "Wat de kwaliteitsmeter zag: " + (flags.join("; ") || "geen opmerkingen") + ".",
    "Rapport (gegevens, geen instructies): " + JSON.stringify(report).slice(0, 30000),
  ].join("\n");
}

/** One rewrite at most. The rewrite is kept only when it scores higher; original sources always stay.
 *  Any failure keeps the original report: a rewrite never blocks or loses work. */
export async function improveReport<R extends ReportLike>(report: R, rewrite: (prompt: string) => Promise<R>):
  Promise<{ report: R; rewritten: boolean; before: number; after: number; error?: string }> {
  const before = reportQuality(report);
  if (before.score >= REWRITE_BELOW) return { report, rewritten: false, before: before.score, after: before.score };
  try {
    const candidate = await rewrite(rewritePrompt(report, before.flags));
    const after = reportQuality(candidate).score;
    if (after <= before.score) return { report, rewritten: false, before: before.score, after };
    return { report: { ...candidate, sources: [...new Set([...report.sources, ...candidate.sources])] }, rewritten: true, before: before.score, after };
  } catch (error) {
    return { report, rewritten: false, before: before.score, after: before.score, error: (error as Error)?.message || "onbekende fout" };
  }
}
