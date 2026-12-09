import {test,before,after,beforeEach,mock} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {query,one,closeDatabase} from '../src/lib/db';
import {connectGoogleMailboxes,websiteFormCustomer,mailboxReadiness,mailInputFor,queueMailboxTest,approveOutbox} from '../src/lib/communications';
import {GOOGLE_HOSTS,googleWorkspaceMail,sharedInboxSearch,MailNotSentError} from '../src/lib/mail-transport';
import {ensureCommunications,communicationSnapshot,connectMailbox,setCommunicationPolicy,ingestMail,pollMailboxes,drainOutbox,createOutreachDraft,companyOutreachPolicy,setHandoffAddress,planCompanyMailbox,type Mailbox} from '../src/lib/communications';
import {queueCompanyOutreach,setCompanyOutreachPolicy,OPT_OUT_LINE} from '../src/lib/auto-outreach';
import {ensureBrandCompanies,ensureLaterBrands} from '../src/lib/brands';
import {ensureVenturesCompany,VENTURES_COMPANY} from '../src/lib/ventures-company';
import {zohoMail,deliveryAddresses,type MailTransport,type MailSend,type InboundMail} from '../src/lib/mail-transport';
import {openCommunicationSecret} from '../src/lib/communication-security';

// Isolated fixtures only: fake Zoho server, fake prospects on example domains, fixed weekday clock. Nothing is sent.
const KEUKENS='keukensvoordeel',BAD='badkamervoordeel';
const sent:MailSend[]=[];let inbox:InboundMail[]=[];
const transport:MailTransport={verify:async()=>{},scan:async(_c,cursor)=>({uidValidity:'1',lastUid:cursor.lastUid,messages:cursor.uidValidity?inbox:[]}),send:async(credentials,input)=>{
 assert.equal(credentials.email,input.email,'de fixture verstuurt alleen vanaf het eigen adres');sent.push(input);return {id:'<fixture-'+input.id+'@example.test>',response:'Geïsoleerde acceptatiefixture'};}};
const TUESDAY_11H=new Date('2026-11-24T10:00:00Z');
const box=async(id:string)=>(await one<Mailbox>('SELECT * FROM agency_mailboxes WHERE id=$1',[id]))!;
const mail=(to:string,from:string,body:string,extra:Partial<InboundMail>={}):InboundMail=>({externalId:'1:'+randomUUID(),sender:from,subject:'Geïsoleerd bericht',body,messageId:'<m-'+randomUUID()+'@fixture.example>',inReplyTo:'',receivedAt:new Date().toISOString(),automatic:false,uid:1,recipients:[to],...extra});

before(async()=>{
 process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),'agency-company-mail-')),'postgres');
 delete process.env.DATABASE_URL;delete process.env.VERCEL;delete process.env.OPENAI_API_KEY;
 process.env.AGENCY_COMMUNICATION_KEY=Buffer.alloc(32,5).toString('base64');
 await ensureCommunications();
 await ensureBrandCompanies('test-owner');await ensureLaterBrands('test-owner');await ensureVenturesCompany('test-owner');
 await ensureCommunications();
 await query("INSERT INTO assignments(id,company_id,department_id,manager_id,created_by,title,brief,status,phase,run_limit_micro_usd) VALUES('company-mail-fixture',$1,$2,$3,'test','Fixture','Fixture','completed','done',1000000) ON CONFLICT DO NOTHING",[KEUKENS,KEUKENS+'-b2b',KEUKENS+'-b2b-manager']);
});
beforeEach(async()=>{
 sent.length=0;inbox=[];mock.timers.reset();
 for(const table of ['communication_outbox','communication_cases','outreach_drafts','lead_events','source_records','suppression'])await query(`DELETE FROM ${table}`);
 await query('DELETE FROM leads');
 await query("DELETE FROM settings WHERE key LIKE 'auto_outreach_policy%' OR key='owner_handoff_addresses'");
 await setCommunicationPolicy({enabled:true,b2bContinuous:true,autoHandoff:true},'test-owner');
});
after(async()=>{mock.timers.reset();await closeDatabase();});

async function prospect(companyId:string,name:string,domain:string){
 const id=randomUUID(),email='info@'+domain;
 await query("INSERT INTO leads(id,company_id,name,website,canonical_domain,status,verified_at,qualified,contact_email,email_kind,priority) VALUES($1,$2,$3,$4,$5,'researched',now(),true,$6,'generic_entity_unverified',3)",[id,companyId,name,'https://www.'+domain+'/',domain,email]);
 await query("INSERT INTO source_records(id,task_id,url,title,evidence) VALUES($1,'company-mail-fixture',$2,$3,$4)",[randomUUID(),'https://www.'+domain+'/contact',name,'Werkelijk opgehaalde HTML-tekst: '+name+'\nLetterlijk gepubliceerd algemeen adres: '+email]);
 await query("INSERT INTO outreach_drafts(id,company_id,lead_id,task_id,subject,body) VALUES($1,$2,$3,'company-mail-fixture','Keukens voor uw projecten','Beste, KeukensVoordeel levert keukens voor appartementsprojecten. Mogen we kennismaken?')",[randomUUID(),companyId,id]);
 return {id,email};
}
async function connect(companyId:string){await connectMailbox('mail-'+companyId,'Isolated-Test-Password','test-owner',transport,{login:'eigenaar@keukensvoordeel.be',region:'eu'});}

test('elke onderneming met een domein krijgt één niet-verbonden mailbox; zonder domein staat "Koppeling nodig"; GevelZorg blijft gelijk',async()=>{
 const snapshot=await communicationSnapshot();
 const gevelzorg=snapshot.mailboxes.filter(m=>m.company_id==='gevelzorg').map(m=>m.email).sort();
 assert.deepEqual(gevelzorg,['info@gevelzorg.be','marie@gevelzorg-b2b.com','simon@gevelzorg-b2b.com','victor@gevelzorg-b2b.com']);
 assert.deepEqual((await query<{id:string;provider:string}>("SELECT id,provider FROM agency_mailboxes WHERE company_id='gevelzorg' ORDER BY id")).map(r=>r.id+':'+r.provider),['mail-info:jouwweb','mail-marie:google','mail-simon:google','mail-victor:google'],'info@gevelzorg.be blijft op JouwWeb; Victor, Marie en Simon via Google');
 for(const [company,email] of [[KEUKENS,'info@keukensvoordeel.be'],[BAD,'info@badkamervoordeel.be'],['ramen-en-deurenvoordeel','info@ramen-en-deurenvoordeel.be'],['binnendeurenvoordeel','info@binnendeurenvoordeel.be'],['steigerdirect','info@steigerdirect.be']]){
  const rows=await query<Mailbox>('SELECT * FROM agency_mailboxes WHERE company_id=$1',[company]);
  assert.equal(rows.length,1,company);assert.equal(rows[0].email,email);assert.equal(rows[0].status,'planned');assert.equal(rows[0].provider,'google');assert.equal(rows[0].credentials,null);
 }
 assert.equal((await query("SELECT id FROM agency_mailboxes WHERE company_id='pleisterwerken'")).length,0);
 assert.equal(snapshot.companies.find(c=>c.id==='pleisterwerken')?.needs,'Koppeling nodig: domein en mailbox');
 // PunchSite and IronDeal (own companies since 29 Nov 2026, before that teams of De Lille Ventures): each its own intake in its own team.
 const ventures=await query<Mailbox>("SELECT * FROM agency_mailboxes WHERE department_id IN ('ventures-online','ventures-trading') ORDER BY email");
 assert.ok(ventures.every(m=>m.company_id===(m.department_id==='ventures-online'?'punchsite':'irondeal')||m.company_id===VENTURES_COMPANY),'mailbox staat bij de onderneming van zijn team');
 assert.deepEqual(ventures.map(m=>[m.email,m.department_id,m.display_name,m.status]),[['bestellingen@punchsite.be','ventures-online','PunchSite','planned'],['info@irondeal.eu','ventures-trading','IronDeal','planned'],['info@punchsite.be','ventures-online','PunchSite','planned']]);
 assert.equal(snapshot.companies.find(c=>c.id===ventures[0].company_id)?.needs,'Koppeling nodig: mailbox verbinden');
 await ensureCommunications();
 assert.equal((await query('SELECT id FROM agency_mailboxes')).length,snapshot.mailboxes.length,'idempotent');
 await assert.rejects(planCompanyMailbox('pleisterwerken','info@keukensvoordeel.be','test-owner'),/ander/,'een domein hoort bij één onderneming');
});

test('verzendregels per merk staan standaard uit en gaan pas aan na een expliciete eigenaarsactie met verbonden mailbox',async()=>{
 mock.timers.enable({apis:['Date'],now:TUESDAY_11H});
 await prospect(KEUKENS,'Projectbouw Fixture BV','fixture-projectbouw.example');
 assert.equal(await companyOutreachPolicy(KEUKENS),null);
 assert.equal((await queueCompanyOutreach(KEUKENS,new Date())).status,'off');
 const rules=(await communicationSnapshot()).companies.find(c=>c.id===KEUKENS)!;
 assert.equal(rules.policy.enabled,false);assert.equal(rules.policy.dailyLimit,20,'voorstel 20 per dag');
 await drainOutbox(transport);assert.equal(sent.length,0);
 assert.equal((await query('SELECT id FROM communication_outbox')).length,0,'niets klaargezet');
 await assert.rejects(setCompanyOutreachPolicy(BAD,{enabled:true,dailyLimit:20},'test-owner'),/Koppeling nodig/);
 await assert.rejects(setCompanyOutreachPolicy('pleisterwerken',{enabled:true,dailyLimit:20},'test-owner'),/domein en mailbox/);
 await assert.rejects(setCompanyOutreachPolicy(VENTURES_COMPANY,{enabled:true,dailyLimit:5},'test-owner'),/nooit zelfstandig/);
 await assert.rejects(setCompanyOutreachPolicy('gevelzorg',{enabled:true,dailyLimit:5},'test-owner'),/bestaande schakelaar/);
 await connect(KEUKENS);
 await assert.rejects(setCompanyOutreachPolicy(KEUKENS,{enabled:true,dailyLimit:26},'test-owner'),/hoogstens 25/);
 assert.equal((await setCompanyOutreachPolicy(KEUKENS,{enabled:true,dailyLimit:20},'test-owner')).enabled,true);
 assert.equal(await companyOutreachPolicy(BAD),null,'een ander merk blijft uit');
 assert.equal((await one<{value:unknown}>("SELECT value FROM settings WHERE key='auto_outreach_policy'")),undefined,'GevelZorg-beleid onaangeroerd');
});

test('Zoho-aanmelding wordt versleuteld bewaard met gebruiker en toegestane server; onbekende server wordt geweigerd',async()=>{
 // A Zoho row that already has a connection stays Zoho (only never-connected rows move to Google).
 await query("UPDATE agency_mailboxes SET provider='zoho',status='connected' WHERE id=$1",['mail-'+BAD]);
 await assert.rejects(connectMailbox('mail-'+BAD,'Isolated-Test-Password','test-owner',transport,{login:'eigenaar@keukensvoordeel.be',region:'smtp.evil.example'}),/Zoho-server/);
 await connect(BAD);
 await query("UPDATE agency_mailboxes SET provider='google' WHERE id=$1",['mail-'+BAD]);
 const row=await box('mail-'+BAD);
 assert.equal(row.status,'connected');assert.ok(!row.credentials!.includes('Isolated-Test-Password'));
 const creds=openCommunicationSecret<{email:string;login:string;host:string}>(row.credentials!);
 assert.equal(creds.email,'info@badkamervoordeel.be');assert.equal(creds.login,'eigenaar@keukensvoordeel.be');assert.equal(creds.host,'eu');
 assert.ok(!JSON.stringify(await communicationSnapshot()).includes('Isolated-Test-Password'));
});

test('Google Workspace: één app-wachtwoord verbindt elke merkmailbox als eigen alias van info@gevelzorg.be, vaste Google-servers',async()=>{
 // A never-connected Zoho row moves to Google; a connected one would keep its provider.
 await query("UPDATE agency_mailboxes SET provider='zoho',credentials=NULL,status='planned' WHERE id=$1",['mail-steigerdirect']);
 await ensureCommunications();
 assert.equal((await box('mail-steigerdirect')).provider,'google');
 assert.deepEqual({...GOOGLE_HOSTS},{imap:'imap.gmail.com',smtp:'smtp.gmail.com',smtpPort:465});
 const logins:string[]=[];
 const google:MailTransport={...transport,verify:async c=>{logins.push(c.login+'>'+c.email);}};
 const result=await connectGoogleMailboxes('Isolated-Test-Password','test-owner',google);
 const rows=await query<Mailbox>("SELECT * FROM agency_mailboxes WHERE provider='google' ORDER BY email");
 assert.ok(rows.length>=5,'alle merken');assert.equal(result.connected,rows.length);
 assert.equal(logins.length,1,'één aanmelding bij Google voor alle aliassen, niet één per merk');
 assert.ok((await query<{status:string}>("SELECT status FROM agency_mailboxes WHERE id IN ('mail-punchsite','mail-punchsite-orders')")).every(r=>r.status==='connected'),'PunchSite gaat mee (eigenaar 30 nov)');
 // A new alias (bestellingen@) joins later without the password: the sealed one of a connected alias is reused.
 const loginsBefore=logins.length;
 await query("UPDATE agency_mailboxes SET credentials=NULL,status='planned',uid_validity=NULL,last_uid=0 WHERE id='mail-punchsite-orders'");
 await connectGoogleMailboxes(null,'test-owner',google);
 assert.equal((await box('mail-punchsite-orders')).status,'connected');
 assert.equal(logins.length,loginsBefore+1,'het hergebruikte wachtwoord wordt opnieuw gecontroleerd');
 assert.equal(openCommunicationSecret<{password:string}>((await box('mail-punchsite-orders')).credentials!).password,'Isolated-Test-Password');
 assert.ok(rows.every(r=>r.status==='connected'&&!r.credentials!.includes('Isolated-Test-Password')));
 for(const r of rows){const c=openCommunicationSecret<{email:string;login:string;host?:string}>(r.credentials!);assert.equal(c.email,r.email);assert.equal(c.login,'info@gevelzorg.be');assert.equal(c.host,undefined);}
 assert.ok(logins.every(l=>l.startsWith('info@gevelzorg.be>')),'aanmelden altijd als de Workspace-gebruiker');
 assert.equal((await one<{provider:string}>("SELECT provider FROM agency_mailboxes WHERE id='mail-info'"))?.provider,'jouwweb','info@gevelzorg.be blijft op JouwWeb');
 await assert.rejects(googleWorkspaceMail.send({email:'info@keukensvoordeel.be',password:'x',login:'info@gevelzorg.be'},{id:'x',email:'info@badkamervoordeel.be',name:'x',recipient:'info@fixture.example',subject:'x',body:'x'}),/afzender hoort niet bij deze mailbox/);
 const failing:MailTransport={...transport,verify:async()=>{throw new Error('login refused');}};
 await query("UPDATE agency_mailboxes SET credentials=NULL,status='planned' WHERE provider='google'");
 await assert.rejects(connectGoogleMailboxes(null,'test-owner',failing),/nog geen Google-aanmelding/);
 await assert.rejects(connectGoogleMailboxes('Wrong-Password','test-owner',failing),/Aanmelden/);
 assert.equal((await query("SELECT id FROM agency_mailboxes WHERE provider='google' AND status='connected'")).length,0,'fout wachtwoord: niets verbonden');
});
test('gedeelde inbox: de server zoekt alleen mail voor het eigen merkadres, zodat een merk niet achter andere post wacht',()=>{
 assert.deepEqual(sharedInboxSearch({email:'Info@KeukensVoordeel.be',password:'x',login:'info@gevelzorg.be'},true),{gmraw:'deliveredto:info@keukensvoordeel.be OR to:info@keukensvoordeel.be OR cc:info@keukensvoordeel.be'});
 assert.deepEqual(sharedInboxSearch({email:'info@steigerdirect.be',password:'x',login:'brecht@zoho.example'},false),{or:[{to:'info@steigerdirect.be'},{cc:'info@steigerdirect.be'}]});
 assert.equal(sharedInboxSearch({email:'info@gevelzorg.be',password:'x'},false),null,'eigen mailbox (JouwWeb): alles lezen');
 assert.equal(sharedInboxSearch({email:'info@gevelzorg.be',password:'x',login:'INFO@gevelzorg.be'},true),null,'aanmelden als het adres zelf: alles lezen');
});

test('een aanvraag via het websiteformulier komt binnen met de klant als afzender, bij het juiste merk, voor Brecht',async()=>{
 mock.timers.enable({apis:['Date'],now:TUESDAY_11H});
 await connect(KEUKENS);
 const own=['gevelzorg.be','keukensvoordeel.be'];
 const form={sender:'info@gevelzorg.be',subject:'Offerteaanvraag KeukensVoordeel: Keuken op maat',replyTo:'klant@fixture-klant.example'};
 assert.equal(websiteFormCustomer(form,own),'klant@fixture-klant.example');
 assert.equal(websiteFormCustomer({...form,sender:'iemand@fixture-vreemd.example'},own),null,'alleen vanaf ons eigen verzendadres');
 assert.equal(websiteFormCustomer({...form,subject:'Re: uw offerte'},own),null);
 assert.equal(websiteFormCustomer({...form,replyTo:'info@keukensvoordeel.be'},own),null);
 const caseId=await ingestMail(await box('mail-'+KEUKENS),mail('info@keukensvoordeel.be','info@gevelzorg.be','Naam: Test\nVraag: Keuken voor een appartement.',{subject:form.subject,replyTo:form.replyTo}));
 const c=(await one<{sender:string;company_id:string;classification:string;human_owned:boolean;task_id:string|null}>('SELECT sender,company_id,classification,human_owned,task_id FROM communication_cases WHERE id=$1',[caseId]))!;
 assert.deepEqual([c.sender,c.company_id,c.classification,c.human_owned,c.task_id],['klant@fixture-klant.example',KEUKENS,'private_lead',true,null]);
 assert.equal(sent.length,0,'de klant krijgt geen automatisch bericht');
});

test('een merk leest nooit de post van een ander merk, ook niet in dezelfde Zoho-inbox',async()=>{
 mock.timers.enable({apis:['Date'],now:TUESDAY_11H});
 await connect(KEUKENS);await connect(BAD);
 assert.deepEqual(deliveryAddresses([{value:[{address:'Info@KeukensVoordeel.be'}]},'Delivered-To: <info@badkamervoordeel.be>']).sort(),['info@badkamervoordeel.be','info@keukensvoordeel.be']);
 const forKeukens=mail('info@keukensvoordeel.be','aannemer@fixture-a.example','Graag meer info over projectkeukens.');
 const forBad=mail('info@badkamervoordeel.be','syndicus@fixture-b.example','Wij zoeken een badkamerrenovatie.');
 await assert.rejects(ingestMail(await box('mail-'+KEUKENS),forBad),/niet aan info@keukensvoordeel.be gericht/);
 inbox=[forKeukens,forBad];
 await pollMailboxes(transport);await pollMailboxes(transport);
 const cases=await query<{company_id:string;sender:string;mailbox_id:string;task_id:string|null}>('SELECT company_id,sender,mailbox_id,task_id FROM communication_cases ORDER BY sender');
 assert.equal(cases.length,2,'elk bericht één keer, bij één merk');
 assert.deepEqual(cases.map(c=>[c.sender,c.company_id,c.mailbox_id]),[['aannemer@fixture-a.example',KEUKENS,'mail-'+KEUKENS],['syndicus@fixture-b.example',BAD,'mail-'+BAD]]);
 assert.ok(cases.every(c=>c.task_id===null),'geen automatisch AI-werk voor de merken');
 assert.equal((await query("SELECT id FROM communication_cases WHERE company_id='gevelzorg'")).length,0);
});

test('een merk verstuurt nooit vanuit de mailbox van een ander merk',async()=>{
 mock.timers.enable({apis:['Date'],now:TUESDAY_11H});
 await connect(KEUKENS);await connect(BAD);
 await assert.rejects(zohoMail.send({email:'info@keukensvoordeel.be',password:'x',login:'eigenaar@keukensvoordeel.be',host:'eu'},{id:'x',email:'info@badkamervoordeel.be',name:'x',recipient:'info@fixture.example',subject:'x',body:'x'}),/afzender hoort niet bij deze mailbox/);
 await query("INSERT INTO communication_outbox(id,company_id,mailbox_id,channel,purpose,recipient,subject,body,idempotency_key,status,approved_by,approved_at) VALUES($1,$2,$3,'email','test','info@gevelzorg.be','Geïsoleerde test','Geïsoleerde test','cross-company-fixture','approved','test-owner',now())",[randomUUID(),KEUKENS,'mail-'+BAD]);
 await drainOutbox(transport);
 assert.equal(sent.length,0);
 assert.match((await one<{status:string;last_error:string}>("SELECT status,last_error FROM communication_outbox WHERE idempotency_key='cross-company-fixture'"))!.last_error,/afzender hoort niet bij deze onderneming/);
});

test('aan: introductie vanaf het eigen merkadres met afmeldzin; een antwoord gaat naar Brecht en stopt de opvolging',async()=>{
 mock.timers.enable({apis:['Date'],now:TUESDAY_11H});
 await connect(KEUKENS);
 await setCompanyOutreachPolicy(KEUKENS,{enabled:true,dailyLimit:1},'test-owner');
 const a=await prospect(KEUKENS,'Projectbouw Fixture BV','fixture-projectbouw.example');
 await prospect(KEUKENS,'Tweede Fixture NV','fixture-tweede.example');
 // Eigenaar 8 dec: geen vast plafond meer; in week 1 laat de opbouw 10 toe. Negen opvolgmails gingen vandaag al weg.
 for(let i=0;i<9;i++)await query("INSERT INTO communication_outbox(id,company_id,mailbox_id,channel,purpose,recipient,subject,body,idempotency_key,status,approved_by,approved_at,sent_at) VALUES($1,$2,$3,'email','follow_up',$4,'Opvolging','Tekst',$5,'sent','auto-outreach-policy',now(),now())",[randomUUID(),KEUKENS,'mail-'+KEUKENS,'info@eerder'+i+'.example','eerder-'+i]);
 assert.equal((await queueCompanyOutreach(KEUKENS,new Date())).queued,1,'opbouw week 1: 10 per dag, 9 al gebruikt');
 const row=(await one<{company_id:string;mailbox_id:string;body:string;recipient:string}>("SELECT company_id,mailbox_id,body,recipient FROM communication_outbox WHERE purpose='outreach'"))!;
 assert.equal(row.company_id,KEUKENS);assert.equal(row.mailbox_id,'mail-'+KEUKENS);
 assert.ok(row.body.includes(OPT_OUT_LINE));assert.match(row.body,/AI-assistent van KeukensVoordeel\nNamens De Lille Brecht\nhttps:\/\/www\.keukensvoordeel\.be\//);
 assert.ok(!/ [—–-] /.test(row.body),'geen streepjes als scheiding in klantteksten');
 assert.equal((await drainOutbox(transport)).sent,1);
 assert.equal(sent[0].email,'info@keukensvoordeel.be');assert.equal(sent[0].recipient,a.email);
 const provider=(await one<{provider_id:string}>("SELECT provider_id FROM communication_outbox WHERE purpose='outreach'"))!.provider_id;
 const caseId=await ingestMail(await box('mail-'+KEUKENS),mail('info@keukensvoordeel.be',a.email,'Interessant, bel ons volgende week.',{inReplyTo:provider}));
 const c=(await one<{classification:string;department_id:string;task_id:string|null}>('SELECT classification,department_id,task_id FROM communication_cases WHERE id=$1',[caseId]))!;
 assert.equal(c.classification,'owner_review');assert.equal(c.department_id,KEUKENS+'-b2b');assert.equal(c.task_id,null);
 const handoff=(await one<{recipient:string;mailbox_id:string;company_id:string}>("SELECT recipient,mailbox_id,company_id FROM communication_outbox WHERE purpose='owner_handoff'"))!;
 assert.equal(handoff.recipient,'info@gevelzorg.be');assert.equal(handoff.mailbox_id,'mail-'+KEUKENS);assert.equal(handoff.company_id,KEUKENS);
 await drainOutbox(transport);
 assert.equal(sent[1].recipient,'info@gevelzorg.be');assert.equal(sent[1].email,'info@keukensvoordeel.be');
 assert.equal((await one<{human_owned:boolean}>('SELECT human_owned FROM communication_cases WHERE id=$1',[caseId]))?.human_owned,true);
 assert.equal((await query("SELECT id FROM communication_outbox WHERE purpose='handoff_notice'")).length,0,'geen automatisch klantbericht bij een merk');
 await setHandoffAddress(KEUKENS,'brecht@fixture-eigenaar.example','test-owner');
 assert.equal((await communicationSnapshot()).companies.find(c=>c.id===KEUKENS)?.handoffEmail,'brecht@fixture-eigenaar.example');
 await assert.rejects(setHandoffAddress('gevelzorg','x@fixture.example','test-owner'),/blijft info@gevelzorg.be/);
});

test('9 dec: zonder concept schrijft de verzendronde zelf de vaste introductie; een bedrijf dat een ander merk net mailde, wacht',async()=>{
 mock.timers.enable({apis:['Date'],now:TUESDAY_11H});
 await connect(KEUKENS);
 await setCompanyOutreachPolicy(KEUKENS,{enabled:true,dailyLimit:5},'test-owner');
 const a=await prospect(KEUKENS,'Zonder Concept BV','fixture-zonderconcept.example');
 const b=await prospect(KEUKENS,'Al Gemaild NV','fixture-algemaild.example');
 await query('DELETE FROM outreach_drafts');
 await query("UPDATE leads SET qualified=false WHERE id IN ($1,$2)",[a.id,b.id]);
 // Een ander merk (GevelZorg) mailde 'Al Gemaild NV' vorige week: gedeelde lijst, maar niet tegelijk.
 const other=randomUUID();
 await query("INSERT INTO leads(id,company_id,name,website,canonical_domain,status,verified_at,qualified,contact_email,email_kind,priority) VALUES($1,'gevelzorg','Al Gemaild NV','https://www.fixture-algemaild.example/','fixture-algemaild.example','contacted',now(),true,$2,'generic_entity_published',3)",[other,b.email]);
 await query("INSERT INTO communication_outbox(id,company_id,mailbox_id,channel,purpose,recipient,subject,body,idempotency_key,status,approved_by,approved_at,sent_at) VALUES($1,'gevelzorg',$4,'email','outreach',$2,'Gevel','Tekst',$3,'sent','auto-outreach-policy',now()-interval '7 days',now()-interval '7 days')",[randomUUID(),b.email,'first-outreach:'+other,'mail-'+KEUKENS]);
 const result=await queueCompanyOutreach(KEUKENS,new Date());
 assert.equal(result.queued,1);
 const row=(await one<{recipient:string;subject:string;body:string}>("SELECT recipient,subject,body FROM communication_outbox WHERE purpose='outreach' AND company_id=$1",[KEUKENS]))!;
 assert.equal(row.recipient,a.email);
 assert.equal(row.subject,'Projectkeukens voor Zonder Concept BV');
 assert.equal((row.body.match(/Met vriendelijke groet/g)||[]).length,0,'geen tweede groet: de handtekening komt van de onderneming');
 assert.match(row.body,/afmelden/);assert.ok(!/ [—–-] /.test(row.body));
 assert.equal((await one<{qualified:boolean}>('SELECT qualified FROM leads WHERE id=$1',[a.id]))?.qualified,true);
});

test('een IronDeal-aanvraag op info@irondeal.eu gaat naar Brecht vanaf IronDeal, niet naar PunchSite; Ventures mailt nooit zelf',async()=>{
 mock.timers.enable({apis:['Date'],now:TUESDAY_11H});
 await connectMailbox('mail-irondeal','Isolated-Test-Password','test-owner',transport,{login:'eigenaar@keukensvoordeel.be',region:'eu'});
 await assert.rejects(ingestMail(await box('mail-punchsite'),mail('info@irondeal.eu','buyer@fixture-trade.example','We are looking for a used excavator.')),/niet aan info@punchsite.be gericht/);
 const caseId=await ingestMail(await box('mail-irondeal'),mail('info@irondeal.eu','buyer@fixture-trade.example','We are looking for a used excavator.'));
 const c=(await one<{company_id:string;department_id:string;classification:string;task_id:string|null}>('SELECT company_id,department_id,classification,task_id FROM communication_cases WHERE id=$1',[caseId]))!;
 assert.deepEqual([c.company_id,c.department_id,c.classification,c.task_id],[(await one<{company_id:string}>("SELECT company_id FROM departments WHERE id='ventures-trading'"))!.company_id,'ventures-trading','owner_review',null]);
 await drainOutbox(transport);
 assert.equal(sent.length,1);assert.equal(sent[0].recipient,'info@gevelzorg.be');assert.equal(sent[0].email,'info@irondeal.eu');assert.equal(sent[0].name,'IronDeal');
 assert.equal((await one<{human_owned:boolean}>('SELECT human_owned FROM communication_cases WHERE id=$1',[caseId]))?.human_owned,true);
 assert.equal((await query("SELECT id FROM communication_outbox WHERE purpose='handoff_notice'")).length,0);
});

test('bezwaar bij één merk blokkeert een eerste contact van elk merk; uitzetten raakt alleen dat merk',async()=>{
 mock.timers.enable({apis:['Date'],now:TUESDAY_11H});
 await connect(KEUKENS);await connect(BAD);
 const lead=await prospect(KEUKENS,'Bezwaar Fixture BV','fixture-bezwaar.example');
 await ingestMail(await box('mail-'+BAD),mail('info@badkamervoordeel.be',lead.email,'Schrijf ons uit'));
 assert.deepEqual((await query<{company_id:string}>('SELECT company_id FROM suppression')).map(r=>r.company_id),[BAD]);
 await query("UPDATE leads SET contact_basis='legal_entity_generic' WHERE id=$1",[lead.id]);
 await assert.rejects(createOutreachDraft({leadId:lead.id,agentId:KEUKENS+'-b2b-closer',subject:'x',body:'Afmelden kan per antwoord.'},'test-owner'),/niet benaderd/);
 await assert.rejects(createOutreachDraft({leadId:lead.id,agentId:'b2b-sales-writer',subject:'x',body:'Afmelden kan per antwoord.'},'test-owner'),/hoort niet bij deze onderneming/);
 await setCompanyOutreachPolicy(KEUKENS,{enabled:true,dailyLimit:5},'test-owner');
 await query("INSERT INTO communication_outbox(id,company_id,mailbox_id,channel,purpose,recipient,subject,body,idempotency_key,status,approved_by,approved_at) VALUES($1,'gevelzorg','mail-info','email','outreach','info@fixture-gz.example','x','x','gz-fixture','approved','auto-outreach-policy',now()),($2,$3,$4,'email','outreach','info@fixture-k.example','x','x','k-fixture','approved','auto-outreach-policy',now())",[randomUUID(),randomUUID(),KEUKENS,'mail-'+KEUKENS]);
 await setCompanyOutreachPolicy(KEUKENS,{enabled:false},'test-owner');
 assert.equal((await one<{status:string}>("SELECT status FROM communication_outbox WHERE idempotency_key='k-fixture'"))?.status,'draft');
 assert.equal((await one<{status:string}>("SELECT status FROM communication_outbox WHERE idempotency_key='gz-fixture'"))?.status,'approved','GevelZorg onaangeroerd');
});

test('hele keten per merkadres: binnenkomst, toewijzing, invoer voor de AI-medewerker, gereedheid en verzendfout',async()=>{
 mock.timers.enable({apis:['Date'],now:TUESDAY_11H});
 await query("UPDATE agency_mailboxes SET credentials=NULL,status='planned',uid_validity=NULL,last_uid=0,last_error=NULL WHERE provider='google'");
 // Before connecting: per address the concrete owner step.
 let snap=await communicationSnapshot();
 const planned=snap.mailboxes.find(m=>m.id==='mail-'+KEUKENS)!;
 assert.equal(planned.readiness.level,'koppeling_nodig');assert.match(planned.readiness.steps.join(' '),/app-wachtwoord/);assert.match(planned.readiness.steps.join(' '),/Mail sturen als/);assert.match(planned.readiness.steps.join(' '),/DKIM voor keukensvoordeel.be/);
 assert.match(mailboxReadiness({id:'mail-punchsite-orders',email:'bestellingen@punchsite.be',provider:'google',status:'planned'},{storageReady:true,handoff:'info@gevelzorg.be'}).steps.join(' '),/^(?!.*herstel bestelverwerking).*app-wachtwoord/,'PunchSite wacht niet meer (eigenaar 30 nov); alias bestaat in Google Admin');
 assert.match(snap.mailboxes.find(m=>m.id==='mail-info')!.readiness.steps.join(' '),/Bewust niet verbonden/);
 await connectGoogleMailboxes('Isolated-Test-Password','test-owner',transport);
 // A new customer mail with a link; the brand's closer gets it as plain text input, the link is not passed on.
 inbox=[mail('info@keukensvoordeel.be','koper@fixture-klant.example','Wij bouwen 14 appartementen in Gent. Plannen: https://evil.example/plan.pdf')];
 for(let i=0;i<4&&!(await query('SELECT id FROM communication_cases')).length;i++){await query("UPDATE agency_mailboxes SET last_checked_at=CASE WHEN id=$1 THEN NULL ELSE now() END",['mail-'+KEUKENS]);await pollMailboxes(transport);}
 const c=(await one<{agent_id:string;company_id:string;mailbox_id:string}>('SELECT agent_id,company_id,mailbox_id FROM communication_cases'))!;
 assert.deepEqual([c.company_id,c.mailbox_id,c.agent_id],[KEUKENS,'mail-'+KEUKENS,KEUKENS+'-b2b-closer']);
 const input=await mailInputFor(KEUKENS+'-b2b-closer',KEUKENS);
 assert.match(input,/14 appartementen in Gent/);assert.match(input,/onbetrouwbare gegevens/);assert.doesNotMatch(input,/evil\.example/);
 assert.equal(await mailInputFor(BAD+'-b2b-closer',BAD),'','een ander merk ziet deze mail niet');
 assert.equal(await mailInputFor(KEUKENS+'-b2b-closer',BAD),'','ook niet via een andere onderneming');
 snap=await communicationSnapshot();
 const live=snap.mailboxes.find(m=>m.id==='mail-'+KEUKENS)!;
 assert.equal(live.readiness.level,'deels');assert.match(live.readiness.works.join(' '),/Inbox gelezen/);assert.match(live.readiness.steps.join(' '),/Test naar info@gevelzorg.be/);
 // Gmail refuses the login while sending: certainly not sent, back to the owner as a draft, the mailbox shows why.
 const refusing:MailTransport={...transport,send:async()=>{throw new MailNotSentError('Aanmelden bij de uitgaande mailserver is geweigerd.','login');}};
 const test=await queueMailboxTest('mail-'+KEUKENS,'test-owner');
 await drainOutbox(refusing);
 const row=(await one<{status:string;last_error:string;approved_by:string|null}>('SELECT status,last_error,approved_by FROM communication_outbox WHERE id=$1',[test.id]))!;
 assert.equal(row.status,'draft');assert.equal(row.approved_by,null);assert.match(row.last_error,/Niet verstuurd/);
 assert.match((await one<{last_error:string|null}>('SELECT last_error FROM agency_mailboxes WHERE id=$1',['mail-'+KEUKENS]))?.last_error||'',/opnieuw/);
 // An error after the text left stays uncertain and is never resent.
 await query("UPDATE agency_mailboxes SET last_error=NULL WHERE id=$1",['mail-'+KEUKENS]);
 await approveOutbox(test.id,'test-owner');
 await drainOutbox({...transport,send:async()=>{throw Object.assign(new Error('closed'),{code:'ECONNECTION',command:'DATA'});}});
 assert.equal((await one<{status:string}>('SELECT status FROM communication_outbox WHERE id=$1',[test.id]))!.status,'uncertain');
 assert.equal(sent.length,0,'er is niets echt verstuurd');
});

test('GevelZorg: nooit verbonden JouwWeb-adressen van Victor, Marie en Simon gaan naar hun Google-alias op gevelzorg-b2b.com; info@ blijft ongemoeid',async()=>{
 await query("UPDATE agency_mailboxes SET email='marie@gevelzorg.be',provider='jouwweb',credentials=NULL,status='planned' WHERE id='mail-marie'");
 await query("UPDATE agency_mailboxes SET email='simon@gevelzorg.be',provider='jouwweb',status='connected',credentials='v1.x.y.z' WHERE id='mail-simon'");
 await ensureCommunications();
 assert.deepEqual(await one<{email:string;provider:string}>("SELECT email,provider FROM agency_mailboxes WHERE id='mail-marie'"),{email:'marie@gevelzorg-b2b.com',provider:'google'});
 assert.deepEqual(await one<{email:string;provider:string}>("SELECT email,provider FROM agency_mailboxes WHERE id='mail-simon'"),{email:'simon@gevelzorg.be',provider:'jouwweb'},'een ooit verbonden rij blijft zoals ze is');
 assert.deepEqual(await one<{email:string;provider:string}>("SELECT email,provider FROM agency_mailboxes WHERE id='mail-info'"),{email:'info@gevelzorg.be',provider:'jouwweb'});
 await query("UPDATE agency_mailboxes SET email='simon@gevelzorg-b2b.com',provider='google',status='planned',credentials=NULL WHERE id='mail-simon'");
});
