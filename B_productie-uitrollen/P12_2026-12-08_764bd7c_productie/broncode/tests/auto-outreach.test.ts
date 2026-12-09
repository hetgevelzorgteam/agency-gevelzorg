import {test,before,after,beforeEach,mock} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {query,one,closeDatabase} from '../src/lib/db';
import {ensureCommunications,connectMailbox,setCommunicationPolicy,drainOutbox,ingestMail,b2bSendingWindow,type Mailbox} from '../src/lib/communications';
import {detectLegalForm,legalPersonForm,queueAutoOutreach,setAutoOutreachPolicy,autoOutreachStatus,OPT_OUT_LINE} from '../src/lib/auto-outreach';
import type {MailTransport,MailSend,InboundMail} from '../src/lib/mail-transport';

// Isolated fixtures only: fake mail server, fake companies on example domains, fixed weekday clock.
const sent:MailSend[]=[];
const transport:MailTransport={verify:async()=>{},scan:async()=>({uidValidity:'1',lastUid:0,messages:[]}),send:async(_c,input)=>{sent.push(input);return {id:'<agency-'+input.id+'@gevelzorg.be>',response:'Geïsoleerde acceptatiefixture'};}};
const TUESDAY_11H=new Date('2026-11-24T10:00:00Z'),SATURDAY_11H=new Date('2026-11-28T10:00:00Z');
let taskId='';
before(async()=>{
 process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),'agency-auto-outreach-')),'postgres');
 delete process.env.DATABASE_URL;delete process.env.VERCEL;
 process.env.AGENCY_COMMUNICATION_KEY=Buffer.alloc(32,9).toString('base64');
 await ensureCommunications();
 await connectMailbox('mail-info','Isolated-Test-Password','test-owner',transport);
 await connectMailbox('mail-victor','Isolated-Test-Password','test-owner',transport);
 taskId='fixture-task';
 await query("INSERT INTO assignments(id,company_id,department_id,manager_id,created_by,title,brief,status,phase,run_limit_micro_usd) VALUES($1,'gevelzorg','b2b','b2b-manager','test','Fixture','Fixture','completed','done',1000000) ON CONFLICT DO NOTHING",[taskId]);
});
beforeEach(async()=>{
 sent.length=0;mock.timers.reset();
 for(const table of ['communication_outbox','communication_cases','outreach_drafts','lead_events','source_records','suppression'])await query(`DELETE FROM ${table}`);
 await query("DELETE FROM leads");
 await setCommunicationPolicy({enabled:true,b2bContinuous:true,autoHandoff:true},'test-owner');
 await query("DELETE FROM settings WHERE key='auto_outreach_policy'");
});
after(async()=>{mock.timers.reset();await closeDatabase();});

async function prospect(name:string,domain:string,footer:string,email='info@'+domain){
 const id=randomUUID();
 await query("INSERT INTO leads(id,company_id,name,website,canonical_domain,status,verified_at,qualified,contact_email,email_kind,priority) VALUES($1,'gevelzorg',$2,$3,$4,'researched',now(),true,$5,'generic_entity_unverified',3)",[id,name,'https://www.'+domain+'/',domain,email]);
 await query("INSERT INTO source_records(id,task_id,url,title,evidence) VALUES($1,$2,$3,$4,$5)",[randomUUID(),taskId,'https://www.'+domain+'/contact',name,'Werkelijk opgehaalde HTML-tekst: '+footer+'\nLetterlijk gepubliceerd algemeen adres: '+email]);
 await query("INSERT INTO outreach_drafts(id,company_id,lead_id,task_id,subject,body) VALUES($1,'gevelzorg',$2,$3,$4,$5)",[randomUUID(),id,taskId,'Gevelonderhoud voor uw gebouwen','Beste, GevelZorg reinigt en herstelt gevels in Oost-Vlaanderen. Mogen we kennismaken?']);
 return id;
}
const outbox=()=>query<{recipient:string;status:string;approved_by:string|null;body:string}>("SELECT recipient,status,approved_by,body FROM communication_outbox WHERE purpose='outreach' ORDER BY recipient");

test('rechtsvorm wordt herkend uit gepubliceerde tekst, zonder losse woorden als rechtsvorm te lezen',()=>{
 assert.equal(detectLegalForm('Gevelwerken Peeters BV · BTW BE0123.456.789'),'BV');
 assert.equal(detectLegalForm('Syndicus Gent NV'),'NV');
 assert.equal(detectLegalForm('Vereniging van mede-eigenaars Residentie Zon'),'VME');
 assert.equal(detectLegalForm('Jan Peeters, eenmanszaak'),'eenmanszaak');
 assert.equal(detectLegalForm('wij bv. reinigen gevels'),'','"bv." als afkorting is geen rechtsvorm');
 assert.equal(detectLegalForm('Welkom op onze website'),'');
 assert.equal(legalPersonForm('BV'),true);assert.equal(legalPersonForm('VME'),true);
 assert.equal(legalPersonForm('eenmanszaak'),false,'een natuurlijke persoon heeft voorafgaande toestemming nodig');
 assert.equal(legalPersonForm(''),false);
});

test('zonder eigenaarsbeleid wordt niets zelfstandig klaargezet of verstuurd',async()=>{
 mock.timers.enable({apis:['Date'],now:TUESDAY_11H});
 await prospect('Renovatie Fixture BV','fixture-renovatie.example','Renovatie Fixture BV');
 assert.equal((await queueAutoOutreach(new Date())).status,'off');
 await drainOutbox(transport);assert.equal(sent.length,0);
});

test('aan: alleen rechtspersonen met algemeen adres, met afmeldzin, binnen de zelfregelende opbouw (week 1: 10), vanaf victor@ (info@ blijft van de eigenaar)',async()=>{
 mock.timers.enable({apis:['Date'],now:TUESDAY_11H});
 await setAutoOutreachPolicy({enabled:true,dailyLimit:2,autoReplies:false},'test-owner');
 await prospect('Aannemer Fixture BV','fixture-aannemer.example','Aannemer Fixture BV');
 await prospect('Syndicus Fixture NV','fixture-syndicus.example','Syndicus Fixture NV');
 await prospect('Patrimonium Fixture CV','fixture-patrimonium.example','Patrimonium Fixture CV');
 await prospect('Jan Fixture','fixture-jan.example','Jan Fixture, eenmanszaak');
 await prospect('Zonder Vorm','fixture-zonder.example','Welkom bij ons bedrijf');
 const result=await queueAutoOutreach(new Date());
 assert.equal(result.queued,3,'drie rechtspersonen; de opbouw laat in week 1 er 10 toe (eigenaar 8 dec: geen vast plafond meer)');
 const rows=await outbox();assert.equal(rows.length,3);
 for(const row of rows){assert.equal(row.status,'approved');assert.equal(row.approved_by,'auto-outreach-policy');assert.ok(row.body.includes(OPT_OUT_LINE));assert.match(row.body,/AI-assistent van GevelZorg/);}
 assert.ok(!rows.some(r=>r.recipient.includes('fixture-jan')||r.recipient.includes('fixture-zonder')),'eenmanszaak en onbekende rechtsvorm nooit automatisch');
 assert.equal((await one<{contact_basis:string}>("SELECT contact_basis FROM leads WHERE name='Jan Fixture'"))?.contact_basis,'not_verified');
 assert.ok(await one("SELECT id FROM lead_events WHERE kind='contact_authorization' AND actor_id='auto-outreach-policy'"),'grondslag met bewijs vastgelegd');
 const delivered=await drainOutbox(transport);
 assert.equal(delivered.sent,3);assert.equal(sent.length,3);
 for(const mail of sent)assert.equal(mail.email,'victor@gevelzorg-b2b.com');
 assert.equal((await queueAutoOutreach(new Date())).queued,0,'niemand twee keer');
});

test('eigenaarsbesluit: hoogstens 25 nieuwe contacten per dag; antwoorden aan wie reageerde tellen niet mee',async()=>{
 mock.timers.enable({apis:['Date'],now:TUESDAY_11H});
 await assert.rejects(setAutoOutreachPolicy({enabled:true,dailyLimit:26,autoReplies:false},'test-owner'),/hoogstens 25/);
 assert.equal((await setAutoOutreachPolicy({enabled:true,dailyLimit:25,autoReplies:false},'test-owner')).dailyLimit,25);
 assert.equal((await one<{value:{outreachDailyLimit:number}}>("SELECT value FROM settings WHERE key='communication_policy'"))?.value.outreachDailyLimit,25,'communicatiebeleid op 25');
 await setAutoOutreachPolicy({enabled:true,dailyLimit:2,autoReplies:false},'test-owner');
 // Five replies already sent today to people who answered: they must not use up the first-contact allowance.
 for(let i=0;i<5;i++)await query("INSERT INTO communication_outbox(id,company_id,mailbox_id,channel,purpose,recipient,subject,body,idempotency_key,status,approved_by,approved_at,sent_at) VALUES($1,'gevelzorg','mail-info','email','reply',$2,'Re: gevelwerk','Antwoord',$3,'sent','auto-outreach-policy',now(),now())",[randomUUID(),'klant'+i+'@fixture-antwoord.example','reply-'+i]);
 await prospect('Antwoord Fixture BV','fixture-antwoord-a.example','Antwoord Fixture BV');
 await prospect('Tweede Fixture NV','fixture-antwoord-b.example','Tweede Fixture NV');
 assert.equal((await queueAutoOutreach(new Date())).queued,2,'antwoorden gebruiken het dagplafond niet op');
 assert.equal((await autoOutreachStatus(new Date())).today.sent,0,'antwoorden staan niet in de teller voor nieuwe contacten');
});

test('buiten werkdagen 08.30-17.30 vertrekt niets, ook niet als het al klaargezet is',async()=>{
 assert.equal(b2bSendingWindow(SATURDAY_11H),false);assert.equal(b2bSendingWindow(TUESDAY_11H),true);
 assert.equal(b2bSendingWindow(new Date('2026-11-24T17:00:00Z')),false,'18.00 Brussel');
 mock.timers.enable({apis:['Date'],now:TUESDAY_11H});
 await setAutoOutreachPolicy({enabled:true,dailyLimit:10,autoReplies:false},'test-owner');
 await prospect('Weekend Fixture BV','fixture-weekend.example','Weekend Fixture BV');
 await queueAutoOutreach(new Date());
 mock.timers.reset();mock.timers.enable({apis:['Date'],now:SATURDAY_11H});
 await drainOutbox(transport);assert.equal(sent.length,0);
 assert.equal((await outbox())[0].status,'approved','wacht tot maandag');
});

test('bezwaarlijst wint; uitzetten zet klaargezette berichten terug naar goedkeuring',async()=>{
 mock.timers.enable({apis:['Date'],now:TUESDAY_11H});
 await setAutoOutreachPolicy({enabled:true,dailyLimit:10,autoReplies:false},'test-owner');
 await prospect('Bezwaar Fixture BV','fixture-bezwaar.example','Bezwaar Fixture BV');
 await prospect('Later Fixture BV','fixture-later.example','Later Fixture BV');
 await query("INSERT INTO suppression(company_id,address,reason) VALUES('gevelzorg','fixture-bezwaar.example','Fixture-bezwaar')");
 await queueAutoOutreach(new Date());
 const rows=await outbox();assert.equal(rows.length,1);assert.match(rows[0].recipient,/fixture-later/);
 await setAutoOutreachPolicy({enabled:false,dailyLimit:10,autoReplies:false},'test-owner');
 assert.equal((await outbox())[0].status,'draft');assert.equal((await outbox())[0].approved_by,null);
 await drainOutbox(transport);assert.equal(sent.length,0);
 assert.equal((await autoOutreachStatus()).policy?.enabled,false);
});

test('masterprompt 23: een afmelding blijft gelden na nieuwe import, nieuwe planning en retry',async()=>{
 mock.timers.enable({apis:['Date'],now:TUESDAY_11H});
 await setAutoOutreachPolicy({enabled:true,dailyLimit:10,autoReplies:false},'test-owner');
 const lead=await prospect('Afmeld Fixture BV','fixture-afmeld.example','Afmeld Fixture BV');
 await queueAutoOutreach(new Date());
 assert.equal((await outbox()).length,1,'klaargezet vóór de afmelding');
 // Afmelding komt binnen terwijl het bericht nog wacht (een bestaande, goedgekeurde rij: de "retry").
 await query("INSERT INTO suppression(company_id,address,reason) VALUES('gevelzorg','info@fixture-afmeld.example','Fixture-afmelding')");
 await drainOutbox(transport);assert.equal(sent.length,0,'retry van het wachtende bericht verstuurt niets');
 assert.equal((await outbox())[0].status,'cancelled');
 // Nieuwe import van hetzelfde bedrijf: de domeinontdubbeling weigert een tweede lead, dus komt het binnen als
 // nieuw concept voor dezelfde lead, gevolgd door een nieuwe planning en nog een verwerkingsronde.
 await assert.rejects(prospect('Afmeld Fixture BV','fixture-afmeld.example','Afmeld Fixture BV'),/lead_domain_unique/);
 await query("DELETE FROM communication_outbox WHERE purpose='outreach'");
 await query("INSERT INTO outreach_drafts(id,company_id,lead_id,task_id,subject,body) VALUES($1,'gevelzorg',$2,NULL,'Nieuwe import','Nieuw concept na herimport')",[randomUUID(),lead]);
 await queueAutoOutreach(new Date());await drainOutbox(transport);
 assert.equal(sent.length,0,'ook na herimport en herplanning vertrekt niets');
 assert.equal((await outbox()).filter(r=>r.status!=='cancelled').length,0);
});

test('masterprompt 2/15: een verouderde contactcontrole houdt een goedgekeurd eerste bericht tegen tot hercontrole',async()=>{
 mock.timers.enable({apis:['Date'],now:TUESDAY_11H});
 await setAutoOutreachPolicy({enabled:true,dailyLimit:10,autoReplies:false},'test-owner');
 const id=await prospect('Oud Fixture BV','fixture-oud.example','Oud Fixture BV');
 await queueAutoOutreach(new Date());
 await query("UPDATE leads SET contact_checked_at=now()-interval '120 days' WHERE id=$1",[id]);
 await drainOutbox(transport);assert.equal(sent.length,0,'verouderd: wacht');
 assert.match((await one<{last_error:string}>("SELECT last_error FROM communication_outbox WHERE purpose='outreach'"))!.last_error,/recente contactcontrole/);
});

test('een antwoord in info@ op onze B2B-mail blijft B2B en gaat bij interesse naar Brecht, niet naar de particuliere stapel',async()=>{
 mock.timers.enable({apis:['Date'],now:TUESDAY_11H});
 await setAutoOutreachPolicy({enabled:true,dailyLimit:10,autoReplies:false},'test-owner');
 await prospect('Antwoord Fixture BV','fixture-antwoord.example','Antwoord Fixture BV');
 await queueAutoOutreach(new Date());await drainOutbox(transport);
 const provider=(await one<{provider_id:string}>("SELECT provider_id FROM communication_outbox WHERE purpose='outreach'"))!.provider_id;
 const info=(await one<Mailbox>("SELECT * FROM agency_mailboxes WHERE id='mail-info'"))!;
 const reply:InboundMail={externalId:'1:'+randomUUID(),sender:'info@fixture-antwoord.example',subject:'Re: Gevelonderhoud',body:'Graag een afspraak volgende week.',messageId:'<r@fixture-antwoord.example>',inReplyTo:provider,receivedAt:new Date().toISOString(),automatic:false,uid:2};
 const caseId=await ingestMail(info,reply);
 const c=(await one<{department_id:string;classification:string;human_owned:boolean;lead_id:string|null}>('SELECT department_id,classification,human_owned,lead_id FROM communication_cases WHERE id=$1',[caseId]))!;
 assert.equal(c.department_id,'b2b');assert.equal(c.classification,'pending');assert.equal(c.human_owned,false);assert.ok(c.lead_id);
 const privateMail:InboundMail={...reply,externalId:'1:'+randomUUID(),sender:'particulier@fixture-mail.example',inReplyTo:'',messageId:'<p@fixture-mail.example>'};
 const privateCase=await ingestMail(info,privateMail);
 assert.equal((await one<{classification:string}>('SELECT classification FROM communication_cases WHERE id=$1',[privateCase]))?.classification,'private_lead');
});
