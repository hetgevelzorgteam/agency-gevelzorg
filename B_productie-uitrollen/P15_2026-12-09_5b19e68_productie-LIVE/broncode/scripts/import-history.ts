// Usage: tsx --env-file=.env.local scripts/import-history.ts --apply-to-empty [historiebestand]
// Reads the dated recovery copy into the separate LOCAL database (AGENCY_DATA_DIR). Never production.
import { readFile } from "node:fs/promises";
import { closeDatabase } from "../src/lib/db";
import { importHistory, type HistoryManifest } from "../src/lib/recovery-import";

const file = process.argv.slice(2).find(arg => !arg.startsWith("--")) || ".agency-data/migration/operationele-historie.json";
if (!process.argv.includes("--apply-to-empty")) throw new Error("Gebruik: import-history.ts --apply-to-empty [bestand]. Alleen een nieuwe, lege lokale database is toegestaan.");
if (!process.env.AGENCY_DATA_DIR) throw new Error("Stel AGENCY_DATA_DIR in op een afzonderlijke lokale map.");
try {
  const manifest = JSON.parse(await readFile("migration/DATA_MANIFEST.json", "utf8")) as HistoryManifest;
  const status = await importHistory(await readFile(file, "utf8"), manifest, file);
  console.log(JSON.stringify({ imported: true, backupCreatedAt: status.backupCreatedAt, importedAt: status.importedAt, counts: status.counts, adjustments: status.adjustments }, null, 1));
} finally { await closeDatabase(); }
