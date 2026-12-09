// Cutover step "samenvoegen". See docs/HOSTING-PLAN.md §5 and §9. Three modes:
//   controle (default): read-only; checks that the online rows still match the count and shows what would happen.
//   --rehearse --confirm-host=<host>: performs the whole merge in one transaction and then ROLLS BACK (nothing stays).
//   --apply --confirm-host=<host>: the same, but COMMITs. Only after the owner's yes on the counts.
// Usage:
//   tsx scripts/hosting/merge.ts --report=.agency-data/reconcile/vergelijking-<tijd>.json \
//     --from-pglite=.agency-data/claude-lokaal/postgres --to-db=PROD_DATABASE_URL [--rehearse|--apply] --confirm-host=<host>
//     [--neem-instellingen=sleutel1,sleutel2]  (only settings the owner approved by name after the count)
// Rows marked "beoordelen" are never written; with any of them present --apply also needs --zonder-beoordeelde.
import { readFile } from "node:fs/promises";
import { applyMerge, checkMerge } from "./merge-lib";
import { connectionFromEnv, readPglite } from "./sources";
import type { Report } from "./reconcile-lib";

const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, ...v] = a.replace(/^--/, "").split("="); return [k, v.join("=") || "true"]; }));

async function main() {
  if (!args.report || !args["from-pglite"] || !args["to-db"]) throw new Error("Gebruik --report=, --from-pglite= en --to-db= (zie de uitleg bovenaan dit bestand).");
  const report = JSON.parse(await readFile(args.report, "utf8")) as Report;
  // --neem-instellingen=a,b: settings the owner approved by name after the count (HOSTING-PLAN §9, 0:25).
  const ownerSettings = String(args["neem-instellingen"] || "").split(",").map(s => s.trim()).filter(s => s && s !== "true");
  const reviewable = new Set(report.tables.settings?.review.map(r => r.key) || []);
  const unknown = ownerSettings.filter(k => !reviewable.has(k));
  if (unknown.length) throw new Error(`Deze instellingen staan niet op "beoordelen" in de telling: ${unknown.join(", ")}. Er is niets gewijzigd.`);
  const review = Object.values(report.tables).reduce((n, t) => n + t.review.length, 0) - ownerSettings.length;
  const writes = Boolean(args.apply || args.rehearse);
  const { url, host } = connectionFromEnv(args["to-db"]);
  if (writes && args["confirm-host"] !== host) throw new Error(`Bevestig de doeldatabase met --confirm-host=${host}. Er is niets gewijzigd.`);
  if (args.apply && review && !args["zonder-beoordeelde"]) throw new Error(`${review} rij(en) staan op "beoordelen" en worden niet samengevoegd. Bevestig dat met --zonder-beoordeelde. Er is niets gewijzigd.`);
  const local = await readPglite(args["from-pglite"], Number(args.port || 3100));
  const { Client } = await import("pg");
  const client = new Client({ connectionString: url, connectionTimeoutMillis: 15000 });
  await client.connect();
  try {
    await client.query(writes ? "BEGIN TRANSACTION ISOLATION LEVEL SERIALIZABLE" : "BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
    if (!writes) {
      console.log(JSON.stringify({ modus: "controle", database: host, beoordelenNietMee: review, plan: await checkMerge(client, report, ownerSettings), instellingenMee: ownerSettings }, null, 1));
      console.log("Online is niets veranderd sinds de telling. Volgende stap: --rehearse, daarna --apply.");
      await client.query("ROLLBACK");
      return;
    }
    const result = { ...await applyMerge(client, report, local, ownerSettings), instellingenMee: ownerSettings };
    if (args.apply) { await client.query("COMMIT"); console.log(JSON.stringify({ modus: "toegepast", database: host, beoordelenNietMee: review, ...result }, null, 1)); }
    else { await client.query("ROLLBACK"); console.log(JSON.stringify({ modus: "generale repetitie (teruggedraaid)", database: host, beoordelenNietMee: review, ...result }, null, 1)); }
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally { await client.end(); }
}
main().catch(error => { console.error((error as Error).message); process.exitCode = 1; });
