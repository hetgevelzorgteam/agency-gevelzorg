import {test,before,after} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {query,one,closeDatabase} from "../src/lib/db";
import {ensureSeed} from "../src/lib/seed";
import {ensureCommunications} from "../src/lib/communications";
import {ensureBrandCompanies} from "../src/lib/brands";
import {companyPulse,punchsitePayments,pulseVerdict} from "../src/lib/company-pulse";

// Fixture values only (example.test); never real customers or addresses.
before(async()=>{process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),"agency-pulse-")),"postgres");process.env.DATABASE_URL="";await ensureSeed();await ensureBrandCompanies();await ensureCommunications();});
after(closeDatabase);

test("oordeel: alleen echt verkeer van de laatste week telt",()=>{
 const box={total:1,connected:1,withError:0,lastCheckedAt:null};
 const r=(n:number)=>({total:n,lastWeek:n,lastAt:null,lastWeekByKind:{}}),s=(n:number)=>({total:n,lastWeek:n,lastAt:null,tests:0,lastWeekByPurpose:{}});
 assert.equal(pulseVerdict({mailboxes:{...box,connected:0},received:r(3),sent:s(3)}),"geen postvak");
 assert.equal(pulseVerdict({mailboxes:box,received:r(1),sent:s(1)}),"mail werkt");
 assert.equal(pulseVerdict({mailboxes:box,received:r(1),sent:s(0)}),"alleen ontvangen");
 assert.equal(pulseVerdict({mailboxes:box,received:r(0),sent:s(0)}),"stil");
});

test("per onderneming: merkaanvraag, echte mail en testmail apart geteld, zonder namen of adressen",async()=>{
 const dept=(await one<{id:string}>("SELECT id FROM departments WHERE company_id='keukensvoordeel' ORDER BY id LIMIT 1"))!.id;
 await query("INSERT INTO agency_mailboxes(id,company_id,email,department_id,display_name,status,provider,last_checked_at) VALUES('pulse-box','keukensvoordeel','pulse@example.test',$1,'Pulse','connected','google',now())",[dept]);
 await query("INSERT INTO communication_cases(id,company_id,department_id,mailbox_id,channel,external_id,sender,subject,body,received_at,classification,status) VALUES('pulse-case','keukensvoordeel',$1,'pulse-box','email','pulse-box:1','klant@example.test','Offerteaanvraag KeukensVoordeel: keuken','Naam: Fixture',now(),'private_lead','private_lead')",[dept]);
 for(const [id,purpose,status] of [["o1","reply","sent"],["o2","test","sent"],["o3","outreach","draft"]])
  await query("INSERT INTO communication_outbox(id,company_id,mailbox_id,channel,purpose,recipient,subject,body,idempotency_key,status,sent_at) VALUES($1,'keukensvoordeel','pulse-box','email',$2,'klant@example.test','Onderwerp','Tekst',$1,$3,CASE WHEN $3='sent' THEN now() END)",[id,purpose,status]);
 const all=await companyPulse();
 const k=all.find(c=>c.id==="keukensvoordeel")!;
 assert.equal(k.mailboxes.connected,1);
 assert.equal(k.received.lastWeek,1);assert.equal(k.websiteRequests.lastWeek,1);assert.deepEqual(k.received.lastWeekByKind,{private_lead:1});
 assert.equal(k.sent.lastWeek,1,"testmail telt niet als verkeer");assert.equal(k.sent.tests,1);
 assert.equal(k.waiting.draft,1);assert.equal(k.verdict,"mail werkt");assert.equal(k.introductions,"uit");
 assert.ok(all.some(c=>c.id==="gevelzorg"&&c.verdict==="geen postvak"),"ook een onderneming zonder verkeer staat erin");
 const text=JSON.stringify(all);
 for(const secret of ["example.test","Fixture","Onderwerp"])assert.equal(text.includes(secret),false,"lekt niet: "+secret);
});

test("PunchSite-betalingen: null zonder tabel, testbetalingen tellen niet",async()=>{
 assert.equal(await punchsitePayments(),null);
 await query("CREATE TABLE punchsite_payment_notices(payment_id text NOT NULL,status text NOT NULL,reference text,mode text,amount_cents integer,source text NOT NULL,first_at timestamptz NOT NULL DEFAULT now(),last_at timestamptz NOT NULL DEFAULT now(),count integer NOT NULL DEFAULT 1,PRIMARY KEY(payment_id,status))");
 await query("INSERT INTO punchsite_payment_notices(payment_id,status,mode,amount_cents,source) VALUES('tr_a','paid','live',29900,'webhook'),('tr_b','paid','test',100,'webhook'),('tr_c','open','live',29900,'webhook')");
 assert.deepEqual({...(await punchsitePayments())!,lastPaidAt:null},{paid:1,paidEur:299,open:1,lastPaidAt:null});
});
