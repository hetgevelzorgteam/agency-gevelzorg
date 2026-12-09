import {mkdir,writeFile} from "node:fs/promises";
import {createCipheriv,createHash,randomBytes} from "node:crypto";
import path from "node:path";
import {database,closeDatabase} from "../src/lib/db";
import {getAuth} from "../src/lib/auth";
import {exportVentures} from "../src/ventures/backup";
const secret=process.env.BETTER_AUTH_SECRET;
if(!secret||secret.length<32)throw new Error("Een geldige BETTER_AUTH_SECRET is vereist om de back-up te versleutelen.");
const tables=["user","account","companies","departments","employees","roles","settings","assignments","task_checkpoints","activities","artifacts","reservations","usage_records","messages","browser_sessions","approvals","integration_checks","leads","development_proposals","voice_sessions","agency_migrations","credit_snapshots","research_runs","source_records","lead_events","suppression","outreach_drafts","finance_periods","finance_entries","provider_snapshots","commercial_operations","research_coverage","agent_memories","daily_runs","office_days","office_reports","employee_protocols","agent_execution","work_handoffs","office_issues","business_documents","document_revisions","commercial_opportunities","agency_mailboxes","communication_cases","communication_outbox"];
try{
 await getAuth();const db=await database();
 // One consistent snapshot of the central tables and the ventures schema.
 const data=await db.transaction(async tx=>{
  await tx.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
  const result:Record<string,unknown[]>={};for(const table of tables)result[table]=(await tx.query('SELECT * FROM "'+table+'"')).rows;
  return {tables:result,ventures:await exportVentures(tx)};
 });
 const iv=randomBytes(12),key=createHash("sha256").update(secret).digest();const cipher=createCipheriv("aes-256-gcm",key,iv);
 const payload=Buffer.concat([cipher.update(JSON.stringify({version:2,createdAt:new Date().toISOString(),tables:data.tables,ventures:data.ventures})),cipher.final()]);
 // Prefer a directory outside the repository (AGENCY_BACKUP_DIR), e.g. a synced or external disk.
 const directory=path.resolve(process.env.AGENCY_BACKUP_DIR||".agency-data/backups");
 const destination=path.join(directory,"agency-"+Date.now()+".encrypted.json");await mkdir(directory,{recursive:true});
 await writeFile(destination,JSON.stringify({version:2,algorithm:"aes-256-gcm",iv:iv.toString("base64"),tag:cipher.getAuthTag().toString("base64"),data:payload.toString("base64")}),{flag:"wx",mode:0o600});
 console.log("Versleutelde back-up opgeslagen: "+destination);
 console.log(data.ventures?"Ventures-schema opgenomen: "+Object.keys(data.ventures.tables).length+" tabellen, migraties "+data.ventures.versions.join(", ")+".":"Geen Ventures-schema aanwezig in deze database.");
 console.log("Bewaar BETTER_AUTH_SECRET afzonderlijk veilig. Zonder die waarde is herstel onmogelijk. Sessies zijn niet opgenomen.");
}finally{await closeDatabase();}
