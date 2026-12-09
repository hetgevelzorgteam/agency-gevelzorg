import { randomUUID } from "node:crypto";
import { database,query } from "./db";
import { AppError } from "./security";
import { getTask } from "./store";
const prices:Record<string,{input:number;output:number}>={
 "gpt-6-sol":{input:2,output:10},"gpt-6-astra":{input:10,output:50},"gpt-6-luna":{input:0.1,output:0.5}
};
export function tokenCost(model:string,input:number,output:number) {
 const price=prices[model];if(!price)throw new AppError(400,"Voor dit model is nog geen gecontroleerd kostentarief ingesteld.","MODEL_PRICE_UNKNOWN");
 // Micro-USD: dollars per million tokens equals micro-dollars per token.
 // Full input rate + possible 25% cache-write premium; cached discounts are deliberately not assumed.
 return Math.ceil(Math.max(0,input)*price.input*1.25+Math.max(0,output)*price.output);
}
export function reservationBound(model:string,inputBytes:number,maxOutputTokens:number,maxTurns:number) {
 if(inputBytes>90000)throw new AppError(400,"De opdrachtcontext is te groot.");
 return tokenCost(model,(inputBytes+24000)*maxTurns,maxOutputTokens*maxTurns);
}
export async function reserveBudget(taskId:string,agentId:string,amount:number) {
 const task=await getTask(taskId);const rootId=task.parent_id||task.id;
 const id=randomUUID();const db=await database();
 await db.transaction(async tx=>{
  const settings=await tx.query<{key:string;value:unknown}>("SELECT key,value FROM settings WHERE key IN ('paused','monthly_limit_micro_usd') ORDER BY key FOR UPDATE");
  const values=Object.fromEntries(settings.rows.map(r=>[r.key,r.value]));
  if(values.paused===true)throw new AppError(409,"Het agentschap is gepauzeerd.","AGENCY_PAUSED");
  const root=(await tx.query<{run_limit_micro_usd:number;status:string}>("SELECT run_limit_micro_usd,status FROM assignments WHERE id=$1 FOR UPDATE",[rootId])).rows[0];
  if(!root||["paused","cancelled"].includes(root.status))throw new AppError(409,"De opdracht is gepauzeerd of gestopt.","TASK_PAUSED");
  const spent=(await tx.query<{total:string}>("SELECT COALESCE(sum(cost_micro_usd),0)::text AS total FROM usage_records WHERE created_at>=date_trunc('month',now())")).rows[0];
  const held=(await tx.query<{total:string}>("SELECT COALESCE(sum(amount_micro_usd),0)::text AS total FROM reservations WHERE status='reserved'")).rows[0];
  if(Number(spent.total)+Number(held.total)+amount>Number(values.monthly_limit_micro_usd))throw new AppError(409,"De maandelijkse API-limiet laat deze stap niet toe.","BUDGET_EXCEEDED");
  const rootSpend=(await tx.query<{total:string}>("SELECT COALESCE(sum(u.cost_micro_usd),0)::text AS total FROM usage_records u JOIN assignments a ON a.id=u.task_id WHERE a.id=$1 OR a.parent_id=$1",[rootId])).rows[0];
  const rootHeld=(await tx.query<{total:string}>("SELECT COALESCE(sum(amount_micro_usd),0)::text AS total FROM reservations WHERE task_id=$1 AND status='reserved'",[rootId])).rows[0];
  if(Number(rootSpend.total)+Number(rootHeld.total)+amount>root.run_limit_micro_usd)throw new AppError(409,"De API-limiet van deze opdracht laat deze stap niet toe.","BUDGET_EXCEEDED");
  await tx.query("INSERT INTO reservations(id,company_id,task_id,agent_id,amount_micro_usd,status) VALUES($1,$2,$3,$4,$5,'reserved')",[id,task.company_id,rootId,agentId,amount]);
 });
 return id;
}
export async function settleBudget(reservationId:string,input:{taskId:string;agentId:string;model:string;inputTokens:number;outputTokens:number;responseId?:string;source?:string}) {
 const task=await getTask(input.taskId);
 const cost=tokenCost(input.model,input.inputTokens,input.outputTokens);
 await (await database()).transaction(async tx=>{
   await tx.query("INSERT INTO usage_records(id,company_id,department_id,task_id,agent_id,model,input_tokens,output_tokens,cost_micro_usd,source,response_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT(response_id) DO NOTHING",[randomUUID(),task.company_id,task.department_id,task.id,input.agentId,input.model,input.inputTokens,input.outputTokens,cost,input.source||"Gemeten tokens; berekende kostenraming tegen standaardtarief, inclusief mogelijke cache-write-opslag. Geen bevestigde factuur.",input.responseId||null]);
   await tx.query("UPDATE reservations SET status='settled' WHERE id=$1",[reservationId]);
 });
}
export async function releaseBudget(id:string){await query("UPDATE reservations SET status='released' WHERE id=$1",[id]);}
