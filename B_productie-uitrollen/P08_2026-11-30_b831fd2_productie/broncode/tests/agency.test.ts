import {test,before,after} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {randomUUID} from "node:crypto";
import {query,one,closeDatabase} from "../src/lib/db";
import {ensureSeed} from "../src/lib/seed";
import {createAssignment,controlAssignment,getTask,getSettings,updateSettings,budgetApproval,decideApproval,newCompany} from "../src/lib/store";
import {reserveBudget,releaseBudget,settleBudget} from "../src/lib/budget";
import {processStage,taskGate,type AgentExecutor} from "../src/lib/agent-engine";
import {requireSameOrigin,redact} from "../src/lib/security";

before(async()=>{
 process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),"agency-unit-")),"postgres");
 delete process.env.DATABASE_URL;delete process.env.VERCEL;delete process.env.OPENAI_API_KEY;
 await ensureSeed();
});
after(closeDatabase);
const makeTask=()=>createAssignment({companyId:"gevelzorg",departmentId:"marketing",title:"Testopdracht",brief:"Onderzoek een gecontroleerd marketingvoorstel.",requestId:randomUUID()},"test-owner");
const report={title:"Testresultaat",report:"Geïsoleerde testinhoud, geen echte AI-generatie.",sources:[],limitations:["Testfixture"],nextSteps:["Menselijke controle"]};

test("initiële structuur bevat 23 medewerkers, twee afdelingen en geen verzonnen resultaten",async()=>{
 assert.equal((await query("SELECT id FROM employees")).length,23);
 assert.equal((await query("SELECT id FROM departments")).length,2);
 assert.equal((await query("SELECT id FROM artifacts")).length,0);
 assert.equal((await one<{advertising_cap_cents:number}>("SELECT advertising_cap_cents FROM departments WHERE id='marketing'"))?.advertising_cap_cents,50000);
});

test("aanvraag-ID voorkomt dubbele opdrachten en bedrijfsscope wordt gecontroleerd",async()=>{
 const first=await makeTask();
 const repeated=await createAssignment({companyId:"gevelzorg",departmentId:"marketing",title:first.title,brief:first.brief,requestId:first.id},"test-owner");
 assert.equal(first.id,repeated.id);
 await assert.rejects(createAssignment({companyId:"gevelzorg",departmentId:"andere-afdeling",title:"Onjuist",brief:first.brief,requestId:randomUUID()},"test-owner"));
 await assert.rejects(createAssignment({companyId:"gevelzorg",departmentId:"marketing",title:first.title,brief:first.brief,requestId:first.id},"andere-eigenaar"));
});

test("parallelle reserveringen blokkeren elkaar niet; de noodrem kijkt naar echt verbruik (eigenaar 30 nov)",async()=>{
 const task=await makeTask();
 const attempts=await Promise.allSettled([reserveBudget(task.id,"marketing-manager",3_000_000),reserveBudget(task.id,"marketing-manager",3_000_000)]);
 assert.equal(attempts.filter(r=>r.status==="fulfilled").length,2);
 for(const result of attempts)if(result.status==="fulfilled")await releaseBudget(result.value);
 const reservation=await reserveBudget(task.id,"marketing-manager",100000);
 const usage={taskId:task.id,agentId:"marketing-manager",model:"gpt-6-sol",inputTokens:100,outputTokens:50,responseId:"test-"+randomUUID()};
 await settleBudget(reservation,usage);await settleBudget(reservation,usage);
 assert.equal((await query("SELECT id FROM usage_records WHERE response_id=$1",[usage.responseId])).length,1);
});

test("budgetverhoging vereist een afzonderlijke, eenmalige goedkeuring",async()=>{
 await assert.rejects(updateSettings({monthly_limit_micro_usd:20000000},"test-owner"));
 const approval=await budgetApproval({companyId:"gevelzorg",monthlyLimitMicroUsd:12000000,reason:"Geïsoleerde test"},"test-owner");
 const decisions=await Promise.allSettled([decideApproval(approval.id,false,"test-owner"),decideApproval(approval.id,true,"test-owner")]);
 assert.equal(decisions.filter(r=>r.status==="fulfilled").length,1);
 const row=await one<{status:string}>("SELECT status FROM approvals WHERE id=$1",[approval.id]);
 assert.equal((await getSettings()).monthly_limit_micro_usd,row?.status==="approved"?12000000:10000000);
 await updateSettings({monthly_limit_micro_usd:10000000},"test-owner");
});

test("stoppen blijft definitief bij gelijktijdige bediening",async()=>{
 const task=await makeTask();
 await Promise.allSettled([controlAssignment(task.id,"cancel","test-owner"),controlAssignment(task.id,"pause","test-owner")]);
 const result=await getTask(task.id);
 if(result.status==="paused")await controlAssignment(task.id,"cancel","test-owner");
 assert.equal((await getTask(task.id)).status,"cancelled");
 await assert.rejects(controlAssignment(task.id,"resume","test-owner"));
 assert.equal((await taskGate(task.id,0)).status,"done");
});

test("manager verdeelt drie specialisten; review, manager en directeur blijven bewaard bij herhaling",async()=>{
 const task=await makeTask();let calls=0;
 const ids=(await query<{id:string}>("SELECT id FROM employees WHERE department_id='marketing' AND role='specialist' ORDER BY id LIMIT 3")).map(p=>p.id);
 const fixture:AgentExecutor=async(_task,_person,_prompt,schema)=>{calls++;return schema.parse(calls===1?{summary:"Geïsoleerd testplan",assignments:ids.map((id,i)=>({agentId:id,title:"Testdeel "+i,brief:"Onderzoek gecontroleerde testinhoud."}))}:report) as never;};
 for(let count=0;count<20;count++){const result=await processStage(task.id,0,fixture);if(result.status==="done")break;}
 assert.equal((await getTask(task.id)).status,"completed");
 assert.equal((await query("SELECT id FROM assignments WHERE parent_id=$1",[task.id])).length,3);
 assert.equal((await query("SELECT id FROM artifacts WHERE task_id=$1",[task.id])).length,3);
 assert.equal(calls,7);
 await processStage(task.id,0,fixture);assert.equal(calls,7);
});

test("pauze tijdens een betaalde stap bewaart het resultaat zonder nieuwe aanvraag na hervatten",async()=>{
 const task=await makeTask();
 await query("UPDATE assignments SET phase='direct',agent_id='marketing-copywriter' WHERE id=$1",[task.id]);
 let calls=0;
 const fixture:AgentExecutor=async(_task,_person,_prompt,schema)=>{calls++;await controlAssignment(task.id,"pause","test-owner");return schema.parse(report) as never;};
 assert.equal((await processStage(task.id,0,fixture)).status,"pause");
 await controlAssignment(task.id,"resume","test-owner");
 assert.equal((await processStage(task.id,0,fixture)).status,"done");assert.equal(calls,1);
});

test("ontbrekende API-sleutel stopt zichtbaar zonder verzonnen output",async()=>{
 const task=await makeTask();await processStage(task.id,0);await processStage(task.id,0);
 assert.equal((await getTask(task.id)).status,"waiting_configuration");
 assert.equal((await query("SELECT id FROM artifacts WHERE task_id=$1",[task.id])).length,0);
 const retry=await controlAssignment(task.id,"retry","test-owner");assert.equal(retry.generation,1);assert.equal(retry.run_id,null);
});

test("nieuwe ondernemingen krijgen eigen medewerkers en blokkeren kruiselingse afdelingstoewijzing",async()=>{
 const company=await newCompany({name:"Testbedrijf",description:"Geïsoleerd testbedrijf",website:""},"test-owner");
 assert.equal((await query("SELECT id FROM employees WHERE company_id=$1",[company.id])).length,22);
 await assert.rejects(createAssignment({companyId:company.id,departmentId:"marketing",title:"Foute context",brief:"Deze afdeling hoort niet bij het bedrijf.",requestId:randomUUID()},"test-owner"));
});

test("wijzigingen vereisen dezelfde oorsprong en foutmeldingen verbergen geheimen",()=>{
 assert.throws(()=>requireSameOrigin(new Request("https://agency.example/api",{headers:{origin:"https://evil.example"}})));
 requireSameOrigin(new Request("https://agency.example/api",{headers:{origin:"https://agency.example"}}));
 assert.equal(redact("sk-proj-abcdefghijklmnop Bearer geheim postgres://user:pass@host/db"),"[sleutel verborgen] Bearer [verborgen] [databaseverbinding verborgen]");
});
