import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createHmac,randomUUID} from 'node:crypto';
import {query,one,closeDatabase} from '../src/lib/db';
import {ensureCommunications,communicationSnapshot,setCommunicationPolicy,connectMailbox,saveOwnerIntake,updateOwnerIntake,ingestMail,saveCaseTriage,drainOutbox,createOutreachDraft,approveOutbox,routeWhatsAppCase,replyDraftInput,saveReplyDraft,queueFollowUpDrafts,saveFollowUpDraft,type Mailbox,type CommunicationCase} from '../src/lib/communications';
import {sealCommunicationSecret,openCommunicationSecret,isOptOut,verifyWhatsAppSignature} from '../src/lib/communication-security';
import {receiveWhatsApp,sendWhatsApp,verifyWhatsAppChallenge} from '../src/lib/whatsapp';
import {checkAgencyFolders,jouwWebMail} from '../src/lib/mail-transport';
import type {MailTransport,MailSend,InboundMail} from '../src/lib/mail-transport';
import {continuousSlots,localOfficeTime} from '../src/lib/office-clock';
import {officeTaskGate,officePolicy} from '../src/lib/office-controls';
import {officeTick} from '../src/lib/office-operations';
import {createAssignment,getTask} from '../src/lib/store';
import {reserveBudget,releaseBudget} from '../src/lib/budget';
import {processStage,type AgentExecutor} from '../src/lib/agent-engine';
const sent:MailSend[]=[];
const transport:MailTransport={verify:async()=>{},scan:async()=>({uidValidity:'1',lastUid:0,messages:[]}),send:async(_credentials,input)=>{sent.push(input);return {id:'<fixture-'+input.id+'@gevelzorg.be>',response:'Geïsoleerde acceptatiefixture'};}};
before(async()=>{
 process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),'agency-communications-008-')),'postgres');
 delete process.env.DATABASE_URL;delete process.env.VERCEL;delete process.env.OPENAI_API_KEY;
 process.env.AGENCY_COMMUNICATION_KEY=Buffer.alloc(32,7).toString('base64');
 process.env.WHATSAPP_APP_SECRET='isolated-app-secret';process.env.WHATSAPP_PHONE_NUMBER_ID='123456';
 process.env.WHATSAPP_VERIFY_TOKEN='isolated-verify-token';
 await ensureCommunications();
 await query("UPDATE settings SET value=$1::jsonb WHERE key='office_policy'",[JSON.stringify({...await officePolicy(),enabled:true,infrastructureApproved:true})]);
 await query("INSERT INTO credit_snapshots(id,organization_id,project_id,grant_micro_usd,valid_until,checked_at,source) VALUES('comm-fixture','fixture','fixture',98000000,'2099-01-01',now(),'Geïsoleerde test, geen echt providertegoed')");
 for(const id of ['mail-victor','mail-marie','mail-simon','mail-info'])await connectMailbox(id,'Isolated-Test-Password', 'test-owner',transport,id==='mail-info'?'maplezer':undefined);
});
beforeEach(async()=>{
 sent.length=0;
 await query('DELETE FROM communication_outbox');await query('DELETE FROM communication_cases');await query('DELETE FROM suppression');
 await setCommunicationPolicy({enabled:true,b2bContinuous:true,autoHandoff:false},'test-owner');
});
after(closeDatabase);
async function box(id='mail-victor'){return (await one<Mailbox>('SELECT * FROM agency_mailboxes WHERE id=$1',[id]))!;}
async function incoming(text:string,from='contact@fixture.example',id=randomUUID(),mailbox='mail-victor'){
 const mail:InboundMail={externalId:'1:'+id,sender:from,subject:'Geïsoleerd antwoord',body:text,messageId:'<incoming-'+id+'@fixture.example>',inReplyTo:'',receivedAt:new Date().toISOString(),automatic:false,uid:1};
 return ingestMail(await box(mailbox),mail);
}
async function interested(id:string){
 const c=(await one<CommunicationCase>('SELECT * FROM communication_cases WHERE id=$1',[id]))!;
 await saveCaseTriage(c.task_id!,{classification:'interested',reason:'De afzender vraagt een offerte.',evidence:'Graag een offerte'});
}
test('gedeelde login is gescheiden en kan via de transportadapter niet verzenden',async()=>{
 assert.doesNotThrow(()=>checkAgencyFolders([{path:'Agency De Lille',flags:new Set()}]));
 for(const paths of [[],['INBOX'],['Agency De Lille','INBOX']])assert.throws(()=>checkAgencyFolders(paths.map(path=>({path,flags:new Set()}))));
 await assert.rejects(connectMailbox('mail-info','fixture','test-owner',transport));
 await assert.rejects(jouwWebMail.send({email:'info@gevelzorg.be',password:'fixture'},{id:'fixture',email:'info@gevelzorg.be',name:'Test',recipient:'owner@example.test',subject:'Test',body:''}));
});
test('beide doelgroepen registreren eenmaal met status en audit, zonder verzending',async()=>{
 for(const dept of ['marketing','b2b'] as const){
  const ref=randomUUID();
  const input=[ref,'info@gevelzorg.be','Website-aanvraag',dept,'test-owner'] as const;
  const [id,duplicate]=await Promise.all([saveOwnerIntake(...input),saveOwnerIntake(...input)]);
  assert.equal(id,duplicate);
  await updateOwnerIntake(id,dept,'owner_working','owner_new','test-owner');
  await assert.rejects(updateOwnerIntake(id,dept,'owner_closed','owner_new','test-owner'));
  await updateOwnerIntake(id,dept,'owner_closed','owner_working','test-owner');
  const audit=await query("SELECT kind FROM activities WHERE detail->>'caseId'=$1 AND actor_id='test-owner'",[id]);
  assert.equal(audit.length,3);
  assert.equal((await one<CommunicationCase>('SELECT * FROM communication_cases WHERE id=$1',[id]))?.status,'owner_closed');
 }
 assert.equal((await query('SELECT * FROM communication_outbox')).length,0);
});
test('mailboxwachtwoorden zijn versleuteld en ontbreken in het postvakantwoord',async()=>{
 const sealed=sealCommunicationSecret({password:'isolated-plaintext'});
 assert.ok(!sealed.includes('isolated-plaintext'));
 assert.equal(openCommunicationSecret<{password:string}>(sealed).password,'isolated-plaintext');
 assert.throws(()=>openCommunicationSecret(sealed.slice(0,-5)+'AAAAA'));
 const snapshot=await communicationSnapshot();
 assert.equal(snapshot.mailboxes.length,4);
 assert.ok(!JSON.stringify(snapshot).includes('Isolated-Test-Password'));
 assert.ok(snapshot.mailboxes.every(m=>!Object.hasOwn(m,'credentials')));
});
test('binnenkomende mail is idempotent, privé blijft een lead en eigen geautomatiseerde mail meldt niemand af',async()=>{
 const id=randomUUID(),first=await incoming('Graag een offerte','contact@fixture.example',id);
 assert.equal(await incoming('Graag een offerte','contact@fixture.example',id),first);
 assert.equal((await query('SELECT * FROM communication_cases')).length,1);
 const c=(await one<CommunicationCase>('SELECT * FROM communication_cases WHERE id=$1',[first]))!;
 assert.ok(c.task_id);
 const privateId=await incoming('Ik wil mijn eigen woning reinigen','owner@fixture.example',randomUUID(),'mail-info');
 const privateCase=(await one<CommunicationCase>('SELECT * FROM communication_cases WHERE id=$1',[privateId]))!;
 assert.equal(privateCase.classification,'owner_intake');assert.equal(privateCase.status,'owner_route');assert.equal(privateCase.task_id,null);assert.equal(privateCase.human_owned,true);
 const ownId=await incoming('Geen verdere mails','info@gevelzorg.be');
 assert.equal((await one<CommunicationCase>('SELECT * FROM communication_cases WHERE id=$1',[ownId]))?.classification,'automatic');
 assert.equal((await query('SELECT * FROM suppression')).length,0);
});
test('afmeldingen worden alleen uit het nieuwe antwoord gehaald en blokkeren volgende contacten',async()=>{
 assert.equal(isOptOut('Graag een offerte\n\nOp maandag schreef Victor:\nU kunt zich afmelden.'),false);
 assert.equal(isOptOut('STOP'),true);
 const id=await incoming('Schrijf ons uit');
 assert.equal((await one<CommunicationCase>('SELECT * FROM communication_cases WHERE id=$1',[id]))?.classification,'opt_out');
 assert.equal((await query('SELECT * FROM suppression')).length,1);
 const again=await incoming('Nieuw bericht');
 assert.equal((await one<CommunicationCase>('SELECT * FROM communication_cases WHERE id=$1',[again]))?.classification,'suppressed');
});
test('concrete interesse gaat eerst naar info en krijgt daarna eenmaal een overnamemelding; de hele relatie stopt',async()=>{
 await setCommunicationPolicy({autoHandoff:true},'test-owner');
 const previous=await incoming('Eerdere vraag');
 const id=await incoming('Graag een offerte voor onze gevel.');
 await interested(id);
 assert.equal(sent.length,0);
 assert.equal((await drainOutbox(transport)).sent,1);
 assert.equal(sent[0].recipient,'info@gevelzorg.be');
 assert.ok(sent[0].body.includes('Graag een offerte'));
 assert.equal((await one<CommunicationCase>('SELECT * FROM communication_cases WHERE id=$1',[previous]))?.human_owned,true);
 await Promise.all([drainOutbox(transport),drainOutbox(transport)]);
 assert.equal(sent.length,2);assert.equal(sent[1].recipient,'contact@fixture.example');assert.ok(sent[1].body.includes('Brecht neemt uw dossier over'));
 const next=await incoming('Nog een detail voor Brecht');
 assert.equal((await one<CommunicationCase>('SELECT * FROM communication_cases WHERE id=$1',[next]))?.human_owned,true);
 assert.equal((await one<CommunicationCase>('SELECT * FROM communication_cases WHERE id=$1',[next]))?.task_id,null);
 await drainOutbox(transport);assert.equal(sent.length,2);
});
test('bij onzekere provideruitkomst volgt geen tweede verzending en geen klantmelding',async()=>{
 await setCommunicationPolicy({autoHandoff:true},'test-owner');
 const id=await incoming('Graag een offerte');await interested(id);
 let attempts=0;
 const ambiguous={...transport,send:async()=>{attempts++;throw Error('Geïsoleerde timeout na mogelijke acceptatie');}};
 await drainOutbox(ambiguous);await drainOutbox(ambiguous);
 assert.equal(attempts,1);
 assert.equal((await one<{status:string}>('SELECT status FROM communication_outbox'))?.status,'uncertain');
 assert.equal((await query("SELECT id FROM communication_outbox WHERE purpose='handoff_notice'")).length,0);
 assert.equal((await one<CommunicationCase>('SELECT * FROM communication_cases WHERE id=$1',[id]))?.human_owned,false);
});
test('de classificatie vereist letterlijk bewijs en de medewerker draait zonder tools',async()=>{
 const id=await incoming('Alleen een algemene vraag.');
 const c=(await one<CommunicationCase>('SELECT * FROM communication_cases WHERE id=$1',[id]))!;
 await saveCaseTriage(c.task_id!,{classification:'interested',reason:'Niet ondersteund',evidence:'Verzonnen offerte'});
 assert.equal((await one<CommunicationCase>('SELECT * FROM communication_cases WHERE id=$1',[id]))?.classification,'other');
 const second=await incoming('Graag een offerte');
 const taskId=(await one<CommunicationCase>('SELECT * FROM communication_cases WHERE id=$1',[second]))!.task_id!;
 const fake:AgentExecutor=async(_task,person,_prompt,schema,allowResearch)=>{
  assert.equal(person.id,'b2b-qualification');assert.equal(allowResearch,false);
  return schema.parse({classification:'interested',reason:'Letterlijk verzoek',evidence:'Graag een offerte'}) as never;
 };
 assert.equal((await processStage(taskId,0,fake)).status,'done');
 assert.equal((await getTask(taskId)).status,'completed');
 assert.equal((await one<CommunicationCase>('SELECT * FROM communication_cases WHERE id=$1',[second]))?.classification,'interested');
});
test('gewone antwoordconcepten gebruiken Maries eigen mailbox en worden niet automatisch goedgekeurd',async()=>{
 const id=await incoming('Welke informatie hebt u nodig?');
 const c=(await one<CommunicationCase>('SELECT * FROM communication_cases WHERE id=$1',[id]))!;
 await saveCaseTriage(c.task_id!,{classification:'question',reason:'Vraag om informatie',evidence:'Welke informatie'});
 const taskId='mail-reply-'+id;
 assert.ok((await replyDraftInput(taskId)).prompt.includes('Welke informatie'));
 await saveReplyDraft(taskId,{subject:'Re: Geïsoleerde vraag',body:'Kunt u uw gevelproject kort beschrijven?'});
 const draft=(await one<{mailbox_id:string;status:string;body:string}>('SELECT * FROM communication_outbox'))!;
 assert.equal(draft.mailbox_id,'mail-marie');assert.equal(draft.status,'draft');assert.ok(draft.body.includes('AI-assistent'));
 await drainOutbox(transport);assert.equal(sent.length,0);
});
test('individueel goedgekeurde introducties respecteren ook met twee werkers het dagplafond en bezwaren',async()=>{
 const policy=(await communicationSnapshot()).policy;
 await query("UPDATE settings SET value=$1::jsonb WHERE key='communication_policy'",[JSON.stringify({...policy,outreachDailyLimit:2})]);
 for(let i=0;i<4;i++){
  const id=randomUUID();
  await query("INSERT INTO leads(id,company_id,name,contact_email,qualified,verified_at,contact_basis,email_kind) VALUES($1,'gevelzorg',$2,$3,true,now(),'legal_entity_generic','generic_entity_verified_by_owner')",[id,'Geïsoleerde prospect '+i,'info'+i+'@fixture.example']);
  const draft=await createOutreachDraft({leadId:id,agentId:'b2b-sales-writer',subject:'Geïsoleerde introductie',body:'Dit is een geïsoleerde test. Antwoord om u af te melden.'},'test-owner');
  assert.equal(draft.status,'draft');await approveOutbox(draft.id,'test-owner');
 }
 await Promise.all([drainOutbox(transport),drainOutbox(transport)]);
 assert.equal(sent.length,2);
 assert.equal((await query("SELECT id FROM lead_events WHERE kind='sent'")).length,2);
 const remaining=(await one<{recipient:string}>("SELECT recipient FROM communication_outbox WHERE status='approved' LIMIT 1"))!;
 await incoming('Geen verdere mails',remaining.recipient);
 assert.equal((await one<{status:string}>('SELECT status FROM communication_outbox WHERE recipient=$1',[remaining.recipient]))?.status,'cancelled');
 await query("UPDATE settings SET value=$1::jsonb WHERE key='communication_policy'",[JSON.stringify(policy)]);
});
test('WhatsApp verifieert bytes en het zakelijke nummer, bewaart dubbele berichten eenmaal en vraagt doelgroepkeuze',async()=>{
 const now=new Date();
 const payload={object:'whatsapp_business_account',entry:[{changes:[{field:'messages',value:{metadata:{display_phone_number:'32470987076',phone_number_id:'123456'},messages:[{id:'wamid.fixture',from:'32400123456',timestamp:String(Math.floor(now.getTime()/1000)),type:'text',text:{body:'Graag een offerte'}}]}}]}]};
 const raw=Buffer.from(JSON.stringify(payload)),signature='sha256='+createHmac('sha256',process.env.WHATSAPP_APP_SECRET!).update(raw).digest('hex');
 assert.equal(verifyWhatsAppSignature(raw,signature,process.env.WHATSAPP_APP_SECRET!),true);
 await assert.rejects(receiveWhatsApp(raw,signature+'0'));
 await receiveWhatsApp(raw,signature,now);await receiveWhatsApp(raw,signature,now);
 const messages=await query<CommunicationCase>('SELECT * FROM communication_cases');
 assert.equal(messages.length,1);assert.equal(messages[0].classification,'route_needed');assert.equal(messages[0].task_id,null);
 await routeWhatsAppCase(messages[0].id,true,'test-owner');
 assert.ok((await one<CommunicationCase>('SELECT * FROM communication_cases'))?.task_id);
 assert.equal(verifyWhatsAppChallenge(new URL('https://fixture.example/api?hub.mode=subscribe&hub.verify_token=isolated-verify-token&hub.challenge=123')),'123');
 assert.throws(()=>verifyWhatsAppChallenge(new URL('https://fixture.example/api?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=123')));
 await assert.rejects(receiveWhatsApp(Buffer.alloc(262145),signature));
 const wrong=Buffer.from(JSON.stringify({...payload,entry:[{changes:[{field:'messages',value:{...payload.entry[0].changes[0].value,metadata:{display_phone_number:'32470987076',phone_number_id:'999'}}}]}]}));
 await assert.rejects(receiveWhatsApp(wrong,'sha256='+createHmac('sha256',process.env.WHATSAPP_APP_SECRET!).update(wrong).digest('hex')));
});
test('Simon maakt één eigen opvolgconcept na zeven dagen; een nieuw antwoord annuleert ook een goedgekeurd concept',async()=>{
 const leadId=randomUUID();
 await query("INSERT INTO leads(id,company_id,name,contact_email,qualified,verified_at,contact_basis) VALUES($1,'gevelzorg','Geïsoleerde opvolgfixture','info@follow.fixture',true,now(),'consent')",[leadId]);
 const initial=await createOutreachDraft({leadId,agentId:'b2b-sales-writer',subject:'Geïsoleerde introductie',body:'Geïsoleerd bericht. Afmelden kan per antwoord.'},'test-owner');
 await approveOutbox(initial.id,'test-owner');await drainOutbox(transport);
 const original=(await one<{case_id:string}>('SELECT case_id FROM communication_outbox WHERE id=$1',[initial.id]))!;
 await queueFollowUpDrafts();
 assert.equal((await query("SELECT id FROM assignments WHERE work_key=$1",['mail-follow-up:'+original.case_id])).length,0);
 await query("UPDATE communication_outbox SET sent_at=now()-interval '8 days' WHERE id=$1",[initial.id]);
 await queueFollowUpDrafts();await queueFollowUpDrafts();
 assert.equal((await query("SELECT id FROM assignments WHERE work_key=$1",['mail-follow-up:'+original.case_id])).length,1);
 await saveFollowUpDraft('mail-follow-up-'+original.case_id,{subject:'Geïsoleerd opvolgconcept',body:'Zou dit relevant zijn voor uw organisatie?'});
 const draft=(await one<{id:string;mailbox_id:string;status:string}>("SELECT id,mailbox_id,status FROM communication_outbox WHERE purpose='follow_up'"))!;
 assert.equal(draft.mailbox_id,'mail-simon');assert.equal(draft.status,'draft');
 await approveOutbox(draft.id,'test-owner');
 await incoming('Dank, wij bekijken het.','info@follow.fixture');
 await drainOutbox(transport);
 assert.equal((await one<{status:string}>('SELECT status FROM communication_outbox WHERE id=$1',[draft.id]))?.status,'cancelled');
 assert.equal(sent.length,1);
});
test('een verlopen WhatsApp-servicevenster en ontbrekende tariefvrijgave versturen niets',async()=>{
 const raw=Buffer.from(JSON.stringify({object:'whatsapp_business_account',entry:[{changes:[{field:'messages',value:{metadata:{display_phone_number:'32470987076',phone_number_id:'123456'},messages:[{id:'wamid.expired',from:'32400123456',timestamp:String(Math.floor(Date.now()/1000)-90000),type:'text',text:{body:'Graag een offerte'}}]}}]}]}));
 await receiveWhatsApp(raw,'sha256='+createHmac('sha256',process.env.WHATSAPP_APP_SECRET!).update(raw).digest('hex'));
 const c=(await one<CommunicationCase>('SELECT * FROM communication_cases'))!;
 await routeWhatsAppCase(c.id,true,'test-owner');
 await setCommunicationPolicy({autoHandoff:true},'test-owner');
 await interested(c.id);await drainOutbox(transport);
 let attempts=0;
 await drainOutbox(transport,async()=>{attempts++;return {id:'fixture',response:'fixture'};});
 assert.equal(attempts,0);
 const notice=(await one<import('../src/lib/communications').Outbound>("SELECT * FROM communication_outbox WHERE purpose='handoff_notice'"))!;
 assert.equal(notice.status,'blocked');
 delete process.env.WHATSAPP_SERVICE_REPLIES_AUTHORIZED;
 await assert.rejects(sendWhatsApp(notice,async()=>{throw Error('Deze fixture mag niet worden aangeroepen.');}));
});
test('B2B kan na sluiting werken; particulier, dagbudget en Belgische zomertijd blijven begrensd',async()=>{
 const night=new Date('2026-11-16T22:00:00Z');
 const b2b=await createAssignment({companyId:'gevelzorg',departmentId:'b2b',title:'Geïsoleerde B2B-opdracht',brief:'Controleer alleen de geïsoleerde fixture.',requestId:randomUUID()},'test-owner');
 assert.equal(b2b.work_kind,'commercial_department');
 const privateTask=await createAssignment({companyId:'gevelzorg',departmentId:'marketing',title:'Geïsoleerde privétaak',brief:'Controleer alleen de geïsoleerde fixture.',requestId:randomUUID()},'test-owner');
 await query('UPDATE assignments SET operational_day=$2 WHERE id IN($1,$3)',[b2b.id,localOfficeTime(night).day,privateTask.id]);
 assert.equal(await officeTaskGate(b2b.id,night),null);
 assert.equal((await officeTaskGate(privateTask.id,night))?.status,'pause');
 const hold=await reserveBudget(b2b.id,'b2b-manager',1000,night);await releaseBudget(hold);
 await assert.rejects(reserveBudget(b2b.id,'b2b-manager',2000001,night),/dagplafond/);
 assert.equal(continuousSlots('2027-03-28').length,46);
 assert.equal(continuousSlots('2027-10-31').length,50);
 await query("INSERT INTO office_days(day) VALUES('2026-11-16') ON CONFLICT DO NOTHING");
 assert.equal((await officeTick('2026-11-16',0,night)).status,'open');
});
test('B2B 24/7 activeren op een al geplande werkdag registreert direct één werkcyclus',async()=>{
 await query("UPDATE assignments SET status='completed' WHERE company_id='gevelzorg' AND department_id='b2b' AND parent_id IS NULL");
 await query("INSERT INTO office_days(day,status,planned_at) VALUES('2026-11-18','open',now())");
 const now=new Date('2026-11-18T22:00:00Z');
 assert.equal((await officeTick('2026-11-18',0,now)).status,'open');
 const key='continuous-b2b:2026-11-18';
 assert.equal((await query('SELECT id FROM assignments WHERE work_key=$1',[key])).length,1);
 await officeTick('2026-11-18',0,now);
 assert.equal((await query('SELECT id FROM assignments WHERE work_key=$1',[key])).length,1);
});
