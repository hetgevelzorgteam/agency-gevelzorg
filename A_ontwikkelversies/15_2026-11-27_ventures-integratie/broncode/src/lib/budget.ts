import { randomUUID } from "node:crypto";
import { database,query } from "./db";
import { AppError } from "./security";
import { getTask } from "./store";
import {scheduledTask,officePolicy,taskHoursOpen} from './office-controls';
import {localOfficeTime,officeOpen} from './office-clock';
const prices:Record<string,{input:number;output:number}>={
 "gpt-6-sol":{input:2,output:10},"gpt-6-astra":{input:10,output:50},"gpt-6-luna":{input:0.1,output:0.5}
};
export function tokenCost(model:string,input:number,output:number) {
 const price=prices[model];if(!price)throw new AppError(400,"Voor dit model is nog geen gecontroleerd kostentarief ingesteld.","MODEL_PRICE_UNKNOWN");
 // Micro-USD: dollars per million tokens equals micro-dollars per token.
 // Full input rate + possible 25% cache-write premium; cached discounts are deliberately not assumed.
 const long=input>272000;
 return Math.ceil(Math.max(0,input)*price.input*1.25*(long?2:1)+Math.max(0,output)*price.output*(long?1.5:1));
}
export function reservationBound(model:string,inputBytes:number,maxOutputTokens:number,maxTurns:number) {
 if(inputBytes>90000)throw new AppError(400,"De opdrachtcontext is te groot.");
 return tokenCost(model,(inputBytes+24000)*maxTurns,maxOutputTokens*maxTurns);
}
export async function reserveBudget(taskId:string,agentId:string,amount:number,now=new Date()) {
 if(!Number.isSafeInteger(amount)||amount<1)throw new AppError(400,"Ongeldige reservering.");
 const task=await getTask(taskId);
 const scheduled=await scheduledTask(taskId),day=localOfficeTime(now).day;
 const hoursOpen=await taskHoursOpen(taskId,now);
 const id=randomUUID();const db=await database();
 await db.transaction(async tx=>{
  const settings=await tx.query<{key:string;value:unknown}>("SELECT key,value FROM settings WHERE key IN ('paused','monthly_limit_micro_usd','office_policy') ORDER BY key FOR UPDATE");
  const values=Object.fromEntries(settings.rows.map(r=>[r.key,r.value]));
  if(values.paused===true)throw new AppError(409,"Het agentschap is gepauzeerd.","AGENCY_PAUSED");
  const uncertain=(await tx.query("SELECT r.id FROM reservations r WHERE r.status='reserved' AND (EXISTS(SELECT 1 FROM research_runs s WHERE s.reservation_id=r.id AND s.status='uncertain') OR EXISTS(SELECT 1 FROM activities e WHERE e.kind='usage_uncertain' AND e.detail->>'reservationId'=r.id)) LIMIT 1")).rows;
  if(uncertain.length)throw new AppError(409,'Onzeker providergebruik moet eerst worden gereconcilieerd. Er worden geen volgende betaalbare aanvragen gestart.','BUDGET_EXCEEDED');
  const ancestry=(await tx.query<{id:string;run_limit_micro_usd:number;status:string}>("WITH RECURSIVE parents AS (SELECT id,parent_id,run_limit_micro_usd,status FROM assignments WHERE id=$1 UNION ALL SELECT a.id,a.parent_id,a.run_limit_micro_usd,a.status FROM assignments a JOIN parents p ON a.id=p.parent_id) SELECT * FROM parents",[taskId])).rows;
  if(!ancestry.length||ancestry.some(a=>["paused","cancelled","failed","waiting_budget","waiting_configuration"].includes(a.status)))throw new AppError(409,"De opdracht of hoofdopdracht is gepauzeerd of gestopt.","TASK_PAUSED");
  const credit=(await tx.query<{grant_micro_usd:number;provider_used_micro_usd:number;valid_until:string;checked_at:string}>("SELECT * FROM credit_snapshots ORDER BY checked_at DESC LIMIT 1 FOR UPDATE")).rows[0];
  if(scheduled){
   const policy=values.office_policy as Awaited<ReturnType<typeof officePolicy>>;
   if(!policy?.enabled||!policy.infrastructureApproved||!hoursOpen)throw new AppError(409,'Automatische uitvoering is niet vrijgegeven of valt buiten de werkuren.','TASK_PAUSED');
   if(!credit||!Number.isSafeInteger(policy.dailyAiLimitMicroUsd)||policy.dailyAiLimitMicroUsd<=0)throw new AppError(409,'Geen geldig gratis tegoed of technisch dagplafond.','BUDGET_EXCEEDED');
   const daily=(await tx.query<{spent:string;held:string}>("SELECT (SELECT COALESCE(sum(cost_micro_usd),0)::text FROM usage_records WHERE office_day=$1) spent,(SELECT COALESCE(sum(amount_micro_usd),0)::text FROM reservations WHERE office_day=$1 AND status='reserved') held",[day])).rows[0];
   if(Number(daily.spent)+Number(daily.held)+amount>policy.dailyAiLimitMicroUsd)throw new AppError(409,'Het automatische API-dagplafond is bereikt. Het werk blijft bewaard voor de volgende werkdag.','DAILY_BUDGET_EXCEEDED');
  }
  if(credit&&new Date(credit.valid_until).getTime()<=Date.now())throw new AppError(409,"Het gecontroleerde gratis API-tegoed is verlopen. Controleer de nieuwe toekenning; betaalde fallback staat uit.","BUDGET_EXCEEDED");
  // One MVCC snapshot prevents a concurrent settlement from disappearing between
  // separate reads of usage and reservations.
  const wallet=(await tx.query<{spent:string;held:string}>("SELECT (SELECT COALESCE(sum(cost_micro_usd),0)::text FROM usage_records WHERE created_at >= $1::timestamptz) spent,(SELECT COALESCE(sum(amount_micro_usd),0)::text FROM reservations WHERE status='reserved') held",[credit?credit.checked_at:new Date(new Date().getFullYear(),new Date().getMonth(),1).toISOString()])).rows[0];
  const available=credit?credit.grant_micro_usd-credit.provider_used_micro_usd:Number(values.monthly_limit_micro_usd);
  if(Number(wallet.spent)+Number(wallet.held)+amount>available)throw new AppError(409,"Het beschikbare gecontroleerde API-tegoed laat deze stap niet toe.","BUDGET_EXCEEDED");
  for(const ancestor of ancestry){
   const totals=(await tx.query<{spent:string;held:string}>("WITH RECURSIVE tree AS (SELECT id FROM assignments WHERE id=$1 UNION ALL SELECT a.id FROM assignments a JOIN tree t ON a.parent_id=t.id) SELECT (SELECT COALESCE(sum(cost_micro_usd),0)::text FROM usage_records WHERE task_id IN(SELECT id FROM tree)) spent,(SELECT COALESCE(sum(amount_micro_usd),0)::text FROM reservations WHERE status='reserved' AND task_id IN(SELECT id FROM tree)) held",[ancestor.id])).rows[0];
   if(Number(totals.spent)+Number(totals.held)+amount>ancestor.run_limit_micro_usd)throw new AppError(409,"De reserveringsruimte van deze opdracht laat deze stap niet toe.","BUDGET_EXCEEDED");
  }
  await tx.query("INSERT INTO reservations(id,company_id,task_id,agent_id,amount_micro_usd,status,office_day) VALUES($1,$2,$3,$4,$5,'reserved',$6)",[id,task.company_id,taskId,agentId,amount,scheduled?day:null]);
 });
 return id;
}
export async function settleBudget(reservationId:string,input:{taskId:string;agentId:string;model:string;inputTokens:number;outputTokens:number;responseId?:string;source?:string;searchRequests?:number}) {
 const task=await getTask(input.taskId);
 const cost=tokenCost(input.model,input.inputTokens,input.outputTokens)+(input.searchRequests||0)*10000;
 await (await database()).transaction(async tx=>{
   await tx.query("INSERT INTO usage_records(id,company_id,department_id,task_id,agent_id,model,input_tokens,output_tokens,cost_micro_usd,source,response_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT(response_id) DO NOTHING",[randomUUID(),task.company_id,task.department_id,task.id,input.agentId,input.model,input.inputTokens,input.outputTokens,cost,input.source||"Gemeten tokens; berekende kostenraming tegen standaardtarief, inclusief mogelijke cache-write-opslag. Geen bevestigde factuur.",input.responseId||null]);
   await tx.query("UPDATE reservations SET status='settled' WHERE id=$1",[reservationId]);
   await tx.query('UPDATE usage_records SET office_day=(SELECT office_day FROM reservations WHERE id=$1) WHERE response_id=$2 AND office_day IS NULL',[reservationId,input.responseId||null]);
 });
}
export async function releaseBudget(id:string){await query("UPDATE reservations SET status='released' WHERE id=$1",[id]);}
/** Books a reservation at its full reserved amount: the conservative choice when exact token usage is unknown. */
export async function settleReservationAtBound(reservationId:string,input:{taskId:string;agentId:string;model:string;note:string}){
 const task=await getTask(input.taskId);
 await (await database()).transaction(async tx=>{
  const r=(await tx.query<{amount_micro_usd:number;office_day:string|null;status:string}>("SELECT amount_micro_usd,office_day,status FROM reservations WHERE id=$1 FOR UPDATE",[reservationId])).rows[0];
  if(!r||r.status!=='reserved')return;
  await tx.query("INSERT INTO usage_records(id,company_id,department_id,task_id,agent_id,model,input_tokens,output_tokens,cost_micro_usd,source,response_id,office_day) VALUES($1,$2,$3,$4,$5,$6,0,0,$7,$8,$9,$10) ON CONFLICT(response_id) DO NOTHING",[randomUUID(),task.company_id,task.department_id,task.id,input.agentId,input.model,r.amount_micro_usd,input.note,'reservation:'+reservationId,r.office_day]);
  await tx.query("UPDATE reservations SET status='settled' WHERE id=$1",[reservationId]);
 });
}
/** Owner/maintenance step: settles every reservation marked uncertain at its full amount, so work can continue. */
export async function reconcileUncertainReservations(actor:string){
 const rows=await query<{id:string;task_id:string;agent_id:string}>("SELECT r.id,r.task_id,r.agent_id FROM reservations r WHERE r.status='reserved' AND (EXISTS(SELECT 1 FROM research_runs s WHERE s.reservation_id=r.id AND s.status='uncertain') OR EXISTS(SELECT 1 FROM activities e WHERE e.kind='usage_uncertain' AND e.detail->>'reservationId'=r.id))");
 for(const row of rows){
  await settleReservationAtBound(row.id,{taskId:row.task_id,agentId:row.agent_id,model:'onbekend',note:'Onzeker providergebruik afgestemd door '+actor+': volledige reservering als verbruik geboekt (voorzichtige raming).'});
  await query("UPDATE research_runs SET status='reconciled' WHERE reservation_id=$1 AND status='uncertain'",[row.id]);
 }
 return rows.length;
}
