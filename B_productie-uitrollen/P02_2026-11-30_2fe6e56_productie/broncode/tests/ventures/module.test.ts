import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { departments, people, divisions } from "../../src/ventures/catalogue";
import { financials, estimatedContribution } from "../../src/ventures/finance";
import { recordedCash } from "../../src/ventures/ledger";
import { qualify } from "../../src/ventures/qualification";
import { assessProduct,candidateFiles } from "../../src/ventures/market";
import { openRehearsal,recordRehearsal,recentRehearsals } from "../../src/ventures/order-rehearsal";
import { proposeMethod,decideMethod,answerFromRecords,personHistory } from "../../src/ventures/memory";
import { observeNotice, registerNotice } from "../../src/ventures/ted";
import { digitalRegister,checkWorksite } from "../../src/ventures/product";
import { database,closeDatabase } from "../../src/lib/db";
import { install,initialResearch,advance,snapshot,handoff,transition } from "../../src/ventures/store";
import products from "../../src/ventures/research/market.json";
test("Hiërarchie en productselectie",()=>{
  assert.equal(divisions.length,2);
  assert.equal(people.length,72);
  assert.equal(new Set(people.map(p=>p.id)).size,72);
  for(const d of departments) {
    assert.equal(people.filter(p=>p.manager===d.id+"-manager").length,6);
    assert.equal(people.find(p=>p.id===d.id+"-manager")?.manager,d.division);
  }
  assert(qualify({}).needsReview);
  for(const f of candidateFiles) assert.equal(assessProduct(f,"2026-11-16","2026-11-27").readyForOwnerReview,false);
  assert.equal(products.length,25); assert.equal(products.filter(p=>p.shortlist).length,5);
});
test("Onbekende inkoop, afwijkende financiële context en ontbrekende koppeling",async()=>{
  const proposal={netSales:2000,wholesale:800,transport:310,payment:50,packaging:40,advertising:200,returns:100,other:20};
  assert.equal(estimatedContribution(proposal),480);
  assert.equal(estimatedContribution({...proposal,wholesale:null}),null);
  assert.equal(await financials("market"),null);
  await assert.rejects(financials("market",{readDepartment:async()=>({companyId:"gevelzorg"})}));
});
test("Werfregister en verschillencontrole",()=>{
  assert.equal(digitalRegister().trim().split("\r\n").length,5);
  const doc={type:"Leverbon",reference:"LB-1",quantity:10,orderReference:"B-1"};
  assert.deepEqual(checkWorksite({reference:"B-1",quantity:10},[doc]).issues,[]);
  assert.equal(checkWorksite({reference:"B-1",quantity:12},[doc,doc]).issues.length,2);
});
const number="774824-2026";
const fixture = async()=>Response.json({notices:[{"publication-number":number,"notice-title":{deu:"Testpublicatie"},
  "buyer-name":{deu:["Testdienst"]},"deadline-receipt-tender-date-lot":["2026-12-17+01:00"]}]});
test("TED weigert ongeldige referentie en ontbrekende bron",async()=>{
  await assert.rejects(observeNotice("ongeldig",fixture));
  await assert.rejects(observeNotice(number,async()=>Response.json({notices:[]})));
  assert.equal((await observeNotice(number,fixture)).buyer,"Testdienst");
});
test("Duurzame uitvoering, controles, overdracht, deduplicatie en herstel",async()=>{
  const local=await mkdtemp(join(tmpdir(),"ventures-005-test-"));
  process.env.DATABASE_URL=""; process.env.AGENCY_DATA_DIR=local;
  try {
    await install(); await install(); await initialResearch("test"); await initialResearch("test");
    const db=await database();
    assert.equal((await db.query("SELECT id FROM ventures.people")).rows.length,72);
    await assert.rejects(db.query("UPDATE ventures.departments SET transaction_limit_cents=10 WHERE id='market'"));
    await transition("005-digital","pause","test"); assert.equal(await advance("005-digital"),false);
    await transition("005-digital","resume","test");
    let steps=0; while(await advance()) steps++; assert.equal(steps,40);
    const s=await snapshot(); assert.equal(s.tasks.length,10); assert.equal(s.signals.length,5);
    assert.equal(s.tasks.filter(t=>t.status==="review").length,10);
    assert.equal(s.prospects.length,1);
    const input={from:"trading",to:"sales",task:"005-trading",reason:"Prijscontext toetsen",goal:"Identificeer het mandaat",due:"2099-12-15"};
    const id=await handoff(input,"owner");
    await assert.rejects(handoff(input,"owner"));
    await assert.rejects(handoff({...input,task:id,from:"sales",to:"online"},"owner"));
    await transition(id,"accept","owner","Mandaat ontbreekt. Aanvraag intern afsluiten.");
    await assert.rejects(transition(id,"resume","owner"));
    await transition("005-software","stop","owner");
    assert.equal(await advance("005-software"),false);
    await registerNotice(number,"trading","test",fixture);
    const first=await registerNotice(number,"connect","test",fixture);
    assert.equal((await registerNotice(number,"connect","test",fixture)).task,first.task);
    assert.deepEqual(await recordedCash("market"),[]);
    await db.query(`CREATE TABLE public.pay_journal(entity text,department text,provider text,account text,mode text,movement text,
      reference text,currency text,kind text,gross_minor bigint,fee_minor bigint,recorded_at timestamptz DEFAULT now())`);
    for(const [mode,gross] of [["test",99999],["live",4800]]) await db.query(`INSERT INTO public.pay_journal
      (entity,department,provider,account,mode,movement,reference,currency,kind,gross_minor,fee_minor)
      VALUES('entity','ventures','paypal','acct',$1,'r1','order-1','EUR','receipt',$2,125)`,[mode,gross]);
    await db.query("INSERT INTO ventures.attributions VALUES('paypal','acct','live','r1','entity','market','order-1')");
    assert.equal((await recordedCash("market"))[0].received,"4800");
    assert.deepEqual(await recordedCash("online"),[]);
    const pid="digital-1",m=await proposeMethod({person:pid,method:"Controleer de CSV door de inhoud opnieuw te lezen.",evidence:"Interne leestest op vier rijen."},"owner");
    await decideMethod(pid,m,"approved","Vier rijen bleven leesbaar in beide exports.","owner");
    assert.match(await answerFromRecords(pid,"Welke methode is actief?","owner"),/opnieuw te lezen/);
    await decideMethod(pid,"","restore","Vergelijking vereist een ruimere steekproef.","owner");
    assert.equal((await personHistory(pid)).versions[0].method,null);
    await assert.rejects(decideMethod(pid,m,"approved","Dubbele beslissing tegenhouden.","owner"));
    const order=crypto.randomUUID(),item=candidateFiles.find(p=>p.shortlist)!.item;
    await openRehearsal(order,item,"owner");await openRehearsal(order,item,"owner");
    await assert.rejects(recordRehearsal(order,3,"owner"));await assert.rejects(recordRehearsal(order,1,"andere"));
    for(let stage=1;stage<=6;stage++) {await recordRehearsal(order,stage,"owner");await recordRehearsal(order,stage,"owner");}
    assert.equal((await recentRehearsals("owner"))[0].stage,6);
    assert.equal((await db.query("SELECT stage FROM ventures.order_rehearsal_events WHERE rehearsal=$1",[order])).rows.length,7);
    await closeDatabase();
    const after=await snapshot(); assert.equal(after.signals.length,5);
    assert.equal(after.tasks.find(t=>t.id===id)?.status,"completed");
    assert.equal(after.tasks.find(t=>t.id==="005-software")?.status,"cancelled");
  } finally {await closeDatabase();await rm(local,{recursive:true,force:true});}
});
