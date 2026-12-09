import { randomUUID } from "node:crypto";
import { database,query } from "./db";
import { AppError } from "./security";
import { getTask } from "./store";
import {scheduledTask,officePolicy} from './office-controls';
import {localOfficeTime} from './office-clock';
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
// Eigenaar 30 nov 2026: USD 200 per maand voor alle AI samen, melding bij USD 150, noodrem USD 5 per uur.
import {MONTHLY_AI_CAP_MICRO_USD,MONTHLY_AI_WARNING_MICRO_USD,HOURLY_AI_BRAKE_MICRO_USD} from './ai-limits';
export {MONTHLY_AI_CAP_MICRO_USD,MONTHLY_AI_WARNING_MICRO_USD,HOURLY_AI_BRAKE_MICRO_USD};
/** Spend this Belgian month and in the last hour, for the dashboard and the USD 150 warning. */
export async function aiSpend(){
 const row=(await query<{spent_month:string;spent_hour:string}>("SELECT (SELECT COALESCE(sum(cost_micro_usd),0)::text FROM usage_records WHERE created_at>=(date_trunc('month',now() AT TIME ZONE 'Europe/Brussels') AT TIME ZONE 'Europe/Brussels')) spent_month,(SELECT COALESCE(sum(cost_micro_usd),0)::text FROM usage_records WHERE created_at>=now()-interval '1 hour') spent_hour"))[0];
 const month=Number(row?.spent_month||0),hour=Number(row?.spent_hour||0);
 return {monthMicroUsd:month,hourMicroUsd:hour,capMicroUsd:MONTHLY_AI_CAP_MICRO_USD,warningMicroUsd:MONTHLY_AI_WARNING_MICRO_USD,brakeMicroUsd:HOURLY_AI_BRAKE_MICRO_USD,warning:month>=MONTHLY_AI_WARNING_MICRO_USD,reached:month>=MONTHLY_AI_CAP_MICRO_USD,braking:hour>=HOURLY_AI_BRAKE_MICRO_USD};
}
export async function reserveBudget(taskId:string,agentId:string,amount:number,now=new Date()) {
 if(!Number.isSafeInteger(amount)||amount<1)throw new AppError(400,"Ongeldige reservering.");
 const task=await getTask(taskId);
 const scheduled=await scheduledTask(taskId),day=localOfficeTime(now).day;
 const id=randomUUID();const db=await database();
 await db.transaction(async tx=>{
  const settings=await tx.query<{key:string;value:unknown}>("SELECT key,value FROM settings WHERE key IN ('paused','monthly_limit_micro_usd','office_policy') ORDER BY key FOR UPDATE");
  const values=Object.fromEntries(settings.rows.map(r=>[r.key,r.value]));
  if(values.paused===true)throw new AppError(409,"Het agentschap is gepauzeerd.","AGENCY_PAUSED");
  // Measured online 30 Nov 2026: one uncertain reservation stopped every AI request of the whole agency (20 tasks on
  // "wacht op budget", USD 0 spent). No stop any more: an uncertain reservation stays counted as held money in the
  // monthly ceiling below, and the office tick books it at its full amount (resumeBudgetWaits).
  const ancestry=(await tx.query<{id:string;run_limit_micro_usd:number;status:string}>("WITH RECURSIVE parents AS (SELECT id,parent_id,run_limit_micro_usd,status FROM assignments WHERE id=$1 UNION ALL SELECT a.id,a.parent_id,a.run_limit_micro_usd,a.status FROM assignments a JOIN parents p ON a.id=p.parent_id) SELECT * FROM parents",[taskId])).rows;
  if(!ancestry.length||ancestry.some(a=>["paused","cancelled","failed","waiting_budget","waiting_configuration"].includes(a.status)))throw new AppError(409,"De opdracht of hoofdopdracht is gepauzeerd of gestopt.","TASK_PAUSED");
  // Eigenaar 30 nov 2026: geen dagplafond, tegoedcontrole of opdrachtlimiet; één maandlimiet van USD 200 voor alle
  // AI-aanvragen samen, plus een noodrem van USD 5 per uur die alleen een ronde die zich herhaalt bereikt.
  const spend=(await tx.query<{spent:string;spent_hour:string;held:string}>("SELECT (SELECT COALESCE(sum(cost_micro_usd),0)::text FROM usage_records WHERE created_at>=(date_trunc('month',now() AT TIME ZONE 'Europe/Brussels') AT TIME ZONE 'Europe/Brussels')) spent,(SELECT COALESCE(sum(cost_micro_usd),0)::text FROM usage_records WHERE created_at>=now()-interval '1 hour') spent_hour,(SELECT COALESCE(sum(amount_micro_usd),0)::text FROM reservations WHERE status='reserved') held")).rows[0];
  const held=Number(spend.held);
  if(Number(spend.spent)+held+amount>MONTHLY_AI_CAP_MICRO_USD)throw new AppError(409,'De maandlimiet voor AI (USD 200) is bereikt. Het werk blijft bewaard; verhoog de limiet of het loopt volgende maand verder.','BUDGET_EXCEEDED');
  // Alleen werkelijk verbruik telt voor de noodrem: een reservering is het slechtst denkbare bedrag en liet
  // gewone parallelle stappen vastlopen op "wacht op budget" bij enkele centen echt verbruik (gemeten 30 nov).
  if(Number(spend.spent_hour)>=HOURLY_AI_BRAKE_MICRO_USD)throw new AppError(409,'Noodrem: meer dan USD 5 AI-verbruik in het laatste uur. Dat wijst op een ronde die zich herhaalt. Het werk gaat vanzelf verder zodra het uur voorbij is.','BUDGET_EXCEEDED');
  if(scheduled){
   const policy=values.office_policy as Awaited<ReturnType<typeof officePolicy>>;
   if(!policy?.enabled||!policy.infrastructureApproved)throw new AppError(409,'Automatische uitvoering is niet vrijgegeven.','TASK_PAUSED');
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
/** Office tick (every 30 min, owner 30 Nov 2026: the agency must keep working without the owner).
 *  1. Uncertain provider usage is booked at its full reserved amount (conservative, never under-counted).
 *  2. Root tasks parked on "wacht op budget" go again while the monthly ceiling and the hourly brake leave room,
 *     oldest first, a few per tick; tasks the office queue does not pump are started directly. */
export async function resumeBudgetWaits(start:(id:string)=>Promise<unknown>,limit=6){
 const reconciled=await reconcileUncertainReservations('office-scheduler');
 const spend=await aiSpend();
 if(spend.reached||spend.braking)return {reconciled,resumed:0,held:spend.reached?'maandlimiet':'noodrem'};
 const {controlAssignment}=await import('./store');
 const waiting=await query<{id:string;operational_day:string|null}>("SELECT id,operational_day FROM assignments WHERE parent_id IS NULL AND status='waiting_budget' ORDER BY updated_at LIMIT $1",[limit]);
 let resumed=0;
 for(const task of waiting){
  try{await controlAssignment(task.id,'retry','office-scheduler');resumed++;}catch{continue;}
  if(!task.operational_day)try{await start(task.id);}catch{/* dispatch records its own uncertainty; recovery retries */}
 }
 return {reconciled,resumed,held:null};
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
