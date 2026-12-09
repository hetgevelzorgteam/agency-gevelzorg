import { sleep } from "workflow";
import { processStage,taskGate } from "@/lib/agent-engine";
async function gate(id:string,generation:number){ "use step"; return taskGate(id,generation); }
async function advance(id:string,generation:number){ "use step"; console.log("Agency assignment step",id,generation);return processStage(id,generation); }
advance.maxRetries=0;
async function pump(){'use step';const {pumpOfficeQueue}=await import('@/lib/office-scheduler');await pumpOfficeQueue();}
async function markInterrupted(id:string,generation:number){
 "use step";
 const {database}=await import("@/lib/db");
 await (await database()).transaction(async tx=>{
  const changed=await tx.query("UPDATE assignments SET status='failed',error_code='WORKFLOW_INTERRUPTED',error_message='De achtergrondverwerking is onderbroken. Kostenreserveringen blijven behouden. Controleer de activiteit en start bewust opnieuw.',updated_at=now() WHERE id=$1 AND generation=$2 AND status NOT IN ('completed','cancelled') RETURNING id",[id,generation]);
  if(changed.rows.length)await tx.query("UPDATE assignments SET status='paused',updated_at=now() WHERE parent_id=$1 AND status='running'",[id]);
 });
}
markInterrupted.maxRetries=3;
async function checkPhoneAlerts(){
 "use step";
 try {const {notifyOwner}=await import("@/telephony/alerts");await notifyOwner();}
 catch {console.warn("Manager Telefonie kon de meldingen niet controleren.");}
}
checkPhoneAlerts.maxRetries=0;
export async function assignmentWorkflow(id:string,generation:number){
 "use workflow";
 console.log("Agency workflow started",id,generation);
 try{for(;;){
  const state=await gate(id,generation);
  if(state.status==="done")return{id,status:"stopped"};
  if(state.status==="pause"){if(state.resumeAt)await sleep(new Date(state.resumeAt));else await sleep('30s');continue;}
  const result=await advance(id,generation);
  if(result.status==="done"){await pump();await checkPhoneAlerts();return{id,status:"finished"};}
  if(result.status==="pause"){if(result.resumeAt)await sleep(new Date(result.resumeAt));else await sleep('30s');}
  if(result.status==="retry")await sleep("30s");
 }}catch{await markInterrupted(id,generation);await checkPhoneAlerts();return{id,status:"interrupted"};}
}
