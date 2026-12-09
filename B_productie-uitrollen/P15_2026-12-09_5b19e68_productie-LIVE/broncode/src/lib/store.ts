import { randomUUID } from "node:crypto";
import { database,query,one, type SqlClient } from "./db";
import { ensureSeed,seedCompany } from "./seed";
import { integrations } from "./integrations";
import {taskFamilyCte} from './archive';
import { AppError } from "./security";
import { officeOverview } from "./overview";
import type { Assignment,Activity,Artifact,Approval,BrowserSession,Company,Department,DevelopmentProposal,Employee,Lead,Snapshot,UsageRecord } from "./types";

export async function event(input:{companyId?:string|null;taskId?:string|null;agentId?:string|null;actorId?:string|null;kind:string;message:string;detail?:Record<string,unknown>},tx?:SqlClient) {
 const args=[input.companyId||null,input.taskId||null,input.agentId||null,input.actorId||null,input.kind,input.message,JSON.stringify(input.detail||{})];
 const statement="INSERT INTO activities(company_id,task_id,agent_id,actor_id,kind,message,detail) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)";
 if(tx) await tx.query(statement,args); else await query(statement,args);
}
export async function getSettings() {
 await ensureSeed(); const rows=await query<{key:string;value:unknown}>("SELECT key,value FROM settings WHERE key IN ('paused','monthly_limit_micro_usd','task_limit_micro_usd','voice_enabled')");
 const values=Object.fromEntries(rows.map(r=>[r.key,r.value]));
 return {paused:values.paused===true,monthly_limit_micro_usd:Number(values.monthly_limit_micro_usd||0),task_limit_micro_usd:Number(values.task_limit_micro_usd||0),voice_enabled:values.voice_enabled===true};
}
export async function snapshot(user:Snapshot["user"],taskId?:string):Promise<Snapshot>{
 await ensureSeed();
 // Lean team (owner request 25 Nov 2026) before the roster is read; one settings lookup once applied.
 {const {applyLeanTeam}=await import('./lean-team');await applyLeanTeam('eigenaar');}
 // Voordeel-merken (owner decision 28 Nov 2026) as their own companies; created once.
 {const {ensureBrandCompanies,applyBrandFocus,ensureLaterBrands,releaseBrands}=await import('./brands');await ensureBrandCompanies('eigenaar');await applyBrandFocus('eigenaar');await ensureLaterBrands('eigenaar');await releaseBrands('eigenaar');}
 {const {ensureVenturesCompany,applyVenturesDecisions,applyVenturesBrands,applyIronDealWidening,applyPunchSitePrices,applyPunchSiteSocial,applyPunchSitePricesV2}=await import('./ventures-company');await ensureVenturesCompany('eigenaar');await applyVenturesDecisions('eigenaar');await applyVenturesBrands('eigenaar');await applyIronDealWidening('eigenaar');await applyPunchSitePrices('eigenaar');await applyPunchSiteSocial('eigenaar');await applyPunchSitePricesV2('eigenaar');const {applyCompanySplit}=await import('./split-companies');await applyCompanySplit('eigenaar');const {applyVenturesRetirement}=await import('./split-companies');await applyVenturesRetirement('eigenaar');}
 // DGworks (owner 8 Dec 2026): new company for paid online work; created once.
 {const {ensureDgWorks}=await import('./dgworks-company');await ensureDgWorks('eigenaar');}
 // YouTube-team (owner 9 Dec 2026): campaign scout, stream watcher and publisher visible in the team; created once.
 {const {ensureYoutubeStaff}=await import('./youtube/team');await ensureYoutubeStaff('eigenaar');}
 const [companies,departments,employees,tasks,activities,artifacts,usage,browsers,approvals,leads,proposals,settings,connections,db]=await Promise.all([
 // De Lille Ventures (opgeheven 30 nov) and the shared services stay in the database but are no company card (HIDDEN_COMPANIES).
 query<Company>("SELECT * FROM companies WHERE id NOT IN ('de-lille-ventures','gedeelde-diensten') ORDER BY created_at"),query<Department>("SELECT * FROM departments ORDER BY kind DESC"),
 query<Employee>("SELECT * FROM employees ORDER BY CASE role WHEN 'director' THEN 0 WHEN 'company_director' THEN 1 WHEN 'manager' THEN 2 ELSE 3 END,name"),
 query<Assignment>(taskId?taskFamilyCte+" SELECT * FROM assignments WHERE id IN(SELECT id FROM family) OR id IN(SELECT id FROM assignments ORDER BY created_at DESC LIMIT 500) ORDER BY created_at DESC":"SELECT * FROM assignments ORDER BY created_at DESC LIMIT 500",taskId?[taskId]:[]),
 query<Activity>(taskId?taskFamilyCte+" SELECT * FROM activities WHERE task_id IN(SELECT id FROM family) OR id IN(SELECT id FROM activities ORDER BY id DESC LIMIT 250) ORDER BY id DESC":"SELECT * FROM activities ORDER BY id DESC LIMIT 250",taskId?[taskId]:[]),
 // Result bodies are loaded only when opened; the polled snapshot carries titles and metadata.
 query<Artifact>(taskId?taskFamilyCte+" SELECT "+artifactSummary+" FROM artifacts WHERE task_id IN(SELECT id FROM family) OR id IN(SELECT id FROM artifacts ORDER BY created_at DESC LIMIT 100) ORDER BY created_at DESC":"SELECT "+artifactSummary+" FROM artifacts ORDER BY created_at DESC LIMIT 100",taskId?[taskId]:[]),query<UsageRecord>("SELECT id,company_id,department_id,task_id,agent_id,model,input_tokens,output_tokens,cost_micro_usd,created_at FROM usage_records ORDER BY created_at DESC LIMIT 500"),
 query<BrowserSession>("SELECT * FROM browser_sessions ORDER BY created_at DESC LIMIT 50"),query<Approval>("SELECT * FROM approvals ORDER BY created_at DESC LIMIT 100"),
 query<Lead>("SELECT * FROM leads ORDER BY created_at DESC LIMIT 500"),query<DevelopmentProposal>("SELECT * FROM development_proposals ORDER BY created_at DESC"),
 getSettings(),integrations(),database()]);
 const {growthSnapshot}=await import('./team-growth');const {todayBrief}=await import('./today-brief');
 const [executions,overview,growth,today]=await Promise.all([query<{agent_id:string;task_id:string;phase:string}>("SELECT agent_id,task_id,phase FROM agent_execution WHERE lease_until>now()"),officeOverview(settings.paused),growthSnapshot(),todayBrief()]);
 const {withBlockReasons}=await import("./block-reasons");const reasoned=await withBlockReasons(tasks) as Assignment[];
 return {companies,departments,employees,tasks:reasoned,activities,artifacts,usage,browsers,approvals,leads,proposals,settings,integrations:connections,user,database:db.kind,executions,overview,growth,today};
}
export const artifactSummary="id,company_id,task_id,agent_id,title,kind,approved,created_at,length(body)::int AS body_length";
export async function getArtifact(id:string){const artifact=await one<Artifact>("SELECT * FROM artifacts WHERE id=$1",[id]);if(!artifact)throw new AppError(404,"Resultaat niet gevonden.");return artifact;}
export async function requireCompany(id:string){const company=await one<Company>("SELECT * FROM companies WHERE id=$1",[id]);if(!company)throw new AppError(404,"Deze onderneming bestaat niet.");return company;}
export async function getTask(id:string){const task=await one<Assignment>("SELECT * FROM assignments WHERE id=$1",[id]);if(!task)throw new AppError(404,"Deze opdracht bestaat niet.");return task;}
export async function createAssignment(input:{companyId:string;departmentId:string;title:string;brief:string;agentId?:string;requestId:string},userId:string) {
 await ensureSeed();await requireCompany(input.companyId);
 const existing=await one<Assignment>("SELECT * FROM assignments WHERE id=$1",[input.requestId]);if(existing){if(existing.created_by!==userId)throw new AppError(403,"Deze aanvraag hoort niet bij uw account.");return existing;}
 const department=await one<Department>("SELECT * FROM departments WHERE id=$1 AND company_id=$2",[input.departmentId,input.companyId]);if(!department)throw new AppError(400,"De afdeling hoort niet bij deze onderneming.");
 if(input.agentId){const agent=await one<Employee>("SELECT * FROM employees WHERE id=$1 AND (company_id=$2 OR company_id IS NULL)",[input.agentId,input.companyId]);if(!agent)throw new AppError(400,"De medewerker hoort niet bij deze onderneming.");}
 const settings=await getSettings();
 const manager=await one<Employee>("SELECT * FROM employees WHERE department_id=$1 AND role='manager'",[department.id]);if(!manager)throw new AppError(400,"De afdeling heeft nog geen manager.");
 await (await database()).transaction(async tx=>{
   await tx.query("INSERT INTO assignments(id,company_id,department_id,agent_id,manager_id,created_by,title,brief,status,run_limit_micro_usd) VALUES($1,$2,$3,$4,$5,$6,$7,$8,'queued',$9) ON CONFLICT(id) DO NOTHING",[input.requestId,input.companyId,input.departmentId,input.agentId||null,manager.id,userId,input.title,input.brief,settings.task_limit_micro_usd]);
   if(input.companyId==='gevelzorg'&&department.kind==='b2b'&&(!input.agentId||input.agentId===manager.id))await tx.query("UPDATE assignments SET work_kind='commercial_department',operation_id=id WHERE id=$1 AND phase='intake'",[input.requestId]);
   await event({companyId:input.companyId,taskId:input.requestId,agentId:"director",actorId:userId,kind:"task_created",message:"Nieuwe opdracht geregistreerd: "+input.title,detail:{departmentId:input.departmentId,managerId:manager.id}},tx);
 });
 return getTask(input.requestId);
}
export async function controlAssignment(id:string,action:"pause"|"resume"|"cancel"|"retry",userId:string) {
 const task=await getTask(id); if(task.parent_id)throw new AppError(400,"Beheer deze deelopdracht via de hoofdopdracht.");
 if(["completed","cancelled"].includes(task.status))throw new AppError(409,"Deze opdracht is al afgesloten.");
 const allowed=action==="pause"?["queued","planning","running"]:action==="resume"?["paused"]:action==="retry"?["failed","waiting_configuration","waiting_budget"]:["queued","planning","running","paused","waiting_configuration","waiting_budget","failed","waiting_approval"];
 if(!allowed.includes(task.status))throw new AppError(409,"Deze status kan niet met deze actie worden gewijzigd.");
 const status=action==="pause"?"paused":action==="cancel"?"cancelled":"queued";
 // Masterprompt punt 3: the attempt that is about to be cleared stays readable.
 if(action==="retry"||action==="cancel"){const {recordAttempts}=await import("./block-reasons");await recordAttempts(id,userId);}
 const changed=await query("UPDATE assignments SET status=$2,updated_at=now(),error_code=NULL,error_message=NULL,generation=generation+$3,run_id=CASE WHEN $3=1 THEN NULL ELSE run_id END WHERE id=$1 AND status=$4 AND generation=$5 RETURNING id",[id,status,action==="retry"?1:0,task.status,task.generation]);
 if(!changed.length)throw new AppError(409,"De opdracht is intussen gewijzigd. Vernieuw en probeer opnieuw.");
 if(action==='retry')await query("WITH RECURSIVE tree AS(SELECT id FROM assignments WHERE parent_id=$1 UNION ALL SELECT a.id FROM assignments a JOIN tree t ON a.parent_id=t.id) UPDATE assignments SET status='queued',error_code=NULL,error_message=NULL,updated_at=now() WHERE id IN(SELECT id FROM tree) AND status IN ('paused','failed','waiting_configuration','waiting_budget')",[id]);
 if(action==='cancel')await query("WITH RECURSIVE tree AS(SELECT id FROM assignments WHERE parent_id=$1 UNION ALL SELECT a.id FROM assignments a JOIN tree t ON a.parent_id=t.id) UPDATE assignments SET status='cancelled',updated_at=now() WHERE id IN(SELECT id FROM tree) AND status NOT IN ('completed','cancelled')",[id]);
 await event({companyId:task.company_id,taskId:id,actorId:userId,kind:"task_"+action,message:action==="pause"?"Opdracht gepauzeerd. Een lopende provideraanvraag kan nog afronden.":action==="cancel"?"Opdracht gestopt. Er worden geen volgende stappen gestart.":"Opdracht opnieuw vrijgegeven voor verwerking."});
 return getTask(id);
}
export async function updateSettings(values:{paused?:boolean;monthly_limit_micro_usd?:number;task_limit_micro_usd?:number;voice_enabled?:boolean},userId:string){
 const current=await getSettings();
 if(values.monthly_limit_micro_usd!==undefined&&values.monthly_limit_micro_usd>current.monthly_limit_micro_usd)throw new AppError(409,"Vraag een afzonderlijke budgetgoedkeuring voor een verhoging.","APPROVAL_REQUIRED");
 if(values.task_limit_micro_usd!==undefined&&values.task_limit_micro_usd>current.task_limit_micro_usd)throw new AppError(409,"Een verhoging van de opdrachtlimiet vereist een afzonderlijke goedkeuring.","APPROVAL_REQUIRED");
 for(const [key,value]of Object.entries(values))if(value!==undefined)await query("UPDATE settings SET value=$2::jsonb WHERE key=$1",[key,JSON.stringify(value)]);
 await event({actorId:userId,kind:"settings_changed",message:"Agency-instellingen aangepast.",detail:values});
 return getSettings();
}
export async function newCompany(input:{name:string;description:string;website:string},userId:string){
 const id=randomUUID(); const slug=input.name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+"-"+id.slice(0,6);
 await seedCompany(id,input.name,slug,input.description,input.website);
 await event({companyId:id,actorId:userId,kind:"company_created",message:"Onderneming met eigen afdelingen en medewerkers aangemaakt: "+input.name});
 return requireCompany(id);
}
export async function budgetApproval(input:{companyId:string;monthlyLimitMicroUsd:number;reason:string},userId:string){
 await requireCompany(input.companyId);
 const id=randomUUID();
 await query("INSERT INTO approvals(id,company_id,category,title,description,payload) VALUES($1,$2,'budget','Wijziging van de maandelijkse API-limiet',$3,$4::jsonb)",[id,input.companyId,input.reason,JSON.stringify({monthly_limit_micro_usd:input.monthlyLimitMicroUsd,requested_by:userId})]);
 await event({companyId:input.companyId,actorId:userId,kind:"approval_requested",message:"Een expliciet voorstel voor de API-budgetlimiet is opgeslagen."});
 return {id};
}
export async function decideApproval(id:string,approved:boolean,userId:string){
 await (await database()).transaction(async tx=>{
  const approval=(await tx.query<Approval>("SELECT * FROM approvals WHERE id=$1 FOR UPDATE",[id])).rows[0];if(!approval||approval.status!=="pending")throw new AppError(409,"Dit voorstel is niet meer in behandeling.");
  if(approval.category==="budget"&&approved){const amount=Number(approval.payload.monthly_limit_micro_usd);if(!Number.isSafeInteger(amount)||amount<0||amount>100000000)throw new AppError(400,"Ongeldige budgetlimiet.");await tx.query("UPDATE settings SET value=$1::jsonb WHERE key='monthly_limit_micro_usd'",[JSON.stringify(amount)]);}
  await tx.query("UPDATE approvals SET status=$2,decided_by=$3,decided_at=now() WHERE id=$1",[id,approved?"approved":"rejected",userId]);
  await event({companyId:approval.company_id,actorId:userId,kind:"approval_decided",message:"Voorstel "+(approved?"goedgekeurd: ":"afgewezen: ")+approval.title,detail:{approvalId:id}},tx);
 });
 return {ok:true};
}
