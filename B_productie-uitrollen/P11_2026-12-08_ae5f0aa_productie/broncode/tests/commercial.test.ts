import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {query,one,closeDatabase} from '../src/lib/db';
import {ensureSeed} from '../src/lib/seed';
import {activateCommercial,registerProspects,addLeadEvent,commercialSnapshot,canonicalDomain,prospectSchema} from '../src/lib/commercial';
import {controlAssignment,getTask,createAssignment,snapshot} from '../src/lib/store';
import {listArchive,fullOperationalExport} from '../src/lib/archive';
import {reserveBudget,releaseBudget,settleBudget} from '../src/lib/budget';
import {processStage,taskGate,type AgentExecutor} from '../src/lib/agent-engine';
import {providerSources,researchAccounting} from '../src/lib/web-research';
before(async()=>{process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),'agency-commercial-')),'postgres');delete process.env.DATABASE_URL;delete process.env.VERCEL;delete process.env.OPENAI_API_KEY;await ensureSeed();});
after(closeDatabase);
const report={title:'Fixture interne directie',report:'Uitsluitend geïsoleerde testinhoud.',sources:[],limitations:['Testfixture'],nextSteps:['Controle']};
const fixture:AgentExecutor=async(_task,_person,_prompt,schema)=>schema.parse(report) as never;
test('prospectuitvoer vermijdt het door de echte provider geweigerde URI-formaat',()=>{assert.equal(JSON.stringify(z.toJSONSchema(prospectSchema)).includes('"format":"uri"'),false);});
test('afgebroken tekst met volledige gebruiksgegevens wordt hergebruikt, tegenstrijdige accounting blijft geblokkeerd',()=>{
 const raw={status:'incomplete',incomplete_details:{reason:'max_output_tokens'},model:'gpt-6-luna',service_tier:'default',usage:{input_tokens:25297,output_tokens:2200},tool_usage:{web_search:{num_requests:0}}};
 assert.equal(researchAccounting(raw).valid,true);assert.equal(researchAccounting(raw).partial,true);assert.equal(researchAccounting(raw).searchRequests,0);
 assert.equal(researchAccounting({...raw,tool_usage:{web_search:{num_requests:4}}}).valid,false);
 assert.equal(researchAccounting({...raw,model:'onbekend-model'}).valid,false);
 assert.equal(researchAccounting({...raw,usage:null}).valid,false);
});
async function fixtureOperation(){const operation=await activateCommercial("test-owner");await query("INSERT INTO task_checkpoints(task_id,phase,output) VALUES($1,'company_source',$2::jsonb) ON CONFLICT DO NOTHING",[operation.id,JSON.stringify({available:false,notice:'Geïsoleerde testfixture'})]);return operation;}

test('centrale directie activeert twee teams en blijft doorwerken na een afgeronde afdeling',async()=>{
 const operation=await fixtureOperation();
 assert.equal((await fixtureOperation()).id,operation.id);
 for(let i=0;i<3;i++)assert.equal((await processStage(operation.id,0,fixture)).status,'continue');
 const children=await query<{id:string;department_id:string}>('SELECT id,department_id FROM assignments WHERE parent_id=$1',[operation.id]);
 assert.equal(children.length,2);assert.equal((await query('SELECT id FROM employees')).length,23);
 await query("UPDATE assignments SET phase='director' WHERE id=$1",[children[0].id]);
 assert.equal((await processStage(operation.id,0,fixture)).status,'continue');
 assert.equal((await getTask(children[0].id)).status,'completed');
 assert.equal((await getTask(operation.id)).status,'running');
 await query("UPDATE assignments SET status='completed' WHERE parent_id=$1",[operation.id]);
 for(let i=0;i<4;i++)await processStage(operation.id,0,fixture);
 assert.equal((await getTask(operation.id)).status,'completed');
});
test('pauze, kosten en herstart volgen alle drie niveaus van de taakboom',async()=>{
 const operation=await fixtureOperation();for(let i=0;i<3;i++)await processStage(operation.id,0,fixture);
 const department=await one<{id:string}>('SELECT id FROM assignments WHERE parent_id=$1 LIMIT 1',[operation.id]);assert.ok(department);
 const childId=randomUUID();
 await query("INSERT INTO assignments(id,company_id,department_id,manager_id,parent_id,agent_id,created_by,title,brief,status,run_limit_micro_usd) VALUES($1,'gevelzorg','marketing','marketing-manager',$2,'marketing-seo','test-owner','Fixture kleinkind','Test','running',10000000)",[childId,department.id]);
 await query('UPDATE assignments SET run_limit_micro_usd=600000 WHERE id=$1',[operation.id]);
 const hold=await reserveBudget(childId,'marketing-seo',400000);
 await releaseBudget(await reserveBudget(department.id,'marketing-manager',300000));await releaseBudget(hold); // geen boomlimiet meer
 await controlAssignment(operation.id,'pause','test-owner');assert.equal((await taskGate(childId,0)).status,'pause');
 await controlAssignment(operation.id,'resume','test-owner');
 await query("UPDATE assignments SET status='failed' WHERE id IN($1,$2)",[operation.id,department.id]);await query("UPDATE assignments SET status='paused' WHERE id=$1",[childId]);
 assert.equal((await activateCommercial('test-owner')).id,operation.id);
 await controlAssignment(operation.id,'retry','test-owner');assert.equal((await getTask(childId)).status,'queued');assert.equal((await getTask(department.id)).status,'queued');
 await controlAssignment(operation.id,'cancel','test-owner');assert.equal((await getTask(childId)).status,'cancelled');
});
test('geen budgetcontrole meer (eigenaar 29 nov): ook een lege of verlopen grant stopt niets',async()=>{
 const task=await createAssignment({companyId:'gevelzorg',departmentId:'marketing',title:'Creditfixture',brief:'Test zonder providerverzoek',requestId:randomUUID()},'test-owner');
 await query('UPDATE assignments SET run_limit_micro_usd=10000000 WHERE id=$1',[task.id]);
 await query("INSERT INTO credit_snapshots(id,organization_id,project_id,grant_micro_usd,valid_until,checked_at,source) VALUES('fixture','org-test','proj-test',98000000,now()+interval '1 day',now()-interval '1 day','Testfixture')");
 await query("UPDATE settings SET value='1' WHERE key='monthly_limit_micro_usd'");
 const hold=await reserveBudget(task.id,'marketing-manager',500000);await releaseBudget(hold);
 await query("UPDATE credit_snapshots SET grant_micro_usd=1 WHERE id='fixture'");await releaseBudget(await reserveBudget(task.id,'marketing-manager',500000));
 await query("UPDATE credit_snapshots SET grant_micro_usd=98000000,valid_until=now()-interval '1 second' WHERE id='fixture'");await releaseBudget(await reserveBudget(task.id,'marketing-manager',500000));
 await query("UPDATE credit_snapshots SET valid_until=now()+interval '1 day' WHERE id='fixture'");
});
test('AI-limiet eigenaar 30 nov: gewoon werk loopt door, de noodrem (USD 5 per uur) en de maandlimiet (USD 200) houden tegen',async()=>{
 const task=await createAssignment({companyId:'gevelzorg',departmentId:'marketing',title:'Limietfixture',brief:'Test zonder providerverzoek',requestId:randomUUID()},'test-owner');
 const usage=(id:string,micro:number,age:string)=>query("INSERT INTO usage_records(id,company_id,department_id,task_id,agent_id,model,cost_micro_usd,source,created_at) VALUES($1,'gevelzorg','marketing',$2,'marketing-manager','gpt-6-luna',$3,'Testfixture',now()-$4::interval)",[id,task.id,micro,age]);
 await usage('lim-a',4_000_000,'10 minutes');
 await releaseBudget(await reserveBudget(task.id,'marketing-manager',500_000));
 // Masterprompt punt 1: één nieuwe call vult de noodrem niet op haar bovengrens; alleen echt verbruik (een herhalende ronde) doet dat.
 await releaseBudget(await reserveBudget(task.id,'marketing-manager',1_500_000));
 await usage('lim-c',1_500_000,'5 minutes');
 await assert.rejects(reserveBudget(task.id,'marketing-manager',100),/Noodrem/);
 await query("DELETE FROM usage_records WHERE id='lim-c'");
 await query("UPDATE usage_records SET created_at=now()-interval '2 hours' WHERE id='lim-a'");
 await releaseBudget(await reserveBudget(task.id,'marketing-manager',1_500_000));
 try{await usage('lim-b',195_800_000,'2 hours');
 const {aiSpend}=await import('../src/lib/budget');const spend=await aiSpend();
 assert.ok(spend.warning&&!spend.reached,'boven USD 150: melding, nog geen stop');
 await assert.rejects(reserveBudget(task.id,'marketing-manager',500_000),/maandlimiet/);
 }finally{await query("DELETE FROM usage_records WHERE id IN ('lim-a','lim-b','lim-c')");}
});
test('providerbronnen, domein-deduplicatie en bezwaarregistratie zijn controleerbaar',async()=>{
 const task=await createAssignment({companyId:'gevelzorg',departmentId:'b2b',title:'CRM-fixture',brief:'Test geen echte bedrijven',requestId:randomUUID()},'test-owner');
 const citations=providerSources({output:[{content:[{annotations:[{type:'url_citation',url:'https://fixture.example/over-ons',title:'Fixture bron'}]}]}]});assert.equal(citations.length,1);
 await query('INSERT INTO source_records(id,task_id,url,title,evidence) VALUES($1,$2,$3,$4,$5)',[randomUUID(),task.id,citations[0].url,citations[0].title,'Testfixture']);
 const prospect={name:'Uitsluitend testfixture',website:'https://www.fixture.example',regions:['Oost-Vlaanderen'],categories:['Algemene aannemers'],partnerType:'subcontract_partner' as const,services:['gevelherstel'],reason:'Testfixture',sources:[citations[0].url],priority:4};
 assert.equal(await registerProspects(task.id,'b2b-prospector',{prospects:[prospect]}),1);
 await registerProspects(task.id,'b2b-prospector',{prospects:[prospect]});
 assert.equal(await registerProspects(task.id,'b2b-prospector',{prospects:[{...prospect,website:'https://not-consulted.example'}]}),0);
 assert.equal((await query('SELECT id FROM leads')).length,1);
 assert.equal(canonicalDomain('https://www.fixture.example/contact'),'fixture.example');assert.equal(canonicalDomain('http://127.0.0.1'),null);
 const lead=await one<{id:string}>('SELECT id FROM leads');assert.ok(lead);
 await addLeadEvent(lead.id,{kind:'objection',body:'Niet meer contacteren — testfixture'},'test-owner');
 assert.equal((await query('SELECT address FROM suppression'))[0].address,'fixture.example');
 const snapshot=await commercialSnapshot();assert.equal(snapshot.externalMetrics.adSpendEur,null);assert.equal(snapshot.metrics?.won,0);assert.equal(snapshot.finance?.stopped,true);
});
test('volledige twee teams leveren ieder een echte verwerkingsstap in een geïsoleerde SDK-fixture',async()=>{
 const operation=await fixtureOperation();let calls=0;
 const fullFixture:AgentExecutor=async(task,person,prompt,schema)=>{
  calls++;
  if(prompt.startsWith('Hoofdopdracht:')){
   const roster=await query<{id:string;title:string}>("SELECT id,title FROM employees WHERE department_id=$1 AND role='specialist'",[task.department_id]);
   return schema.parse({summary:'Volledig geïsoleerd testteam',assignments:roster.map(p=>({agentId:p.id,title:p.title+' — test',brief:'Uitsluitend testfixture, geen extern onderzoek.'}))}) as never;
  }
  if(prompt.startsWith('Extraheer'))return schema.parse({prospects:[]}) as never;
  if(prompt.startsWith('Beoordeel uitsluitend'))return schema.parse({leads:[]}) as never;
  if(prompt.startsWith('Bereid maximaal'))return schema.parse({drafts:[]}) as never;
  return schema.parse(report) as never;
 };
 for(let i=0;i<130;i++){
  // Explicit provider fixtures only in this disposable DB. No network/model call is made.
  await query(`INSERT INTO research_runs(task_id,status,model,body) SELECT id,'completed','fixture','Geïsoleerde testbron zonder bedrijven' FROM assignments
   WHERE operation_id=$1 AND agent_id IN ('marketing-market-research','marketing-seo','b2b-market-explorer','b2b-company-research','b2b-prospector') ON CONFLICT DO NOTHING`,[operation.id]);
  const result=await processStage(operation.id,0,fullFixture);if(result.status==='done')break;
 }
 assert.equal((await getTask(operation.id)).status,'completed');
 const count=await one<{n:number}>("SELECT count(*)::int n FROM assignments WHERE operation_id=$1 AND work_kind='commercial_specialist' AND status='completed'",[operation.id]);assert.equal(count?.n,19);
 const used=await query<{agent_id:string}>('SELECT DISTINCT agent_id FROM artifacts WHERE task_id IN(SELECT id FROM assignments WHERE operation_id=$1)',[operation.id]);assert.equal(used.length,23);
 const previous=calls;await processStage(operation.id,0,fullFixture);assert.equal(calls,previous);
});
test('oudere opdrachten en resultaten blijven vindbaar voorbij de overzichtslimiet en in de volledige export',async()=>{
 const old=await createAssignment({companyId:'gevelzorg',departmentId:'marketing',title:'Uniek archiefbewijs',brief:'Uitsluitend oude testfixture',requestId:randomUUID()},'test-owner');
 await query("UPDATE assignments SET created_at='2000-01-01' WHERE id=$1",[old.id]);
 await query("INSERT INTO artifacts(id,company_id,task_id,agent_id,title,body,kind,created_at) VALUES($1,'gevelzorg',$2,'marketing-seo','Uniek oud resultaat','Testfixture','final','2000-01-01')",[randomUUID(),old.id]);
 const newer=await createAssignment({companyId:'gevelzorg',departmentId:'marketing',title:'Nieuwe archieffixtures',brief:'Uitsluitend wegwerptestgegevens',requestId:randomUUID()},'test-owner');
 await query("INSERT INTO artifacts(id,company_id,task_id,agent_id,title,body,kind) SELECT $1||n,'gevelzorg',$2,'marketing-seo','Nieuw fixture-resultaat','Testfixture','fixture-'||n FROM generate_series(1,101) n",[randomUUID(),newer.id]);
 await query("INSERT INTO assignments(id,company_id,department_id,manager_id,created_by,title,brief,status,run_limit_micro_usd) SELECT $1||n,'gevelzorg','marketing','marketing-manager','test-owner','Nieuw fixture-item','Testfixture','queued',1000000 FROM generate_series(1,501) n",[randomUUID()]);
 const user={id:'test-owner',name:'Test',email:'owner@example.test',role:'owner'};
 const ordinary=await snapshot(user);assert.equal(ordinary.tasks.some(t=>t.id===old.id),false);assert.equal(ordinary.artifacts.some(a=>a.task_id===old.id),false);
 const scoped=await snapshot(user,old.id);assert.equal(scoped.tasks.some(t=>t.id===old.id),true);assert.equal(scoped.artifacts.some(a=>a.task_id===old.id),true);
 assert.equal((await listArchive('tasks',new URL('https://fixture.example/?q=Uniek%20archiefbewijs'))).total,1);
 assert.equal((await listArchive('results',new URL('https://fixture.example/?q=Uniek%20oud%20resultaat'))).total,1);
 const full=await fullOperationalExport(ordinary);assert.ok(full.tasks.length>500);assert.equal(full.artifacts.some((a:any)=>a.task_id===old.id),true);assert.equal('account' in full.archive,false);assert.equal('pin_sessions' in full.archive,false);
});
test('een begroeting krijgt één gesprekantwoord zonder onderzoek of nieuwe teamopdracht',async()=>{
 const task=await createAssignment({companyId:'gevelzorg',departmentId:'marketing',title:'Begroeting fixture',brief:'Goedemorgen',requestId:randomUUID()},'test-owner');
 await query("UPDATE assignments SET phase='conversation',work_kind='conversation',agent_id='director' WHERE id=$1",[task.id]);
 const beforeCount=(await query('SELECT id FROM assignments')).length;let calls=0;
 const chatFixture:AgentExecutor=async(_task,_person,_prompt,schema)=>{calls++;return schema.parse({reply:'Geïsoleerd testantwoord',intent:'chat',department:'marketing',title:'',brief:''}) as never;};
 assert.equal((await processStage(task.id,0,chatFixture)).status,'done');assert.equal(calls,1);
 assert.equal((await query('SELECT id FROM assignments')).length,beforeCount);
 assert.equal((await getTask(task.id)).status,'completed');
 assert.equal((await query("SELECT id FROM messages WHERE task_id=$1 AND role='assistant'",[task.id])).length,1);
});
test('dagelijkse rondes hergebruiken een marketingplan wanneer de gecontroleerde invoer gelijk blijft',async()=>{
 const daily=await activateCommercial('test-owner','fixture-daily-reuse');
 await query("INSERT INTO task_checkpoints(task_id,phase,output) VALUES($1,'company_source',$2::jsonb) ON CONFLICT DO NOTHING",[daily.id,JSON.stringify({available:false,notice:'Geïsoleerde testfixture'})]);
 for(let i=0;i<3;i++)await processStage(daily.id,0,fixture);
 const departments=await query<{department_id:string}>('SELECT department_id FROM assignments WHERE parent_id=$1',[daily.id]);
 assert.deepEqual(departments.map(d=>d.department_id),['b2b']);
 assert.equal((await query("SELECT id FROM activities WHERE task_id=$1 AND kind='marketing_inputs_unchanged'",[daily.id])).length,1);
 await controlAssignment(daily.id,'cancel','test-owner');
});
test('afrekening wordt geboekt; de grant begrenst reserveringen niet meer',async()=>{
 await query("UPDATE credit_snapshots SET grant_micro_usd=1000,valid_until=now()+interval '1 day' WHERE id='fixture'");
 const task=await createAssignment({companyId:'gevelzorg',departmentId:'marketing',title:'Afrekenfixture',brief:'Wegwerpcontrole van de grantgrens',requestId:randomUUID()},'test-owner');
 const reservation=await reserveBudget(task.id,'marketing-manager',500);
 await settleBudget(reservation,{taskId:task.id,agentId:'marketing-manager',model:'gpt-6-luna',inputTokens:1000,outputTokens:100,responseId:'fixture-'+randomUUID()});
 await releaseBudget(await reserveBudget(task.id,'marketing-manager',1_000_000));
 const remaining=await reserveBudget(task.id,'marketing-manager',825);await releaseBudget(remaining);
 await query("UPDATE credit_snapshots SET grant_micro_usd=98000000 WHERE id='fixture'");
});
