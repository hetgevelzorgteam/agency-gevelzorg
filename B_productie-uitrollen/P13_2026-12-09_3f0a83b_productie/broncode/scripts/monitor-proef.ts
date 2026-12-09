// Monitoringproef (masterprompt punt 21, stroom C, 30 nov 2026). NIET geactiveerd: geen planning, geen echte melding.
// Bewijst de voorgestelde regel op gesimuleerde metingen: korte ruis geeft geen melding, aanhoudende uitval precies
// één storingsmelding, herstel precies één herstelmelding. Optioneel één echte, alleen-lezen meting van de publieke status.
// Gebruik: pnpm exec tsx scripts/monitor-proef.ts            (simulatie)
//          pnpm exec tsx scripts/monitor-proef.ts --meet     (simulatie + één GET op /api/status, zonder token)

export type Meting = { ok: boolean; reden?: string };
export type Melding = { soort: "storing" | "herstel"; meting: number; reden?: string };
/** Voorgesteld: alarm na 3 opeenvolgende fouten (3 x 5 min = 15 min), herstel na 2 opeenvolgende goede metingen. */
export const DREMPEL_STORING = 3, DREMPEL_HERSTEL = 2;

export function beoordeel(metingen: Meting[]): Melding[] {
  const meldingen: Melding[] = [];
  let fouten = 0, goed = 0, incidentOpen = false;
  metingen.forEach((m, i) => {
    if (m.ok) { goed++; fouten = 0; } else { fouten++; goed = 0; }
    if (!incidentOpen && fouten >= DREMPEL_STORING) { incidentOpen = true; meldingen.push({ soort: "storing", meting: i, reden: m.reden }); }
    if (incidentOpen && goed >= DREMPEL_HERSTEL) { incidentOpen = false; meldingen.push({ soort: "herstel", meting: i }); }
  });
  return meldingen;
}

const ok: Meting = { ok: true }, uit: Meting = { ok: false, reden: "database niet ok of geen antwoord" };
const scenario = {
  "korte ruis (2 fouten)": [ok, ok, uit, uit, ok, ok, ok],
  "aanhoudende uitval en herstel": [ok, uit, uit, uit, uit, uit, uit, uit, ok, ok, ok],
  "flapperen tijdens storing": [ok, uit, uit, uit, ok, uit, uit, ok, ok, ok],
};
const verwacht: Record<string, string> = {
  "korte ruis (2 fouten)": "",
  "aanhoudende uitval en herstel": "storing,herstel",
  "flapperen tijdens storing": "storing,herstel",
};
let alles = true;
for (const [naam, reeks] of Object.entries(scenario)) {
  const uit = beoordeel(reeks).map(m => m.soort).join(",");
  const goedGekeurd = uit === verwacht[naam];
  alles &&= goedGekeurd;
  console.log(`${goedGekeurd ? "OK  " : "FOUT"} ${naam}: meldingen [${uit || "geen"}]`);
}

if (process.argv.includes("--meet")) {
  const t = Date.now();
  try {
    const r = await fetch("https://agency-de-lille.vercel.app/api/status", { headers: { "user-agent": "agency-monitor-proef" } });
    const body = await r.json().catch(() => ({})) as { database?: string };
    console.log(`Echte meting: HTTP ${r.status}, database ${body.database ?? "onbekend"}, ${Date.now() - t} ms`);
  } catch { console.log(`Echte meting: geen antwoord na ${Date.now() - t} ms`); }
}
if (!alles) process.exitCode = 1;
