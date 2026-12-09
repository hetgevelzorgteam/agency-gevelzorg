import Browserbase from "@browserbasehq/sdk";
import {randomUUID} from "node:crypto";
import {query,one,database} from "./db";
import {getTask,event} from "./store";
import {reserveBudget,releaseBudget} from "./budget";
import {AppError} from "./security";
import type {Employee} from "./types";
export async function startBrowser(taskId:string,agentId:string,userId:string){
 if(!process.env.BROWSERBASE_API_KEY||!process.env.BROWSERBASE_PROJECT_ID)throw new AppError(409,"Er is geen browserprovider verbonden. Configureer Browserbase bij Integraties.","BROWSER_NOT_CONFIGURED");
 const estimate=Number(process.env.BROWSERBASE_SESSION_RESERVATION_MICRO_USD||0);
 if(!Number.isSafeInteger(estimate)||estimate<1000||estimate>1000000)throw new AppError(409,"Configureer eerst een gecontroleerde kostenreservering voor een browsersessie van één minuut.","BROWSER_BUDGET_NOT_CONFIGURED");
 const task=await getTask(taskId);
 const approval=await one("SELECT id FROM approvals WHERE company_id=$1 AND category='external_service' AND status='approved' AND payload->>'provider'='browserbase' AND (payload->>'max_micro_usd')::bigint >= $2",[task.company_id,estimate]);
 if(!approval)throw new AppError(409,'Deze externe browserdienst heeft nog geen concrete financiële goedkeuring. Gewoon brononderzoek kan verder zonder deze dienst.','APPROVAL_REQUIRED');
 const person=await one<Employee>("SELECT * FROM employees WHERE id=$1 AND (company_id=$2 OR company_id IS NULL)",[agentId,task.company_id]);if(!person)throw new AppError(400,"Deze medewerker hoort niet bij deze onderneming.");
 const reservation=await reserveBudget(taskId,agentId,estimate),id=randomUUID();
 const bb=new Browserbase({apiKey:process.env.BROWSERBASE_API_KEY});let providerId:string|undefined;
 try{
  const provider=await bb.sessions.create({projectId:process.env.BROWSERBASE_PROJECT_ID,api_timeout:60,keepAlive:false,browserSettings:{recordSession:false,logSession:true}});providerId=provider.id;
  const debug=await bb.sessions.debug(provider.id);
  await (await database()).transaction(async tx=>{
   await tx.query("INSERT INTO browser_sessions(id,company_id,agent_id,task_id,provider_session_id,live_url,inspector_url,status) VALUES($1,$2,$3,$4,$5,$6,$7,'active')",[id,task.company_id,agentId,taskId,provider.id,debug.debuggerFullscreenUrl||null,debug.debuggerUrl||null]);
   await tx.query("INSERT INTO usage_records(id,company_id,department_id,task_id,agent_id,model,cost_micro_usd,source,response_id) VALUES($1,$2,$3,$4,$5,'browserbase-session',$6,$7,$8)",[randomUUID(),task.company_id,task.department_id,task.id,agentId,estimate,"Vooraf ingestelde conservatieve reservering voor maximaal 60 seconden. Geen gemeten factuurbedrag.","browser:"+id]);
   await tx.query("UPDATE reservations SET status='settled' WHERE id=$1",[reservation]);
  });
  const {chromium}=await import("playwright-core");const browser=await chromium.connectOverCDP(provider.connectUrl);
  try{const page=browser.contexts()[0]?.pages()[0]||await browser.contexts()[0].newPage();if(task.company_id==="gevelzorg"){await page.goto("https://www.gevelzorg.be",{waitUntil:"domcontentloaded",timeout:20000});await event({companyId:task.company_id,taskId,agentId,kind:"browser_navigated",message:"De browser heeft de officiële GevelZorg-website geopend.",detail:{url:page.url(),sessionId:id}});}}
  catch(error){await browser.close();throw error;}
  await event({companyId:task.company_id,taskId,agentId,actorId:userId,kind:"browser_started",message:"Een echte geïsoleerde Browserbase-sessie is gestart voor maximaal 60 seconden.",detail:{sessionId:id,recordingEnabled:false,reservationMicroUsd:estimate}});
  const finished=(async()=>{await new Promise(resolve=>setTimeout(resolve,60000));try{await bb.sessions.update(provider.id,{projectId:process.env.BROWSERBASE_PROJECT_ID!,status:"REQUEST_RELEASE"});}finally{await browser.close().catch(()=>{});await query("UPDATE browser_sessions SET status='ended',ended_at=now() WHERE id=$1",[id]);}})();
  return{id,liveUrl:debug.debuggerFullscreenUrl,inspectorUrl:debug.debuggerUrl,finished};
 }catch(error){
  if(providerId){await bb.sessions.update(providerId,{projectId:process.env.BROWSERBASE_PROJECT_ID!,status:"REQUEST_RELEASE"}).catch(()=>{});await query("UPDATE browser_sessions SET status='failed',ended_at=now() WHERE id=$1",[id]);}
  else if([400,401,403,429].includes((error as {status?:number}).status||0))await releaseBudget(reservation);
  throw error;
 }
}
