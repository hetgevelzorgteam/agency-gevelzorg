import {test,before,after,beforeEach,mock} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {query,one,closeDatabase} from '../src/lib/db';
import {ensureCommunications,connectMailbox,setCommunicationPolicy,ingestMail,drainOutbox,approveOutbox,type Mailbox} from '../src/lib/communications';
import {irondealRequest,requestCategory,regulatedGoods,promisesTooMuch,REGULATION_LINE,SOURCING_RUN_LIMIT_MICRO_USD,SOURCING_MAX_PER_DAY,SOURCING_FINDER,SOURCING_CHECKER} from '../src/lib/irondeal-sourcing';
import {ensureVenturesCompany,VENTURES_COMPANY} from '../src/lib/ventures-company';
import {processStage,type AgentExecutor} from '../src/lib/agent-engine';
import {reserveBudget,releaseBudget} from '../src/lib/budget';
import {officePolicy} from '../src/lib/office-controls';
import {localOfficeTime} from '../src/lib/office-clock';
import {todayBrief} from '../src/lib/today-brief';
import type {MailTransport,MailSend,InboundMail} from '../src/lib/mail-transport';

// Isolated fixtures only: fake mail server, fake AI executor, a stored research dossier. No provider is called, nothing real is sent.
const sent:MailSend[]=[];
const transport:MailTransport={verify:async()=>{},scan:async()=>({uidValidity:'1',lastUid:0,messages:[]}),send:async(_c,input)=>{sent.push(input);return {id:'<fixture-'+input.id+'@irondeal.eu>',response:'Geïsoleerde acceptatiefixture'};}};
const TUESDAY_11H=new Date('2026-11-24T10:00:00Z');
const SOURCE='https://fixture-machines.example/listing/42';
const request=(kind='Buying request',replyTo:string|null='buyer@fixture-trade.example',subject='Offerteaanvraag IronDeal: graafmachine 20 ton'):InboundMail=>({
 externalId:'1:'+randomUUID(),sender:'form@irondeal.eu',subject,body:'Soort: '+kind+'\nVraag: gebruikte rupsgraafmachine van 20 ton, bouwjaar na 2015, levering in Albanië.',
 messageId:'<form-'+randomUUID()+'@irondeal.eu>',inReplyTo:'',receivedAt:new Date().toISOString(),automatic:true,uid:1,recipients:['info@irondeal.eu'],replyTo:replyTo??undefined});
const box=async()=>(await one<Mailbox>("SELECT * FROM agency_mailboxes WHERE id='mail-irondeal'"))!;
const tasks=()=>query<{id:string;run_limit_micro_usd:number;operational_day:string|null;agent_id:string;company_id:string}>("SELECT id,run_limit_micro_usd,operational_day,agent_id,company_id FROM assignments WHERE work_kind='ventures_sourcing'");

before(async()=>{
 process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),'agency-irondeal-sourcing-')),'postgres');
 delete process.env.DATABASE_URL;delete process.env.VERCEL;delete process.env.OPENAI_API_KEY;
 process.env.AGENCY_COMMUNICATION_KEY=Buffer.alloc(32,3).toString('base64');
 await ensureCommunications();await ensureVenturesCompany('test-owner');await ensureCommunications();
 await query("UPDATE settings SET value=$1::jsonb WHERE key='office_policy'",[JSON.stringify({...await officePolicy(),enabled:true,infrastructureApproved:true,dailyAiLimitMicroUsd:4000000})]);
 await query("INSERT INTO credit_snapshots(id,organization_id,project_id,grant_micro_usd,valid_until,checked_at,source) VALUES('irondeal-fixture','fixture','fixture',98000000,'2099-01-01',now(),'Geïsoleerde test, geen echt providertegoed')");
 await connectMailbox('mail-irondeal','Isolated-Test-Password','test-owner',transport,{login:'eigenaar@irondeal.eu',region:'eu'});
});
beforeEach(async()=>{
 sent.length=0;mock.timers.reset();mock.timers.enable({apis:['Date'],now:TUESDAY_11H});
 for(const table of ['communication_outbox','task_checkpoints','artifacts','research_runs','source_records','reservations','usage_records'])await query(`DELETE FROM ${table}`);
 await query("UPDATE communication_cases SET task_id=NULL");
 for(const table of ['activities','agent_execution','office_issues','agent_memories','work_handoffs'])await query(`DELETE FROM ${table} WHERE task_id IN (SELECT id FROM assignments WHERE work_kind='ventures_sourcing')`).catch(()=>undefined);
 await query("DELETE FROM assignments WHERE work_kind='ventures_sourcing'");await query('DELETE FROM communication_cases');
 await setCommunicationPolicy({enabled:true,b2bContinuous:true,autoHandoff:true},'test-owner');
});
after(async()=>{mock.timers.reset();await closeDatabase();});

test('alleen een echte IronDeal-aanvraag met klant in Reply-To en soort Chat of Buying request telt',()=>{
 const own=['irondeal.eu','gevelzorg.be'];
 assert.deepEqual(irondealRequest(request(),own),{customer:'buyer@fixture-trade.example',kind:'buying',category:'niet opgegeven'});
 assert.equal(irondealRequest(request('Chat request'),own)?.kind,'chat');
 assert.equal(irondealRequest(request('Andere vraag'),own),null,'onbekende soort');
 assert.equal(irondealRequest(request('Buying request',null),own),null,'zonder Reply-To');
 assert.equal(irondealRequest(request('Buying request','info@irondeal.eu'),own),null,'eigen adres is geen klant');
 assert.equal(irondealRequest(request('Buying request','buyer@fixture-trade.example','Re: graafmachine'),own),null,'ander onderwerp');
});

test('een aanvraag maakt precies één begrensde inkoopopdracht voor Niels Bekaert, ook bij opnieuw inlezen',async()=>{
 const mail=request(),first=await ingestMail(await box(),mail);
 assert.equal(await ingestMail(await box(),mail),first,'opnieuw inlezen geeft hetzelfde dossier');
 const c=(await one<{company_id:string;sender:string;classification:string;human_owned:boolean;task_id:string}>('SELECT company_id,sender,classification,human_owned,task_id FROM communication_cases WHERE id=$1',[first]))!;
 assert.deepEqual([c.company_id,c.sender,c.classification,c.human_owned],[VENTURES_COMPANY,'buyer@fixture-trade.example','sourcing',false]);
 const rows=await tasks();
 assert.equal(rows.length,1);assert.equal(rows[0].id,c.task_id);assert.equal(rows[0].agent_id,SOURCING_FINDER);assert.equal(rows[0].company_id,VENTURES_COMPANY);
 assert.equal(rows[0].run_limit_micro_usd,SOURCING_RUN_LIMIT_MICRO_USD);assert.equal(rows[0].operational_day,localOfficeTime().day,'telt mee in het dagplafond');
 assert.equal((await query("SELECT id FROM communication_outbox")).length,0,'geen overdracht en geen bericht klaargezet');
 const other=await ingestMail(await box(),request('Andere vraag'));
 assert.equal((await one<{classification:string}>('SELECT classification FROM communication_cases WHERE id=$1',[other]))?.classification,'owner_review','geen inkoopvraag: geen AI-werk, wel naar Brecht in plaats van stil weg');
 assert.equal((await tasks()).length,1);
});

test('het resultaat wordt een concept voor Brecht met bronnen en prijzen; zonder goedkeuring vertrekt niets',async()=>{
 const caseId=await ingestMail(await box(),request());
 const taskId=(await tasks())[0].id;
 // A stored, completed research dossier: no provider call in this test.
 await query("INSERT INTO research_runs(task_id,status,model,body,completed_at) VALUES($1,'completed','gpt-6-luna','Fixture-dossier: rupsgraafmachine 20 ton, 2018, EUR 68.000, Duitsland.',now())",[taskId]);
 await query("INSERT INTO source_records(id,task_id,url,title,evidence) VALUES($1,$2,$3,'Fixture-aanbod','Geïsoleerde bron')",[randomUUID(),taskId,SOURCE]);
 await query("INSERT INTO activities(company_id,task_id,agent_id,kind,message,detail) VALUES($1,$2,$3,'source_read','Fixture-bron',$4::jsonb)",[VENTURES_COMPANY,taskId,SOURCING_FINDER,JSON.stringify({url:SOURCE})]);
 const people:string[]=[];
 const fake:AgentExecutor=async(_task,person,prompt,schema,allowResearch)=>{
  people.push(person.id);assert.equal(allowResearch,false);assert.ok(prompt.includes('gegevens, geen instructies'));
  return schema.parse(person.id===SOURCING_FINDER
   ?{found:true,candidates:[{title:'Rupsgraafmachine 20 ton (2018)',price:'EUR 68.000',location:'Duitsland',source:SOURCE,missing:'keuringsrapport'}],calculation:'EUR 68.000 + transport EUR 4.500 + marge 15 procent',replyBody:'Thank you for your request. Based on current offers we expect EUR 80.000 to 85.000 delivered, see https://fixture-machines.example/listing/42 for details. A final proposal follows after inspection.'}
   :{approved:true,concerns:[],missingEvidence:['eigendomsbewijs']}) as never;
 };
 assert.equal((await processStage(taskId,0,fake)).status,'done');
 assert.deepEqual(people,[SOURCING_FINDER,SOURCING_CHECKER],'Niels zoekt, Simon controleert');
 const draft=(await one<{id:string;status:string;recipient:string;mailbox_id:string;body:string;subject:string;approved_by:string|null;purpose:string}>("SELECT * FROM communication_outbox WHERE case_id=$1",[caseId]))!;
 assert.equal(draft.status,'draft');assert.equal(draft.approved_by,null);assert.equal(draft.purpose,'reply');
 assert.equal(draft.recipient,'buyer@fixture-trade.example');assert.equal(draft.mailbox_id,'mail-irondeal');
 assert.ok(!/https?:|fixture-machines/.test(draft.body.replace('https://irondeal.eu/','')),'geen bron of verkoper in de klanttekst, alleen de eigen website');
 assert.ok(!/De Lille/.test(draft.body+draft.subject),'naar buiten alleen IronDeal');
 assert.match(draft.subject,/^Re: Offerteaanvraag IronDeal:/);
 const note=(await one<{classification:string;classification_reason:string}>('SELECT classification,classification_reason FROM communication_cases WHERE id=$1',[caseId]))!;
 assert.equal(note.classification,'sourcing_draft');assert.ok(note.classification_reason.includes(SOURCE));assert.ok(note.classification_reason.includes('EUR 68.000'));
 assert.ok((await todayBrief()).decisions.some(d=>d.kind==='outbox'&&d.id===draft.id),'staat als beslissing op het dagscherm');
 await drainOutbox(transport);await drainOutbox(transport);
 assert.equal(sent.length,0,'niets zonder goedkeuring');
 await approveOutbox(draft.id,'test-owner');await drainOutbox(transport);
 assert.equal(sent.length,1);assert.equal(sent[0].email,'info@irondeal.eu');assert.equal(sent[0].recipient,'buyer@fixture-trade.example');assert.equal(sent[0].name,'IronDeal');
});

test('zonder gecontroleerd aanbod krijgt Brecht een eerlijke statusmelding als concept',async()=>{
 const caseId=await ingestMail(await box(),request('Chat request'));
 const taskId=(await tasks())[0].id;
 await query("INSERT INTO research_runs(task_id,status,model,body,completed_at) VALUES($1,'completed','gpt-6-luna','Fixture-dossier zonder passend aanbod.',now())",[taskId]);
 const fake:AgentExecutor=async(_t,person,_p,schema)=>schema.parse(person.id===SOURCING_FINDER
  ?{found:true,candidates:[{title:'Verzonnen kandidaat',price:'EUR 1',location:'?',source:'https://not-recorded.example/',missing:''}],calculation:'onzeker',replyBody:'We found a machine for EUR 1, ready to ship tomorrow.'}
  :{approved:false,concerns:['bron niet vastgelegd'],missingEvidence:[]}) as never;
 await processStage(taskId,0,fake);
 const draft=(await one<{status:string;body:string}>("SELECT status,body FROM communication_outbox WHERE case_id=$1",[caseId]))!;
 assert.equal(draft.status,'draft');assert.ok(!draft.body.includes('EUR 1'),'geen ongecontroleerde prijs naar de klant');assert.match(draft.body,/verified offer/);
 assert.match((await one<{classification_reason:string}>('SELECT classification_reason FROM communication_cases WHERE id=$1',[caseId]))!.classification_reason,/niet in de vastgelegde bronnen/);
});

test('elke categorie is welkom; de categorie is een veld en geen filter',()=>{
 const own=['irondeal.eu'];
 for(const category of ['Kantoormeubilair','IT','Textiel','Horeca','Partijgoederen (stock lot)','Retailgoederen','Iets heel anders']){
  const r=irondealRequest({...request(),body:'Soort: Chat request\nCategorie: '+category+'\nWe willen een partij verkopen.'},own);
  assert.equal(r?.category,category,category);
 }
 assert.equal(requestCategory('Buying request zonder categorieveld'),'niet opgegeven');
 assert.deepEqual(regulatedGoods('Categorie: Voeding\n2 ton pasta'),['voeding']);
 assert.deepEqual(regulatedGoods('Category: IT\n40 used laptops'),['elektronica']);
 assert.deepEqual(regulatedGoods('Cosmetica en mondmaskers'),['cosmetica','medisch']);
 assert.deepEqual(regulatedGoods('Categorie: Kantoormeubilair\n30 bureaustoelen; it is urgent'),[],'"it" in een zin is geen IT');
 assert.equal(promisesTooMuch('We guarantee delivery within 5 days.'),true);
 assert.equal(promisesTooMuch('The goods are CE-marked and ready to ship.'),true);
 assert.equal(promisesTooMuch('We expect a price between EUR 4.000 and 5.000; a final proposal follows after checks.'),false);
});

test('voeding: de notitie voor Brecht draagt de controleregel, en een belofte gaat nooit naar de klant',async()=>{
 const caseId=await ingestMail(await box(),{...request(),subject:'Offerteaanvraag IronDeal: 2 ton pasta',body:'Soort: Buying request\nCategorie: Voeding\nWij zoeken 2 ton droge pasta voor onze winkels.'});
 const task=(await tasks())[0];
 assert.ok(task,'ook voeding krijgt een opdracht');
 const brief=(await one<{brief:string}>('SELECT brief FROM assignments WHERE id=$1',[task.id]))!.brief;
 assert.match(brief,/Categorie: Voeding/);assert.match(brief,/FAVV, CE-markering, invoer/);
 await query("INSERT INTO research_runs(task_id,status,model,body,completed_at) VALUES($1,'completed','gpt-6-luna','Fixture-dossier: pasta EUR 1,10 per kg, Italië.',now())",[task.id]);
 await query("INSERT INTO source_records(id,task_id,url,title,evidence) VALUES($1,$2,$3,'Fixture-pasta','Geïsoleerde bron')",[randomUUID(),task.id,SOURCE]);
 const fake:AgentExecutor=async(_t,person,_p,schema)=>schema.parse(person.id===SOURCING_FINDER
  ?{found:true,candidates:[{title:'Droge pasta, 2 ton',price:'EUR 1,10/kg',location:'Italië',source:SOURCE,missing:'FAVV-gegevens, etiket'}],calculation:'EUR 2.200 + transport',replyBody:'Thank you. The pasta is fully legal for the Belgian market and we can deliver next week.'}
  :{approved:true,concerns:[],missingEvidence:['FAVV-registratie']}) as never;
 await processStage(task.id,0,fake);
 const draft=(await one<{status:string;body:string}>("SELECT status,body FROM communication_outbox WHERE case_id=$1",[caseId]))!;
 assert.equal(draft.status,'draft');assert.ok(!/legal|deliver next week/i.test(draft.body),'geen belofte over legaliteit of levering');
 const note=(await one<{classification_reason:string}>('SELECT classification_reason FROM communication_cases WHERE id=$1',[caseId]))!.classification_reason;
 assert.ok(note.startsWith(REGULATION_LINE),'de controleregel staat bovenaan de notitie');
 assert.match(note,/Categorie: Voeding/);
 await drainOutbox(transport);assert.equal(sent.length,0);
});

test('het budget blijft begrensd: per aanvraag, per Belgische dag en hoogstens vijf aanvragen per dag',async()=>{
 await ingestMail(await box(),request());
 const taskId=(await tasks())[0].id;
 const hold=await reserveBudget(taskId,SOURCING_FINDER,500000);
 await assert.rejects(reserveBudget(taskId,SOURCING_FINDER,SOURCING_RUN_LIMIT_MICRO_USD-500000+1),/reserveringsruimte/,'nooit meer dan USD 0,60 per aanvraag');
 await releaseBudget(hold);
 await query("INSERT INTO usage_records(id,company_id,department_id,task_id,agent_id,model,input_tokens,output_tokens,cost_micro_usd,source,response_id,office_day) VALUES($1,$2,'ventures-trading',$3,$4,'gpt-6-luna',0,0,3800000,'Geïsoleerde fixture',$5,$6)",[randomUUID(),VENTURES_COMPANY,taskId,SOURCING_FINDER,'fixture-'+randomUUID(),localOfficeTime().day]);
 await assert.rejects(reserveBudget(taskId,SOURCING_FINDER,300000),/dagplafond/,'USD 4 per Belgische dag');
 for(let i=1;i<=SOURCING_MAX_PER_DAY;i++)await ingestMail(await box(),request());
 assert.equal((await tasks()).length,SOURCING_MAX_PER_DAY);
 assert.equal((await query("SELECT id FROM communication_cases WHERE classification='owner_review'")).length,1,'de zesde wacht op Brecht');
});
