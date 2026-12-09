// Stroom B (masterprompt 30 nov, punten 4, 5, 6, 12, 13): alleen-lezen-diagnose op een KOPIE van de lokale
// database (.agency-data/stroom-b/diagnose-kopie). Toont alleen aantallen, nooit namen, mailadressen of geheimen.
import { PGlite } from "@electric-sql/pglite";
const dir = process.argv[2] || ".agency-data/stroom-b/diagnose-kopie";
const db = new PGlite(dir); await db.waitReady;
const q = async (label: string, sql: string) => { try { const r = await db.query(sql); console.log("\n## " + label); console.table(r.rows); } catch (e) { console.log("\n## " + label + " FOUT: " + (e as Error).message.slice(0, 160)); } };
await q("ondernemingen", "SELECT id FROM companies ORDER BY id");
await q("leads per onderneming", "SELECT company_id, count(*)::int totaal, count(*) FILTER (WHERE qualified)::int gekwalificeerd, count(*) FILTER (WHERE contact_basis<>'not_verified')::int contact_gecontroleerd, count(DISTINCT canonical_domain)::int domeinen, max(created_at)::text laatste FROM leads GROUP BY 1 ORDER BY 2 DESC");
await q("domeinen bij meerdere ondernemingen", "SELECT count(*)::int FROM (SELECT canonical_domain FROM leads WHERE canonical_domain IS NOT NULL GROUP BY 1 HAVING count(DISTINCT company_id)>1) x");
await q("kbo_companies status", "SELECT status, count(*)::int FROM kbo_companies GROUP BY 1");
await q("opdrachten per onderneming en status", "SELECT company_id, status, count(*)::int FROM assignments GROUP BY 1,2 ORDER BY 1,2");
await q("opdrachten per work_kind (B2B-zoekwerk)", "SELECT company_id, work_kind, count(*)::int FROM assignments GROUP BY 1,2 ORDER BY 1,2");
await q("medewerkers per rol", "SELECT company_id, role, count(*)::int FROM employees GROUP BY 1,2 ORDER BY 1,2");
await q("lopende claims (agent_execution)", "SELECT phase, count(*)::int, count(*) FILTER (WHERE lease_until<now())::int verlopen FROM agent_execution GROUP BY 1");
await q("waiting redenen", "SELECT status, error_code, count(*)::int FROM assignments WHERE status NOT IN ('completed','cancelled') GROUP BY 1,2 ORDER BY 3 DESC");
await q("manager_initiatives", "SELECT status, count(*)::int FROM manager_initiatives GROUP BY 1");
await q("communication_cases per onderneming/kanaal", "SELECT company_id, channel, status, count(*)::int FROM communication_cases GROUP BY 1,2,3 ORDER BY 1");
await q("punchsite tabellen", "SELECT table_name FROM information_schema.tables WHERE table_name LIKE 'punchsite%' OR table_name LIKE '%invoice%' OR table_name LIKE '%order%' ORDER BY 1");
await q("settings sleutels (brand/round)", "SELECT key FROM settings WHERE key ~ '(brand|round|focus|released|punch|irondeal|steiger)' ORDER BY 1");
await db.close();
