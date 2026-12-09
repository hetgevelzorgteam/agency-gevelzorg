import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {query,one,closeDatabase} from '../src/lib/db';
import {ensureCommunications,connectMailbox,ingestMail,drainOutbox,type Mailbox} from '../src/lib/communications';
import {punchsiteOrder,promisesTooMuch,ORDER_INTAKE,ORDER_BUILDER} from '../src/lib/punchsite-orders';
import {ensureVenturesCompany} from '../src/lib/ventures-company';
import {processStage,type AgentExecutor} from '../src/lib/agent-engine';
import {officePolicy} from '../src/lib/office-controls';
import type {MailTransport,MailSend,InboundMail} from '../src/lib/mail-transport';

// Isolated fixtures only: fake mail server and fake AI. No provider is called, nothing real is sent.
const sent:MailSend[]=[];
const transport:MailTransport={verify:async()=>{},scan:async()=>({uidValidity:'1',lastUid:0,messages:[]}),send:async(_c,input)=>{sent.push(input);return {id:'<f-'+input.id+'@punchsite.be>',response:'fixture'};}};
const mail=(subject:string,body:string):InboundMail=>({externalId:'1:'+randomUUID(),sender:'bestellingen@punchsite.be',subject,body,messageId:'<o-'+randomUUID()+'@punchsite.be>',inReplyTo:'',receivedAt:new Date().toISOString(),automatic:false,uid:1,recipients:['bestellingen@punchsite.be'],replyTo:'klant@fixture-bakkerij.example'});
const box=async()=>(await one<Mailbox>("SELECT * FROM agency_mailboxes WHERE id='mail-punchsite-orders'"))!;
const tasks=()=>query<{id:string;brief:string}>("SELECT id,brief FROM assignments WHERE work_kind='ventures_order'");

before(async()=>{
 process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),'agency-punchsite-')),'postgres');
 delete process.env.DATABASE_URL;delete process.env.VERCEL;delete process.env.OPENAI_API_KEY;
 process.env.AGENCY_COMMUNICATION_KEY=Buffer.alloc(32,4).toString('base64');
 await ensureCommunications();await ensureVenturesCompany('test-owner');await ensureCommunications();
 await query("UPDATE settings SET value=$1::jsonb WHERE key='office_policy'",[JSON.stringify({...await officePolicy(),enabled:true,infrastructureApproved:true,dailyAiLimitMicroUsd:4000000})]);
 await query("INSERT INTO credit_snapshots(id,organization_id,project_id,grant_micro_usd,valid_until,checked_at,source) VALUES('punchsite-fixture','fixture','fixture',98000000,'2099-01-01',now(),'test')");
 await connectMailbox('mail-punchsite-orders','Isolated-Test-Password','test-owner',transport,{login:'eigenaar@punchsite.be'});
});
after(closeDatabase);

test('alleen de bestelmail van de eigen website telt',()=>{
 const own=['punchsite.be'],m=mail('Bestelling PS1A2B3C4D (factuur sturen): Basic','x');
 assert.deepEqual(punchsiteOrder(m,own),{reference:'PS1A2B3C4D',customer:'klant@fixture-bakkerij.example',paid:false});
 assert.equal(punchsiteOrder({...m,sender:'vreemd@elders.example'},own),null);
 assert.equal(punchsiteOrder({...m,subject:'Re: '+m.subject},own),null);
 assert.equal(promisesTooMuch('Uw site is binnen 5 dagen online.'),true);
});

test('onbetaald wacht; na betaling precies één opdracht, opbouwdossier en een concept dat niet vertrekt',async()=>{
 await ingestMail(await box(),mail('Bestelling PS1A2B3C4D (wacht op betaling): Basic','zaak_omschrijving: Bakkerij in Gent'));
 assert.equal((await tasks()).length,0);
 const paid=mail('Betaalde bestelling PS1A2B3C4D: Basic (€211,75)','Betaald');
 const caseId=await ingestMail(await box(),paid);await ingestMail(await box(),paid);
 await ingestMail(await box(),mail('Betaalde bestelling PS1A2B3C4D: Basic (€211,75)','Betaald nogmaals'));
 const rows=await tasks();assert.equal(rows.length,1);assert.match(rows[0].brief,/Bakkerij in Gent/);
 const people:string[]=[];
 const fake:AgentExecutor=async(_t,person,_p,schema)=>{people.push(person.id);return schema.parse(person.id===ORDER_INTAKE
  ?{packageName:'Basic',goal:'meer klanten',wanted:['Start'],missing:['foto\'s'],risks:[],replyBody:'Bedankt. Uw site kost € 175 en is morgen klaar.'}
  :{pages:[{name:'Start',purpose:'welkom',heading:'Vers brood',text:'[nog aan te leveren]'}],style:'warm',steps:['teksten'],openPoints:[]}) as never;};
 assert.equal((await processStage(rows[0].id,0,fake)).status,'done');
 assert.deepEqual(people,[ORDER_INTAKE,ORDER_BUILDER]);
 const draft=(await one<{status:string;recipient:string;body:string}>('SELECT status,recipient,body FROM communication_outbox WHERE case_id=$1',[caseId]))!;
 assert.equal(draft.status,'draft');assert.equal(draft.recipient,'klant@fixture-bakkerij.example');assert.ok(!draft.body.includes('€'));
 assert.match((await one<{classification_reason:string}>('SELECT classification_reason FROM communication_cases WHERE id=$1',[caseId]))!.classification_reason,/Vers brood/);
 await drainOutbox(transport);assert.equal(sent.length,0);
});
