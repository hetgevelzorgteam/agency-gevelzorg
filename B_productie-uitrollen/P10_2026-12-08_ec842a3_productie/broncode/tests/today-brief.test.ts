import {test,before,after} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {query,closeDatabase} from "../src/lib/db";
import {ensureSeed} from "../src/lib/seed";
import {snapshot} from "../src/lib/store";
import {todayBrief} from "../src/lib/today-brief";

before(async()=>{process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),"agency-today-")),"postgres");process.env.DATABASE_URL="";await ensureSeed();});
after(async()=>{await closeDatabase();});

const now=new Date("2026-11-24T10:00:00Z"); // 11.00 in Brussel
const task=(id:string,status:string,completedAt:string|null)=>query("INSERT INTO assignments(id,company_id,department_id,manager_id,created_by,title,brief,status,completed_at,run_limit_micro_usd) VALUES($1,'gevelzorg','b2b','b2b-manager','test','Test','Test',$2,$3,1000000)",[id,status,completedAt]);

test("ochtendscherm telt alleen vandaag en toont elke open beslissing",async()=>{
 await task("t-today","completed","2026-11-24T08:00:00Z");
 await task("t-yesterday","completed","2026-11-23T15:00:00Z");
 await task("t-busy","running",null);
 await query("INSERT INTO artifacts(id,company_id,task_id,agent_id,title,body,kind,created_at) VALUES('r1','gevelzorg','t-today','b2b-manager','Rapport','Inhoud','report','2026-11-24T08:05:00Z')");
 await query("INSERT INTO usage_records(id,company_id,department_id,task_id,agent_id,model,cost_micro_usd,source,created_at) VALUES('u1','gevelzorg','b2b','t-today','b2b-manager','m',120000,'test','2026-11-24T08:01:00Z'),('u2','gevelzorg','b2b','t-yesterday','b2b-manager','m',999999,'test','2026-11-23T15:00:00Z')");
 await query("INSERT INTO approvals(id,company_id,category,title,description) VALUES('a1','gevelzorg','budget','Budget testen','Beschrijving')");
 await query("INSERT INTO communication_outbox(id,company_id,channel,purpose,recipient,subject,body,idempotency_key) VALUES('o1','gevelzorg','email','outreach','info@voorbeeld.test','Kennismaking','Beste,\n\ntekst','k1'),('o2','gevelzorg','email','test','info@voorbeeld.test','Test','x','k2')");
 const brief=await todayBrief(now);
 assert.equal(brief.day,"2026-11-24");
 const b2b=brief.departments.find(row=>row.id==="b2b")!;
 assert.equal(b2b.completed,1,"gisteren telt niet mee");
 assert.equal(b2b.active,1);
 assert.equal(b2b.results,1);
 assert.equal(b2b.costMicroUsd,120000,"alleen de kosten van vandaag");
 assert.deepEqual(brief.decisions.map(d=>d.kind+":"+d.id).sort(),["approval:a1","outbox:o1"],"testberichten zijn geen beslissing");
 const outbox=brief.decisions.find(d=>d.kind==="outbox");
 assert.ok(outbox&&outbox.kind==="outbox"&&outbox.recipient==="info@voorbeeld.test"&&!outbox.detail.includes("\n"));
});

test("na een beslissing verdwijnt die van het ochtendscherm, en het scherm zit in de snapshot",async()=>{
 await query("UPDATE approvals SET status='approved' WHERE id='a1'");
 await query("UPDATE communication_outbox SET status='cancelled' WHERE id='o1'");
 assert.equal((await todayBrief(now)).decisions.length,0);
 const data=await snapshot({id:"owner",name:"Eigenaar",email:"owner@example.test",role:"owner"});
 assert.ok(Array.isArray(data.today.departments)&&data.today.departments.length===data.departments.length,"elke afdeling heeft een regel");
});
