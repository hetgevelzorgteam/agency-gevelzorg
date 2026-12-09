import { start } from "workflow/api";
import { assignmentWorkflow } from "@/workflows/assignment";
import { query } from "./db";
import { getTask,event } from "./store";
import {HookConflictError} from 'workflow/errors';
export async function dispatch(id:string,recoverStarting=false) {
 const task=await getTask(id);
 const claimed=await query("UPDATE assignments SET run_id='starting',updated_at=now() WHERE id=$1 AND generation=$2 AND ((run_id IS NULL AND status='queued') OR ($3 AND run_id='starting' AND status IN ('queued','planning','running') AND updated_at<now()-interval '10 minutes')) RETURNING id",[id,task.generation,recoverStarting]);
 if(!claimed.length)return{runId:task.run_id};
 try{
  const run=await start(assignmentWorkflow,[id,task.generation],{experimental_hook:{token:'agency-task:'+id+':'+task.generation,experimental_minRetention:'8d'}});
  await query("UPDATE assignments SET run_id=$2,updated_at=now() WHERE id=$1 AND generation=$3",[id,run.runId,task.generation]);
  return{runId:run.runId};
 }catch(error){
  if(HookConflictError.is(error)){await query('UPDATE assignments SET run_id=$2 WHERE id=$1 AND generation=$3',[id,error.conflictingRunId,task.generation]);return {runId:error.conflictingRunId};}
  await query("UPDATE assignments SET error_code='WORKFLOW_START_UNCERTAIN',error_message='De ontvangstbevestiging van de serverstart ontbreekt. Dezelfde unieke startaanvraag wordt gecontroleerd; er wordt geen nieuwe generatie gestart.',updated_at=now() WHERE id=$1 AND generation=$2",[id,task.generation]);
  await event({companyId:task.company_id,taskId:id,kind:"workflow_error",message:"De achtergrondverwerking kon niet starten. Opdracht blijft bewaard voor een nieuwe poging."});
  throw error;
 }
}
