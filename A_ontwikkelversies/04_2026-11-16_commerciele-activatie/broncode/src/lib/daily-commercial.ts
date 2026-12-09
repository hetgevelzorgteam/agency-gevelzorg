import {query,one} from './db';
import {activateCommercial} from './commercial';
import {dispatch} from './dispatch';
import {getSettings,event} from './store';
import {integrations,checkIntegration} from './integrations';
import {commercialProviders} from './provider-readers';
export async function dailyCommercial(){
 const settings=await getSettings();
 const enabled=await one<{value:boolean}>("SELECT value FROM settings WHERE key='commercial_daily_enabled'");
 if(settings.paused||enabled?.value!==true)return {status:'paused'};
 const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Brussels',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const claim=await query("INSERT INTO daily_runs(day,company_id,status) VALUES($1,'gevelzorg','checking') ON CONFLICT DO NOTHING RETURNING day",[day]);
 if(!claim.length)return {status:'already_checked',day};
 const unresolved=await one("SELECT r.id FROM reservations r WHERE status='reserved' AND (created_at<now()-interval '15 minutes' OR EXISTS(SELECT 1 FROM research_runs s WHERE s.reservation_id=r.id AND s.status='uncertain')) LIMIT 1");
 if(unresolved){await query("UPDATE daily_runs SET status='usage_reconciliation_required' WHERE day=$1",[day]);return {status:'usage_reconciliation_required',day};}
 // Provider checks are read-only; a broken account never blocks unrelated internal research.
 const connections=await integrations();
 for(const connection of connections.filter(c=>commercialProviders[c.id]&&c.status!=='not_configured')){
  try{await checkIntegration(connection.id);}catch{await event({companyId:'gevelzorg',kind:'daily_integration_attention',message:'Dagelijkse leescontrole vraagt aandacht: '+connection.name});}
 }
 const credit=await one<{valid_until:string}>('SELECT valid_until FROM credit_snapshots ORDER BY checked_at DESC LIMIT 1');
 if(!credit||new Date(credit.valid_until).getTime()<=Date.now()){
  await query("UPDATE daily_runs SET status='credit_check_required' WHERE day=$1",[day]);return {status:'credit_check_required',day};
 }
 const coverage=await one<{count:number}>("SELECT count(*)::int count FROM research_coverage WHERE company_id='gevelzorg'");
 const due=await one<{count:number}>("SELECT count(*)::int count FROM leads WHERE company_id='gevelzorg' AND objection='' AND follow_up_at<=now()");
 if((coverage?.count||0)>=90&&!(due?.count)){
  await query("UPDATE daily_runs SET status='no_new_work' WHERE day=$1",[day]);return {status:'no_new_work',day};
 }
 try{
  const operation=await activateCommercial('daily-scheduler',day);
  await dispatch(operation.id);
  await query("UPDATE daily_runs SET status=$2,operation_id=$3 WHERE day=$1",[day,operation.existing?'existing_work':'started',operation.id]);
  await event({companyId:'gevelzorg',taskId:operation.id,kind:'daily_check',message:'Dagelijkse servercontrole: '+(operation.existing?'bestaande ronde opgevolgd, geen dubbele AI-opdracht.':'volgende afgebakende onderzoeksronde geregistreerd.')});
  return {status:operation.existing?'existing_work':'started',id:operation.id,day};
 }catch(error){await query("UPDATE daily_runs SET status='failed' WHERE day=$1",[day]);throw error;}
}
