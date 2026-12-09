import { start } from "workflow/api";
import { assignmentWorkflow } from "@/workflows/assignment";
import { query } from "./db";
import { getTask,event } from "./store";
export async function dispatch(id:string) {
 const task=await getTask(id);
 const claimed=await query("UPDATE assignments SET run_id='starting',updated_at=now() WHERE id=$1 AND run_id IS NULL AND status='queued' AND generation=$2 RETURNING id",[id,task.generation]);
 if(!claimed.length)return{runId:task.run_id};
 try{
  const run=await start(assignmentWorkflow,[id,task.generation]);
  await query("UPDATE assignments SET run_id=$2,updated_at=now() WHERE id=$1",[id,run.runId]);
  return{runId:run.runId};
 }catch(error){
  await query("UPDATE assignments SET run_id=NULL,status='failed',error_code='WORKFLOW_START_FAILED',error_message='De achtergrondverwerking kon niet starten. De opdracht is bewaard.',updated_at=now() WHERE id=$1",[id]);
  await event({companyId:task.company_id,taskId:id,kind:"workflow_error",message:"De achtergrondverwerking kon niet starten. Opdracht blijft bewaard voor een nieuwe poging."});
  throw error;
 }
}
