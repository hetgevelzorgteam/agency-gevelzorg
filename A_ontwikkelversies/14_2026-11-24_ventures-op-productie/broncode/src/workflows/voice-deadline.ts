import { sleep } from "workflow";
async function terminate(id:string){
 "use step";
 const {finishVoice}=await import("@/lib/voice");
 await finishVoice(id);
}
terminate.maxRetries=3;
export async function voiceDeadlineWorkflow(id:string){
 "use workflow";
 await sleep("120s");
 await terminate(id);
 return{id,terminated:true};
}
