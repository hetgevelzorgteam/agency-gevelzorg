import {test,before,after} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {query,closeDatabase} from "../src/lib/db";
import {ensureSeed} from "../src/lib/seed";
import {noteDatabaseFailure,clearDatabaseOutage} from "../src/lib/db-health";
import {statusTokenMatches,databaseState,clearStatusCache,detailedStatus} from "../src/lib/status";
import {GET} from "../src/app/api/status/route";

// Fixture values only; never a real token.
const FIXTURE_TOKEN="status-fixture-token-0123456789-abcdefghij";
const saved=process.env.AGENCY_STATUS_TOKEN;
before(async()=>{process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),"agency-status-")),"postgres");process.env.DATABASE_URL="";process.env.AGENCY_STATUS_TOKEN=FIXTURE_TOKEN;await ensureSeed();
 await query("INSERT INTO leads(id,company_id,name,website,contact_email,notes) VALUES('lead-fixture','gevelzorg','Vertrouwelijk Testbedrijf BV','https://fixture.example','privé@fixture.example','interne notitie') ON CONFLICT DO NOTHING");});
after(async()=>{if(saved===undefined)delete process.env.AGENCY_STATUS_TOKEN;else process.env.AGENCY_STATUS_TOKEN=saved;clearDatabaseOutage();await closeDatabase();});
const call=(auth?:string)=>GET(new Request("http://127.0.0.1/api/status",{headers:auth?{authorization:auth}:{}}));

test("token: zonder header publiek, alleen exact en lang genoeg geeft details",()=>{
 assert.equal(statusTokenMatches(null,FIXTURE_TOKEN),"none");
 assert.equal(statusTokenMatches("Bearer "+FIXTURE_TOKEN,FIXTURE_TOKEN),"valid");
 assert.equal(statusTokenMatches("Bearer "+FIXTURE_TOKEN+"x",FIXTURE_TOKEN),"invalid");
 assert.equal(statusTokenMatches(FIXTURE_TOKEN,FIXTURE_TOKEN),"invalid","zonder Bearer-voorvoegsel");
 assert.equal(statusTokenMatches("Bearer kort","kort"),"invalid","een te kort servertoken schakelt details uit");
 assert.equal(statusTokenMatches("Bearer x",undefined),"invalid","zonder servertoken nooit details");
});

test("publieke status: alleen bereikbaarheid, versie en databasestand",async()=>{
 clearStatusCache();
 const response=await call();assert.equal(response.status,200);assert.equal(response.headers.get("cache-control"),"no-store");
 const body=await response.json();
 assert.deepEqual(Object.keys(body).sort(),["checkedAt","database","detail","environment","retryAfter","service","version"]);
 assert.equal(body.database,"ok");assert.equal(body.environment,"local");assert.equal(body.detail,"none");
});

test("fout token geeft 401 zonder inhoud",async()=>{
 const response=await call("Bearer wrong-token-wrong-token-wrong-token-00");assert.equal(response.status,401);
 const text=await response.text();assert.doesNotMatch(text,/database|gevelzorg|Testbedrijf/i);
});

test("details met token: tellingen en koppelingsstanden, geen namen, adressen of geheimen",async()=>{
 const response=await call("Bearer "+FIXTURE_TOKEN);assert.equal(response.status,200);
 const body=await response.json();assert.equal(body.detail,"included");
 assert.equal(body.details.employees.total,23,"alle 23 profielen geteld");
 assert.equal(body.details.crm.total,1);assert.equal(typeof body.details.connections.openai,"string");
 const text=JSON.stringify(body);
 for(const secret of ["Vertrouwelijk Testbedrijf","privé@fixture.example","interne notitie","fixture.example",FIXTURE_TOKEN])assert.equal(text.includes(secret),false,"lekt niet: "+secret);
 const detail = await detailedStatus();
 assert.ok(detail);
 // 9 Dec 2026: the funnel query must run (no "error" key) on a real schema.
 assert.ok(detail.outreach && !("error" in detail.outreach), JSON.stringify(detail.outreach));
});

test("bekende quotumstoring: 503 zonder nieuwe databaseverbinding en met Retry-After",async()=>{
 noteDatabaseFailure(Object.assign(new Error("Your project has exceeded the data transfer quota."),{code:"53000"}));
 const state=await databaseState();assert.equal(state.state,"quota");assert.ok(state.retryAfter);
 const response=await call("Bearer "+FIXTURE_TOKEN);assert.equal(response.status,503);assert.equal(response.headers.get("retry-after"),"600");
 const body=await response.json();assert.equal(body.database,"quota");assert.equal("details" in body,false,"geen details tijdens een storing");
 clearDatabaseOutage();clearStatusCache();
 assert.equal((await databaseState()).state,"ok","na de rustpauze weer bereikbaar");
});
