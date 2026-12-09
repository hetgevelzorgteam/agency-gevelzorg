// Stroom B, punten 4 en 5: proefrondes op een KOPIE van de lokale database van 29 nov (.agency-data/stroom-b/echte-proef).
// Geen verzending, geen AI, geen productie. Uitvoer: alleen aantallen en redenen, geen namen of adressen.
import { readFileSync } from "node:fs";
process.env.AGENCY_DATA_DIR = ".agency-data/stroom-b/echte-proef";
delete process.env.DATABASE_URL; delete process.env.OPENAI_API_KEY;
const { SEARCH_PROFILES, agencyCandidates, runBrandRound, brandCounts } = await import("../../src/lib/brand-prospecting");
const { planImport, planSummary, inventory } = await import("../../src/lib/research-import");
const { query, closeDatabase } = await import("../../src/lib/db");
const candidates = await agencyCandidates();
console.log("Kandidaten uit KBO-register en CRM:", candidates.length, "(per bron:", JSON.stringify(candidates.reduce((a: Record<string, number>, c) => (a[c.source] = (a[c.source] || 0) + 1, a), {})) + ")");
for (const p of SEARCH_PROFILES) await runBrandRound(p.brand, candidates, { source: "KBO-register en CRM (lokale kopie 29 nov)" });
console.log("\n## Punt 4: aantallen per merk"); console.table(await brandCounts(false));
console.log("Bedrijven die bij meer dan één merk passen:", (await query<{ n: number }>("SELECT count(*)::int n FROM (SELECT org_key FROM brand_prospect_queue WHERE decision='qualified' GROUP BY 1 HAVING count(*)>1) x"))[0].n);
const local = await query<any>("SELECT * FROM leads");
const baseline = JSON.parse(readFileSync(".agency-data/migration/operationele-historie.json", "utf8")).tables.leads;
console.log("\n## Punt 5: inventaris lokaal (29 nov)"); console.table(inventory(local));
const plan = planImport(local, baseline);
console.log("## Punt 5: proefplan lokaal 29 nov tegen herstelkopie 16 nov (online zelf niet bereikbaar)"); console.table(planSummary(plan));
console.log("Redenen van conflicten en fouten:"); console.table(plan.filter(p => p.action === "conflict" || p.action === "fout").map(p => ({ actie: p.action, reden: p.reason })));
await closeDatabase();
