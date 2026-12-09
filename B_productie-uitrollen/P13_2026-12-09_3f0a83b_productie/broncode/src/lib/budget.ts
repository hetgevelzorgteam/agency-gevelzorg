import { randomUUID } from "node:crypto";
import { database,query,type SqlClient } from "./db";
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
 const hoursOpen=await taskHoursOpen(taskId,now);
 const id=randomUUID();const db=await database();
 let refusal:{facts:BudgetFacts;decision:BudgetDecision}|null=null,approval:{facts:BudgetFacts;decision:BudgetDecision}|null=null;
 try{await db.transaction(async tx=>{
  const settings=await tx.query<{key:string;value:unknown}>("SELECT key,value FROM settings WHERE key IN ('paused','monthly_limit_micro_usd','office_policy') ORDER BY key FOR UPDATE");
  const values=Object.fromEntries(settings.rows.map(r=>[r.key,r.value]));
  if(values.paused===true)throw new AppError(409,"Het agentschap is gepauzeerd.","AGENCY_PAUSED");
  // Owner decision 30 Nov 2026: USD 200 per month for all AI together, so normal work never stops.
  // No daily cap, no per-task limit. Only two guards that normal work does not reach:
  //  * the monthly ceiling (USD 200; the owner raises it quickly when the agency stalls on it);
  //  * an emergency brake of USD 5 per rolling hour against a round that keeps repeating by mistake.
  // Masterprompt punt 1 (30 nov): a reservation that outlives its call (crash, killed process) used to stay
  // 'reserved' forever and counted against the hourly brake, so USD 0.12 real spend still refused new work.
  // Expired ones are now booked once at their full bound, dated at their own start (conservative, never zero).
  await expireStaleReservations(tx);
  const spend=(await tx.query<{spent_month:string;spent_hour:string;held:string}>("SELECT (SELECT COALESCE(sum(cost_micro_usd),0)::text FROM usage_records WHERE created_at>=(date_trunc('month',now() AT TIME ZONE 'Europe/Brussels') AT TIME ZONE 'Europe/Brussels')) spent_month,(SELECT COALESCE(sum(cost_micro_usd),0)::text FROM usage_records WHERE created_at>=now()-interval '1 hour') spent_hour,(SELECT COALESCE(sum(amount_micro_usd),0)::text FROM reservations WHERE status='reserved') held")).rows[0];
  const facts={spentMonth:Number(spend.spent_month),spentHour:Number(spend.spent_hour),held:Number(spend.held),amount};
  const decision=budgetDecision(facts);
  if(!decision.allowed){refusal={facts,decision};throw new AppError(409,decision.reason,'BUDGET_EXCEEDED');}
  approval={facts,decision};
  const ancestry=(await tx.query<{id:string;status:string}>("WITH RECURSIVE parents AS (SELECT id,parent_id,status FROM assignments WHERE id=$1 UNION ALL SELECT a.id,a.parent_id,a.status FROM assignments a JOIN parents p ON a.id=p.parent_id) SELECT * FROM parents",[taskId])).rows;
  if(!ancestry.length||ancestry.some(a=>["paused","cancelled","failed","waiting_budget","waiting_configuration"].includes(a.status)))throw new AppError(409,"De opdracht of hoofdopdracht is gepauzeerd of gestopt.","TASK_PAUSED");
  if(scheduled){
   const policy=values.office_policy as Awaited<ReturnType<typeof officePolicy>>;
   if(!policy?.enabled||!policy.infrastructureApproved||!hoursOpen)throw new AppError(409,'Automatische uitvoering is niet vrijgegeven of valt buiten de werkuren.','TASK_PAUSED');
  }
  await tx.query("INSERT INTO reservations(id,company_id,task_id,agent_id,amount_micro_usd,status,office_day,expires_at) VALUES($1,$2,$3,$4,$5,'reserved',$6,now()+make_interval(secs=>$7))",[id,task.company_id,taskId,agentId,amount,scheduled?day:null,RESERVATION_TTL_SECONDS]);
  if(approval)await logDecision(tx,taskId,agentId,approval.facts,approval.decision);
 });}catch(error){
  // The transaction rolled back, so the refusal is logged on its own: every block keeps a readable reason.
  // Assigned inside the transaction callback, so TypeScript cannot see it; the cast restores the real type.
  const refused=refusal as {facts:BudgetFacts;decision:BudgetDecision}|null;
  if(refused)await logDecision(db,taskId,agentId,refused.facts,refused.decision).catch(()=>undefined);
  throw error;
 }
 return id;
}
/** A paid call (3 turns of 70 s at most) is long over after 10 minutes; a reservation still open by then lost its process. */
export const RESERVATION_TTL_SECONDS=600;
export type BudgetFacts={spentMonth:number;spentHour:number;held:number;amount:number};
export type BudgetDecision={allowed:boolean;rule:'ok'|'maandlimiet'|'noodrem';reason:string};
const usd=(micro:number)=>'USD '+(micro/1e6).toFixed(2).replace('.',',');
/** Pure decision on one paid AI call. Facts are micro-USD: real priced spend this Belgian month and in the
 *  rolling hour, live reservations of calls still running (held) and the worst-case bound of this call (amount). */
export function budgetDecision(f:BudgetFacts):BudgetDecision{
 // Month: conservative, the worst case of this call counts too (masterprompt punt 1).
 if(f.spentMonth+f.held+f.amount>MONTHLY_AI_CAP_MICRO_USD)return {allowed:false,rule:'maandlimiet',reason:'De maandlimiet voor AI ('+usd(MONTHLY_AI_CAP_MICRO_USD)+'): '+usd(f.spentMonth)+' verbruikt, '+usd(f.held)+' lopend en deze aanroep tot '+usd(f.amount)+'. Het werk blijft bewaard; verhoog de limiet of het loopt volgende maand verder.'};
 // Hour: owner rule "only a loop reaches the brake". Only spend that really ran counts, so one large
 // research call can never block a second one on its own worst-case bound.
 if(f.spentHour+f.held>HOURLY_AI_BRAKE_MICRO_USD)return {allowed:false,rule:'noodrem',reason:'Noodrem: '+usd(f.spentHour)+' verbruikt en '+usd(f.held)+' lopend in het laatste uur, boven '+usd(HOURLY_AI_BRAKE_MICRO_USD)+'. Dat wijst op een ronde die zich herhaalt; het werk gaat vanzelf verder zodra het uur voorbij is.'};
 return {allowed:true,rule:'ok',reason:'Toegestaan: '+usd(f.amount)+' gereserveerd; maand '+usd(f.spentMonth)+', laatste uur '+usd(f.spentHour)+', lopend '+usd(f.held)+'.'};
}
async function logDecision(db:{query:SqlClient['query']},taskId:string,agentId:string,f:BudgetFacts,d:BudgetDecision){
 await db.query("INSERT INTO budget_decisions(id,task_id,agent_id,amount_micro_usd,spent_month_micro_usd,spent_hour_micro_usd,held_micro_usd,outcome,rule,reason) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",[randomUUID(),taskId,agentId,f.amount,f.spentMonth,f.spentHour,f.held,d.allowed?'approved':'refused',d.rule,d.reason]);
}
/** Books every expired reservation once at its full bound, dated at its own start so it does not fill a later hour. */
export async function expireStaleReservations(tx:{query:SqlClient['query']}){
 const rows=(await tx.query<{id:string}>("UPDATE reservations SET status='settled' WHERE status='reserved' AND COALESCE(expires_at,created_at+make_interval(secs=>$1))<now() RETURNING id",[RESERVATION_TTL_SECONDS])).rows;
 for(const r of rows)await tx.query("INSERT INTO usage_records(id,company_id,department_id,task_id,agent_id,model,input_tokens,output_tokens,cost_micro_usd,source,response_id,office_day,created_at) SELECT $2,r.company_id,a.department_id,r.task_id,r.agent_id,'onbekend',0,0,r.amount_micro_usd,'Verlopen reservering: de aanroep rondde niet af binnen 10 minuten. Volledige reservering voorzichtig als verbruik geboekt tot de werkelijke kosten bekend zijn.','reservation:'||r.id,r.office_day,r.created_at FROM reservations r JOIN assignments a ON a.id=r.task_id WHERE r.id=$1 ON CONFLICT(response_id) DO NOTHING",[r.id,randomUUID()]);
 return rows.length;
}
export async function settleBudget(reservationId:string,input:{taskId:string;agentId:string;model:string;inputTokens:number;outputTokens:number;responseId?:string;source?:string;searchRequests?:number}) {
 const task=await getTask(input.taskId);
 const cost=tokenCost(input.model,input.inputTokens,input.outputTokens)+(input.searchRequests||0)*10000;
 await (await database()).transaction(async tx=>{
   // A late real result replaces the conservative booking of an expired reservation: actual cost counts once.
   const r=(await tx.query<{status:string}>("SELECT status FROM reservations WHERE id=$1 FOR UPDATE",[reservationId])).rows[0];
   if(r?.status==='settled')await tx.query("DELETE FROM usage_records WHERE response_id=$1",['reservation:'+reservationId]);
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
