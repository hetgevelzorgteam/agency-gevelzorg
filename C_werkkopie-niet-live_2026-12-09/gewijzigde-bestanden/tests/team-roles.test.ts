import {test,before,after} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {query,one,closeDatabase} from "../src/lib/db";
import {ensureSeed} from "../src/lib/seed";
import {ensureGrowth,createInitiative,initiativeContext} from "../src/lib/team-growth";
import {ensureBrandCompanies,applyBrandFocus,ensureLaterBrands,releaseBrands,BRANDS,LATER_BRANDS} from "../src/lib/brands";
import {ensureVenturesCompany,applyVenturesDecisions,applyVenturesBrands,applyIronDealWidening,applyPunchSitePrices,VENTURES_COMPANY} from "../src/lib/ventures-company";
import {applyCompanySplit} from "../src/lib/split-companies";
import {CORE_TEAMS,brandTeams,auditTeam,effectiveChain,roundIsNew,fingerprintOf,inRounds,claimRoundInputs,type TeamMap} from "../src/lib/team-roles";
import {orderChain} from "../src/lib/team-flow";
import {event} from "../src/lib/store";

let hasSocial=false;
before(async()=>{
 process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),"agency-teamroles-")),"postgres");process.env.DATABASE_URL="";
 await ensureSeed();await ensureGrowth();
 await ensureBrandCompanies("test");await applyBrandFocus("test");await ensureLaterBrands("test");await releaseBrands("test");
 await ensureVenturesCompany("test");await applyVenturesDecisions("test");await applyVenturesBrands("test");await applyIronDealWidening("test");await applyPunchSitePrices("test");
 // Noor Peeters (sociale media PunchSite) comes from another change; tolerated while that is not in this build.
 const vc:Record<string,unknown>=await import("../src/lib/ventures-company");hasSocial=typeof vc.applyPunchSiteSocial==="function";if(hasSocial)await (vc.applyPunchSiteSocial as (a:string)=>Promise<unknown>)("test");
});
after(async()=>{await closeDatabase();});

test("PunchSite en IronDeal worden eigen ondernemingen zonder verlies van geschiedenis, opdrachten of mailboxen",async()=>{
 // History before the split: a PunchSite task with an event, an IronDeal mailbox and case, and a YouTube task that stays.
 await query("INSERT INTO assignments(id,company_id,department_id,agent_id,manager_id,created_by,title,brief,status,phase,run_limit_micro_usd) VALUES('t-ps','de-lille-ventures','ventures-online','ventures-online-sales','ventures-online-manager','test','Bestelling PS-1','x','completed','done',100000),('t-yt','de-lille-ventures','ventures-media','ventures-media-executor','ventures-media-manager','test','Script','x','completed','done',100000)");
 await event({companyId:VENTURES_COMPANY,taskId:"t-ps",agentId:"ventures-online-sales",kind:"order_queued",message:"PS-1 ingepland"});
 await event({companyId:VENTURES_COMPANY,kind:"invoice_created",message:"Factuur PS-1"});
 await query("INSERT INTO agency_mailboxes(id,company_id,email,department_id,display_name) VALUES('mail-irondeal','de-lille-ventures','info@irondeal.eu','ventures-trading','IronDeal'),('mail-punchsite-orders','de-lille-ventures','bestellingen@punchsite.be','ventures-online','PunchSite'),('mail-punchsite','de-lille-ventures','info@punchsite.be','ventures-online','PunchSite') ON CONFLICT DO NOTHING");
 await query("INSERT INTO communication_cases(id,company_id,department_id,mailbox_id,channel,external_id,sender,subject,body,received_at) VALUES('c-id','de-lille-ventures','ventures-trading','mail-irondeal','email','x-1','koper@example.com','RFQ','Need 10 forklifts',now())");
 const before=await one<{n:number}>("SELECT count(*)::int n FROM activities");

 const result=await applyCompanySplit("test");
 assert.equal(result.applied,true);
 assert.equal((await applyCompanySplit("test")).applied,false,"eenmalig");

 const companies=await query<{id:string}>("SELECT id FROM companies WHERE id IN ('de-lille-ventures','punchsite','irondeal') ORDER BY id");
 assert.deepEqual(companies.map(c=>c.id),["de-lille-ventures","irondeal","punchsite"],"Ventures blijft precies één keer bestaan");
 assert.equal((await one<{company_id:string}>("SELECT company_id FROM departments WHERE id='ventures-online'"))!.company_id,"punchsite");
 assert.equal((await one<{company_id:string}>("SELECT company_id FROM departments WHERE id='ventures-trading'"))!.company_id,"irondeal");
 assert.equal((await one<{company_id:string}>("SELECT company_id FROM departments WHERE id='ventures-media'"))!.company_id,VENTURES_COMPANY);
 // Same ids, new company: nobody lost.
 for(const id of ["ventures-online-manager","ventures-online-sales","ventures-online-executor",...(hasSocial?["ventures-online-social"]:[])])assert.equal((await one<{company_id:string}>("SELECT company_id FROM employees WHERE id=$1",[id]))!.company_id,"punchsite",id);
 for(const id of ["ventures-trading-manager","ventures-trading-executor","ventures-trading-supplier-check","ventures-trading-deals"])assert.equal((await one<{company_id:string}>("SELECT company_id FROM employees WHERE id=$1",[id]))!.company_id,"irondeal",id);
 assert.equal((await one<{manager_id:string}>("SELECT manager_id FROM employees WHERE id='ventures-online-manager'"))!.manager_id,"director","bedrijfsleider rapporteert aan de hoofddirecteur");
 assert.equal((await one<{company_id:string}>("SELECT company_id FROM employees WHERE id='ventures-controller'"))!.company_id,VENTURES_COMPANY);
 // History moved with the team, not copied.
 assert.equal((await one<{company_id:string}>("SELECT company_id FROM assignments WHERE id='t-ps'"))!.company_id,"punchsite");
 assert.equal((await one<{company_id:string}>("SELECT company_id FROM assignments WHERE id='t-yt'"))!.company_id,VENTURES_COMPANY);
 assert.equal((await one<{n:number}>("SELECT count(*)::int n FROM activities WHERE company_id='punchsite' AND kind IN ('order_queued','invoice_created')"))!.n,2);
 assert.equal((await one<{company_id:string}>("SELECT company_id FROM communication_cases WHERE id='c-id'"))!.company_id,"irondeal");
 const boxes=await query<{id:string;company_id:string;email:string}>("SELECT id,company_id,email FROM agency_mailboxes WHERE id IN ('mail-irondeal','mail-punchsite','mail-punchsite-orders') ORDER BY id");
 assert.deepEqual(boxes.map(b=>b.company_id+":"+b.email),["irondeal:info@irondeal.eu","punchsite:info@punchsite.be","punchsite:bestellingen@punchsite.be"]);
 assert.equal((await one<{n:number}>("SELECT count(*)::int n FROM activities"))!.n,before!.n+1,"alleen één nieuwe gebeurtenis (de splitsing), niets gewist");
});

test("Ventures opgeheven (30 nov): YouTube eigen onderneming, radar en controleur gedeelde dienst, niets gewist",async()=>{
 const {applyVenturesRetirement}=await import("../src/lib/split-companies");
 const before=await one<{n:number}>("SELECT count(*)::int n FROM activities");
 assert.equal((await applyVenturesRetirement("test")).applied,true);
 assert.equal((await applyVenturesRetirement("test")).applied,false,"eenmalig");
 const company=async(id:string)=>(await one<{company_id:string}>("SELECT company_id FROM employees WHERE id=$1",[id]))!.company_id;
 for(const id of ["ventures-media-manager","ventures-media-executor"])assert.equal(await company(id),"youtube",id);
 for(const id of ["ventures-sales-manager","ventures-sales-executor","ventures-controller"])assert.equal(await company(id),"gedeelde-diensten",id);
 assert.equal((await one<{company_id:string}>("SELECT company_id FROM assignments WHERE id='t-yt'"))!.company_id,"youtube","geschiedenis gaat mee");
 assert.equal((await one<{role:string;company_id:string}>("SELECT role,company_id FROM employees WHERE id='ventures-director'"))!.role,"reserve","directeur gepauzeerd, niet gewist");
 assert.ok(await one("SELECT id FROM companies WHERE id='de-lille-ventures'"),"Ventures blijft in de database");
 assert.equal((await one<{manager_id:string}>("SELECT manager_id FROM employees WHERE id='ventures-sales-manager'"))!.manager_id,"director");
 // Ventures and the shared service are no company card; YouTube is.
 const {snapshot}=await import("../src/lib/store");
 const snap=await snapshot({id:"u",name:"t",email:"t@example.test",role:"owner"});
 const ids=snap.companies.map(c=>c.id);
 assert.ok(ids.includes("youtube")&&ids.includes("punchsite")&&ids.includes("irondeal"));
 assert.ok(!ids.includes("de-lille-ventures")&&!ids.includes("gedeelde-diensten"));
 assert.ok(snap.employees.some(e=>e.id==="ventures-sales-manager"),"radarteam blijft zichtbaar als team");
 assert.ok((await one<{n:number}>("SELECT count(*)::int n FROM activities"))!.n>before!.n,"activiteiten alleen aangevuld, niets gewist");
});

test("elke onderneming: elke functie precies één actieve medewerker, juiste volgorde en doorgifte, geen dubbels",async()=>{
 // PunchSite team of 30 Nov 2026 (punchsite-team.ts): the new workers join once.
 assert.equal(await (await import("../src/lib/punchsite-team")).ensurePunchsiteTeam(),true);
 const people=await query<{id:string;role:string;department_id:string|null;company_id:string}>("SELECT id,role,department_id,company_id FROM employees");
 const teams:TeamMap[]=[...CORE_TEAMS,...brandTeams([...BRANDS,...LATER_BRANDS])];
 for(const map of teams){
  const own=people.filter(p=>p.company_id===map.company);
  const manager=own.find(p=>p.id===map.manager);
  if(!manager||manager.role==="reserve")continue; // team paused by the owner as a whole: no rounds, no gaps to fill
  // Ilse Coene (shared controller, gedeelde diensten) checks for YouTube and the radar across companies.
  const audit=auditTeam(map,[...own,...people.filter(p=>p.id==="ventures-controller"&&p.company_id!==map.company)]);
  assert.deepEqual(audit.gaps.filter(g=>hasSocial||!g.includes("ventures-online-social")),[],map.team+": gaten");
  assert.deepEqual(audit.doubles,[],map.team+": dubbels");
  assert.deepEqual(audit.orderErrors,[],map.team+": volgorde");
  assert.deepEqual(audit.brokenHandoffs,[],map.team+": doorgifte");
  // The engine runs the effective chain in the same order as the map.
  const ids=audit.chain.filter(f=>f.agent!==map.manager).map(f=>f.agent);
  assert.deepEqual(orderChain(ids.slice().reverse().map((agent_id,i)=>({agent_id,id:String(i),created_at:"2026-11-29"}))).map(t=>t.agent_id),ids,map.team+": werkketen");
 }
});

test("helpers en sectorbouwers krijgen geen rondewerk; managers zien alleen hun eigen functies",async()=>{
 assert.equal(inRounds("b2b-qualification"),false);assert.equal(inRounds("ventures-online-build-horeca"),false);assert.equal(inRounds("b2b-prospector"),true);
 const ps=await initiativeContext("ventures-online-manager");
 // Ilse Coene (controleur De Lille Ventures) stays available to PunchSite and IronDeal for margin and rules, on request.
 // Owner 30 Nov 2026: the two finders and Google join the weekly round; the sector researcher has a fixed job instead.
 // Owner 30 Nov 2026 (evening): Facebook ads, Instagram ads and the website analyst join the marketing round.
 const hasMarketing=Boolean(await one("SELECT id FROM employees WHERE id='ventures-online-fb-ads'"));
 assert.deepEqual(ps.team.map(p=>p.id).sort(),["ventures-controller","ventures-online-be-prospector","ventures-online-executor","ventures-online-google-ads","ventures-online-nl-prospector","ventures-online-sales",...(hasSocial?["ventures-online-social"]:[]),...(hasMarketing?["ventures-online-analytics","ventures-online-fb-ads","ventures-online-ig-ads"]:[])].sort());
 assert.equal(inRounds("ventures-online-research"),false);
 const gz=await initiativeContext("b2b-manager");
 assert.ok(!gz.team.some(p=>p.id==="b2b-qualification"||p.id==="b2b-contact-research"),"geen dubbel werk naast opspoorder en manager");
});

test("gepauzeerde functie valt uit de keten en het werk gaat direct door",()=>{
 const map=brandTeams([{id:"k",name:"K"}]).find(t=>t.team==="K B2B")!;
 const people=[{id:"k-b2b-manager",role:"manager",department_id:"k-b2b"},{id:"k-b2b-prospector",role:"specialist",department_id:"k-b2b"},{id:"k-b2b-research",role:"reserve",department_id:"k-b2b"},{id:"k-b2b-closer",role:"specialist",department_id:"k-b2b"}];
 const audit=auditTeam(map,people);
 assert.deepEqual(audit.paused,["Benaderingsonderzoeker (k-b2b-research)"]);assert.deepEqual(audit.gaps,[]);
 assert.equal(effectiveChain(map,people)[0].geeftDoorAan,"k-b2b-closer");
 assert.match(auditTeam(map,people.filter(p=>p.id!=="k-b2b-closer")).gaps.join(),/Closer/);
});

test("vingerafdruk: geen automatische ronde zonder nieuwe gegevens, wel na nieuwe invoer of na een week",async()=>{
 const fp=fingerprintOf({leads:1});
 assert.equal(roundIsNew(null,fp,"2026-11-29"),true);
 assert.equal(roundIsNew({fingerprint:fp,day:"2026-11-28"},fp,"2026-11-29"),false);
 assert.equal(roundIsNew({fingerprint:fp,day:"2026-11-28"},fingerprintOf({leads:2}),"2026-11-29"),true);
 assert.equal(roundIsNew({fingerprint:fp,day:"2026-11-22"},fp,"2026-11-29"),true,"wekelijkse verversing");

 assert.deepEqual(await claimRoundInputs("ventures-trading-manager","2026-11-29"),{start:true,firstSkipToday:false});
 assert.deepEqual(await claimRoundInputs("ventures-trading-manager","2026-11-30"),{start:false,firstSkipToday:true});
 assert.deepEqual(await claimRoundInputs("ventures-trading-manager","2026-11-30"),{start:false,firstSkipToday:false},"één melding per dag");
 await query("INSERT INTO communication_cases(id,company_id,department_id,channel,external_id,sender,subject,body,received_at) VALUES('c-id-2','irondeal','ventures-trading','email','x-2','b@example.com','RFQ 2','Need pallets',now())");
 assert.equal((await claimRoundInputs("ventures-trading-manager","2026-11-30")).start,true,"nieuwe mail = nieuwe ronde");

 // Owner 9 Dec 2026: createInitiative no longer skips an unchanged team; an automatic round starts anyway.
 const now=new Date("2026-12-01T10:00:00Z");
 const auto=await createInitiative("ventures-trading-manager","automatisch","office-scheduler",now);assert.ok(auto,"geen rem meer op ontbrekende nieuwe invoer");
 await query("UPDATE assignments SET status='completed' WHERE id=$1",[auto]);
 const manual=await createInitiative("ventures-trading-manager","eigenaar","test-owner",now);
 assert.ok(manual);
 assert.match((await one<{title:string;company_id:string}>("SELECT title,company_id FROM assignments WHERE id=$1",[manual]))!.title,/^Eigen initiatief IronDeal · /);
});

test("elke onderneming plant zelf rondes: wie het langst wacht eerst, PunchSite en IronDeal voorrang, en zonder dagmaximum (eigenaar 9 dec)",async()=>{
 const {roundOrder,planCompanyRounds,COMPANY_ROUND_LIMIT_MICRO_USD}=await import("../src/lib/company-rounds");
 assert.deepEqual(roundOrder([{id:"k-b2b-manager",company_id:"keukensvoordeel",last_day:null},{id:"ventures-online-manager",company_id:"punchsite",last_day:null},{id:"x",company_id:"badkamervoordeel",last_day:"2026-11-01"}]).map(c=>c.id),["ventures-online-manager","k-b2b-manager","x"]);
 await query("INSERT INTO settings(key,value) VALUES('ventures_autonomy','{\"enabled\":true}'::jsonb) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value");
 const now=new Date("2026-12-03T10:30:00Z");
 const ids=await planCompanyRounds(now);
 assert.ok(ids.length>0,"elke onderneming start");
 const tasks=await query<{company_id:string;run_limit_micro_usd:number;agent_id:string}>("SELECT company_id,run_limit_micro_usd,agent_id FROM assignments WHERE id=ANY($1::text[])",[ids]);
 assert.ok(tasks.every(t=>t.run_limit_micro_usd<=COMPANY_ROUND_LIMIT_MICRO_USD&&t.company_id!=="gevelzorg"&&t.company_id!=="pleisterwerken"));
 assert.ok(tasks.some(t=>t.company_id==="punchsite"),"PunchSite plant zelf");
 assert.deepEqual(await planCompanyRounds(now),[],"nooit dubbel: één open ronde per manager");
 await query("UPDATE assignments SET status='completed' WHERE id=ANY($1::text[])",[ids]);
 assert.ok((await planCompanyRounds(now)).length>0,"na afloop meteen de volgende ronde");
});
