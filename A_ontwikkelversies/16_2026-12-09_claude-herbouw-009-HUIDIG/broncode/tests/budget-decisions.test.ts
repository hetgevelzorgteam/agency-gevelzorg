// Masterprompt punt 1 (30 nov 2026): praktijktest van de budgetrem. Geen provider, geen AI-kosten.
// Gelijktijdige calls op de grens, een verlopen reservering, een crash na providerantwoord, een dubbel resultaat
// en het beslislog met een leesbare reden per besluit.
import {test,before,after} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {randomUUID} from "node:crypto";
import {query,one,closeDatabase} from "../src/lib/db";
import {ensureSeed} from "../src/lib/seed";
import {createAssignment} from "../src/lib/store";
import {reserveBudget,settleBudget,budgetDecision,tokenCost,reservationBound} from "../src/lib/budget";

before(async()=>{process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),"agency-budget-decisions-")),"postgres");process.env.DATABASE_URL="";await ensureSeed();});
after(async()=>{await closeDatabase();});
const task=()=>createAssignment({companyId:"gevelzorg",departmentId:"b2b",title:"Budgetproef",brief:"Testfixture zonder provider",requestId:randomUUID()},"test-owner");

test("de gemelde blokkade: één grote onderzoekscall blokkeert een tweede niet meer",()=>{
 const big=reservationBound("gpt-6-astra",30000,16000,3);
 assert.ok(big>4_000_000,"een astra-onderzoeksronde reserveert ruim USD 4 als bovengrens");
 const d=budgetDecision({spentMonth:120_000,spentHour:120_000,held:big,amount:big});
 assert.equal(d.allowed,true,"USD 0,12 echt verbruik + één lopende call mag een tweede niet stoppen");
 const loop=budgetDecision({spentMonth:6_000_000,spentHour:5_200_000,held:0,amount:10_000});
 assert.equal(loop.rule,"noodrem");assert.match(loop.reason,/USD 5,20 verbruikt/);
 const month=budgetDecision({spentMonth:199_000_000,spentHour:0,held:500_000,amount:600_000});
 assert.equal(month.rule,"maandlimiet");assert.match(month.reason,/USD 199,00 verbruikt/);
});

test("gelijktijdige calls op de maandgrens: precies één gaat door, beide besluiten staan in het log",async()=>{
 const t=await task();
 await query("INSERT INTO usage_records(id,company_id,department_id,task_id,agent_id,model,cost_micro_usd,source) VALUES($1,'gevelzorg','b2b',$2,'b2b-manager','fixture',199000000,'fixture: maand bijna vol, een uur geleden')",[randomUUID(),t.id]);
 await query("UPDATE usage_records SET created_at=now()-interval '2 hours' WHERE source LIKE 'fixture: maand%'");
 const results=await Promise.allSettled([reserveBudget(t.id,"b2b-manager",600_000),reserveBudget(t.id,"b2b-manager",600_000)]);
 assert.equal(results.filter(r=>r.status==="fulfilled").length,1,"slechts één past nog onder USD 200");
 const log=await query<{outcome:string;rule:string;reason:string}>("SELECT outcome,rule,reason FROM budget_decisions WHERE task_id=$1",[t.id]);
 assert.deepEqual(log.map(r=>r.outcome).sort(),["approved","refused"]);
 assert.ok(log.every(r=>r.reason.length>20),"elk besluit heeft een leesbare reden");
 await query("DELETE FROM usage_records WHERE source LIKE 'fixture: maand%'");
 await query("UPDATE reservations SET status='released' WHERE task_id=$1",[t.id]);
});

test("verlopen reservering wordt één keer voorzichtig geboekt op haar eigen startmoment",async()=>{
 const t=await task();
 const r=await reserveBudget(t.id,"b2b-manager",4_400_000);
 await query("UPDATE reservations SET created_at=now()-interval '3 hours',expires_at=now()-interval '170 minutes' WHERE id=$1",[r]);
 await reserveBudget(t.id,"b2b-manager",4_400_000);
 await reserveBudget(t.id,"b2b-manager",100);
 const booked=await query<{cost_micro_usd:number;old:boolean}>("SELECT cost_micro_usd,created_at<now()-interval '1 hour' AS old FROM usage_records WHERE response_id=$1",["reservation:"+r]);
 assert.equal(booked.length,1,"één keer geboekt");assert.equal(booked[0].cost_micro_usd,4_400_000,"volledig, nooit nul");
 assert.equal(booked[0].old,true,"telt niet mee in het huidige uur");
 assert.equal((await one<{status:string}>("SELECT status FROM reservations WHERE id=$1",[r]))?.status,"settled");
 await query("UPDATE reservations SET status='released' WHERE task_id=$1 AND status='reserved'",[t.id]);
});

test("crash na providerantwoord en dubbel resultaat: werkelijke kosten tellen één keer",async()=>{
 const t=await task();
 const r=await reserveBudget(t.id,"b2b-manager",4_000_000);
 await query("UPDATE reservations SET expires_at=now()-interval '1 minute' WHERE id=$1",[r]);
 await reserveBudget(t.id,"b2b-manager",100);// opruimen: voorzichtige boeking van 4 000 000
 const late={taskId:t.id,agentId:"b2b-manager",model:"gpt-6-sol",inputTokens:1000,outputTokens:500,responseId:"resp-"+randomUUID()};
 await settleBudget(r,late);
 await settleBudget(r,late);// hetzelfde resultaat nog eens aangeleverd
 const rows=await query<{cost_micro_usd:number}>("SELECT cost_micro_usd FROM usage_records WHERE response_id IN ($1,$2)",["reservation:"+r,late.responseId]);
 assert.equal(rows.length,1,"de voorzichtige boeking is vervangen, niet opgeteld");
 assert.equal(rows[0].cost_micro_usd,tokenCost("gpt-6-sol",1000,500));
});
