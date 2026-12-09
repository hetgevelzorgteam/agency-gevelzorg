import { before,after,test } from "node:test";
import assert from "node:assert/strict";
import { createHmac,randomBytes } from "node:crypto";
import { mkdtemp } from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import { ensureSeed } from "../src/lib/seed";
import { query,closeDatabase } from "../src/lib/db";
import { defaults,config,inContactHours,verifySignature,normalizePhone } from "../src/telephony/policy";
import { issueCode,savePreferences } from "../src/telephony/storage";
import { conversation } from "../src/telephony/flow";
import { changeLine, phoneDirectory } from "../src/telephony/lines";
import { phoneDb } from "../src/telephony/storage";
import { notifyOwner } from "../src/telephony/alerts";

const c={owner:"+12025550111",line:"+12025550112",origin:"https://phone.example",sid:"AC"+"a".repeat(32),token:"fixture".repeat(6),reserve:200};
const prefs={...defaults,company:"gevelzorg",monthlyCents:1000};
const sid=()=>"CA"+randomBytes(16).toString("hex");
function turn(call:string,step?:number,extra:Record<string,string>={}) {
  return conversation(c,new URL(c.origin+"/api/manager-telefonie/voice"+(step?"?step="+step:"")),new URLSearchParams({From:c.owner,To:c.line,CallSid:call,...extra}));
}
before(async()=>{
  delete process.env.DATABASE_URL;delete process.env.VERCEL;delete process.env.MANAGER_PHONE_LIVE;
  process.env.BETTER_AUTH_SECRET="isolated-test-secret-".repeat(3);
  process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),"agency-phone-")),"db");
  await ensureSeed();await query("INSERT INTO roles(user_id,role) VALUES('owner','owner')");
  await savePreferences("owner",prefs);
});
after(closeDatabase);

test("signed fields and URL, Belgian normalization, Brussels summer/winter hours",()=>{
  const f=new URLSearchParams({To:"123",From:"456"}), url=c.origin+"/entry";
  const sig=createHmac("sha1",c.token).update(url+"From456To123").digest("base64");
  assert.equal(verifySignature(url,f,c.token,sig),true);
  assert.equal(verifySignature(url+"?step=4",f,c.token,sig),false);
  f.append("From","789");assert.equal(verifySignature(url,f,c.token,sig),false);
  assert.equal(normalizePhone("+32 (0)499 00 00 01"),"+32499000001");
  assert.ok(inContactHours(prefs,new Date("2026-06-01T07:00:00Z")));
  assert.equal(inContactHours(prefs,new Date("2026-12-01T07:00:00Z")),false);
  assert.equal(config(),null);
});
test("incoming identity, manager, scoped update and exactly one confirmed task",async()=>{
  const code=await issueCode("owner"), call=sid();
  assert.match((await turn(sid(),undefined,{From:"+12025550199"})).body,/Reject/);
  assert.match((await turn(call)).body,/Gather/);
  assert.match((await turn(call,2,{Digits:"1"})).body,/Hangup/);
  assert.match((await turn(call,1,{Digits:code})).body,/Marketingmanager/);
  assert.match((await turn(call,2,{SpeechResult:"Marketingmanager"})).body,/Charlotte/);
  assert.match((await turn(call,3,{SpeechResult:"update"})).body,/geen geregistreerde/);
  assert.match((await turn(call,4,{SpeechResult:"opdracht Controleer de planning voor morgen"})).body,/Toets één/);
  const confirmed=await turn(call,5,{Digits:"1"});
  assert.ok(confirmed.dispatchId);
  assert.match((await turn(call,5,{Digits:"1"})).body,/Hangup/);
  const rows=await query("SELECT id FROM assignments WHERE department_id='marketing' AND created_by='owner'");
  assert.equal(rows.length,1);
  const next=sid();
  await issueCode("owner");await turn(next);
  assert.match((await turn(next,1,{Digits:code})).body,/mislukt/);
});
test("opt-in, finite allowance, incident deduplication, uncertain carrier outcomes",async()=>{
  const env={MANAGER_PHONE_LIVE:"approved",MANAGER_PHONE_OWNER:c.owner,MANAGER_PHONE_LINE:c.line,MANAGER_PHONE_ORIGIN:c.origin,MANAGER_PHONE_RESERVE_CENTS:"200",TWILIO_ACCOUNT_SID:c.sid,TWILIO_AUTH_TOKEN:c.token};
  Object.assign(process.env,env);
  const original=globalThis.fetch;let requests=0;
  globalThis.fetch=async()=>{requests++;throw new Error("Offline provider fixture");};
  try{
    await query("INSERT INTO approvals(id,company_id,category,title,description) VALUES('test-approval','gevelzorg','budget','Budget controleren','Test')");
    assert.equal(await notifyOwner(),"ineligible");
    await savePreferences("owner",{...prefs,outbound:true,start:0,end:24,priority:"approvals",monthlyCents:0});
    assert.equal(await notifyOwner(),"ineligible");
    await savePreferences("owner",{...prefs,outbound:true,start:0,end:24,priority:"approvals"});
    await Promise.all([notifyOwner(),notifyOwner()]);
    assert.equal(requests,1);
    assert.equal(await notifyOwner(),"ineligible");
    const log=await query<{state:string}>("SELECT state FROM manager_phone_calls WHERE reason='approval:test-approval'");
    assert.equal(log[0].state,"provider_unconfirmed");
  }finally{globalThis.fetch=original;for(const k of Object.keys(env))delete process.env[k];}
});

test("individual numbers authenticate, connect to one person and invalidate disconnected calls",async()=>{
  const env={MANAGER_PHONE_LIVE:"approved",MANAGER_PHONE_OWNER:c.owner,MANAGER_PHONE_LINE:c.line,MANAGER_PHONE_ORIGIN:c.origin,MANAGER_PHONE_RESERVE_CENTS:"200",TWILIO_ACCOUNT_SID:c.sid,TWILIO_AUTH_TOKEN:c.token};
  Object.assign(process.env,env);
  const marketing="+12025550114", sales="+12025550115", chief=c.line;
  const original=globalThis.fetch;
  globalThis.fetch=async(input,options)=>{
    assert.equal(options?.method??"GET","GET");
    const number=new URL(String(input)).searchParams.get("PhoneNumber");
    return Response.json({incoming_phone_numbers:[marketing,sales,chief].includes(number??"")?[{phone_number:number,account_sid:c.sid,capabilities:{voice:true},voice_url:c.origin+"/api/manager-telefonie/voice",voice_method:"POST",status_callback:c.origin+"/api/manager-telefonie/voice?event=end",status_callback_method:"POST"}]:[]});
  };
  try {
    await savePreferences("owner",{...prefs,monthlyCents:10000});
    await changeLine("owner","gevelzorg","marketing-manager",marketing,null);
    await changeLine("owner","gevelzorg","b2b-manager",sales,null);
    await changeLine("owner","","director",chief,null);
    await assert.rejects(changeLine("owner","gevelzorg","b2b-manager",marketing,sales),/al gekoppeld/);
    await assert.rejects(changeLine("owner","gevelzorg","b2b-manager","+12025550199",sales),/geen eigen spraaknummer/);
    const db=await phoneDb();
    assert.equal((await phoneDirectory(db,"owner")).filter(p=>p.number).length,3);
    for(const [To,person] of [[marketing,"Charlotte"],[sales,"Mathieu"],[chief,"Alexander"]]) {
      const call=sid(), code=await issueCode("owner");
      const first=await turn(call,undefined,{To});
      assert.match(first.body,/achtcijferige/);assert.doesNotMatch(first.body,/Charlotte|Mathieu|Alexander/);
      assert.match((await turn(call,1,{To:To===sales?marketing:sales,Digits:code})).body,/^<(Hangup|Reject)/);
      assert.match((await turn(call,1,{To,Digits:code})).body,new RegExp(person));
      if(To===marketing) {
        await changeLine("owner","gevelzorg","marketing-manager",null,marketing);
        assert.match((await turn(call,2,{To,SpeechResult:"update"})).body,/Reject/);
      }
    }
    assert.match((await turn(sid(),undefined,{To:sales,From:"+12025550198"})).body,/Reject/);
    assert.match((await turn(sid(),undefined,{To:"+12025550199"})).body,/Reject/);
    await db.exec(`CREATE SCHEMA ventures;
      CREATE TABLE ventures.departments(id text PRIMARY KEY,division text);
      CREATE TABLE ventures.people(id text,name text,title text,department text);
      CREATE TABLE ventures.tasks(id text,department text,title text,status text,updated_at timestamptz);
      INSERT INTO ventures.departments VALUES('trading','handel'),('software','diensten');
      INSERT INTO ventures.people VALUES('handel','Elena Maes','Directeur Handel',NULL),('diensten','Arben Dema','Directeur Diensten',NULL),('trading-manager','Mira De Sutter','Manager handel','trading'),('software-manager','Anna De Clerck','Manager software','software'),('analyst','Specialist','Analist','software');
      INSERT INTO ventures.tasks VALUES('t','trading','Handelsdossier','queued',now()),('u','software','Softwaredossier','queued',now());`);
    const people=await phoneDirectory(db,"owner");
    assert.equal(people.filter(x=>x.company==="de-lille-ventures").length,4);
    assert.equal(people.filter(x=>x.manager==="director").length,1);
    await changeLine("owner","de-lille-ventures","handel",marketing,null);
    const call=sid(),code=await issueCode("owner");
    await turn(call,undefined,{To:marketing});
    assert.match((await turn(call,1,{To:marketing,Digits:code})).body,/Elena Maes/);
    const update=await turn(call,2,{To:marketing,SpeechResult:"update"});
    assert.match(update.body,/Handelsdossier/);assert.doesNotMatch(update.body,/Softwaredossier/);
    assert.doesNotMatch((await turn(call,3,{To:marketing,SpeechResult:"opdracht voor Anna De Clerck controleer het dossier"})).body,/Toets één/);
    assert.match((await turn(call,4,{To:marketing,SpeechResult:"opdracht voor Mira De Sutter controleer het dossier"})).body,/Toets één/);
  } finally {
    globalThis.fetch=original;
    for(const key of Object.keys(env))delete process.env[key];
  }
});
