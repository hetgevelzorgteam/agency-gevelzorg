import { reconcileStatement } from "../src/modules/payments/statement";
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import type { SqlClient } from "../src/lib/db";
import { advertisingReport, periodId, reservePlan, refreshChannel, validateBudgetDraft } from "../src/modules/payments/ads";
import { minor, record } from "../src/modules/payments/journal";
import { captureMovement, paypalWebhook, readRefund, sandboxOrder, captureSandboxOrder } from "../src/modules/payments/paypal";
import { verifyShopify, shopMovement, reconcileShop } from "../src/modules/payments/shopify";

const db = new PGlite(), instant = "2026-11-16T12:00:00.000Z";
const client = {query: db.query.bind(db), transaction:<T>(fn:(tx:SqlClient)=>Promise<T>) =>
  db.transaction(tx=>fn({query:(sql,args)=>tx.query(sql.replace("clock_timestamp()", "'" + instant + "'::timestamptz"),args)}))};
const money = (value:string)=>({value,currency_code:"EUR"});
const capture = {id:"C1",status:"COMPLETED",payee:{merchant_id:"M1"},amount:money("10.00"),create_time:instant,
  links:[{rel:"up",href:"https://api.sandbox.paypal.com/v2/checkout/orders/O1"}],
  supplementary_data:{related_ids:{order_id:"O1"}},seller_receivable_breakdown:{gross_amount:money("10.00"),paypal_fee:money("0.55"),net_amount:money("9.45")}};

before(async()=>{
  Object.assign(process.env,{GOOGLE_ADS_CUSTOMER_ID:"111",META_AD_ACCOUNT_ID:"222",GEVELZORG_MARKETING_META_ID:"222",GEVELZORG_MARKETING_GOOGLE_ID:"111",GEVELZORG_AD_LEGAL_ENTITY_ID:"entity-gz",VENTURES_LEGAL_ENTITY_ID:"test-entity",
    VENTURES_PAYPAL_MERCHANT_ID:"M1",PAYPAL_ENV:"sandbox",PAYPAL_CLIENT_ID:"fixture",PAYPAL_CLIENT_SECRET:"fixture",
    VENTURES_PAYPAL_WEBHOOK_ID:"WH1",VENTURES_SHOP_DOMAIN:"test-shop.myshopify.com",VENTURES_SHOP_GID:"S1",VENTURES_SHOP_PAYMENTS_GID:"P1",VENTURES_SHOP_ADMIN_TOKEN:"fixture"});
  await db.exec(`CREATE TABLE finance_periods(id text PRIMARY KEY,company_id text,stopped boolean,cap_cents int,allocations jsonb);
    CREATE TABLE finance_entries(period_id text,kind text);
    INSERT INTO finance_periods VALUES ('gevelzorg-first-month','gevelzorg',false,50000,'{"google-ads":30000,"meta-ads":10000}');`);
  for (const file of ["proposal.sql","shop-signals.sql"]) await db.exec(await readFile(new URL("../src/modules/payments/" + file,import.meta.url),"utf8"));
});
after(()=>db.close());
test("ISO minor units and unrepresentable values",()=>{
  assert.equal(minor("123.000","JPY"),123n);
  assert.equal(minor("-0.55","EUR"),-55n);
  for (const v of ["1.001","1e2","NaN"]) assert.throws(()=>minor(v,"EUR"));
  assert.throws(()=>minor("1","ZZZ"));
});
test("a capture is append-only, atomic across retries, and checked against the merchant",async()=>{
  const entry = captureMovement(capture,"M1","test-entity");
  const result = await Promise.all([record(db,entry),record(db,entry)]);
  assert.deepEqual(result.sort(),["duplicate","recorded"]);
  await assert.rejects(record(db,{...entry,entity:"another"}),/Conflicting/);
  await assert.rejects(db.exec("UPDATE pay_journal SET kind='refund'"),/append-only/);
  assert.throws(()=>captureMovement(capture,"WRONG","test-entity"),/Unverified/);
});
test("PayPal verifies remotely and binds a capture or refund to its canonical order",async t=>{
  let verified = false, merchant = "M1";
  t.mock.method(globalThis,"fetch",async (url:string,init:RequestInit)=>{
    assert.equal(new URL(url).hostname,"api-m.sandbox.paypal.com");
    if(url.endsWith("/token")) return Response.json({access_token:"fixture"});
    if(url.endsWith("verify-webhook-signature")){
      assert.equal(JSON.parse(String(init.body)).webhook_id,"WH1");
      return Response.json({verification_status:verified?"SUCCESS":"FAILURE"});
    }
    if(url.endsWith("/captures/C1")) return Response.json(capture);
    if(url.endsWith("/orders/O1")) return Response.json({id:"O1",purchase_units:[{payee:{merchant_id:merchant},payments:{captures:[{id:"C1"}]}}]});
    if(url.endsWith("/refunds/R1")) return Response.json({id:"R1",create_time:instant,status:"COMPLETED",amount:money("2"),
      links:[{rel:"up",href:"https://api.sandbox.paypal.com/v2/payments/captures/C1"}],
      seller_payable_breakdown:{gross_amount:money("2"),paypal_fee:money("0"),net_amount:money("2")}});
    throw Error("Unexpected request");
  });
  const h = new Headers({"paypal-auth-algo":"SHA256withRSA","paypal-cert-url":"https://api.sandbox.paypal.com/v1/notifications/certs/X",
    "paypal-transmission-id":"1","paypal-transmission-sig":"fixture","paypal-transmission-time":instant});
  const raw=Buffer.from(JSON.stringify({event_type:"PAYMENT.CAPTURE.COMPLETED",resource:{id:"C1"}}));
  await assert.rejects(paypalWebhook(h,raw),/signature refused/);
  verified=true;
  assert.equal((await paypalWebhook(h,raw))?.net,945n);
  assert.equal((await readRefund("R1")).net,-200n);
  merchant="WRONG";
  await assert.rejects(paypalWebhook(h,raw),/ownership/);
  await assert.rejects(readRefund("R1"),/ownership/);
});
test("Shopify signs exact bytes, binds shop, excludes live or unknown movements",()=>{
  const body=Buffer.from('{"id":12}'), domain="test-shop.myshopify.com";
  const h=new Headers({"x-shopify-shop-domain":domain,"x-shopify-hmac-sha256":createHmac("sha256","fixture").update(body).digest("base64")});
  verifyShopify(h,body,domain,"fixture");
  assert.throws(()=>verifyShopify(h,Buffer.concat([body,Buffer.from(" ")]),domain,"fixture"));
  assert.throws(()=>verifyShopify(h,body,"wrong.myshopify.com","fixture"));
  assert.throws(()=>shopMovement({test:false},"P1","E1"));
  assert.throws(()=>shopMovement({test:true,type:"UNKNOWN"},"P1","E1"));
});
test("paginated Shopify settlement replays without double posting and rejects the wrong account",async t=>{
  let wrong=false, unavailable=false;
  const m=(amount:string)=>({amount,currencyCode:"EUR"});
  t.mock.method(globalThis,"fetch",async (_url:string,init:RequestInit)=>{
    if(unavailable) return new Response(null,{status:429});
    const after=JSON.parse(String(init.body)).variables.after;
    return Response.json({data:{shop:{id:"S1",myshopifyDomain:"test-shop.myshopify.com"},shopifyPaymentsAccount:{
      id:wrong?"other":"P1",balanceTransactions:{pageInfo:{hasNextPage:!after,endCursor:after?null:"next"},nodes:[{
        id:after?"T2":"T1",test:true,type:after?"TRANSFER":"CHARGE",sourceId:"99",transactionDate:instant,
        amount:m(after?"-9.45":"10.00"),fee:m(after?"0":"0.55"),net:m(after?"-9.45":"9.45")} ]}}}});
  });
  assert.equal((await reconcileShop(client)).inserted,2);
  assert.equal((await reconcileShop(client)).inserted,0);
  wrong=true;
  await assert.rejects(reconcileShop(client),/account/);
  unavailable=true;
  await assert.rejects(reconcileShop(client),/429/);
});
const reading=(provider:string,id:string,cents:number|null,time=instant)=>db.query(
  "INSERT INTO pay_ad_readings(period_id,provider,account,observed_at,since_day,until_day,spend_cents,entity) VALUES ($1,$2,$3,$4,'2026-11-16','2026-11-16',$5,'entity-gz')",[periodId,provider,id,time,cents]);
test("one locked marketing period covers both channels, external cost, manual costs and simultaneous holds",async()=>{
  await assert.rejects(reservePlan(client,"b2b","meta-ads",1,"b2b"));
  assert.equal((await advertisingReport(client)).remaining,null);
  await reading("google-ads","111",15000);
  await reading("meta-ads","222",5000,"2026-11-16T10:00:00Z");
  assert.equal((await advertisingReport(client)).blocked,true);
  await reading("meta-ads","222",5000);
  const concurrent=await Promise.allSettled(["a","b"].map(id=>reservePlan(client,"gevelzorg-marketing","google-ads",10000,id)));
  assert.equal(concurrent.filter(r=>r.status==="fulfilled").length,1);
  const accepted=concurrent[0].status==="fulfilled"?"a":"b";
  assert.equal(await reservePlan(client,"gevelzorg-marketing","google-ads",10000,accepted),"duplicate");
  await assert.rejects(reservePlan(client,"gevelzorg-marketing","google-ads",1,accepted),/conflict/);
  assert.equal((await advertisingReport(client)).remaining,20000);
  await db.exec("INSERT INTO finance_entries VALUES('gevelzorg-first-month','payment')");
  assert.equal((await advertisingReport(client)).blocked,true);
  await reading("meta-ads","333",6000);
  assert.equal((await advertisingReport(client)).remaining,null);
  await reading("meta-ads","222",4999);
  assert.equal((await advertisingReport(client)).remaining,null);
});
test("ad provider failures leave an explicit unknown reading during the pilot",async t=>{
  t.mock.timers.enable({apis:["Date"],now:new Date(instant)});
  t.mock.method(globalThis,"fetch",async()=>new Response(null,{status:403}));
  process.env.META_ACCESS_TOKEN="fixture";
  await assert.rejects(refreshChannel(client,"meta-ads"),/403/);
  const result=await db.query<{spend_cents:number|null}>("SELECT spend_cents FROM pay_ad_readings ORDER BY seq DESC LIMIT 1");
  assert.equal(result.rows[0].spend_cents,null);
});
test("official account responses: Google rounds micros upwards, Meta binds account and date range",async t=>{
  t.mock.timers.enable({apis:["Date"],now:new Date(instant)});
  Object.assign(process.env,{GOOGLE_CLIENT_ID:"fixture",GOOGLE_CLIENT_SECRET:"fixture",GOOGLE_REFRESH_TOKEN:"fixture",GOOGLE_ADS_DEVELOPER_TOKEN:"fixture",META_ACCESS_TOKEN:"fixture"});
  let correct=true;
  t.mock.method(globalThis,"fetch",async (url:string,init:RequestInit)=>{
    if(url.includes("oauth2.googleapis.com")) return Response.json({access_token:"fixture"});
    if(url.includes("googleads.googleapis.com")){
      assert.match(url,/customers\/111\/googleAds:search$/);
      const query=JSON.parse(String(init.body)).query;
      return Response.json({results:[query.includes("metrics.cost_micros")?{customer:{id:"111"},metrics:{costMicros:"10001"}}:
        {customer:{id:correct?"111":"333",currencyCode:"EUR",timeZone:"Europe/Brussels"}}]});
    }
    if(url.includes("/insights?")) return Response.json({data:[{account_id:correct?"222":"999",account_currency:"EUR",spend:"12.34",date_start:"2026-11-16",date_stop:"2026-11-16"}]});
    return Response.json({id:"act_222",currency:"EUR",timezone_name:"Europe/Brussels"});
  });
  for(const channel of ["google-ads","meta-ads"] as const) await refreshChannel(client,channel);
  const result=await db.query<{spend_cents:string}>("SELECT spend_cents FROM pay_ad_readings ORDER BY seq DESC LIMIT 2");
  assert.deepEqual(result.rows.map(r=>Number(r.spend_cents)),[1234,2]);
  correct=false;
  for(const channel of ["google-ads","meta-ads"] as const) await assert.rejects(refreshChannel(client,channel));
});
test("only validation requests are sent for both proposed provider budgets",async t=>{
  const posts:string[]=[];
  t.mock.method(globalThis,"fetch",async (url:string,init:RequestInit)=>{
    if(url.includes("oauth2.googleapis.com")) return Response.json({access_token:"fixture"});
    if(url.endsWith("googleAds:search")) return Response.json({results:[{customer:{id:"111",testAccount:true,currencyCode:"EUR",timeZone:"Europe/Brussels"}}]});
    if(url.endsWith("campaignBudgets:mutate")){
      const b=JSON.parse(String(init.body));
      assert.equal(b.validateOnly,true);
      assert.equal(b.operations[0].create.totalAmountMicros,"300000000");
      posts.push("google-ads"); return Response.json({});
    }
    if(url.endsWith("/campaigns")){
      const b=new URLSearchParams(String(init.body));
      assert.equal(b.get("execution_options"),'["validate_only"]');
      assert.equal(b.get("lifetime_budget"),"10000");
      assert.equal(b.get("status"),"PAUSED");
      posts.push("meta-ads"); return Response.json({success:true});
    }
    return Response.json({id:"act_222",currency:"EUR",timezone_name:"Europe/Brussels"});
  });
  for(const p of ["google-ads","meta-ads"] as const) await validateBudgetDraft(client,p);
  assert.deepEqual(posts,["google-ads","meta-ads"]);
});
test("sandbox checkout binds the trusted price and recovers an already completed capture",async t=>{
  let status="APPROVED", captures=0;
  const unit={reference_id:"cart1",payee:{merchant_id:"M1"},amount:money("10.00"),payments:{captures:[{id:"C1"}]}};
  t.mock.method(globalThis,"fetch",async (url:string,init:RequestInit)=>{
    assert.equal(new URL(url).hostname,"api-m.sandbox.paypal.com");
    if(url.endsWith("/token")) return Response.json({access_token:"fixture"});
    if(url.endsWith("/orders")){
      assert.ok(new Headers(init.headers).has("PayPal-Request-Id"));
      return Response.json({id:"O1",purchase_units:[unit],links:[{rel:"approve",href:"https://www.sandbox.paypal.com/checkoutnow?token=O1"}]});
    }
    if(url.endsWith("/capture")) { captures++; status="COMPLETED"; }
    if(url.endsWith("/captures/C1")) return Response.json(capture);
    return Response.json({id:"O1",status,purchase_units:[unit]});
  });
  const order={id:"cart1",eurCents:1000};
  assert.equal((await sandboxOrder(order)).providerOrder,"O1");
  await assert.rejects(captureSandboxOrder("O1",{...order,eurCents:1}),/mismatch/);
  assert.equal((await captureSandboxOrder("O1",order)).net,945n);
  assert.equal((await captureSandboxOrder("O1",order)).net,945n);
  assert.equal(captures,1);
});
test("PayPal statement binds every page, persists payouts and reports unresolved differences",async t=>{
  const from=new Date("2026-01-01T00:00:00Z"),to=new Date("2026-01-02T00:00:00Z");
  let bad=false;
  t.mock.method(globalThis,"fetch",async (url:string)=>{
    if(url.endsWith("/token")) return Response.json({access_token:"fixture"});
    const page=Number(new URL(url).searchParams.get("page"));
    return Response.json({account_number:bad && page===2?"WRONG":"M1",page,total_items:2,total_pages:2,
      start_date:from.toISOString(),end_date:to.toISOString(),last_refreshed_datetime:to.toISOString(),transaction_details:[{transaction_info:{
        transaction_status:"S",transaction_id:"B"+page,transaction_event_code:page===1?"T0400":"T2114",
        transaction_amount:money("-5"),fee_amount:money("0"),transaction_initiation_date:from.toISOString()}}]});
  });
  const report=await reconcileStatement(client,from,to);
  assert.equal(report.matched,1); assert.equal(report.complete,false); assert.deepEqual(report.exceptions,["T2114:B2"]);
  assert.deepEqual(await reconcileStatement(client,from,to),report);
  bad=true; await assert.rejects(reconcileStatement(client,from,to),/statement/);
  assert.equal((await db.query("SELECT * FROM pay_statement_checks")).rows.length,1);
});
