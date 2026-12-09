import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,rm} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {database,closeDatabase} from "../src/lib/db";
import {venturesLocalTick,LOCAL_MAX_JOBS} from "../src/ventures/operations/local";
import {halt} from "../src/ventures/operations/control";
import {overview} from "../src/ventures/operations/overview";

// Test fixture only: a stand-in for the TED Search API. Nothing here is a business result.
let calls=0;
const fixture=async(_url:RequestInfo|URL,init?:RequestInit)=>{
  calls++;
  const q=JSON.parse(String(init?.body)).query as string;
  const ref=q.includes("34130000")?"31":q.includes("45261900")?"32":"33";
  return Response.json({notices:[{"publication-number":ref+"-2026","buyer-name":{eng:["Fixture"]},"buyer-country":["BEL"],
    "notice-title":{eng:"Fixture purchase"},"notice-type":"cn-standard","publication-date":"2026-11-27"}]});
};
const count=async(sql:string)=>Number((await (await database()).query<{n:string}>("SELECT count(*)::text n FROM "+sql)).rows[0].n);

test("Lokale planning installeert, blijft begrensd, bewaart bronresultaten en respecteert de noodstop",async()=>{
  await closeDatabase();
  const dir=await mkdtemp(join(tmpdir(),"ventures-local-"));
  process.env.AGENCY_DATA_DIR=dir;process.env.DATABASE_URL="";delete process.env.VENTURES_LOCAL_SCHEDULE;
  const start=new Date("2026-11-28T09:00:00Z");
  try{
    const first=await venturesLocalTick(start,fixture);
    assert.equal(first.status,"ran",first.detail??"");
    assert.equal(first.installed,true);
    assert.ok(first.processed!<=LOCAL_MAX_JOBS);
    assert.equal(await count("ventures.tasks WHERE id LIKE '005-%'"),10);
    // Rounds every 10 minutes until the queue is empty; TED is asked once per stream in this 6-hour window.
    for(let i=1;i<=12;i++)await venturesLocalTick(new Date(start.getTime()+i*600000),fixture);
    assert.equal(calls,3);
    assert.equal(await count("ventures.ops_observations"),3);
    assert.equal(await count("ventures.ops_jobs WHERE status IN ('queued','running','failed')"),0);
    const sourced=await count("ventures.tasks WHERE id LIKE '007-%' AND result->'evidence'->0->>'url' LIKE 'https://ted.europa.eu/%'");
    assert.equal(sourced,9);
    const state=(await overview())!;
    assert.ok(state.schedule.enabled);
    // Dropshipping (market) is stopped by the owner: its 16 Nov dossier stays, but no new work is planned for it.
    assert.equal(Object.keys(state.latest).length,10);
    assert.deepEqual(state.latest.market.map(r=>r.id),["005-market"]);
    assert.equal(await count("ventures.ops_jobs WHERE department='market'"),0);
    assert.ok(state.latest.trading.every(r=>r.result.evidence.length>0));
    assert.ok(state.blockers.trading.length>0);
    assert.equal(await count("ventures.ops_usage WHERE actual<>0 OR reserved<>0"),0);
    // The emergency stop halts the local schedule.
    await halt("Test van de noodstop","owner");
    const before=await count("ventures.ops_jobs");
    assert.equal((await venturesLocalTick(new Date(start.getTime()+7*3600000),fixture)).status,"halted");
    assert.equal(await count("ventures.ops_jobs"),before);
    process.env.VENTURES_LOCAL_SCHEDULE="off";
    assert.equal((await venturesLocalTick(start,fixture)).status,"schedule_off");
    delete process.env.VENTURES_LOCAL_SCHEDULE;
    process.env.DATABASE_URL="postgres://elders.example/db";
    assert.equal((await venturesLocalTick(start,fixture)).status,"not_local");
  }finally{process.env.DATABASE_URL="";await closeDatabase();await rm(dir,{recursive:true,force:true});}
});
