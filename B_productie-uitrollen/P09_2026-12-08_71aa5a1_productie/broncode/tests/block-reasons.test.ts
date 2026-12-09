// Masterprompt punt 3 (30 nov 2026): praktijktest. Ontbrekende koppeling, tijdelijk probleem en definitieve fout
// krijgen elk een categorie, reden en volgende stap; herhalen bewaart de oude poging en maakt niets dubbel.
import {test,before,after} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {randomUUID} from "node:crypto";
import {query,one,closeDatabase} from "../src/lib/db";
import {ensureSeed} from "../src/lib/seed";
import {createAssignment,controlAssignment,getTask} from "../src/lib/store";
import {blockReason,blockOverview} from "../src/lib/block-reasons";

before(async()=>{process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),"agency-block-reasons-")),"postgres");process.env.DATABASE_URL="";await ensureSeed();});
after(async()=>{await closeDatabase();});
const task=()=>createAssignment({companyId:"gevelzorg",departmentId:"b2b",title:"Blokkadeproef",brief:"Testfixture zonder provider",requestId:randomUUID()},"test-owner");
const block=async(id:string,status:string,code:string|null,message:string|null)=>{await query("UPDATE assignments SET status=$2,error_code=$3,error_message=$4,updated_at=now() WHERE id=$1",[id,status,code,message]);return getTask(id);};

test("drie soorten blokkade: koppeling, tijdelijk, definitief; geheimen gefilterd",async()=>{
 const a=await block((await task()).id,"waiting_configuration","OPENAI_NOT_CONFIGURED","Sleutel sk-abcdefghijklmnopqrstuv ontbreekt");
 const ra=await blockReason(a);
 assert.equal(ra?.category,"koppeling");assert.doesNotMatch(ra!.message,/sk-abc/);assert.match(ra!.nextStep,/OpenAI-sleutel/);assert.equal(ra?.retryAllowed,true);
 const b=await block((await task()).id,"failed","WORKFLOW_INTERRUPTED","Server onderbroken");
 assert.equal((await blockReason(b))?.category,"tijdelijk");
 const c=await block((await task()).id,"failed","PLAN_INVALID","Geen bruikbare taakverdeling");
 const rc=await blockReason(c);assert.equal(rc?.category,"definitief");assert.equal(rc?.evidence,"opdrachtstatus");
});

test("zonder enig bewijs staat er uitdrukkelijk dat het log ontbreekt",async()=>{
 const t=await block((await task()).id,"failed",null,null);
 const r=await blockReason(t);
 assert.equal(r?.evidence,"ontbreekt");assert.match(r!.message,/log ontbreekt/);
});

test("budgetstop toont de reden uit het beslislog",async()=>{
 const t=await task();
 await query("INSERT INTO budget_decisions(id,task_id,agent_id,amount_micro_usd,spent_month_micro_usd,spent_hour_micro_usd,held_micro_usd,outcome,rule,reason) VALUES($1,$2,'b2b-manager',1,1,5200000,0,'refused','noodrem','Noodrem: USD 5,20 verbruikt in het laatste uur.')",[randomUUID(),t.id]);
 const r=await blockReason(await block(t.id,"waiting_budget","BUDGET_EXCEEDED",null));
 assert.equal(r?.evidence,"beslislog");assert.match(r!.message,/USD 5,20/);
});

test("herhalen bewaart de oude poging en maakt niets dubbel",async()=>{
 const t=await block((await task()).id,"failed","WORKFLOW_INTERRUPTED","Eerste poging onderbroken");
 const artifactsBefore=(await one<{n:number}>("SELECT count(*)::int n FROM artifacts WHERE task_id=$1",[t.id]))?.n;
 await controlAssignment(t.id,"retry","test-owner");
 const kept=await query<{error_message:string}>("SELECT error_message FROM assignment_attempts WHERE task_id=$1",[t.id]);
 assert.equal(kept.length,1);assert.equal(kept[0].error_message,"Eerste poging onderbroken");
 assert.equal((await getTask(t.id)).status,"queued");
 await assert.rejects(controlAssignment(t.id,"retry","test-owner"),/status/,"een tweede retry op een lopende opdracht wordt geweigerd");
 assert.equal((await one<{n:number}>("SELECT count(*)::int n FROM assignment_attempts WHERE task_id=$1",[t.id]))?.n,1,"geen dubbele poging");
 assert.equal((await one<{n:number}>("SELECT count(*)::int n FROM artifacts WHERE task_id=$1",[t.id]))?.n,artifactsBefore,"geen dubbel resultaat");
 const overview=await blockOverview();
 assert.ok(overview.every(o=>o.message&&o.label&&o.nextStep),"overzicht: reden, categorie en volgende stap voor elke blokkade");
});
