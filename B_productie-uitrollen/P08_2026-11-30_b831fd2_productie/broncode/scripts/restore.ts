import {readFile} from 'node:fs/promises';
import {createDecipheriv,createHash} from 'node:crypto';
import {getAuth} from '../src/lib/auth';
import {database,closeDatabase,one} from '../src/lib/db';
import {installWith} from '../src/ventures/store';
import {importVentures,type VenturesBackup} from '../src/ventures/backup';
let venturesCounts:Record<string,number>|null=null;
const filename=process.argv[2];
if(!filename||!process.argv.includes('--apply-to-empty'))throw new Error('Gebruik: restore.ts <versleuteld-bestand> --apply-to-empty. Alleen een nieuwe, lege doeldatabase is toegestaan.');
const secret=process.env.BETTER_AUTH_SECRET;if(!secret||!process.env.DATABASE_URL)throw new Error('De afzonderlijke cloudverbinding en oorspronkelijke BETTER_AUTH_SECRET zijn vereist.');
const tables=['user','account','companies','departments','employees','roles','settings','assignments','task_checkpoints','activities','artifacts','reservations','usage_records','messages','browser_sessions','approvals','integration_checks','leads','development_proposals','voice_sessions','agency_migrations','credit_snapshots','research_runs','source_records','lead_events','suppression','outreach_drafts','finance_periods','finance_entries','provider_snapshots','commercial_operations','research_coverage','agent_memories','daily_runs','office_days','office_reports','employee_protocols','agent_execution','work_handoffs','office_issues','business_documents','document_revisions','commercial_opportunities','agency_mailboxes','communication_cases','communication_outbox'];
try{
 const envelope=JSON.parse(await readFile(filename,'utf8'));if(![1,2].includes(envelope.version)||envelope.algorithm!=='aes-256-gcm')throw new Error('Onbekend back-upformaat.');
 const decipher=createDecipheriv('aes-256-gcm',createHash('sha256').update(secret).digest(),Buffer.from(envelope.iv,'base64'));decipher.setAuthTag(Buffer.from(envelope.tag,'base64'));
 const backup=JSON.parse(Buffer.concat([decipher.update(Buffer.from(envelope.data,'base64')),decipher.final()]).toString('utf8')) as {version:number;tables:Record<string,Record<string,unknown>[]>;ventures?:VenturesBackup|null};
 if(![1,2].includes(backup.version)||!backup.tables.user?.length)throw new Error('De back-up bevat geen volledig eigenaarsaccount.');
 await getAuth();const db=await database();
 await db.transaction(async tx=>{
  await tx.query("SELECT pg_advisory_xact_lock(hashtext('agency-restore'))");
  if(Number((await tx.query<{count:string}>('SELECT count(*)::text AS count FROM "user"')).rows[0].count)>0||Number((await tx.query<{count:string}>('SELECT count(*)::text AS count FROM assignments')).rows[0].count)>0)throw new Error('Doeldatabase is al in gebruik. Herstel is afgebroken zonder gegevens te vervangen.');
  for(const table of tables){
   let rows=backup.tables[table]||[];
   if(table==='assignments')rows=rows.map(row=>({...row,run_id:null,generation:Number(row.generation||0)+1,status:['queued','planning','running'].includes(String(row.status))?'paused':row.status}));
   if(table==='browser_sessions')rows=rows.map(row=>({...row,status:'ended',live_url:null,inspector_url:null}));
   if(table==='voice_sessions')rows=rows.map(row=>({...row,status:['active','paused','connecting'].includes(String(row.status))?'failed':row.status}));
   if(table==='agency_mailboxes')rows=rows.map(row=>({...row,credentials:null,status:'planned'}));
   if(table==='communication_outbox')rows=rows.map(row=>({...row,status:row.status==='sending'?'uncertain':row.status==='approved'?'draft':row.status,approved_by:null,approved_at:null}));
   if(table==='settings')rows=rows.map(row=>row.key==='communication_policy'?{...row,value:{...(row.value as object),enabled:false,b2bContinuous:false,autoHandoff:false}}:row);
   if(table==='agent_execution')continue;if(table==='settings')rows=rows.map(row=>row.key==='office_policy'?{...row,value:{...(row.value as object),enabled:false}}:row);if(table==='office_days')rows=rows.map(row=>({...row,run_id:null,generation:Number(row.generation||0)+1}));if(!rows.length)continue;
   const columns=(await tx.query<{column_name:string}>("SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 ORDER BY ordinal_position",[table])).rows.map(r=>r.column_name).filter(column=>Object.hasOwn(rows[0],column));
   const composite:Record<string,string>={roles:'user_id',settings:'key',task_checkpoints:'task_id,phase',agency_migrations:'version',research_runs:'task_id',suppression:'company_id,address',provider_snapshots:'provider',research_coverage:'company_id,region,category',daily_runs:'day',office_days:'day',employee_protocols:'agent_id',agent_execution:'task_id',document_revisions:'document_id,revision'};
   const pk=composite[table]||'id';
   const keys=pk.split(','),updates=columns.filter(column=>!keys.includes(column)).map(column=>'"'+column+'"=excluded."'+column+'"').join(',');
   const projection=columns.map(column=>'"'+column+'"').join(',');
   await tx.query('INSERT INTO "'+table+'" ('+projection+') '+(table==='activities'?'OVERRIDING SYSTEM VALUE ':'')+'SELECT '+projection+' FROM json_populate_recordset(NULL::"'+table+'",$1::json) ON CONFLICT('+keys.map(k=>'"'+k+'"').join(',')+') '+(updates?'DO UPDATE SET '+updates:'DO NOTHING'),[JSON.stringify(rows)]);
  }
  await tx.query("SELECT setval(pg_get_serial_sequence('activities','id'),COALESCE((SELECT max(id) FROM activities),1),true)");
  if(backup.ventures){
   // Same transaction: migrate the ventures schema, restore its rows and leave Ventures halted for owner review.
   await installWith(tx);
   venturesCounts=await importVentures(tx,backup.ventures);
  }
  await tx.query("INSERT INTO activities(kind,message,detail) VALUES('cloud_restore','Het bestaande kantoor is vanuit de versleutelde back-up naar de afzonderlijke cloud-database overgezet.',$1::jsonb)",[JSON.stringify({backupVersion:backup.version,sessionTokensCopied:false,workflowRunsRecreated:false})]);
 });
 console.log(JSON.stringify({restored:true,users:Number((await one<{count:string}>('SELECT count(*)::text AS count FROM "user"'))?.count),employees:Number((await one<{count:string}>('SELECT count(*)::text AS count FROM employees'))?.count),tasks:Number((await one<{count:string}>('SELECT count(*)::text AS count FROM assignments'))?.count),ventures:venturesCounts}));
}finally{await closeDatabase();}
