import {withDatabaseLock,one,query} from './db';
import {communicationPolicy,pollMailboxes,drainOutbox} from './communications';
import {sendWhatsApp} from './whatsapp';
import {getSettings} from './store';
export async function communicationCycle(){
 if(!(await communicationPolicy()).enabled||(await getSettings()).paused)return {status:'paused'};
 return withDatabaseLock('communication-cycle',async()=>{
  const previous=await one<{value:string}>("SELECT value FROM settings WHERE key='communication_cycle_at'");
  if(previous&&Date.now()-new Date(previous.value).getTime()<5*60000)return {status:'recently_checked'};
  await query("INSERT INTO settings(key,value) VALUES('communication_cycle_at',$1::jsonb) ON CONFLICT(key) DO UPDATE SET value=$1::jsonb",[JSON.stringify(new Date().toISOString())]);
  const inbox=await pollMailboxes();
  // Finder (no AI): read official websites of KBO register companies for a published generic address,
  // only between 07.00 and 21.00 Brussels time and never on a recovery copy without local work mode.
  let finder:unknown={status:'skipped'};
  try{
   const {localOfficeTime}=await import('./office-clock');const minute=localOfficeTime().minute;
   if(minute>=420&&minute<1260){const {assertAutomationAllowed}=await import('./recovery-import');await assertAutomationAllowed('internal');const {kboFinderRound}=await import('./kbo');finder=await kboFinderRound();}
  }catch(error){finder={status:'error',message:error instanceof Error?error.message.slice(0,200):'onbekend'};}
  // Contact check (no AI, sends nothing): record the contact basis for leads whose legal form (KBO) and generic
  // address on their own website are known, for every company. Before 30 Nov it only ran once introductions were
  // switched on, so no lead was ever verified and turning them on could not send anything.
  let contacts:unknown={status:'skipped'};
  try{
   const {autoAuthorizeContacts}=await import('./auto-outreach');
   const firms=await query<{company_id:string}>("SELECT DISTINCT company_id FROM leads WHERE contact_basis='not_verified' AND company_id<>'punchsite'");
   let authorized=0;for(const firm of firms)authorized+=await autoAuthorizeContacts(10,firm.company_id);
   contacts={status:'checked',companies:firms.length,authorized};
  }catch(error){contacts={status:'error',message:error instanceof Error?error.message.slice(0,200):'onbekend'};}
  // Owner-approved autonomous B2B mail: ready drafts become rule-approved messages within today's allowance.
  const {queueAutoOutreach}=await import('./auto-outreach');
  const autoOutreach=await queueAutoOutreach();
  // 9 Dec 2026: keep the last result per company, so the status shows why a company sent nothing (codes only).
  await query("INSERT INTO settings(key,value) VALUES('outreach_last_result',$1::jsonb) ON CONFLICT(key) DO UPDATE SET value=$1::jsonb",[JSON.stringify({at:new Date().toISOString(),gevelzorg:{status:autoOutreach.status,queued:autoOutreach.queued},companies:autoOutreach.companies})]);
  // PunchSite correction rounds (owner 30 Nov 2026): paid extra rounds, late rounds and reminders, before sending.
  let studioWatch:unknown={status:'skipped'};
  try{studioWatch=await (await import('./punchsite-corrections')).studioWatch();}
  catch(error){studioWatch={status:'error',message:error instanceof Error?error.message.slice(0,200):'onbekend'};}
  // PunchSite growth: the customer finders (once per office day) and the sector research (one sector per day, when due).
  let growth:unknown={status:'skipped'};
  try{growth=await (await import('./punchsite-growth')).growthDaily();}
  catch(error){growth={status:'error',message:error instanceof Error?error.message.slice(0,200):'onbekend'};}
  const outbox=await drainOutbox(undefined,process.env.WHATSAPP_SERVICE_REPLIES_AUTHORIZED==='true'?sendWhatsApp:undefined);
  // PunchSite: on the first check of a new month the owner receives last month's invoice folder by mail.
  let invoiceMonth:unknown={status:'skipped'};
  try{const {sendInvoiceMonth}=await import('./invoice-month');invoiceMonth=await sendInvoiceMonth();}
  catch(error){invoiceMonth={status:'error',message:error instanceof Error?error.message.slice(0,200):'onbekend'};}
  return {status:'checked',inbox,finder,contacts,autoOutreach,studioWatch,growth,outbox,invoiceMonth};
 });
}
