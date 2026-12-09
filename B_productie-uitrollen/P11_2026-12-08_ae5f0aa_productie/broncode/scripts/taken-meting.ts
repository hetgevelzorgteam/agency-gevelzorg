// Leesmeting: hoeveel opdrachten staan per status en fase, hoe lang, en waarom ze stoppen.
// Gebruik ALLEEN op een kopie van de lokale database: AGENCY_DATA_DIR=<kopie> tsx scripts/taken-meting.ts
// Leest alleen; schrijft niets en toont geen briefinhoud of geheimen.
import { PGlite } from "@electric-sql/pglite";

const dir = process.env.AGENCY_DATA_DIR;
if (!dir || process.env.DATABASE_URL) { console.error("Zet AGENCY_DATA_DIR op een kopie en laat DATABASE_URL leeg."); process.exit(1); }
const db = new PGlite(dir);
const q = async (label: string, sql: string) => { const r = await db.query(sql); console.log("\n## " + label); console.table(r.rows); };

await q("Hoofdopdrachten en deelopdrachten per status", `SELECT CASE WHEN parent_id IS NULL THEN 'hoofd' ELSE 'deel' END soort,status,count(*)::int n FROM assignments GROUP BY 1,2 ORDER BY 1,3 DESC`);
await q("Open opdrachten per status en fase (niet klaar/geannuleerd)", `SELECT status,phase,count(*)::int n,round(avg(extract(epoch FROM now()-updated_at)/3600)::numeric,1) gem_uren_stil,round(max(extract(epoch FROM now()-updated_at)/3600)::numeric,1) max_uren_stil FROM assignments WHERE status NOT IN ('completed','cancelled') GROUP BY 1,2 ORDER BY 3 DESC`);
await q("Open opdrachten per soort werk", `SELECT COALESCE(work_kind,'(gewoon)') soort,status,count(*)::int n FROM assignments WHERE status NOT IN ('completed','cancelled') GROUP BY 1,2 ORDER BY 3 DESC`);
await q("Waarom gestopt (foutcode)", `SELECT status,COALESCE(error_code,'(geen)') code,count(*)::int n,left(max(error_message),110) voorbeeld FROM assignments WHERE status IN ('failed','waiting_budget','waiting_configuration','waiting_approval','paused') GROUP BY 1,2 ORDER BY 3 DESC`);
await q("Nooit opgepakt: queued zonder run, ouder dan 1 uur", `SELECT CASE WHEN parent_id IS NULL THEN 'hoofd' ELSE 'deel' END soort,(operational_day IS NOT NULL) ingepland,company_id,count(*)::int n,round(max(extract(epoch FROM now()-created_at)/3600)::numeric,1) max_uren FROM assignments WHERE status='queued' AND run_id IS NULL AND created_at<now()-interval '1 hour' GROUP BY 1,2,3 ORDER BY 4 DESC`);
await q("Hoofdopdracht met run maar al >30 min geen voortgang", `SELECT status,phase,CASE WHEN run_id='starting' THEN 'starting' ELSE 'run' END run,count(*)::int n FROM assignments WHERE parent_id IS NULL AND run_id IS NOT NULL AND status IN ('queued','planning','running') AND updated_at<now()-interval '30 minutes' GROUP BY 1,2,3`);
await q("Deelopdrachten open onder een afgesloten of geblokkeerde ouder", `SELECT p.status ouder,c.status kind,count(*)::int n FROM assignments c JOIN assignments p ON p.id=c.parent_id WHERE c.status NOT IN ('completed','cancelled') AND p.status NOT IN ('queued','planning','running') GROUP BY 1,2 ORDER BY 3 DESC`);
await q("Verlopen leases (agent_execution)", `SELECT count(*)::int n,count(*) FILTER (WHERE lease_until<now())::int verlopen,round(max(extract(epoch FROM now()-lease_until)/3600)::numeric,1) max_uren_verlopen FROM agent_execution`);
await q("Doorlooptijd afgeronde hoofdopdrachten (uren)", `SELECT COALESCE(work_kind,'(gewoon)') soort,count(*)::int n,round(percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM completed_at-created_at)/3600)::numeric,2) mediaan,round(max(extract(epoch FROM completed_at-created_at)/3600)::numeric,1) max FROM assignments WHERE parent_id IS NULL AND status='completed' AND completed_at IS NOT NULL GROUP BY 1 ORDER BY 2 DESC`);
await q("Afgerond zonder resultaat (geen artefact)", `SELECT COALESCE(work_kind,'(gewoon)') soort,count(*)::int n FROM assignments a WHERE status='completed' AND parent_id IS NULL AND NOT EXISTS(SELECT 1 FROM artifacts r WHERE r.task_id=a.id) AND work_kind IS DISTINCT FROM 'kbo_finder' GROUP BY 1 ORDER BY 2 DESC`);
await q("Open kantoorproblemen", `SELECT kind,count(*)::int n FROM office_issues WHERE status='open' GROUP BY 1 ORDER BY 2 DESC`);
await q("Herhaalde werkcycli zonder nieuw resultaat (zelfde work_key-prefix, laatste 7 dagen)", `SELECT split_part(work_key,':',1) sleutel,count(*)::int rondes,count(*) FILTER (WHERE EXISTS(SELECT 1 FROM artifacts r WHERE r.task_id=a.id))::int met_resultaat FROM assignments a WHERE work_key IS NOT NULL AND created_at>now()-interval '7 days' GROUP BY 1 ORDER BY 2 DESC`);
await q("Stand meetmoment", `SELECT now() nu,(SELECT max(updated_at) FROM assignments) laatste_wijziging,(SELECT value FROM settings WHERE key='recovery_import') IS NOT NULL herstelkopie`);
await db.close();
