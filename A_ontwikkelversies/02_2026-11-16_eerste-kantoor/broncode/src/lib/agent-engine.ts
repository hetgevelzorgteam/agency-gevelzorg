import { Agent,Runner,RunContext,OpenAIProvider,tool } from "@openai/agents";
import OpenAI from "openai";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { query,one } from "./db";
import { event,getSettings,getTask } from "./store";
import { reservationBound,reserveBudget,settleBudget,releaseBudget } from "./budget";
import { readOfficialSource } from "./research";
import { redact,AppError } from "./security";
import type { Assignment,Artifact,Employee,TaskStatus } from "./types";

const reportSchema=z.object({title:z.string(),report:z.string(),sources:z.array(z.string()),limitations:z.array(z.string()),nextSteps:z.array(z.string())});
const planSchema=z.object({summary:z.string(),assignments:z.array(z.object({agentId:z.string(),title:z.string(),brief:z.string()})).min(3).max(5)});
type Report=z.infer<typeof reportSchema>;
export type StageResult={status:"continue"|"pause"|"done"|"retry";message?:string};
export async function taskGate(id:string,generation:number):Promise<StageResult>{
 const task=await getTask(id);const settings=await getSettings();
 if(task.generation!==generation)return {status:"done"};
 if(settings.paused||task.status==="paused")return{status:"pause"};
 if(["completed","cancelled","failed","waiting_configuration","waiting_budget","waiting_approval"].includes(task.status))return{status:"done"};
 return{status:"continue"};
}
async function employee(id:string){const row=await one<Employee>("SELECT * FROM employees WHERE id=$1",[id]);if(!row)throw new Error("De toegewezen AI-medewerker ontbreekt.");return row;}
async function saveReport(task:Assignment,agent:Employee,report:Report,kind:string) {
 const sourceEvents=await query<{detail:{url?:string}}>("SELECT detail FROM activities WHERE kind='source_read' AND (task_id=$1 OR task_id IN(SELECT id FROM assignments WHERE parent_id=$1))",[task.parent_id||task.id]);
 const verified=new Set(sourceEvents.map(e=>e.detail.url).filter(Boolean));
 const unverified=report.sources.filter(url=>!verified.has(url));
 report={...report,sources:report.sources.filter(url=>verified.has(url)),limitations:[...report.limitations,...(unverified.length?["Bronverwijzingen zonder vastgelegde raadpleging zijn verwijderd: "+unverified.join(", ")]:[])]};
 const body=report.report+"\n\n## Geraadpleegde bronnen\n"+(report.sources.length?report.sources.map(s=>"- "+s).join("\n"):"Geen externe bronverwijzingen opgegeven.")+"\n\n## Beperkingen en onzekerheden\n"+(report.limitations.length?report.limitations.map(s=>"- "+s).join("\n"):"Geen aanvullende beperkingen gemeld.")+"\n\n## Voorgestelde volgende stappen\n"+report.nextSteps.map(s=>"- "+s).join("\n");
 await query("INSERT INTO artifacts(id,company_id,task_id,agent_id,title,body,kind) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(task_id,kind) DO NOTHING",[randomUUID(),task.company_id,task.id,agent.id,report.title,body,kind]);
 await event({companyId:task.company_id,taskId:task.id,agentId:agent.id,kind:"result_saved",message:"Resultaat opgeslagen: "+report.title,detail:{artifactKind:kind}});
}
async function execute<T extends z.ZodType>(task:Assignment,person:Employee,prompt:string,outputType:T,allowResearch=false):Promise<z.infer<T>>{
 if(!process.env.OPENAI_API_KEY)throw new AppError(503,"OpenAI is nog niet geconfigureerd.","OPENAI_NOT_CONFIGURED");
 const model=process.env.OPENAI_MODEL||"gpt-6-sol";
 const company=await one<{name:string;description:string;website:string}>("SELECT name,description,website FROM companies WHERE id=$1",[task.company_id]);
 const department=await one<{advertising_cap_cents:number}>("SELECT advertising_cap_cents FROM departments WHERE id=$1",[task.department_id]);
 prompt="Actieve onderneming: "+JSON.stringify(company)+"\nAdvertentieplafond voor deze afdeling in EUR: "+((department?.advertising_cap_cents||0)/100)+". Geen uitgaventoestemming. Gebruik uitsluitend deze bedrijfscontext.\n"+prompt;
 const maxTurns=allowResearch?3:1,maxTokens=2200;
 const reservation=await reserveBudget(task.id,person.id,reservationBound(model,Buffer.byteLength(person.instructions+prompt,"utf8"),maxTokens,maxTurns));
 const tools=allowResearch?[tool({name:"read_official_website",description:"Lees de officiële, door de eigenaar goedgekeurde bedrijfswebsite. Deze tool geeft geen algemene zoekresultaten, advertentiegegevens of browsersessie.",parameters:z.object({}),execute:async()=>readOfficialSource(task.id,person.id)})]:[];
 const agent=new Agent({name:person.name+" — "+person.title,instructions:person.instructions+"\nLever concrete, volledig leesbare Nederlandse markdown op. Noem alleen bronnen die je werkelijk hebt geraadpleegd. Maak duidelijk wat niet kon worden gecontroleerd.",model,tools,outputType,modelSettings:{reasoning:{effort:(process.env.OPENAI_REASONING_EFFORT||"low") as "low"|"medium"|"high"},maxTokens,timeoutMs:70000,store:false,preserveRawUsage:true}});
 const runner=new Runner({modelProvider:new OpenAIProvider({useResponses:true,openAIClient:new OpenAI({apiKey:process.env.OPENAI_API_KEY,maxRetries:0,timeout:70000})}),tracingDisabled:true,traceIncludeSensitiveData:false});
 const runContext=new RunContext();let settled=false;
 await event({companyId:task.company_id,taskId:task.id,agentId:person.id,kind:"agent_started",message:person.name+" is gestart: "+person.title,detail:{model,promptVersion:person.prompt_version}});
 try{
  const result=await runner.run(agent,prompt,{maxTurns,context:runContext,signal:AbortSignal.timeout(90000)});
  const usage=runContext.usage;
  await settleBudget(reservation,{taskId:task.id,agentId:person.id,model,inputTokens:usage.inputTokens,outputTokens:usage.outputTokens,responseId:result.lastResponseId||"reservation:"+reservation});settled=true;
  if(result.finalOutput===undefined)throw new Error("De provider gaf geen volledig resultaat terug.");
  await event({companyId:task.company_id,taskId:task.id,agentId:person.id,kind:"agent_finished",message:person.name+" heeft een resultaat opgeleverd.",detail:{inputTokens:usage.inputTokens,outputTokens:usage.outputTokens,responseId:result.lastResponseId||null}});
  return outputType.parse(result.finalOutput) as z.infer<T>;
 }catch(error){
  const detail=error as {status?:number;code?:string;message?:string;state?:{usage?:{inputTokens:number;outputTokens:number}}};
  const rejected=[400,401,403,429].includes(detail.status||0)||detail.code==="insufficient_quota";
  if(!settled&&rejected&&runContext.usage.requests>0){
   await settleBudget(reservation,{taskId:task.id,agentId:person.id,model,inputTokens:runContext.usage.inputTokens,outputTokens:runContext.usage.outputTokens,responseId:"reservation:"+reservation,source:"Gemeten eerdere SDK-turns; laatste aanvraag afgewezen. Kosten zijn een raming."});
  }else if(!settled&&rejected){await releaseBudget(reservation);
  }else if(!settled){
   await event({companyId:task.company_id,taskId:task.id,agentId:person.id,kind:"usage_uncertain",message:"Providergebruik is na een onderbreking onzeker. De kostenreservering blijft behouden tot controle."});
  }
  throw error;
 }
}
async function transition(task:Assignment,phase:string,status:TaskStatus="running"){
 const rows=await query("UPDATE assignments SET phase=$2,status=$3,started_at=COALESCE(started_at,now()),updated_at=now(),completed_at=CASE WHEN $3='completed' THEN now() ELSE completed_at END WHERE id=$1 AND generation=$4 AND status NOT IN ('cancelled','paused') RETURNING id",[task.id,phase,status,task.generation]);
 return rows.length>0;
}
export type AgentExecutor=typeof execute;
export async function processStage(id:string,generation:number,runAgent:AgentExecutor=execute):Promise<StageResult>{
 const gate=await taskGate(id,generation);if(gate.status!=="continue")return gate;
 const task=await getTask(id);const manager=await employee(task.manager_id);
 try{
  if(task.phase==="intake"){
   await transition(task,"plan","planning");
   await event({companyId:task.company_id,taskId:id,agentId:"director",kind:"manager_assigned",message:"De hoofddirecteur heeft "+manager.name+" aangesteld als verantwoordelijke manager.",detail:{managerId:manager.id,departmentId:task.department_id}});
   return{status:"continue"};
  }
  if(task.phase==="plan"){
   if(task.agent_id && (await employee(task.agent_id)).role==="specialist"){
    await transition(task,"direct");return{status:"continue"};
   }
   const roster=await query<Employee>("SELECT * FROM employees WHERE department_id=$1 AND role='specialist' ORDER BY id",[task.department_id]);
   const checkpoint=await one<{output:unknown}>("SELECT output FROM task_checkpoints WHERE task_id=$1 AND phase='plan'",[id]);
   const plan=checkpoint?planSchema.parse(checkpoint.output):await runAgent(task,manager,"Hoofdopdracht: "+task.brief+"\nBeschikbare medewerkers (gebruik uitsluitend deze IDs): "+JSON.stringify(roster.map(p=>({id:p.id,title:p.title,specialties:p.specialties})))+"\nVerdeel het voorbereidende werk over minstens drie verschillende relevante medewerkers. Maak concrete, aanvullende opdrachten. Budget voor advertenties is een plafond, geen uitgaventoestemming.",planSchema);
   const selected=new Set<string>();
   for(const item of plan.assignments){if(!roster.some(p=>p.id===item.agentId)||selected.has(item.agentId))throw new Error("De manager selecteerde geen unieke, toegestane medewerkers.");selected.add(item.agentId);}
   if(!checkpoint)await query("INSERT INTO task_checkpoints(task_id,phase,output) VALUES($1,'plan',$2::jsonb) ON CONFLICT DO NOTHING",[id,JSON.stringify(plan)]);
   const currentGate=await taskGate(id,generation);if(currentGate.status!=="continue")return currentGate;
   for(const item of plan.assignments){
    const childId=task.id+"-"+item.agentId;
    await query("INSERT INTO assignments(id,company_id,department_id,agent_id,manager_id,parent_id,created_by,title,brief,status,phase,run_limit_micro_usd) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,'queued','specialist',$10) ON CONFLICT(id) DO NOTHING",[childId,task.company_id,task.department_id,item.agentId,task.manager_id,task.id,task.created_by,item.title,item.brief,task.run_limit_micro_usd]);
    await event({companyId:task.company_id,taskId:childId,agentId:manager.id,kind:"subtask_created",message:"Deelopdracht toegewezen: "+item.title,detail:{assignedTo:item.agentId,parentId:task.id}});
   }
   await event({companyId:task.company_id,taskId:id,agentId:manager.id,kind:"plan_created",message:plan.summary,detail:{specialists:plan.assignments.length}});
   await transition(task,"specialists");return{status:"continue"};
  }
  if(task.phase==="direct"){
   const person=await employee(task.agent_id!);
   const existing=await one("SELECT id FROM artifacts WHERE task_id=$1 AND kind='final'",[id]);
   if(!existing){const result=await runAgent(task,person,task.brief,reportSchema,true);await saveReport(task,person,result,"final");}
   if(!await transition(task,"done","completed"))return taskGate(id,generation);return{status:"done"};
  }
  if(task.phase==="specialists"){
   const child=await one<Assignment>("SELECT * FROM assignments WHERE parent_id=$1 AND status IN ('queued','running') ORDER BY created_at,id LIMIT 1",[id]);
   if(!child){await transition(task,"review");return{status:"continue"};}
   const person=await employee(child.agent_id!);
   await query("UPDATE assignments SET status='running',started_at=COALESCE(started_at,now()),updated_at=now() WHERE id=$1",[child.id]);
   if(!await one("SELECT id FROM artifacts WHERE task_id=$1 AND kind='specialist'",[child.id])){
    const result=await runAgent(child,person,"De hoofdopdracht: "+task.brief+"\nJouw toegewezen deelopdracht: "+child.brief+"\nLever jouw eigen specialistische bijdrage op. Voer geen advertenties of communicatie uit.",reportSchema,true);
    await saveReport(child,person,result,"specialist");
   }
   await query("UPDATE assignments SET status='completed',completed_at=now(),updated_at=now() WHERE id=$1 AND status='running' AND EXISTS(SELECT 1 FROM assignments WHERE id=$2 AND status<>'cancelled' AND generation=$3)",[child.id,id,generation]);
   return{status:"continue"};
  }
  const results=await query<Artifact>("SELECT r.* FROM artifacts r JOIN assignments a ON a.id=r.task_id WHERE a.parent_id=$1 OR a.id=$1 ORDER BY r.created_at",[id]);
  if(task.phase==="review"){
   const quality=await one<Employee>("SELECT * FROM employees WHERE department_id=$1 AND id LIKE '%-quality'",[task.department_id])||manager;
   if(!results.some(r=>r.kind==="review")){
    const review=await runAgent(task,quality,"Controleer de volgende werkelijke medewerkerresultaten op onderlinge samenhang, brongebruik, claims, ontbrekende informatie en het budget. Opdracht: "+task.brief+"\nResultaten:\n"+results.map(r=>r.body).join("\n\n").slice(0,28000),reportSchema);
    await saveReport(task,quality,review,"review");
   }
   await transition(task,"report");return{status:"continue"};
  }
  if(task.phase==="report"){
   if(!results.some(r=>r.kind==="manager")){
    const report=await runAgent(task,manager,"Beoordeel de bijdragen en kwaliteitscontrole en maak een samenhangend uitvoerbaar rapport. Opdracht: "+task.brief+"\nWerkelijke resultaten:\n"+results.map(r=>r.body).join("\n\n").slice(0,32000),reportSchema);
    await saveReport(task,manager,report,"manager");
   }
   await transition(task,"director");return{status:"continue"};
  }
  if(task.phase==="director"){
   if(!results.some(r=>r.kind==="final")){
    const director=await employee("director");
    const report=await runAgent(task,director,"Lever een duidelijk eindrapport voor de eigenaar op. Maak zichtbaar wat medewerkers werkelijk onderzochten, welke gegevens ontbraken, wat een voorstel is en welke vervolgstappen goedkeuring vereisen. Opdracht: "+task.brief+"\nBeoordeeld rapport:\n"+results.filter(r=>["manager","review"].includes(r.kind)).map(r=>r.body).join("\n\n").slice(0,24000),reportSchema);
    await saveReport(task,director,report,"final");
   }
   if(!await transition(task,"done","completed"))return taskGate(id,generation);
   await event({companyId:task.company_id,taskId:id,agentId:"director",kind:"task_completed",message:"De hoofddirecteur heeft het eindrapport opgeslagen. Er zijn geen advertentie-uitgaven of externe berichten uitgevoerd."});
   return{status:"done"};
  }
  return{status:"done"};
 }catch(error){
  const e=error as {status?:number;code?:string;message?:string};
  if(e.code==="TASK_PAUSED"||e.code==="AGENCY_PAUSED")return{status:"pause"};
  const quota=e.code==="insufficient_quota"||/quota|credit balance|billing/i.test(e.message||"");
  const rate=e.status===429&&!quota&&task.attempts<2;
  if(rate){await query("UPDATE assignments SET attempts=attempts+1,updated_at=now() WHERE id=$1",[id]);await event({companyId:task.company_id,taskId:id,kind:"retry_scheduled",message:"De provider vraagt om te wachten. Eén gecontroleerde nieuwe poging wordt ingepland."});return{status:"retry"};}
  const status:TaskStatus=e.code==="BUDGET_EXCEEDED"?"waiting_budget":quota||e.code==="OPENAI_NOT_CONFIGURED"||e.status===401?"waiting_configuration":"failed";
  const message=quota?"OpenAI API-toegang werkt, maar er is geen bruikbaar API-tegoed. Voeg zelf tegoed toe of koppel een gefinancierd project. De opdracht en alle reeds gemaakte resultaten blijven bewaard.":redact(e.message||"De uitvoering is onderbroken. Controleer de activiteitengeschiedenis.");
  await query("UPDATE assignments SET status=$2,error_code=$3,error_message=$4,updated_at=now() WHERE id=$1 AND status NOT IN ('cancelled','paused')",[id,status,e.code||"PROVIDER_ERROR",message.slice(0,1200)]);
  await query("UPDATE assignments SET status='paused',updated_at=now() WHERE parent_id=$1 AND status='running'",[id]);
  await event({companyId:task.company_id,taskId:id,kind:"task_blocked",message,detail:{code:e.code||"PROVIDER_ERROR"}});
  return{status:"done",message};
 }
}
