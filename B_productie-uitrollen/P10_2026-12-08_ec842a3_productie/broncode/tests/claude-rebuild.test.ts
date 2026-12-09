import {test,before,after} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {query,one,closeDatabase,migrate,schemaFingerprint} from "../src/lib/db";
import {classifyDatabaseError,noteDatabaseFailure,assertDatabaseAvailable,clearDatabaseOutage,DatabaseUnavailableError,currentOutage} from "../src/lib/db-health";
import {errorResponse} from "../src/lib/security";
import {importHistory,sha256,RecoveryImportError,assertAutomationAllowed,type HistoryManifest} from "../src/lib/recovery-import";
import net from "node:net";
import {nextScheduledRun} from "../src/lib/overview";
import {snapshot,getArtifact} from "../src/lib/store";
import {listArchive} from "../src/lib/archive";
import {ensureSeed} from "../src/lib/seed";

before(async()=>{process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),"agency-claude-")),"postgres");process.env.DATABASE_URL="";});
after(async()=>{clearDatabaseOutage();await closeDatabase();});

// Synthetic test fixture: never the real recovery copy.
const created="2026-01-02T03:04:05.000Z";
function fixture(){
 const tables:Record<string,Record<string,unknown>[]>={
  companies:[{id:"gevelzorg",name:"GevelZorg",slug:"gevelzorg",description:"Testbedrijf",website:"",created_at:created}],
  departments:[{id:"marketing",company_id:"gevelzorg",name:"Marketing Particulieren",description:"t",kind:"marketing",advertising_cap_cents:0},{id:"b2b",company_id:"gevelzorg",name:"B2B Sales & Syndici",description:"t",kind:"b2b",advertising_cap_cents:0}],
  employees:[
   {id:"marketing-seo",company_id:"gevelzorg",department_id:"marketing",manager_id:"marketing-manager",name:"Test Specialist",title:"SEO",role:"specialist",intro:"i",specialties:["a"],instructions:"x",prompt_version:1,color:"#000",initials:"TS"},
   {id:"director",company_id:null,department_id:null,manager_id:null,name:"Test Directeur",title:"Directeur",role:"director",intro:"i",specialties:[],instructions:"x",prompt_version:1,color:"#000",initials:"TD"},
   {id:"gevelzorg-director",company_id:"gevelzorg",department_id:null,manager_id:"director",name:"Test Bedrijf",title:"Bedrijfsdirecteur",role:"company_director",intro:"i",specialties:[],instructions:"x",prompt_version:1,color:"#000",initials:"TB"},
   {id:"marketing-manager",company_id:"gevelzorg",department_id:"marketing",manager_id:"gevelzorg-director",name:"Test Manager",title:"Manager",role:"manager",intro:"i",specialties:[],instructions:"x",prompt_version:1,color:"#000",initials:"TM"}],
  settings:[{key:"paused",value:false},{key:"owner_bootstrap_claim",value:"2026-01-01T00:00:00Z"},{key:"office_policy",value:{enabled:true,dailyAiLimitMicroUsd:2000000,infrastructureApproved:true,infrastructureMonthlyCents:100,infrastructureEvidence:"test"}},{key:"communication_policy",value:{enabled:true,b2bContinuous:true,autoHandoff:true}},{key:"commercial_daily_enabled",value:true}],
  assignments:[{id:"hist-root",company_id:"gevelzorg",department_id:"marketing",agent_id:null,manager_id:"marketing-manager",parent_id:null,created_by:"owner",title:"Historische opdracht",brief:"Historische test",status:"running",phase:"specialists",run_id:"wrun_old",generation:2,run_limit_micro_usd:1000000,attempts:0,created_at:created,updated_at:created},
   {id:"hist-child",company_id:"gevelzorg",department_id:"marketing",agent_id:"marketing-seo",manager_id:"marketing-manager",parent_id:"hist-root",created_by:"owner",title:"Deelopdracht",brief:"Historische test",status:"completed",phase:"done",run_id:null,generation:0,run_limit_micro_usd:1000000,attempts:0,created_at:created,updated_at:created,completed_at:created}],
  activities:[{id:41,company_id:"gevelzorg",task_id:"hist-root",agent_id:"director",actor_id:null,kind:"task_created",message:"Historische gebeurtenis",detail:{},created_at:created}],
  artifacts:[{id:"hist-result",company_id:"gevelzorg",task_id:"hist-child",agent_id:"marketing-seo",title:"Historisch resultaat",body:"# Volledige tekst\nAlleen bij openen geladen.",kind:"contribution",approved:true,created_at:created}],
 };
 const history={version:1,kind:"agency-claude-operational-handoff",historicalOnly:true,backupCreatedAt:created,exportedAt:created,productionReconciled:false,authenticationIncluded:false,connectionsEnabled:false,tables};
 const raw=JSON.stringify(history);
 const manifest:HistoryManifest={sha256:sha256(raw),backupCreatedAt:created,historicalOnly:true,productionReconciled:false,authenticationIncluded:false,counts:Object.fromEntries(Object.entries(tables).map(([k,v])=>[k,v.length]))};
 return {raw,manifest,history};
}

test("quotum- en verbindingsfouten worden herkend, stoppen verdere databaseverzoeken en geven 503 zonder interne details",()=>{
 assert.equal(classifyDatabaseError(Object.assign(new Error("Your account or project has exceeded the quota. Upgrade your plan to increase limits."),{code:"53000"})),"quota");
 assert.equal(classifyDatabaseError(new Error("Your project has exceeded the data transfer quota.")),"quota");
 assert.equal(classifyDatabaseError(Object.assign(new Error("connect"),{code:"ECONNREFUSED"})),"unreachable");
 assert.equal(classifyDatabaseError(Object.assign(new Error("syntax"),{code:"42601"})),null);
 const wrapped=noteDatabaseFailure(Object.assign(new Error("exceeded the quota"),{code:"53000"}),new Date("2026-11-23T10:00:00Z"));
 assert.ok(wrapped instanceof DatabaseUnavailableError);
 assert.throws(()=>assertDatabaseAvailable(Date.parse("2026-11-23T10:05:00Z")),DatabaseUnavailableError,"stroomonderbreker blokkeert binnen de rustpauze");
 assert.doesNotThrow(()=>assertDatabaseAvailable(Date.parse("2026-11-23T10:11:00Z")),"na de rustpauze mag één nieuwe poging");
 const response=errorResponse(wrapped);assert.equal(response.status,503);assert.equal(response.headers.get("Retry-After"),"600");
 const raw=errorResponse(Object.assign(new Error("postgres://user:secret@host/db exceeded the quota"),{code:"53000"}));assert.equal(raw.status,503);
 clearDatabaseOutage();assert.equal(currentOutage(),null);
});

test("herstelimport weigert gewijzigde of onveilige bestanden en vereist een lokale database",async()=>{
 const {raw,manifest,history}=fixture();
 await assert.rejects(importHistory(raw+" ",manifest),RecoveryImportError,"gewijzigde controlesom");
 const withAuth=JSON.stringify({...history,tables:{...history.tables,user:[{id:"u"}]}});
 await assert.rejects(importHistory(withAuth,{...manifest,sha256:sha256(withAuth)}),/mag niet worden hersteld/);
 const wrongCount={...manifest,counts:{...manifest.counts,artifacts:2}};
 await assert.rejects(importHistory(raw,wrongCount),/wijkt af/);
 process.env.DATABASE_URL="postgres://fixture.invalid/db";
 try{await assert.rejects(importHistory(raw,manifest),/uitsluitend toegestaan in een afzonderlijke lokale database/);}finally{process.env.DATABASE_URL="";}
 assert.equal(Number((await one<{count:string}>("SELECT count(*)::text count FROM assignments"))?.count),0,"geweigerde imports schrijven niets");
});

test("herstelimport behoudt IDs en tijdstippen, zet alle uitgaande werking uit en is niet over bestaande gegevens herhaalbaar",async()=>{
 const {raw,manifest}=fixture();
 const status=await importHistory(raw,manifest,"fixture.json");
 assert.equal(status.productionReconciled,false);assert.equal(status.backupCreatedAt,created);
 const root=await one<{status:string;run_id:string|null;generation:number;created_at:Date}>("SELECT status,run_id,generation,created_at FROM assignments WHERE id='hist-root'");
 assert.equal(root?.status,"paused","lopend werk wordt niet automatisch hervat");assert.equal(root?.run_id,null);assert.equal(root?.generation,3);
 assert.equal(new Date(root!.created_at).toISOString(),created,"oorspronkelijk tijdstip behouden");
 assert.equal((await one<{id:string}>("SELECT id::text FROM activities WHERE message='Historische gebeurtenis'"))?.id,"41","oorspronkelijk activiteit-ID behouden");
 const settings=Object.fromEntries((await query<{key:string;value:any}>("SELECT key,value FROM settings")).map(r=>[r.key,r.value]));
 assert.equal(settings.paused,true);assert.equal(settings.office_policy.enabled,false);assert.equal(settings.office_policy.infrastructureEvidence,"test");
 assert.equal(settings.communication_policy.enabled,false);assert.equal(settings.communication_policy.b2bContinuous,false);assert.equal(settings.communication_policy.autoHandoff,false);
 assert.equal(settings.commercial_daily_enabled,false);assert.equal("owner_bootstrap_claim" in settings,false);
 assert.equal(settings.communication_policy.ownerEmail,"info@gevelzorg.be","nieuwe schemadefaults blijven aangevuld");
 const next=await one<{id:string}>("INSERT INTO activities(kind,message) VALUES('test','na import') RETURNING id::text");assert.ok(Number(next?.id)>41,"identiteitsreeks loopt na de import verder");
 await assert.rejects(importHistory(raw,manifest),/al een herstelimport|niet leeg/,"tweede import wordt geweigerd");
});

test("overzicht toont herstelstatus en echte werkstand; resultaattekst wordt pas bij openen geladen",async()=>{
 await ensureSeed();
 const user={id:"fixture-owner",name:"Test Eigenaar",email:"owner@example.test",role:"owner"};
 const data=await snapshot(user);
 assert.equal(data.overview.mode,"recovery");assert.equal(data.overview.recovery?.backupCreatedAt,created);
 assert.equal(data.overview.nextRun.at,null,"herstelkopie plant geen automatische uitvoering");
 const result=data.artifacts.find(a=>a.id==="hist-result");assert.ok(result);assert.equal("body" in result!,false);assert.ok(Number(result!.body_length)>10);
 assert.match((await getArtifact("hist-result")).body||"",/Volledige tekst/);
 const page=await listArchive("results",new URL("https://fixture.example/?q=Historisch"));assert.equal(page.total,1);assert.equal("body" in (page.rows[0] as object),false);
 const seo=data.overview.agents.find(a=>a.id==="marketing-seo");assert.equal(seo?.completed,1);assert.equal(seo?.results,1);assert.equal(seo?.last_result?.id,"hist-result");
 const manager=data.overview.agents.find(a=>a.id==="marketing-manager");assert.equal(manager?.blocked,1,"gepauzeerde hoofdopdracht telt als wachtend, niet als actief");assert.equal(manager?.active,0);
 assert.equal(data.executions.length,0,"zonder uitvoeringslease werkt niemand");
 assert.ok(data.overview.lastSavedAt);
 assert.deepEqual(data.overview.inbox.whatsapp,{configured:false,inboundVerified:false,repliesAuthorized:false},"WhatsApp zonder servergegevens of ontvangen bericht is niet verbonden");
 assert.equal((await one<{value:string}>("SELECT value #>> '{}' AS value FROM settings WHERE key='schema_fingerprint'"))?.value,schemaFingerprint);
 await assert.rejects(assertAutomationAllowed(),/lokale herstelkopie/,"herstelkopie start geen automatische werking of verzending");
 await migrate();
});

test("volgende uitvoering volgt werkuren, 24/7-B2B en pauzes zonder iets te verzinnen",()=>{
 const base={enabled:true,infrastructureApproved:true,paused:false,recovery:false,b2bContinuous:false};
 assert.equal(nextScheduledRun({...base,recovery:true}).at,null);
 assert.equal(nextScheduledRun({...base,paused:true}).at,null);
 assert.equal(nextScheduledRun({...base,enabled:false}).at,null);
 assert.equal(nextScheduledRun({...base,b2bContinuous:true},new Date("2026-11-23T02:10:00Z")).at,"2026-11-23T02:30:00.000Z");
 // Owner 29 Nov 2026: the AI team works 24/7, so the evening has a normal half-hour slot instead of the 07.30 opening.
 assert.equal(nextScheduledRun(base,new Date("2026-11-23T21:00:00Z")).at,"2026-11-23T21:30:00.000Z","24/7: ook 's avonds de volgende halfuurscontrole");
 assert.equal(nextScheduledRun(base,new Date("2026-11-23T09:05:00Z")).at,"2026-11-23T09:30:00.000Z");
});

test("echte Postgres-verbinding met quotumfout (SQLSTATE 53000) geeft een storingstoestand en maakt geen herhaalde verbindingen",async()=>{
 await closeDatabase();clearDatabaseOutage();
 let connections=0;
 const message="Your account or project has exceeded the quota. Upgrade your plan to increase limits.";
 const server=net.createServer(socket=>{connections++;socket.once("data",()=>{
  const fields=Buffer.concat([Buffer.from("SFATAL\0VFATAL\0C53000\0M"+message+"\0"),Buffer.from([0])]);
  const head=Buffer.alloc(5);head.write("E",0);head.writeInt32BE(fields.length+4,1);socket.end(Buffer.concat([head,fields]));});});
 await new Promise<void>(resolve=>server.listen(0,"127.0.0.1",resolve));
 const port=(server.address() as net.AddressInfo).port;
 process.env.DATABASE_URL=`postgres://fixture:fixture@127.0.0.1:${port}/fixture`;
 try{
  await assert.rejects(query("SELECT 1"),(error:unknown)=>error instanceof DatabaseUnavailableError&&error.code==="DATABASE_QUOTA"&&error.status===503);
  const after=connections;
  await assert.rejects(query("SELECT 1"),DatabaseUnavailableError);
  assert.equal(connections,after,"stroomonderbreker: geen nieuwe verbinding tijdens de rustpauze");
  assert.equal(currentOutage()?.kind,"quota");
 }finally{process.env.DATABASE_URL="";clearDatabaseOutage();await closeDatabase().catch(()=>undefined);await new Promise(resolve=>server.close(resolve));}
});