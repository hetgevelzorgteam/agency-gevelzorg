import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,rm} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {database,closeDatabase} from "../src/lib/db";
import {install} from "../src/ventures/store";
import {tick} from "../src/ventures/operations/worker";
import {setLimit,reserve,settle} from "../src/ventures/operations/budget";
import {publishReports} from "../src/ventures/operations/report";
import {importOffer} from "../src/ventures/operations/offers";
import {recordCommercial} from "../src/ventures/operations/commercial";
import {overview} from "../src/ventures/operations/overview";
import {authorized} from "../src/ventures/operations/access";
import {importCost} from "../src/ventures/operations/cost-import";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
test("Duurzame planning, bronoverdracht, budget, bronuitval en rapportage in winter- en zomertijd",async()=>{
  const dir=await mkdtemp(join(tmpdir(),"ventures-operations-"));
  process.env.AGENCY_DATA_DIR=dir;process.env.DATABASE_URL="";
  const time=new Date("2026-10-26T00:00:00Z");
  const fixture=async(_url:RequestInfo|URL,init?:RequestInit)=>{
    const q=JSON.parse(String(init?.body)).query as string;
    const ref=q.includes("34130000")?"11":q.includes("45261900")?"12":"13";
    return Response.json({notices:[{"publication-number":ref+"-2026","buyer-name":{eng:["Fixture"]},"buyer-country":["BEL"],
      "notice-title":{eng:"Fixture purchase"},"notice-type":"cn-standard","publication-date":"2026-10-25"}]});
  };
  try{
    await install();
    let db=await database();
    const count=async(sql:string)=>Number((await db.query<{n:string}>("SELECT count(*) n FROM "+sql)).rows[0].n);
    await tick({now:time,request:fixture,maxJobs:1});
    // The first process has released its connection. A second connection must resume durable work.
    await closeDatabase();db=await database();
    await tick({now:time,request:fixture,maxJobs:40});
    assert.equal(await count("ventures.ops_observations"),3);
    assert.equal(await count("ventures.tasks"),9);
    assert.equal(await count("ventures.events WHERE kind='007_division_review'"),9);
    await tick({now:new Date(time.getTime()+6*3600000),request:fixture,maxJobs:40});
    assert.equal(await count("ventures.tasks"),9);
    assert.equal(await count("ventures.ops_observations"),3);
    const base=new Date("2026-10-27T00:00:00Z").getTime();
    for(const delta of [0,61000,302000]){
      await tick({now:new Date(base+delta),request:async()=>new Response(null,{status:503}),maxJobs:40});
    }
    assert.equal(await count("ventures.ops_alerts WHERE resolved_at IS NULL"),3);
    const expired="expired-worker";
    await db.query(`INSERT INTO ventures.ops_jobs(id,kind,department,worker,input,due,status,attempts,lease,expires)
      VALUES($1,'discover','trading','trading-1','{"stream":"goods"}',$2,'running',1,'expired',$2)`,[expired,time]);
    await tick({now:new Date(base+303000),request:fixture});
    assert.equal(await count("ventures.ops_jobs WHERE id='expired-worker' AND attempts=2 AND status='done'"),1);
    const costs={netSales:2500,wholesale:1000,transport:200,payment:50,packaging:50,advertising:0,returns:0,other:0};
    const offer={department:"market",source:"https://supplier.example/item",sku:"fixture",item:"Fixture",supplier:"Fixture",
      country:"BE",verified:"2026-10-26",promiseDate:"2026-10-31",stock:12,arrival:"2026-10-30",specification:"A",
      safetyEvidence:"https://supplier.example/safety",euOperator:"Fixture",taxTreatment:"fixture",returnAddress:"fixture",
      localDemandEvidence:"https://supplier.example/demand",sellingPriceCents:2500,costs};
    await importOffer(offer,"test",time);await importOffer(offer,"test",time);
    await tick({now:time,request:fixture});
    assert.equal(await count("ventures.ops_offers"),1);
    assert.equal(await count("ventures.ops_jobs WHERE input ? 'offer' AND status='done'"),2);
    assert.match(JSON.stringify((await db.query("SELECT result FROM ventures.tasks WHERE department='market'")).rows),/12.00 EUR/);
    await assert.rejects(reserve("cost","market","model",10),/Budgetruimte/);
    await setLimit("company",100,"owner"); await setLimit("market",70,"owner");await setLimit("stock",100,"owner");
    assert.equal(await reserve("cost","market","model",70),true);
    assert.equal(await reserve("cost","market","model",70),false);
    await assert.rejects(reserve("department","market","model",1),/Budgetruimte/);
    await assert.rejects(reserve("company","stock","hosting",31),/Budgetruimte/);
    await db.transaction(tx=>settle(tx,"cost",55,"fixture-invoice"));await db.transaction(tx=>settle(tx,"cost",55,"fixture-invoice"));
    await assert.rejects(db.transaction(tx=>settle(tx,"cost",50,"fixture-other")));
    const bill={company:"de-lille-ventures",department:"stock",currency:"EUR",invoice:"fixture",line:"1",provider:"test",
      category:"hosting",cents:5,incurred:"2020-10-25"};
    await importCost(bill);await importCost(bill);
    await assert.rejects(importCost({...bill,department:"market"}));
    await assert.rejects(importCost({...bill,cents:105}));
    const event={department:"market",reference:"fixture-order",amountCents:100,stage:"order",source:"fixture-receipt",date:"2020-10-25"};
    await recordCommercial(event,"owner");await recordCommercial(event,"owner");
    await assert.rejects(recordCommercial({...event,amountCents:200},"owner"));
    const state=await overview();assert.equal(state?.rows.length,10);
    assert(state?.rows.every(r=>r.team.length===6));
    assert.equal(state?.commercial[0].n,1);assert.deepEqual(state?.cash.market,[]);
    for(const [start,end,expected] of [
      ["2026-03-28T20:00Z","2026-03-29T21:00Z","06:00"],
      ["2026-10-24T20:00Z","2026-10-25T21:00Z","07:00"],
    ]){
      await db.query("UPDATE ventures.ops_clock SET report_cursor=$1",[new Date(start)]);
      assert.equal(await db.transaction(tx=>publishReports(tx,new Date(end))),2);
      assert.equal(await db.transaction(tx=>publishReports(tx,new Date(end))),0);
      const reports=await db.query<{cutoff:Date;body:unknown[]}>("SELECT cutoff,body FROM ventures.ops_reports WHERE cutoff>$1 AND cutoff<=$2 ORDER BY cutoff",[new Date(start),new Date(end)]);
      assert.equal(new Date(reports.rows[0].cutoff).toISOString().slice(11,16),expected);
      assert.equal(reports.rows[0].body.length,10);
    }
    assert.equal(authorized(new Request("https://test.invalid"),undefined),false);
    // Preload this period's source fixtures. No provider is contacted by the child process.
    await tick({request:fixture,maxJobs:40});
    await importOffer({...offer,sku:"second-process",item:"Onafhankelijke opdracht"},"test");
    await closeDatabase();
    const child=await promisify(execFile)(process.execPath,["node_modules/tsx/dist/cli.mjs","scripts/ventures/operations.ts","tick"],{timeout:90000});
    assert(JSON.parse(child.stdout).processed>=2);
    db=await database();assert.equal(await count("ventures.tasks WHERE title='Onafhankelijke opdracht'"),2);
  }finally{await closeDatabase();await rm(dir,{recursive:true,force:true});}
});
