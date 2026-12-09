import {query,one} from './db';
import {officeOpen,nextOfficeOpening} from './office-clock';
export type OfficePolicy={enabled:boolean;dailyAiLimitMicroUsd:number;infrastructureApproved:boolean;infrastructureMonthlyCents:number;infrastructureCurrency:string;infrastructureEvidence:string};
export async function officePolicy(){return (await one<{value:OfficePolicy}>("SELECT value FROM settings WHERE key='office_policy'"))!.value;}
export async function scheduledTask(id:string){return Boolean(await one("WITH RECURSIVE p AS(SELECT id,parent_id,operational_day FROM assignments WHERE id=$1 UNION ALL SELECT a.id,a.parent_id,a.operational_day FROM assignments a JOIN p ON a.id=p.parent_id) SELECT id FROM p WHERE operational_day IS NOT NULL LIMIT 1",[id]));}
export async function continuousB2B(){
 return (await one<{value:{b2bContinuous?:boolean}}>("SELECT value FROM settings WHERE key='communication_policy'"))?.value.b2bContinuous===true;
}
export async function taskHoursOpen(id:string,now=new Date()){
 if(officeOpen(now))return true;
 const task=await one<{company_id:string;department_id:string}>("SELECT company_id,department_id FROM assignments WHERE id=$1",[id]);
 return task?.company_id==='gevelzorg'&&task.department_id==='b2b'&&await continuousB2B();
}
export async function officeTaskGate(id:string,now=new Date()){
 if(!await scheduledTask(id))return null;
 const policy=await officePolicy();
 if(!policy.enabled||!policy.infrastructureApproved)return {status:'pause' as const,message:'Automatische werking wacht op activering en een gecontroleerde hostinglimiet.',resumeAt:new Date(now.getTime()+30*60000).toISOString()};
 if(!await taskHoursOpen(id,now))return {status:'pause' as const,message:'Buiten de werkuren; volgende stap hervat om 07.30 uur.',resumeAt:nextOfficeOpening(now).toISOString()};
 return null;
}
export async function executionStart(taskId:string,agentId:string,phase:string){
 await query("INSERT INTO agent_execution(task_id,agent_id,phase,lease_until) VALUES($1,$2,$3,now()+interval '3 minutes') ON CONFLICT(task_id) DO UPDATE SET agent_id=$2,phase=$3,started_at=now(),lease_until=now()+interval '3 minutes'",[taskId,agentId,phase]);
}
export async function executionFinish(taskId:string){await query('DELETE FROM agent_execution WHERE task_id=$1',[taskId]);}
export async function noteOfficeIssue(taskId:string|null,kind:string,body:string,agentId:string|null=null){
 const key=(taskId||'office')+':'+kind;
 await query("INSERT INTO office_issues(id,task_id,agent_id,kind,body) VALUES($1,$2,$3,$4,$5) ON CONFLICT(id) DO UPDATE SET body=$5,status='open',resolved_at=NULL",[key,taskId,agentId,kind,body.slice(0,4000)]);
}
