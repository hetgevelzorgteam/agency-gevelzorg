import {test,before,after} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {query,one,closeDatabase} from "../src/lib/db";
import {importHistory,sha256,assertAutomationAllowed,setRecoveryOutbound,type HistoryManifest} from "../src/lib/recovery-import";
import {setLocalWork,localWorkState,localHeartbeat,MAX_DAILY_AI_MICRO_USD} from "../src/lib/local-work";
import {nextScheduledRun} from "../src/lib/overview";

const savedKey=process.env.OPENAI_API_KEY;
before(async()=>{process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),"agency-localwork-")),"postgres");process.env.DATABASE_URL="";delete process.env.OPENAI_API_KEY;});
after(async()=>{if(savedKey===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=savedKey;await closeDatabase();});

// Synthetic fixture with deliberately unsafe historic settings; never the real recovery copy.
function fixture(){
 const created="2026-01-02T03:04:05.000Z";
 const tables:Record<string,Record<string,unknown>[]>={
  companies:[{id:"gevelzorg",name:"GevelZorg",slug:"gevelzorg",description:"Testbedrijf",website:"",created_at:created}],
  departments:[{id:"b2b",company_id:"gevelzorg",name:"B2B",description:"t",kind:"b2b",advertising_cap_cents:0}],
  employees:[{id:"b2b-manager",company_id:"gevelzorg",department_id:"b2b",manager_id:null,name:"Test Manager",title:"Manager",role:"manager",intro:"i",specialties:[],instructions:"x",prompt_version:1,color:"#000",initials:"TM"},
   {id:"b2b-crm",company_id:"gevelzorg",department_id:"b2b",manager_id:"b2b-manager",name:"Test CRM",title:"CRM",role:"specialist",intro:"i",specialties:[],instructions:"x",prompt_version:1,color:"#000",initials:"TC"}],
  assignments:[{id:"stuck-key",company_id:"gevelzorg",department_id:"b2b",agent_id:"b2b-crm",manager_id:"b2b-manager",parent_id:null,created_by:"office-scheduler",title:"Dossiercontrole",brief:"Test",status:"waiting_configuration",phase:"office_work",work_kind:"office_admin",operational_day:"2026-01-02",error_code:"invalid_api_key",error_message:"401",run_id:null,generation:0,run_limit_micro_usd:1000000,attempts:0,created_at:created,updated_at:created}],
  settings:[{key:"paused",value:false},{key:"voice_enabled",value:true},
   {key:"office_policy",value:{enabled:true,dailyAiLimitMicroUsd:5000000,infrastructureApproved:true,infrastructureMonthlyCents:100,infrastructureEvidence:"test"}},
   {key:"communication_policy",value:{enabled:true,b2bContinuous:true,autoHandoff:true,ownerEmail:"owner@example.test"}}],
 };
 const raw=JSON.stringify({version:1,kind:"agency-claude-operational-handoff",historicalOnly:true,backupCreatedAt:created,exportedAt:created,productionReconciled:false,authenticationIncluded:false,connectionsEnabled:false,tables});
 const manifest:HistoryManifest={sha256:sha256(raw),backupCreatedAt:created,historicalOnly:true,productionReconciled:false,authenticationIncluded:false,counts:Object.fromEntries(Object.entries(tables).map(([k,v])=>[k,v.length]))};
 return {raw,manifest};
}
const setting=async<T>(key:string)=>(await one<{value:T}>("SELECT value FROM settings WHERE key=$1",[key]))?.value;

test("lokale werkmodus bestaat alleen voor een afzonderlijke lokale herstelkopie",async()=>{
 const state=await localWorkState();
 assert.equal(state.available,false,"lege lokale database zonder herstelimport");
 await assert.rejects(setLocalWork(true,"fixture-owner"),/geen herstelkopie/);
 const {raw,manifest}=fixture();await importHistory(raw,manifest);
 process.env.DATABASE_URL="postgres://fixture.invalid/none";
 try{await assert.rejects(setLocalWork(true,"fixture-owner"),/nooit op de online productie/);}finally{process.env.DATABASE_URL="";}
});

test("zonder OpenAI-sleutel start geen werkdag en blijft alles uit",async()=>{
 await assert.rejects(setLocalWork(true,"fixture-owner"),/OpenAI-sleutel ontbreekt/);
 assert.equal(await setting<boolean>("paused"),true);
 assert.equal((await setting<{enabled:boolean}>("office_policy"))?.enabled,false);
 await assert.rejects(assertAutomationAllowed("internal"),/Start eerst bewust de lokale werkdag/);
 await assert.rejects(assertAutomationAllowed("outbound"),/verzending blijven uit/);
 assert.equal((await localHeartbeat()).status,"off","klok doet niets zolang de werkdag uit staat");
});

test("werkdag aan: intern werk toegestaan, uitgaand verkeer dicht, dagplafond hoogstens USD 4",async()=>{
 process.env.OPENAI_API_KEY="sk-fixture-not-a-real-key-000000000000";
 const state=await setLocalWork(true,"fixture-owner",new Date("2026-11-23T08:00:00Z"));
 assert.equal(state.mode?.enabled,true);assert.equal(state.aiKeyPresent,true);
 assert.equal(state.dailyCapMicroUsd,MAX_DAILY_AI_MICRO_USD);
 const policy=await setting<{enabled:boolean;dailyAiLimitMicroUsd:number}>("office_policy");
 assert.equal(policy?.enabled,true);assert.equal(policy?.dailyAiLimitMicroUsd,4000000,"historisch hoger plafond (USD 5) wordt begrensd tot USD 4");
 assert.equal(MAX_DAILY_AI_MICRO_USD,4000000,"eigenaarsbesluit 27-11: USD 4 per dag");
 assert.equal(await setting<boolean>("paused"),false);
 const communication=await setting<{enabled:boolean;b2bContinuous:boolean;autoHandoff:boolean;ownerEmail:string}>("communication_policy");
 assert.deepEqual({enabled:communication?.enabled,b2bContinuous:communication?.b2bContinuous,autoHandoff:communication?.autoHandoff},{enabled:false,b2bContinuous:false,autoHandoff:false});
 assert.equal(communication?.ownerEmail,"owner@example.test","overige instellingen blijven behouden");
 assert.equal(await setting<boolean>("voice_enabled"),false);
 await assert.doesNotReject(assertAutomationAllowed("internal"));
 await assert.rejects(assertAutomationAllowed("outbound"),/verzending blijven uit/,"mailbox, communicatie en verzending blijven geblokkeerd");
 assert.ok(await one("SELECT id FROM activities WHERE kind='local_work_enabled'"),"de eigenaarshandeling staat in de geschiedenis");
 const retried=await one<{status:string;generation:number;error_code:string|null}>("SELECT status,generation,error_code FROM assignments WHERE id='stuck-key'");
 assert.deepEqual(retried,{status:"queued",generation:2,error_code:null},"werk dat op de sleutel wachtte wordt door de bewuste start opnieuw vrijgegeven");
});

test("volgende uitvoering toont de lokale klok binnen werkuren en de opening daarbuiten",()=>{
 const base={enabled:true,infrastructureApproved:true,paused:false,recovery:true,b2bContinuous:false};
 assert.equal(nextScheduledRun(base).at,null,"herstelkopie zonder werkdag plant niets");
 assert.equal(nextScheduledRun({...base,localWork:true},new Date("2026-11-23T09:00:00Z")).at,"2026-11-23T09:10:00.000Z");
 // 24/7 (owner 29 Nov 2026): the evening keeps the 10-minute clock.
 assert.equal(nextScheduledRun({...base,localWork:true},new Date("2026-11-23T20:00:00Z")).at,"2026-11-23T20:10:00.000Z");
 assert.equal(nextScheduledRun({...base,localWork:true,paused:true}).at,null);
});

test("alleen een vastgelegd eigenaarsbesluit opent verzending vanaf de herstelkopie, en het is terug te draaien",async()=>{
 await assert.rejects(assertAutomationAllowed("outbound"),/verzending blijven uit/);
 await setRecoveryOutbound(true,"fixture-owner","Geïsoleerde test: productie had geen verbonden mailbox.");
 await assert.doesNotReject(assertAutomationAllowed("outbound"));
 await query("UPDATE settings SET value=value||'{\"enabled\":true}'::jsonb WHERE key='communication_policy'");
 process.env.OPENAI_API_KEY="sk-fixture-not-a-real-key-000000000000";
 await setLocalWork(true,"fixture-owner");
 assert.equal((await setting<{enabled:boolean;b2bContinuous:boolean}>("communication_policy"))?.enabled,true,"werkdag starten zet toegestane communicatie niet meer uit");
 assert.ok(await one("SELECT id FROM activities WHERE kind='recovery_outbound'"));
 await setRecoveryOutbound(false,"fixture-owner","Geïsoleerde test: weer dicht.");
 await assert.rejects(assertAutomationAllowed("outbound"),/verzending blijven uit/);
 assert.equal((await setting<{enabled:boolean}>("communication_policy"))?.enabled,false,"terugdraaien zet communicatie uit");
});

test("werkdag stoppen pauzeert alles; bewaard werk blijft",async()=>{
 const state=await setLocalWork(false,"fixture-owner");
 assert.equal(state.mode?.enabled,false);
 assert.equal(await setting<boolean>("paused"),true);
 assert.equal((await setting<{enabled:boolean}>("office_policy"))?.enabled,false);
 assert.equal((await localHeartbeat()).status,"off");
 await assert.rejects(assertAutomationAllowed("internal"),/Start eerst bewust/);
 assert.equal((await query("SELECT id FROM companies")).length,1);
 assert.equal((await one<{status:string}>("SELECT status FROM assignments WHERE id='stuck-key'"))?.status,"queued","bewaard werk blijft staan voor de volgende werkdag");
});
