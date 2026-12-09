// Draait de herstelproef van één fictief PunchSite-dossier en schrijft het bewijs (alleen aantallen, hashes en tijden).
// Gebruik: node node_modules/tsx/dist/cli.mjs scripts/punchsite-herstelproef.ts [uitvoer.json]
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { runRestoreProof } from "../src/lib/punchsite-restore-proof";

const out = process.argv[2] || "docs/online-handel/masterprompt/herstelproef-punchsite.json";
const result = await runRestoreProof();
await mkdir(path.dirname(out), { recursive: true });
await writeFile(out, JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify({ identical: result.identical, orphans: result.integrity.orphans, backupMs: result.backupMs, restoreMs: result.restoreMs, missing: result.logicalBackup.missing }, null, 1));
