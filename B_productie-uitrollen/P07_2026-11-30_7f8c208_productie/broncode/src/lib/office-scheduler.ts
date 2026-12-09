import {start,getRun} from 'workflow/api';
import {HookConflictError,WorkflowRunNotFoundError} from 'workflow/errors';
import {officeDayWorkflow} from '@/workflows/office-day';
import {query,one,withDatabaseLock} from './db';
import {dispatch} from './dispatch';
import {officePolicy,noteOfficeIssue,continuousB2B} from './office-controls';
import {localOfficeTime,officeOpen} from './office-clock';
import {getSettings} from './store';
import {officeTick} from './office-operations';

export async function recoverOfficeTasks(readStatus:(id:string)=>Promise<string>=async id=>await getRun(id).status){
 const roots=await query<{id:string;run_id:string;generation:number;attempts:number}>("SELECT id,run_id,generation,attempts FROM assignments WHERE operational_day IS NOT NULL AND parent_id IS NULL AND status IN ('queued','planning','running','failed') AND updated_at<now()-interval '10 minutes' ORDER BY updated_at LIMIT 8");
 for(const task of roots){
  if(task.run_id==='starting'){try{await dispatch(task.id,true);}catch{await noteOfficeIssue(task.id,'start_confirmation','De unieke serverstart kon nog niet worden bevestigd. Werk blijft bewaard.');}continue;}
  if(!task.run_id)continue;
  let status:string;try{status=await readStatus(task.run_id);}catch{await noteOfficeIssue(task.id,'run_status','De serveruitvoering kan niet worden geverifieerd. Geen blinde herhaling.');continue;}
  if(!['failed','cancelled','completed'].includes(status)){
   const stalled=await one("SELECT id FROM assignments WHERE id=$1 AND status IN ('running','planning') AND updated_at<now()-interval '30 minutes'",[task.id]);
   if(stalled)await noteOfficeIssue(task.id,'watchdog','Deze medewerkerstroom heeft langer dan 30 minuten geen vastgelegde voortgang. Serverrun bestaat nog; geen blinde herhaling van mogelijk betaald werk.');continue;
  }
  const uncertain=await one("WITH RECURSIVE t AS(SELECT id FROM assignments WHERE id=$1 UNION ALL SELECT a.id FROM assignments a JOIN t ON a.parent_id=t.id) SELECT id FROM reservations WHERE task_id IN(SELECT id FROM t) AND status='reserved' LIMIT 1",[task.id]);
  if(uncertain||task.attempts>=2){await noteOfficeIssue(task.id,'recovery_blocked',uncertain?'Herstel wacht op controle van een behouden kostenreservering.':'Twee herstelpogingen gebruikt; menselijke controle nodig.');continue;}
  // Only known infrastructure failures are safe to retry. Provider/schema/authority errors need review.
  const safe=await one("SELECT id FROM assignments WHERE id=$1 AND (status IN ('queued','planning','running') OR error_code IN ('WORKFLOW_INTERRUPTED','WORKFLOW_START_FAILED'))",[task.id]);
  if(!safe)continue;
  const changed=await query("UPDATE assignments SET run_id=NULL,generation=generation+1,attempts=attempts+1,status='queued',error_code=NULL,error_message=NULL,updated_at=now() WHERE id=$1 AND generation=$2 AND run_id=$3 AND status IN ('queued','planning','running','failed') RETURNING id",[task.id,task.generation,task.run_id]);if(!changed.length)continue;
  await query("WITH RECURSIVE t AS(SELECT id FROM assignments WHERE parent_id=$1 UNION ALL SELECT a.id FROM assignments a JOIN t ON a.parent_id=t.id) UPDATE assignments SET status='queued',updated_at=now() WHERE id IN(SELECT id FROM t) AND status='paused'",[task.id]);
  await noteOfficeIssue(task.id,'recovered','Onderbroken serveruitvoering hervat vanaf bewaarde checkpoints; geen afgeronde bijdragen opnieuw gevraagd.');
  await query("UPDATE office_issues SET status='resolved',resolved_at=now() WHERE task_id=$1 AND kind IN ('recovered','WORKFLOW_INTERRUPTED','WORKFLOW_START_FAILED','run_status','watchdog')",[task.id]);
 }
}
export async function pumpOfficeQueue(){
 const continuous=await continuousB2B();if(!officeOpen()&&!continuous)return;
 const policy=await officePolicy();if(!policy.enabled||!policy.infrastructureApproved||(await getSettings()).paused)return;
 await recoverOfficeTasks();
 const roots=await query<{id:string}>("SELECT id FROM assignments WHERE operational_day IS NOT NULL AND parent_id IS NULL AND status='queued' AND run_id IS NULL AND ($1 OR company_id='gevelzorg' AND department_id='b2b') ORDER BY CASE work_kind WHEN 'mail_triage' THEN 0 WHEN 'office_admin' THEN 1 ELSE 2 END,created_at LIMIT 2",[officeOpen()]);
 const running=await one<{count:number}>("SELECT count(*)::int count FROM assignments WHERE operational_day IS NOT NULL AND parent_id IS NULL AND run_id IS NOT NULL AND status IN ('queued','running','planning') AND ($1 OR company_id='gevelzorg' AND department_id='b2b')",[officeOpen()]);
 for(const task of roots.slice(0,Math.max(0,2-(running?.count||0))))await dispatch(task.id);
}
export async function ensureOfficeDay(){
 const policy=await officePolicy();if(!policy.enabled||!policy.infrastructureApproved)return {status:'activation_required'};
 const {day}=localOfficeTime();
 return withDatabaseLock('office-start:'+day,async()=>{
  await query('INSERT INTO office_days(day) VALUES($1) ON CONFLICT DO NOTHING',[day]);
  let record=(await one<{generation:number;run_id:string|null;heartbeat_at:string;status:string}>('SELECT * FROM office_days WHERE day=$1',[day]))!;
  if(record.status==='closed'){
   if(!await continuousB2B())return {status:'closed',day};
   await query("UPDATE office_days SET generation=generation+1,run_id=NULL,status='open',closed_at=NULL WHERE day=$1",[day]);
   record={...record,generation:record.generation+1,run_id:null,status:'open'};
  }
  if(record.run_id&&record.run_id!=='starting'){
   try{const status=await getRun(record.run_id).status;if(['running','pending'].includes(status)){const tick=await officeTick(day,record.generation);if(tick.status==='open'){const {communicationCycle}=await import('./communication-cycle');await communicationCycle();await pumpOfficeQueue();}return {status:'existing',day,runId:record.run_id};}}
   catch(error){
    // Locally a run can provably disappear (e.g. its run storage was removed). That is certain, not uncertain:
    // start a new generation. Online every unreadable status stays conservative.
    const gone=!process.env.DATABASE_URL&&!process.env.VERCEL&&WorkflowRunNotFoundError.is(error);
    if(!gone){await noteOfficeIssue(null,'scheduler_status','Dagplannerstatus kon niet worden gelezen; bestaande run behouden.');return {status:'status_unknown',day};}
    await query("UPDATE office_issues SET status='resolved',resolved_at=now() WHERE id='office:scheduler_status'");
   }
   await query('UPDATE office_days SET generation=generation+1,run_id=NULL WHERE day=$1',[day]);record={...record,generation:record.generation+1,run_id:null};
  }
  // The workflow hook token also protects an uncertain response between start() and the DB update.
  try{
   const run=await start(officeDayWorkflow,[day,record.generation],{experimental_hook:{token:'agency-office:'+day+':'+record.generation,experimental_minRetention:'8d'}});
   await query('UPDATE office_days SET run_id=$2,last_error=NULL WHERE day=$1',[day,run.runId]);
   return {status:'started',day,runId:run.runId};
  }catch(error){
   if(HookConflictError.is(error)){await query('UPDATE office_days SET run_id=$2 WHERE day=$1',[day,error.conflictingRunId]);return {status:'existing',day,runId:error.conflictingRunId};}
   await query("UPDATE office_days SET last_error='Dagplanner kon niet worden gestart; de volgende servercontrole probeert dezelfde unieke aanvraag.' WHERE day=$1",[day]);throw error;
  }
 });
}
