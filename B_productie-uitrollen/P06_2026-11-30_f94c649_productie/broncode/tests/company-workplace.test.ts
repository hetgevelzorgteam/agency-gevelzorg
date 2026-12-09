// Werkplek per onderneming (eigenaar 30 nov 2026): board, wacht-op-u, verkooptrechter en "iedereen aan het werk",
// in een echte lokale testdatabase. Geen AI, geen verzending: de start van de serverrun is vervangen door een teller.
import {test,before,after} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {query,one,closeDatabase} from "../src/lib/db";
import {ensureSeed} from "../src/lib/seed";
import {ensureGrowth,addGoal} from "../src/lib/team-growth";
import {ensureBrandCompanies,applyBrandFocus,ensureLaterBrands,releaseBrands} from "../src/lib/brands";
import {companyWorkspace,kickOffCompany} from "../src/lib/company-workspace";
import {MONTHLY_AI_CAP_MICRO_USD,HOURLY_AI_BRAKE_MICRO_USD} from "../src/lib/ai-limits";

const COMPANY="keukensvoordeel";
before(async()=>{
 process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),"agency-workplace-")),"postgres");process.env.DATABASE_URL="";
 await ensureSeed();await ensureGrowth();
 await ensureBrandCompanies("test");await applyBrandFocus("test");await ensureLaterBrands("test");await releaseBrands("test");
});
after(async()=>{await closeDatabase();});

test("werkplek toont het echte team, de verkooptrechter en wat op de eigenaar wacht",async()=>{
 const managers=await query<{id:string}>("SELECT id FROM employees WHERE company_id=$1 AND role='manager'",[COMPANY]);
 assert.ok(managers.length>0,"het merk heeft een manager");
 await query("INSERT INTO leads(id,company_id,name,status,qualified,canonical_domain) VALUES('l1',$1,'Bouw A','found',true,'a.be'),('l2',$1,'Bouw B','contacted',true,'b.be'),('l3',$1,'Bouw C','meeting',false,'c.be')",[COMPANY]);
 await query("INSERT INTO leads(id,company_id,name,canonical_domain) VALUES('l9','gevelzorg','Ander bedrijf','z.be')");
 await query("INSERT INTO approvals(id,company_id,category,title,description) VALUES('ap1',$1,'budget','Advertentiebudget','Voorstel van het team'),('ap2',$1,'budget','Tweede voorstel','Nog een voorstel')",[COMPANY]);
 const w=await companyWorkspace(COMPANY);
 assert.equal(w.funnel.found,3,"alleen leads van dit merk");
 assert.equal(w.funnel.qualified,2);assert.equal(w.funnel.contacted,2);assert.equal(w.funnel.meeting,1);
 assert.ok(w.waiting.some(x=>x.kind==="approval"&&x.id==="ap1"));
 assert.ok(w.waiting.length>=2&&w.waiting.every(x=>typeof x.at==="string"&&x.at.length>10),"tijdstippen als tekst, ook bij sorteren van meerdere");
 assert.ok(w.board.length>=2&&w.board.every(b=>b.state==="idle"),"zonder open werk staat niemand op 'werkt nu'");
 assert.ok(w.chiefId,"er is een aanspreekpunt voor het gesprek");
 assert.deepEqual(w.managers.sort(),managers.map(m=>m.id).sort());
});

test("'Zet iedereen aan het werk' start één ronde per manager, met de focus, en nooit dubbel",async()=>{
 const started:string[]=[];
 const first=await kickOffCompany(COMPANY,"test-owner","syndici in Gent",async id=>{started.push(id);});
 const managers=(await companyWorkspace(COMPANY)).managers;
 assert.equal(first.started.length,managers.length);assert.deepEqual(started,first.started);
 const brief=await one<{brief:string;company_id:string}>("SELECT brief,company_id FROM assignments WHERE id=$1",[first.started[0]]);
 assert.match(brief!.brief,/syndici in Gent/);assert.equal(brief!.company_id,COMPANY);
 const second=await kickOffCompany(COMPANY,"test-owner","",async()=>{throw new Error("mag niet starten");});
 assert.equal(second.started.length,0,"wie al een ronde heeft, krijgt geen tweede");
 assert.equal(second.busy.length,managers.length);
 const w=await companyWorkspace(COMPANY);
 assert.ok(w.board.some(b=>b.state==="queued"),"de gestarte rondes staan zichtbaar in de wachtrij");
 assert.ok(await one("SELECT id FROM activities WHERE company_id=$1 AND kind='company_kickoff'",[COMPANY]));
});

test("een mislukte serverstart houdt de andere managers niet tegen",async()=>{
 await query("UPDATE assignments SET status='completed' WHERE company_id=$1",[COMPANY]);
 const r=await kickOffCompany(COMPANY,"test-owner","",async()=>{throw new Error("start mislukt");});
 assert.equal(r.started.length,(await companyWorkspace(COMPANY)).managers.length);
});

test("doelen kunnen bij de manager van elk merk, in de eigen onderneming",async()=>{
 const manager=(await companyWorkspace(COMPANY)).managers[0];
 const id=await addGoal({managerId:manager,title:"20 aannemers benaderd",target:"Twintig aannemers in Oost-Vlaanderen deze maand.",metric:"b2b_crm_relaties",targetValue:20,priority:1},"test-owner","gesprek");
 assert.equal((await one<{company_id:string}>("SELECT company_id FROM manager_goals WHERE id=$1",[id]))!.company_id,COMPANY);
 await assert.rejects(addGoal({managerId:"director",title:"Geen manager",target:"Mag niet bij de hoofddirecteur.",metric:"vrij",targetValue:null,priority:2},"test-owner","eigenaar"));
});

test("AI-limieten volgen het besluit van 30 november",()=>{
 assert.equal(MONTHLY_AI_CAP_MICRO_USD,200_000_000);assert.equal(HOURLY_AI_BRAKE_MICRO_USD,5_000_000);
});
