// Gemeten online 30 nov 2026: één onzekere reservering zette de hele agency stil (20 opdrachten op "wacht op budget").
// Deze test bewijst dat de kantoortik het onzekere verbruik voorzichtig boekt en het geparkeerde werk weer laat vertrekken,
// behalve als de noodrem of de maandlimiet echt bereikt is. Geen AI, geen provider: de serverstart is een teller.
import {test,before,after} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {randomUUID} from "node:crypto";
import {query,one,closeDatabase} from "../src/lib/db";
import {ensureSeed} from "../src/lib/seed";
import {createAssignment} from "../src/lib/store";
import {reserveBudget,releaseBudget,resumeBudgetWaits} from "../src/lib/budget";

before(async()=>{process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),"agency-budget-resume-")),"postgres");process.env.DATABASE_URL="";await ensureSeed();});
after(async()=>{await closeDatabase();});

test("onzeker verbruik stopt niets meer en de kantoortik laat werk op 'wacht op budget' zelf weer vertrekken",async()=>{
 const stuck=await createAssignment({companyId:"gevelzorg",departmentId:"b2b",title:"Vastgelopen ronde",brief:"Testfixture zonder provider",requestId:randomUUID()},"test-owner");
 const uncertain=await reserveBudget(stuck.id,"b2b-manager",250_000);
 await query("INSERT INTO activities(company_id,task_id,kind,message,detail) VALUES('gevelzorg',$1,'usage_uncertain','Testfixture',$2::jsonb)",[stuck.id,JSON.stringify({reservationId:uncertain})]);
 await query("UPDATE assignments SET status='waiting_budget',error_code='BUDGET_EXCEEDED' WHERE id=$1",[stuck.id]);
 // Vroeger weigerde elke nieuwe aanvraag hier; nu niet meer.
 const other=await createAssignment({companyId:"gevelzorg",departmentId:"marketing",title:"Ander werk",brief:"Testfixture",requestId:randomUUID()},"test-owner");
 await releaseBudget(await reserveBudget(other.id,"marketing-manager",100_000));
 const started:string[]=[];
 const result=await resumeBudgetWaits(async id=>{started.push(id);});
 assert.equal(result.reconciled,1,"onzeker verbruik voorzichtig geboekt");
 assert.equal((await one<{status:string}>("SELECT status FROM reservations WHERE id=$1",[uncertain]))?.status,"settled");
 assert.ok(await one("SELECT id FROM usage_records WHERE response_id=$1 AND cost_micro_usd=250000",["reservation:"+uncertain]),"volle reservering als kost");
 assert.equal(result.resumed,1);assert.deepEqual(started,[stuck.id],"eigen opdracht zonder werkdag wordt meteen gestart");
 assert.equal((await one<{status:string;error_code:string|null}>("SELECT status,error_code FROM assignments WHERE id=$1",[stuck.id]))?.status,"queued");
});

test("bij de noodrem of de maandlimiet blijft het werk bewaard en vertrekt het niet",async()=>{
 const task=await createAssignment({companyId:"gevelzorg",departmentId:"b2b",title:"Wacht op rem",brief:"Testfixture",requestId:randomUUID()},"test-owner");
 await query("UPDATE assignments SET status='waiting_budget' WHERE id=$1",[task.id]);
 await query("INSERT INTO usage_records(id,company_id,department_id,task_id,agent_id,model,cost_micro_usd,source,created_at) VALUES('rem',  'gevelzorg','b2b',$1,'b2b-manager','gpt-6-luna',5000000,'Testfixture',now()-interval '5 minutes')",[task.id]);
 const braked=await resumeBudgetWaits(async()=>{throw new Error("mag niet starten");});
 assert.equal(braked.resumed,0);assert.equal(braked.held,"noodrem");
 assert.equal((await one<{status:string}>("SELECT status FROM assignments WHERE id=$1",[task.id]))?.status,"waiting_budget");
 await query("UPDATE usage_records SET created_at=now()-interval '2 hours',cost_micro_usd=200000000 WHERE id='rem'");
 const capped=await resumeBudgetWaits(async()=>{throw new Error("mag niet starten");});
 assert.equal(capped.held,"maandlimiet");
 await query("DELETE FROM usage_records WHERE id='rem'");
 const free=await resumeBudgetWaits(async()=>{});
 assert.equal(free.resumed,1,"zodra er weer ruimte is, vertrekt het");
});
