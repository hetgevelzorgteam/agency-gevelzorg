import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,rm} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {database,closeDatabase} from "../src/lib/db";
import {install,initialResearch,advance} from "../src/ventures/store";
import {tick} from "../src/ventures/operations/worker";
import {control,halt,resume} from "../src/ventures/operations/control";
import {exportVentures,importVentures} from "../src/ventures/backup";
import {appliedVenturesVersions,latestVenturesVersion} from "../src/ventures/migrations";

const time=new Date("2026-11-20T09:00:00Z");
const fixture=async(_url:RequestInfo|URL,init?:RequestInit)=>{
  const q=JSON.parse(String(init?.body)).query as string;
  const ref=q.includes("34130000")?"21":q.includes("45261900")?"22":"23";
  return Response.json({notices:[{"publication-number":ref+"-2026","buyer-name":{eng:["Fixture"]},"buyer-country":["BEL"],
    "notice-title":{eng:"Fixture purchase"},"notice-type":"cn-standard","publication-date":"2026-11-19"}]});
};
async function fresh(prefix:string){
  await closeDatabase();
  const dir=await mkdtemp(join(tmpdir(),prefix));
  process.env.AGENCY_DATA_DIR=dir;process.env.DATABASE_URL="";
  return dir;
}
const count=async(sql:string)=>Number((await (await database()).query<{n:string}>("SELECT count(*)::text n FROM "+sql)).rows[0].n);

test("Migratiereeks registreert Ventures-versies en is herhaalbaar",async()=>{
  const dir=await fresh("ventures-migrate-");
  try{
    assert.deepEqual(await install(),[101,102]);
    assert.deepEqual(await install(),[]);
    const db=await database();
    assert.deepEqual(await appliedVenturesVersions(db),[101,102]);
    assert.equal(latestVenturesVersion,102);
    assert.equal((await control(db)).halted,false);
  }finally{await closeDatabase();await rm(dir,{recursive:true,force:true});}
});

test("Centrale noodstop blokkeert planning, lopend werk en interne stappen",async()=>{
  const dir=await fresh("ventures-noodstop-");
  try{
    await install();
    await initialResearch("test");
    const db=await database();
    const first=await tick({now:time,request:fixture,maxJobs:1});
    assert.equal(first.processed,1);
    const queued=await count("ventures.ops_jobs WHERE status='queued'");

    // A job that is in flight loses its lease and goes back to the queue without losing an attempt.
    await db.query("UPDATE ventures.ops_jobs SET status='running',lease='in-flight',attempts=1,expires=$1 WHERE id=(SELECT id FROM ventures.ops_jobs WHERE status='queued' ORDER BY id LIMIT 1)",
      [new Date(time.getTime()+90000)]);
    const stopped=await halt("Proef van de noodstop","owner");
    assert.equal(stopped.released,1);
    assert.equal(await count("ventures.ops_jobs WHERE status='running'"),0);
    assert.equal(await count("ventures.ops_jobs WHERE lease IS NOT NULL"),0);
    await assert.rejects(()=>halt("x","owner"));

    const events=await count("ventures.events");
    const blocked=await tick({now:new Date(time.getTime()+60000),request:fixture,maxJobs:40});
    assert.deepEqual(blocked,{processed:0,reports:0,halted:true});
    assert.equal(await count("ventures.ops_jobs WHERE status='queued'"),queued);
    assert.equal(await advance(),false);
    assert.equal(await count("ventures.events"),events);
    assert.equal(await count("ventures.ops_control_history WHERE halted"),1);

    // A centrally paused agency also halts Ventures, and cannot be lifted from Ventures.
    await resume("owner");
    await db.query("CREATE TABLE IF NOT EXISTS settings(key text PRIMARY KEY,value jsonb NOT NULL)");
    await db.query("INSERT INTO settings(key,value) VALUES('paused','true'::jsonb)");
    assert.deepEqual([(await control(db)).halted,(await control(db)).source],[true,"agency"]);
    assert.equal((await tick({now:new Date(time.getTime()+120000),request:fixture})).processed,0);
    await db.query("UPDATE settings SET value='false'::jsonb WHERE key='paused'");

    const resumed=await tick({now:new Date(time.getTime()+180000),request:fixture,maxJobs:40});
    assert.equal(resumed.halted,false);
    assert.ok(resumed.processed>0);
    assert.equal(await advance(),true);
  }finally{await closeDatabase();await rm(dir,{recursive:true,force:true});}
});

test("Back-up en herstel van het Ventures-schema in een lege database",async()=>{
  const source=await fresh("ventures-backup-bron-");
  let target="";
  try{
    await install();
    await initialResearch("test");
    await tick({now:time,request:fixture,maxJobs:40});
    for(let i=0;i<8;i++)await advance();
    let db=await database();
    await db.query("INSERT INTO ventures.notes(person,author,body) VALUES('trading-manager','owner','Notitie voor de hersteltest')");
    await db.query("UPDATE ventures.ops_jobs SET status='running',lease='oud',expires=now() WHERE id=(SELECT id FROM ventures.ops_jobs ORDER BY id LIMIT 1)");
    const backup=await db.transaction(async tx=>{await tx.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");return exportVentures(tx);});
    assert.ok(backup);
    assert.deepEqual(backup.versions,[101,102]);
    const tables=Object.keys(backup.tables);
    assert.ok(tables.includes("tasks")&&tables.includes("events")&&tables.includes("ops_jobs")&&tables.includes("ops_control"));
    const expected=Object.fromEntries(tables.map(t=>[t,backup.tables[t].length]));
    assert.ok(expected.events>0&&expected.tasks>0&&expected.ops_jobs>0);

    // Serialise like the encrypted backup file does.
    const copy=JSON.parse(JSON.stringify(backup));
    target=await fresh("ventures-backup-doel-");
    await install();
    db=await database();
    const restored=await db.transaction(tx=>importVentures(tx,copy));
    for(const table of tables){
      assert.equal(restored[table],expected[table],table);
      if(!["ops_control_history"].includes(table))assert.equal(await count("ventures.\""+table+"\""),expected[table],table);
    }
    assert.equal(await count("ventures.ops_control_history"),expected.ops_control_history+1);
    const state=await control(db);
    assert.equal(state.halted,true);
    assert.equal(state.changed_by,"restore");
    assert.equal(await count("ventures.ops_jobs WHERE status='running' OR lease IS NOT NULL"),0);
    // Identity sequences continue after the restored rows.
    const max=Number((await db.query<{m:string}>("SELECT max(id)::text m FROM ventures.events")).rows[0].m);
    const next=Number((await db.query<{id:string}>("INSERT INTO ventures.events(task,actor,kind,detail) VALUES('005-trading','owner','restore_check','na herstel') RETURNING id::text")).rows[0].id);
    assert.ok(next>max);
    await assert.rejects(()=>db.transaction(tx=>importVentures(tx,copy)),/al in gebruik/);
  }finally{
    await closeDatabase();
    await rm(source,{recursive:true,force:true});
    if(target)await rm(target,{recursive:true,force:true});
  }
});
