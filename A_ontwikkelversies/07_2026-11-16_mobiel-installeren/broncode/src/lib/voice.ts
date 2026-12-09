import OpenAI from "openai";
import { OpenAIRealtimeWS } from "openai/realtime/ws";
import { z } from "zod";
import { createHash,randomUUID } from "node:crypto";
import { query,one,database } from "./db";
import { start } from "workflow/api";
import { voiceDeadlineWorkflow } from "../workflows/voice-deadline";
import { createAssignment,event,getSettings,requireCompany } from "./store";
import { reserveBudget,releaseBudget } from "./budget";
import { directorInstructions } from "./seed";
import { AppError } from "./security";
import { dispatch } from "./dispatch";

type VoiceRow={id:string;user_id:string;company_id:string;status:string;provider_call_id:string|null;reservation_id:string|null;task_id:string;deadline_at:string;transcript:{id:string;role:string;text:string}[];task_ids:string[];input_tokens:number;output_tokens:number};
const supervisors=(globalThis as unknown as {agencyVoiceSupervisors?:Map<string,{socket:OpenAIRealtimeWS;finish:()=>Promise<void>}>});
if(!supervisors.agencyVoiceSupervisors)supervisors.agencyVoiceSupervisors=new Map();
const voiceCostReservation=1000000;
function client(){if(!process.env.OPENAI_API_KEY)throw new AppError(409,"OpenAI is nog niet geconfigureerd.","OPENAI_NOT_CONFIGURED");return new OpenAI({apiKey:process.env.OPENAI_API_KEY,organization:process.env.OPENAI_ORG_ID,project:process.env.OPENAI_PROJECT_ID,maxRetries:0,timeout:12000});}
function stableId(value:string){const hash=createHash("sha256").update(value).digest("hex");return hash.slice(0,8)+"-"+hash.slice(8,12)+"-4"+hash.slice(13,16)+"-8"+hash.slice(17,20)+"-"+hash.slice(20,32);}
export function validateAudioSdp(sdp:string){const media=sdp.split(/\r?\n/).filter(line=>line.startsWith("m="));if(sdp.length>30000||media.length!==1||!media[0].startsWith("m=audio ")||/^m=audio 0 /.test(media[0]))throw new AppError(400,"Alleen een enkele audioverbinding is toegestaan.");}
export async function createVoice(sdp:string,companyId:string,userId:string){
 validateAudioSdp(sdp);await requireCompany(companyId);const settings=await getSettings();if(!settings.voice_enabled)throw new AppError(409,"Schakel spraakgesprekken eerst bewust in bij Instellingen.","VOICE_DISABLED");if(settings.paused)throw new AppError(409,"De agency is gepauzeerd.");
 if(await one("SELECT id FROM voice_sessions WHERE user_id=$1 AND status IN ('connecting','active','paused') AND deadline_at>now()",[userId]))throw new AppError(409,"Er is al een actief gesprek voor uw account.");
 const department=await one<{id:string}>("SELECT id FROM departments WHERE company_id=$1 AND kind='marketing'",[companyId]);if(!department)throw new AppError(400,"De onderneming heeft geen marketingafdeling.");
 const task=await createAssignment({companyId,departmentId:department.id,title:"Gesprek met de hoofddirecteur",brief:"Spraakgesprek van de eigenaar; transcriptie en aangemaakte opdrachten bewaren.",requestId:randomUUID()},userId);
 await query("UPDATE assignments SET status='running',phase='voice',agent_id='director',started_at=now() WHERE id=$1",[task.id]);
 const id=randomUUID(),reservation=await reserveBudget(task.id,"director",voiceCostReservation);
 let providerId:string|undefined;
 const sessionConfig={
  type:"realtime" as const,model:process.env.OPENAI_REALTIME_MODEL||"gpt-realtime-2.1-mini",instructions:directorInstructions+"\nU voert een spraakgesprek. Houd antwoorden bondig. Een gesprek duurt maximaal twee minuten. Geef nooit aan dat een taak loopt voordat de create_assignment-tool dit bevestigt.",
  max_output_tokens:512 as const,
  audio:{input:{transcription:{model:"gpt-live-transcribe",languages:["nl"]},turn_detection:{type:"server_vad" as const,create_response:false,interrupt_response:true}},output:{voice:"marin" as const}},
  tools:[{type:"function" as const,name:"create_assignment",description:"Registreer en start een concrete opdracht van de eigenaar bij de juiste afdeling. Geen publicatie, betalingen of externe berichten.",parameters:{type:"object",properties:{title:{type:"string"},brief:{type:"string"},department:{type:"string",enum:["marketing","b2b"]}},required:["title","brief","department"],additionalProperties:false}}]
 };
 try{
  await (await database()).transaction(async tx=>{
   await tx.query("SELECT key FROM settings WHERE key='paused' FOR UPDATE");
   if((await tx.query("SELECT id FROM voice_sessions WHERE user_id=$1 AND status IN ('connecting','active','paused') AND deadline_at>now()",[userId])).rows.length)throw new AppError(409,"Er is al een actief gesprek voor uw account.");
   await tx.query("INSERT INTO voice_sessions(id,user_id,company_id,agent_id,status,task_id,reservation_id,deadline_at) VALUES($1,$2,$3,'director','connecting',$4,$5,now()+interval '120 seconds')",[id,userId,companyId,task.id,reservation]);
  });
  await start(voiceDeadlineWorkflow,[id]);
  const upstream=await client().realtime.calls.create({sdp,session:sessionConfig});
  const answer=await upstream.text();const callId=upstream.headers.get("Location")?.split("/").pop();
  if(!callId?.startsWith("rtc_"))throw new Error("De provider gaf geen geldige gesprekidentificatie terug.");
  providerId=callId;validateAudioSdp(answer);
  await query("UPDATE voice_sessions SET provider_call_id=$2,status='active' WHERE id=$1",[id,callId]);
  const supervisor=await attachVoiceSupervisor(id,callId,sessionConfig);
  await event({companyId,taskId:task.id,agentId:"director",actorId:userId,kind:"voice_started",message:"Een echt browsergesprek met de hoofddirecteur is verbonden.",detail:{maximumSeconds:120,reservationMicroUsd:voiceCostReservation}});
  return{id,sdp:answer,finished:supervisor.finished};
 }catch(error){
  let terminated=!providerId;if(providerId){try{await client().realtime.calls.hangup(providerId);terminated=true;}catch(hangupError){terminated=(hangupError as {status?:number}).status===404;}}
  if(terminated){await releaseBudget(reservation);await query("UPDATE voice_sessions SET status='failed',ended_at=now() WHERE id=$1",[id]);}
  await query("UPDATE assignments SET status='waiting_configuration',error_code='VOICE_START_FAILED',error_message='Het spraakgesprek kon niet verbinden. Controleer OpenAI-toegang en API-tegoed.' WHERE id=$1",[task.id]);
  const status=(error as {status?:number}).status;
  throw new AppError(status===429?409:503,status===429?"OpenAI weigert de spraakverbinding. Controleer API-tegoed en limieten.":"De spraakverbinding kon niet worden gestart. Controleer de OpenAI-configuratie.","VOICE_START_FAILED");
 }
}
async function attachVoiceSupervisor(id:string,providerId:string,config:Record<string,unknown>){
 const ws=new OpenAIRealtimeWS({callID:providerId},client());let stopping=false,responseCount=0,resolveFinished!:()=>void,resolveReady!:()=>void,rejectReady!:(error:Error)=>void;const receivedResponses=new Set<string>();
 const finished=new Promise<void>(resolve=>{resolveFinished=resolve;});
 const ready=new Promise<void>((resolve,reject)=>{resolveReady=resolve;rejectReady=reject;});
 let transcript:{id:string;role:string;text:string}[]=[];
 async function persistTranscript(item:{id:string;role:string;text:string}){transcript=transcript.filter(t=>t.id!==item.id);transcript.push(item);await query("UPDATE voice_sessions SET transcript=$2::jsonb WHERE id=$1",[id,JSON.stringify(transcript)]);}
 async function finish(){if(stopping)return;stopping=true;clearTimeout(deadline);clearInterval(pauseCheck);try{await finishVoice(id);}finally{ws.close();supervisors.agencyVoiceSupervisors?.delete(id);resolveFinished();}}
 const deadline=setTimeout(()=>void finish().catch(()=>{}),120000);
 const pauseCheck=setInterval(()=>{void getSettings().then(settings=>{if(settings.paused)void finish().catch(()=>{});}).catch(()=>{});},1000);
 supervisors.agencyVoiceSupervisors!.set(id,{socket:ws,finish});
 ws.on("error",()=>{rejectReady(new Error("De gesprekscontrole kon niet verbinden."));void finish().catch(()=>{});});
 ws.socket.on("close",()=>{if(!stopping)void finish().catch(()=>{});});
 ws.socket.on("open",()=>{ws.send({type:"session.update",session:config as never});});
 ws.on("session.updated",message=>{const session=message.session as unknown as {instructions?:string;tools?:{name?:string}[]};if(session.instructions===config.instructions&&session.tools?.some(t=>t.name==="create_assignment"))resolveReady();});
 ws.on("conversation.item.input_audio_transcription.completed",message=>{void (async()=>{await persistTranscript({id:message.item_id,role:"user",text:message.transcript});const row=await one<VoiceRow>("SELECT * FROM voice_sessions WHERE id=$1",[id]);if(row?.status==="active"&&responseCount<8&&new Date(row.deadline_at).getTime()>Date.now()){responseCount++;ws.send({type:"response.create"});}})().catch(()=>void finish().catch(()=>{}));});
 ws.on("response.done",message=>{void (async()=>{
  const row=await one<VoiceRow>("SELECT * FROM voice_sessions WHERE id=$1",[id]);if(!row||row.status!=="active"||new Date(row.deadline_at).getTime()<=Date.now())return;
  const response=message.response as unknown as {id:string;status:string;usage?:{input_tokens:number;output_tokens:number};output?:{id:string;type:string;name?:string;status?:string;call_id?:string;arguments?:string;content?:{transcript?:string;text?:string}[]}[]};
  if(receivedResponses.has(response.id))return;receivedResponses.add(response.id);
  if(response.usage)await query("UPDATE voice_sessions SET input_tokens=input_tokens+$2,output_tokens=output_tokens+$3 WHERE id=$1",[id,response.usage.input_tokens,response.usage.output_tokens]);
  for(const item of response.output||[]){
   if(item.type==="message"){const text=(item.content||[]).map(c=>c.transcript||c.text||"").join(" ");if(text)await persistTranscript({id:item.id,role:"assistant",text});}
   if(item.type!=="function_call"||response.status!=="completed"||item.name!=="create_assignment"||!item.call_id)continue;
   const args=z.object({title:z.string().min(3).max(160),brief:z.string().min(12).max(12000),department:z.enum(["marketing","b2b"])}).parse(JSON.parse(item.arguments||"{}"));
   const department=await one<{id:string}>("SELECT id FROM departments WHERE company_id=$1 AND kind=$2",[row.company_id,args.department]);if(!department)throw new Error("De gekozen afdeling ontbreekt.");
   const task=await createAssignment({companyId:row.company_id,departmentId:department.id,title:args.title,brief:args.brief,requestId:stableId(id+":"+item.call_id)},row.user_id);
   await dispatch(task.id);
   await query("UPDATE voice_sessions SET task_ids=CASE WHEN task_ids @> $2::jsonb THEN task_ids ELSE task_ids || $2::jsonb END WHERE id=$1",[id,JSON.stringify([task.id])]);
   ws.send({type:"conversation.item.create",item:{type:"function_call_output",call_id:item.call_id,output:JSON.stringify({id:task.id,status:task.status,message:"De opdracht is geregistreerd; de daadwerkelijke voortgang staat op de opdrachtpagina."})}});
   if(responseCount<8){responseCount++;ws.send({type:"response.create"});}
  }
  if(responseCount>=8)await finish();
 })().catch(()=>void finish().catch(()=>{}));});
 const timeout=setTimeout(()=>rejectReady(new Error("De gesprekscontrole bevestigde de configuratie niet.")),10000);
 try{await ready;}catch(error){await finish();throw error;}finally{clearTimeout(timeout);}
 return{finished};
}
export async function finishVoice(id:string){
 const row=await one<VoiceRow>("SELECT * FROM voice_sessions WHERE id=$1",[id]);if(!row||row.status==="failed")return;
 if(row.provider_call_id){try{await client().realtime.calls.hangup(row.provider_call_id);}catch(error){if((error as {status?:number}).status!==404)throw error;}}
 await (await database()).transaction(async tx=>{
 await tx.query("SELECT id FROM voice_sessions WHERE id=$1 FOR UPDATE",[id]);
 if((await tx.query<{status:string}>("SELECT status FROM voice_sessions WHERE id=$1",[id])).rows[0]?.status==="ended")return;
 if(row.reservation_id){
  await tx.query("INSERT INTO usage_records(id,company_id,department_id,task_id,agent_id,model,input_tokens,output_tokens,cost_micro_usd,source,response_id) SELECT $1,$2,department_id,id,'director',$3,$4,$5,$6,$7,$8 FROM assignments WHERE id=$9 ON CONFLICT(response_id) DO NOTHING",[randomUUID(),row.company_id,process.env.OPENAI_REALTIME_MODEL||"gpt-realtime-2.1-mini",row.input_tokens,row.output_tokens,voiceCostReservation,"Conservatieve spraakreservering voor maximaal 120 seconden en 8 antwoorden. Tokengebruik van ontvangen providergebeurtenissen; geen bevestigde factuur.","voice:"+id,row.task_id]);
  await tx.query("UPDATE reservations SET status='settled' WHERE id=$1",[row.reservation_id]);
 }
 const body=(row.transcript||[]).map(item=>"**"+(item.role==="user"?"Eigenaar":"Hoofddirecteur")+"**\n\n"+item.text).join("\n\n---\n\n")+"\n\n## Aangemaakte opdrachten\n"+(row.task_ids||[]).map(taskId=>"- "+taskId).join("\n");
 await tx.query("INSERT INTO artifacts(id,company_id,task_id,agent_id,title,body,kind) VALUES($1,$2,$3,'director','Gespreksverslag',$4,'final') ON CONFLICT(task_id,kind) DO NOTHING",[randomUUID(),row.company_id,row.task_id,body||"Er is geen transcriptie ontvangen."]);
 await tx.query("UPDATE assignments SET status='completed',completed_at=now(),updated_at=now() WHERE id=$1 AND status<>'cancelled'",[row.task_id]);
 await tx.query("UPDATE voice_sessions SET status='ended',ended_at=now() WHERE id=$1",[id]);
 await event({companyId:row.company_id,taskId:row.task_id,agentId:"director",actorId:row.user_id,kind:"voice_ended",message:"Het spraakgesprek is aan de providerzijde beëindigd en het ontvangen gespreksverslag is opgeslagen."},tx);
 });
}
export async function voiceControl(id:string,userId:string,action:"stop"|"pause"|"resume"){
 const row=await one<VoiceRow>("SELECT * FROM voice_sessions WHERE id=$1 AND user_id=$2",[id,userId]);if(!row)throw new AppError(404,"Gesprek niet gevonden.");
 if(action==="stop"){await finishVoice(id);const local=supervisors.agencyVoiceSupervisors?.get(id);if(local)await local.finish();return{status:"ended"};}
 if(["ended","failed"].includes(row.status))throw new AppError(409,"Het gesprek is al beëindigd.");
 const local=supervisors.agencyVoiceSupervisors?.get(id);if(!local)throw new AppError(409,"De controleserver is niet bereikbaar. Hang op en start een nieuw gesprek.");
 if(action==="pause")local.socket.send({type:"response.cancel"});
 await query("UPDATE voice_sessions SET status=$2 WHERE id=$1",[id,action==="pause"?"paused":"active"]);
 return{status:action==="pause"?"paused":"active"};
}
