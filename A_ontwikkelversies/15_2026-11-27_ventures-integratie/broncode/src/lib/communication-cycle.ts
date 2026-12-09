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
  // Owner-approved autonomous B2B mail: ready drafts become rule-approved messages within today's allowance.
  const {queueAutoOutreach}=await import('./auto-outreach');
  const autoOutreach=await queueAutoOutreach();
  const outbox=await drainOutbox(undefined,process.env.WHATSAPP_SERVICE_REPLIES_AUTHORIZED==='true'?sendWhatsApp:undefined);
  return {status:'checked',inbox,autoOutreach,outbox};
 });
}
