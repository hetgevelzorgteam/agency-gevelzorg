import {test,before,after} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {one,closeDatabase} from "../src/lib/db";
import {ensureSeed} from "../src/lib/seed";
import {setAdvertisingBudget} from "../src/lib/advertising-budget";
import {snapshot} from "../src/lib/store";

before(async()=>{process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),"agency-adbudget-")),"postgres");process.env.DATABASE_URL="";await ensureSeed();});
after(async()=>{await closeDatabase();});

test("goedgekeurd Google Ads-budget is een harde maandgrens, zichtbaar en vastgelegd",async()=>{
 const before=await one<{advertising_cap_cents:number}>("SELECT advertising_cap_cents FROM departments WHERE company_id='gevelzorg' AND kind='marketing'");
 assert.equal(before?.advertising_cap_cents,50000,"beginopzet toonde EUR 500 zonder toestemming");
 const saved=await setAdvertisingBudget({companyId:"gevelzorg",monthlyCapCents:30000},"fixture-owner",new Date("2026-11-23T08:00:00Z"));
 assert.deepEqual(saved,{companyId:"gevelzorg",channel:"google-ads",monthlyCapCents:30000,approvedAt:"2026-11-23T08:00:00.000Z",approvedBy:"fixture-owner"});
 assert.equal((await one<{advertising_cap_cents:number}>("SELECT advertising_cap_cents FROM departments WHERE company_id='gevelzorg' AND kind='marketing'"))?.advertising_cap_cents,30000,"geen hoger oud plafond meer zichtbaar");
 assert.ok(await one("SELECT id FROM activities WHERE kind='advertising_budget_approved'"));
 const data=await snapshot({id:"fixture-owner",name:"Test",email:"owner@example.test",role:"owner"});
 assert.equal(data.overview.advertising?.monthlyCapCents,30000);
 await assert.rejects(setAdvertisingBudget({companyId:"gevelzorg",monthlyCapCents:100001},"fixture-owner"),/Ongeldig/);
 await assert.rejects(setAdvertisingBudget({companyId:"gevelzorg",monthlyCapCents:-1},"fixture-owner"),/Ongeldig/);
 await assert.rejects(setAdvertisingBudget({companyId:"bestaat-niet",monthlyCapCents:100},"fixture-owner"),/geen marketingafdeling/);
});
