// Sections within one team, for the overview only (owner 30 Nov 2026: "alle AI staan nu in 1 groep bij elkaar, is het
// niet beter ze in aparte secties te voorzien"). Pure and without imports, so the browser can use it. The work itself
// stays one team under one manager: no extra departments, rounds or managers, so no extra AI cost.
export const SECTION_ORDER = ["Postvak", "Bouwers", "Onderzoek", "Controle", "Marketing", "Verkoop"] as const;

const PUNCHSITE: Record<string, string> = {
  "ventures-online-sales": "Postvak",
  "ventures-online-executor": "Bouwers",
  "ventures-online-research": "Onderzoek",
  "ventures-controller": "Controle",
  "ventures-online-social": "Marketing",
  "ventures-online-google-ads": "Marketing",
  "ventures-online-fb-ads": "Marketing",
  "ventures-online-ig-ads": "Marketing",
  "ventures-online-analytics": "Marketing",
  "ventures-online-be-prospector": "Verkoop",
  "ventures-online-nl-prospector": "Verkoop",
};

/** The section of one employee, or null when the team has no sections. */
export function sectionOf(id: string): string | null {
  if (id.startsWith("ventures-online-build-")) return "Bouwers";
  return PUNCHSITE[id] || null;
}

/** Splits a team into its sections in a fixed order; a team without sections stays one block. */
export function splitSections<T extends { id: string }>(staff: T[]): { label: string | null; staff: T[] }[] {
  const labels = new Set(staff.map(p => sectionOf(p.id)));
  if (labels.size < 2) return [{ label: null, staff }];
  const rank = (l: string | null) => { const i = SECTION_ORDER.indexOf(l as never); return i < 0 ? SECTION_ORDER.length : i; };
  return [...labels].sort((a, b) => rank(a) - rank(b)).map(label => ({ label: label || "Overige", staff: staff.filter(p => sectionOf(p.id) === label) }));
}
