// Stroom B, punt 17: echte TED-steekproef van 30 nov in de KOPIE-database; twee publicaties live nagetrokken (alleen lezen).
import { readFileSync } from "node:fs";
process.env.AGENCY_DATA_DIR = ".agency-data/stroom-b/echte-proef";
delete process.env.DATABASE_URL; delete process.env.OPENAI_API_KEY;
const { fromTed, storeNotices, listTenders, verifyAtSource } = await import("../../src/lib/tenders");
const { closeDatabase } = await import("../../src/lib/db");
const sample = JSON.parse(readFileSync(".agency-data/stroom-b/ted-steekproef-2026-11-30.json", "utf8")).notices;
console.log("Opslag:", JSON.stringify(await storeNotices(sample.map(fromTed))));
const list = await listTenders();
console.table(list.map(t => ({ titel: t.title.slice(0, 60), opdrachtgever: t.buyer.slice(0, 30), regio: t.region, deadline: t.deadline, categorie: t.categories.join(","), publicaties: t.publications.map(p => p.source_id).join(" ") })));
for (const id of ["725529-2026", "730901-2026"]) console.log("Steekproef", id, JSON.stringify(await verifyAtSource(id)));
await closeDatabase();
