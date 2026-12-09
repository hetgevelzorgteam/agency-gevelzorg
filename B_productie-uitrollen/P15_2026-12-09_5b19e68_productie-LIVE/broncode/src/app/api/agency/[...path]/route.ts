import {dashboardData} from '@/lib/dashboard';
import { z } from "zod";
import {after} from "next/server";
import { randomUUID } from "node:crypto";
import { currentUser } from "@/lib/auth";
import { query,one } from "@/lib/db";
import { snapshot,getArtifact,createAssignment,controlAssignment,updateSettings,newCompany,event,requireCompany,budgetApproval,decideApproval } from "@/lib/store";
import { dispatch } from "@/lib/dispatch";
import { checkIntegration } from "@/lib/integrations";
import { AppError,companySchema,errorResponse,idSchema,requireSameOrigin,taskSchema } from "@/lib/security";
import { startBrowser } from "@/lib/browser";
import {activateCommercial,commercialSnapshot,stopCommercial,addLeadEvent,canonicalDomain,recordFinanceEntry} from '@/lib/commercial';
import {searchProspects} from '@/lib/prospect-search';
import {listArchive,fullOperationalExport} from '@/lib/archive';
import type { Artifact,Employee } from "@/lib/types";
import {officeDashboard} from '@/lib/office-operations';
import {officePolicy} from '@/lib/office-controls';
import {ensureOfficeDay} from '@/lib/office-scheduler';
import {saveBusinessDocument} from '@/lib/business-documents';
import {communicationSnapshot,setCommunicationPolicy,connectMailbox,connectGoogleMailboxes,disconnectMailbox,queueMailboxTest,approveOutbox,cancelOutbox,planOwnerHandoff,routeWhatsAppCase,createOutreachDraft,authorizeLeadContact,planCompanyMailbox,setHandoffAddress,AUTO_OUTREACH_MAX_PER_DAY} from '@/lib/communications';
import {communicationCycle} from '@/lib/communication-cycle';
import {assertAutomationAllowed} from '@/lib/recovery-import';
import {setLocalWork,localHeartbeat,localWorkState} from '@/lib/local-work';
import {setAdvertisingBudget,MAX_MONTHLY_AD_CENTS} from '@/lib/advertising-budget';
export const runtime="nodejs";
export const maxDuration=120;
type Context={params:Promise<{path:string[]}>};
export async function GET(request:Request,context:Context){try{
 const user=await currentUser(request.headers);if(!user)throw new AppError(401,"Meld u eerst aan.");
 const {path}=await context.params;const route=path.join("/");
 if(route==="snapshot"){const taskId=new URL(request.url).searchParams.get('taskId');return Response.json(await snapshot(user,taskId?idSchema.parse(taskId):undefined),{headers:{"Cache-Control":"no-store"}});}
 if(route==='tasks'||route==='results')return Response.json(await listArchive(route,new URL(request.url)),{headers:{'Cache-Control':'no-store'}});
 if(route==='commercial')return Response.json(await commercialSnapshot(),{headers:{'Cache-Control':'no-store'}});
 if(route==='operations')return Response.json(await officeDashboard(),{headers:{'Cache-Control':'no-store'}});
 if(route==='communications')return Response.json(await communicationSnapshot(),{headers:{'Cache-Control':'no-store'}});
 if(route==='dashboard')return Response.json(await dashboardData(),{headers:{'Cache-Control':'no-store'}});
 if(route==='werving/punchsite'){const w=await import('@/lib/punchsite-outreach');const [stats,dryRun]=await Promise.all([w.punchsiteOutreachStats(),w.punchsiteDryRun()]);return Response.json({stats,dryRun},{headers:{'Cache-Control':'no-store'}});}
 if(path[0]==='punchsite'){
  const studio=await import('@/lib/punchsite-studio');
  if(path.length===1)return Response.json(await studio.studioSnapshot(),{headers:{'Cache-Control':'no-store'}});
  const build=await studio.getBuild(z.string().regex(/^PS[0-9A-F]{8}$/).parse(path[1]));
  if(!build?.site||!build.sector)throw new AppError(404,'Deze website is nog niet gebouwd.');
  const render=await import('@/lib/punchsite-render');
  if(path[2]==='zip')return new Response(new Uint8Array(render.exportSite(build.site,build.sector)),{headers:{'Content-Type':'application/zip','Content-Disposition':'attachment; filename="punchsite-'+build.reference+'.zip"','Cache-Control':'no-store'}});
  const page=render.renderPage(build.site,build.sector,path[3]||'home',{kind:'preview',base:'/api/agency/punchsite/'+build.reference+'/preview',status:build.status});
  if(path[2]==='preview'&&page)return new Response(page,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'self'"}});
  throw new AppError(404,'Deze pagina bestaat niet.');
 }
 if(path[0]==='operations'&&path[1]==='reports'&&path[2]&&path[3]==='download'){
  const report=await one<{body:string}>('SELECT body FROM office_reports WHERE id=$1',[idSchema.parse(path[2])]);if(!report)throw new AppError(404,'Rapport ontbreekt.');
  return new Response(report.body,{headers:{'Content-Type':'text/markdown; charset=utf-8','Content-Disposition':'attachment; filename="agency-dagrapport.md"','Cache-Control':'no-store'}});
 }
 if(route==='commercial/prospects')return Response.json(await searchProspects(new URL(request.url)),{headers:{'Cache-Control':'no-store'}});
 if(path[0]==='workplace'&&path[1]&&path.length===2){const {companyWorkspace}=await import('@/lib/company-workspace');return Response.json(await companyWorkspace(idSchema.parse(path[1])),{headers:{'Cache-Control':'no-store'}});}
 if(route==="messages"){
  const url=new URL(request.url);const agentId=idSchema.parse(url.searchParams.get("agentId"));const companyId=url.searchParams.get("companyId")||"";
  const person=await one<Employee>("SELECT * FROM employees WHERE id=$1 AND (company_id=$2 OR company_id IS NULL)",[agentId,companyId]);if(!person)throw new AppError(404,"Medewerker niet gevonden.");
  const conversationId=user.id+":"+companyId+":"+agentId;
  return Response.json(await query("SELECT * FROM(SELECT * FROM messages WHERE conversation_id=$1 ORDER BY created_at DESC LIMIT 200) recent ORDER BY created_at",[conversationId]),{headers:{"Cache-Control":"no-store"}});
 }
 if(path[0]==="results"&&path[1]&&path.length===2)return Response.json(await getArtifact(idSchema.parse(path[1])),{headers:{"Cache-Control":"no-store"}});
 if(path[0]==="results"&&path[1]&&path[2]==="download"){
  const artifact=await one<Artifact>("SELECT * FROM artifacts WHERE id=$1",[idSchema.parse(path[1])]);if(!artifact)throw new AppError(404,"Resultaat niet gevonden.");
  return new Response("# "+artifact.title+"\n\n"+artifact.body,{headers:{"Content-Type":"text/markdown; charset=utf-8","Content-Disposition":'attachment; filename="agency-resultaat.md"',"Cache-Control":"no-store"}});
 }
 if(route==="export"){if(user.role!=="owner")throw new AppError(403,"Alleen de eigenaar mag gegevens exporteren.");await event({actorId:user.id,kind:"data_export",message:"Een eigenaarsexport van de operationele gegevens is gemaakt."});return new Response(JSON.stringify(await fullOperationalExport(await snapshot(user)),null,2),{headers:{"Content-Type":"application/json","Content-Disposition":'attachment; filename="agency-de-lille-export.json"',"Cache-Control":"no-store"}});}
 throw new AppError(404,"Deze actie bestaat niet.");
}catch(error){return errorResponse(error);}}
export async function POST(request:Request,context:Context){try{
 requireSameOrigin(request);
 const user=await currentUser(request.headers);if(!user)throw new AppError(401,"Meld u eerst aan.");if(user.role!=="owner")throw new AppError(403,"Alleen de eigenaar mag deze wijziging uitvoeren.");
 const {path}=await context.params;const route=path.join("/");const body=await request.json();
 const outbound=(route==='communications/policy'&&Object.values(body||{}).some(value=>value===true))||(route==='communications/company-outreach'&&body?.enabled===true)||['communications/connect','communications/connect-google','communications/test','communications/approve'].includes(route);
 const internal=(route==='operations/enabled'||route==='commercial/daily')&&body?.enabled===true;
 if(outbound)await assertAutomationAllowed('outbound');
 if(internal)await assertAutomationAllowed('internal');
 if(path[0]==='punchsite'){
  const studio=await import('@/lib/punchsite-studio');const ref=z.string().regex(/^PS[0-9A-F]{8}$/);
  try{
   if(route==='punchsite/policy')return Response.json(await studio.setStudioPolicy(z.object({autoMail:z.boolean().optional(),reviewUrl:z.string().trim().max(500).optional(),customerMailboxId:idSchema.optional()}).strict().parse(body),user.id));
   if(route==='punchsite/live'){const input=z.object({reference:ref,url:z.string().trim().url().max(300)}).strict().parse(body);return Response.json(await studio.markLive(input.reference,input.url,user.id));}
  }catch(error){if(error instanceof Error&&/^[A-Z_]+: /.test(error.message))throw new AppError(409,error.message.replace(/^[A-Z_]+: /,''));throw error;}
 }
 if(route==='advertising/budget'){
  const input=z.object({companyId:idSchema,monthlyCapCents:z.number().int().min(0).max(MAX_MONTHLY_AD_CENTS)}).strict().parse(body);
  await requireCompany(input.companyId);
  return Response.json(await setAdvertisingBudget(input,user.id));
 }
 if(path[0]==='workplace'&&path[1]&&path[2]==='kickoff'&&path.length===3){
  const companyId=idSchema.parse(path[1]);await requireCompany(companyId);
  const {focus}=z.object({focus:z.string().trim().max(1500).default('')}).strict().parse(body||{});
  const {kickOffCompany}=await import('@/lib/company-workspace');return Response.json(await kickOffCompany(companyId,user.id,focus),{status:201});
 }
 if(path[0]==='team'){
  const growth=await import('@/lib/team-growth');
  if(route==='team/mindset'){
   const input=z.object({agentId:idSchema,mindset:z.string(),drive:z.string(),growthFocus:z.string()}).strict().parse(body);
   if(!await one("SELECT id FROM employees WHERE id=$1 AND (company_id='gevelzorg' OR id='director')",[input.agentId]))throw new AppError(404,'Medewerker niet gevonden.');
   return Response.json(await growth.saveMindset(input.agentId,input,'eigenaar',user.id,'Aangepast door de eigenaar.'));
  }
  if(route==='team/goals')return Response.json({id:await growth.addGoal(growth.goalInput.parse(body),user.id,'eigenaar')},{status:201});
  if(path[1]==='goals'&&path[2]&&path.length===3)return Response.json(await growth.setGoalStatus(idSchema.parse(path[2]),z.object({status:z.enum(['active','paused','done'])}).strict().parse(body).status,user.id));
  if(route==='team/autonomy')return Response.json(await growth.setAutonomy(z.object({enabled:z.boolean()}).strict().parse(body).enabled,user.id));
  if(route==='team/initiative'){
   const {managerId}=z.object({managerId:z.enum(growth.MANAGERS)}).strict().parse(body);
   const id=await growth.createInitiative(managerId,'eigenaar',user.id);if(!id)throw new AppError(409,'Er loopt al een initiatiefronde.');
   const run=await dispatch(id);return Response.json({id,run},{status:201});
  }
 }
 if(route==='operations/local-work'){
  const {enabled}=z.object({enabled:z.boolean()}).strict().parse(body);
  await setLocalWork(enabled,user.id);
  // Plan and start today's work right away instead of waiting for the next local clock tick.
  if(enabled)await localHeartbeat();
  return Response.json(await localWorkState());
 }
 if(route==='communications/policy'){
  const policy=await setCommunicationPolicy(z.object({enabled:z.boolean().optional(),b2bContinuous:z.boolean().optional(),autoHandoff:z.boolean().optional()}).strict().parse(body),user.id);
  // Start the new day schedule on the next authenticated server tick.
  return Response.json(policy);
 }
 if(route==='communications/check')return Response.json(await communicationCycle());
 if(route==='communications/connect'){
  // Zoho brand mailboxes also send the Zoho login (not secret) and the allow-listed server region.
  const input=z.object({id:idSchema,password:z.string().min(1).max(1000),login:z.string().trim().max(254).optional(),region:z.enum(['eu','com']).optional()}).strict().parse(body);
  return Response.json(await connectMailbox(input.id,input.password,user.id,undefined,{login:input.login,region:input.region}),{headers:{'Cache-Control':'no-store'}});
 }
 // Google Workspace: one app password of info@gevelzorg.be connects every brand alias; it is sealed per row, never returned.
 if(route==='communications/connect-google'){
  // Without a password the sealed one of an already connected alias is reused (never sent back).
  const input=z.object({password:z.string().min(1).max(1000).optional()}).strict().parse(body);
  return Response.json(await connectGoogleMailboxes(input.password||null,user.id),{headers:{'Cache-Control':'no-store'}});
 }
 if(route==='communications/plan-mailbox'){const input=z.object({companyId:idSchema,email:z.string().trim().max(254)}).strict().parse(body);return Response.json(await planCompanyMailbox(input.companyId,input.email,user.id));}
 if(route==='communications/handoff-address'){const input=z.object({companyId:idSchema,email:z.string().trim().max(254)}).strict().parse(body);return Response.json(await setHandoffAddress(input.companyId,input.email,user.id));}
 // Owner 8 Dec 2026: take a PunchSite prospect list (werving/voorproef-lijst.md format) into the CRM. Only adds leads;
 // the agency's own site check, the KBO look-up and the legal filter still decide who is ever mailed.
 if(route==='werving/punchsite/import'){
  const input=z.object({markdown:z.string().min(10).max(200000),country:z.enum(['BE','NL']),foundAt:z.string().regex(/^\d{4}-\d{2}-\d{2}$/)}).strict().parse(body);
  const w=await import('@/lib/punchsite-outreach');const rows=w.parseProspectList(input.markdown);
  if(!rows.length||rows.length>200)throw new AppError(400,'Geen bruikbare zaken in de lijst (hoogstens 200 per keer).');
  return Response.json({rows:rows.length,...await w.importProspects(rows,{country:input.country,foundAt:input.foundAt,actor:user.id})});
 }
 if(route==='communications/company-outreach'){
  const input=z.object({companyId:idSchema,enabled:z.boolean(),dailyLimit:z.number().int().min(0).max(100)}).strict().parse(body); // per-company maximum checked in setCompanyOutreachPolicy
  const {setCompanyOutreachPolicy}=await import('@/lib/auto-outreach');
  return Response.json(await setCompanyOutreachPolicy(input.companyId,input,user.id));
 }
 if(route==='communications/disconnect')return Response.json(await disconnectMailbox(z.object({id:idSchema}).parse(body).id,user.id));
 if(route==='communications/test')return Response.json(await queueMailboxTest(z.object({id:idSchema}).parse(body).id,user.id));
 if(route==='communications/approve')return Response.json(await approveOutbox(z.object({id:idSchema}).parse(body).id,user.id));
 if(route==='communications/cancel')return Response.json(await cancelOutbox(z.object({id:idSchema}).parse(body).id,user.id));
 if(route==='communications/handoff')return Response.json(await planOwnerHandoff(z.object({id:idSchema}).parse(body).id,user.id));
 if(route==='communications/route'){const input=z.object({id:idSchema,b2b:z.boolean()}).parse(body);return Response.json(await routeWhatsAppCase(input.id,input.b2b,user.id));}
 if(route==='communications/contact-authorization')return Response.json(await authorizeLeadContact(z.object({leadId:idSchema,basis:z.enum(['legal_entity_generic','consent']),legalForm:z.string().trim().max(200),evidence:z.string().trim().min(15).max(2000)}).parse(body),user.id));
 if(route==='communications/outreach'){
  const input=z.object({draftId:idSchema}).parse(body);
  const draft=await one<{lead_id:string;subject:string;body:string}>("SELECT lead_id,subject,body FROM outreach_drafts WHERE id=$1 AND company_id='gevelzorg'",[input.draftId]);if(!draft)throw new AppError(404,'Concept ontbreekt.');
  return Response.json(await createOutreachDraft({leadId:draft.lead_id,agentId:'b2b-sales-writer',subject:draft.subject,body:draft.body},user.id));
 }
 if(route==='operations/enabled'){
  const {enabled}=z.object({enabled:z.boolean()}).parse(body);const policy=await officePolicy();
  if(enabled&&!policy.infrastructureApproved)throw new AppError(409,'Eerst een gecontroleerde hostinglimiet instellen.');
  await query("UPDATE settings SET value=$1::jsonb WHERE key='office_policy'",[JSON.stringify({...policy,enabled})]);
  await event({companyId:'gevelzorg',actorId:user.id,kind:'office_enabled',message:enabled?'Dagelijkse kantoorwerking vrijgegeven.':'Dagelijkse kantoorwerking gepauzeerd.'});
  if(enabled)await ensureOfficeDay();return Response.json({ok:true});
 }
 if(route==='operations/documents')return Response.json(await saveBusinessDocument(z.object({id:idSchema.optional(),kind:z.enum(['Prijslijst','Klantdossier','Werfplanning','Offerte','Technische fiche','Bedrijfsafspraak']),title:z.string().trim().min(3).max(200),body:z.string().min(10).max(40000),source:z.string().trim().min(5).max(1000),approved:z.boolean(),restoreRevision:z.number().int().positive().optional()}).parse(body),user.id));
 if(route==='commercial/activate'){const operation=await activateCommercial(user.id);await dispatch(operation.id);return Response.json(operation,{status:201});}
 if(route==='commercial/stop')return Response.json(await stopCommercial(user.id));
 if(route==='commercial/finance')return Response.json(await recordFinanceEntry(z.object({provider:z.string().trim().min(2).max(100),campaignId:z.string().max(200).optional(),kind:z.enum(['payment','refund','forecast']),amountCents:z.number().int().min(1).max(5000000),source:z.string().trim().min(10).max(2000),reference:z.string().trim().min(3).max(200)}).parse(body),user.id));
 if(route==='commercial/daily'){
  const input=z.object({enabled:z.boolean()}).parse(body);await query("UPDATE settings SET value=$1::jsonb WHERE key='commercial_daily_enabled'",[JSON.stringify(input.enabled)]);
  await event({actorId:user.id,kind:'daily_setting',message:'Dagelijkse commerciële controle '+(input.enabled?'ingeschakeld.':'uitgeschakeld.')});return Response.json({ok:true});
 }
 if(path[0]==='commercial'&&path[1]==='leads'&&path[2]){
  const input=z.object({kind:z.enum(['note','reply','interested','meeting','quote_request','won','objection','follow_up']),body:z.string().trim().min(3).max(5000),followUpAt:z.iso.datetime().optional()}).parse(body);
  await addLeadEvent(idSchema.parse(path[2]),input,user.id);return Response.json({ok:true});
 }
 if(route==="tasks"){const task=await createAssignment(taskSchema.parse(body),user.id);const run=await dispatch(task.id);return Response.json({task,run},{status:201});}
 if(path[0]==="tasks"&&path[1]&&path[2]==="control"){
  const input=z.object({action:z.enum(["pause","resume","cancel","retry"])}).parse(body);
  const task=await controlAssignment(idSchema.parse(path[1]),input.action,user.id);
  if(input.action==="retry"||input.action==="resume")await dispatch(task.id);
  return Response.json(task);
 }
 if(route==="settings"){return Response.json(await updateSettings(z.object({paused:z.boolean().optional(),monthly_limit_micro_usd:z.number().int().min(0).max(100000000).optional(),task_limit_micro_usd:z.number().int().min(1000).max(10000000).optional(),voice_enabled:z.boolean().optional()}).parse(body),user.id));}
 if(route==="companies")return Response.json(await newCompany(companySchema.parse(body),user.id),{status:201});
 if(path[0]==="integrations"&&path[1]&&path[2]==="check"){const result=await checkIntegration(path[1]);await event({actorId:user.id,kind:"integration_checked",message:"Verbindingscontrole uitgevoerd: "+path[1]});return Response.json(result);}
 if(route==="approvals")return Response.json(await budgetApproval(z.object({companyId:idSchema,monthlyLimitMicroUsd:z.number().int().min(0).max(100000000),reason:z.string().trim().min(5).max(1000)}).parse(body),user.id),{status:201});
 if(path[0]==="approvals"&&path[1])return Response.json(await decideApproval(idSchema.parse(path[1]),z.object({approved:z.boolean()}).parse(body).approved,user.id));
 if(route==="messages"){
  const input=z.object({agentId:idSchema,companyId:idSchema,text:z.string().trim().min(1).max(12000),requestId:z.string().uuid()}).parse(body);
  await requireCompany(input.companyId);
  const person=await one<Employee>("SELECT * FROM employees WHERE id=$1 AND (company_id=$2 OR company_id IS NULL)",[input.agentId,input.companyId]);if(!person)throw new AppError(404,"Deze medewerker hoort niet bij de onderneming.");
  const departmentId=person.department_id||(await one<{id:string}>("SELECT id FROM departments WHERE company_id=$1 AND kind='marketing'",[input.companyId]))?.id;
  if(!departmentId)throw new AppError(400,"De onderneming heeft geen uitvoerende afdeling.");
  const task=await createAssignment({companyId:input.companyId,departmentId,agentId:person.id,title:input.text.slice(0,100),brief:input.text,requestId:input.requestId},user.id);
  await query("UPDATE assignments SET phase='conversation',work_kind='conversation' WHERE id=$1 AND phase='intake'",[task.id]);
  const conversationId=user.id+":"+input.companyId+":"+input.agentId;
  await query("INSERT INTO messages(id,company_id,agent_id,conversation_id,role,body,task_id) VALUES($1,$2,$3,$4,'user',$5,$6) ON CONFLICT(id) DO NOTHING",[input.requestId,input.companyId,input.agentId,conversationId,input.text,task.id]);
  await query("INSERT INTO messages(id,company_id,agent_id,conversation_id,role,body,task_id) VALUES($1,$2,$3,$4,'system',$5,$6) ON CONFLICT(id) DO NOTHING",[input.requestId+"-receipt",input.companyId,input.agentId,conversationId,"Uw bericht is bewaard. De medewerker verwerkt het in de achtergrond.",task.id]);
  await dispatch(task.id);return Response.json({task},{status:201});
 }
 if(route==="leads"){
  const input=z.object({companyId:idSchema,name:z.string().trim().min(2).max(200),website:z.string().max(500).default(""),contactEmail:z.union([z.literal(""),z.email()]).default(""),notes:z.string().max(5000).default("")}).parse(body);await requireCompany(input.companyId);const id=randomUUID();
  await query("INSERT INTO leads(id,company_id,name,website,contact_email,notes,canonical_domain) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(company_id,canonical_domain) WHERE canonical_domain IS NOT NULL DO UPDATE SET updated_at=now()",[id,input.companyId,input.name,input.website,input.contactEmail,input.notes,canonicalDomain(input.website)]);
  await event({companyId:input.companyId,actorId:user.id,kind:"lead_created",message:"Zakelijke prospect handmatig geregistreerd: "+input.name});return Response.json({id},{status:201});
 }
 if(path[0]==="leads"&&path[1]){
  const input=z.object({companyId:idSchema,status:z.enum(["found","researched","contacted","replied","interested","meeting","closed"])}).parse(body);
  const changed=await query("UPDATE leads SET status=$3 WHERE id=$1 AND company_id=$2 RETURNING id",[idSchema.parse(path[1]),input.companyId,input.status]);if(!changed.length)throw new AppError(404,"Prospect niet gevonden.");
  await event({companyId:input.companyId,actorId:user.id,kind:"lead_updated",message:"Verkoopstatus handmatig bijgewerkt.",detail:{leadId:path[1],status:input.status}});return Response.json({ok:true});
 }
 if(route==="proposals"){
  const input=z.object({companyId:idSchema,title:z.string().trim().min(4).max(160),body:z.string().trim().min(10).max(10000)}).parse(body);await requireCompany(input.companyId);const id=randomUUID();
  await query("INSERT INTO development_proposals(id,company_id,title,body) VALUES($1,$2,$3,$4)",[id,input.companyId,input.title,input.body]);await event({companyId:input.companyId,actorId:user.id,kind:"development_proposed",message:"Ontwikkelvoorstel opgeslagen: "+input.title});return Response.json({id},{status:201});
 }
 if(path[0]==="browsers"&&path[1]==="start"){const input=z.object({taskId:idSchema,agentId:idSchema}).parse(body);const {finished,...session}=await startBrowser(input.taskId,input.agentId,user.id);after(async()=>{await finished;});return Response.json(session,{status:201});}
 throw new AppError(404,"Deze actie is niet beschikbaar.");
}catch(error){return errorResponse(error);}}
