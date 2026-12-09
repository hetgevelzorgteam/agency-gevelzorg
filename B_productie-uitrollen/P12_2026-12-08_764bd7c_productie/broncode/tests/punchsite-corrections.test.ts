import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {query,one,closeDatabase} from '../src/lib/db';
import {ensureCommunications,ingestMail,type Mailbox} from '../src/lib/communications';
import {sealCommunicationSecret} from '../src/lib/communication-security';
import {ensureVenturesCompany} from '../src/lib/ventures-company';
import {applyCompanySplit} from '../src/lib/split-companies';
import {registerBuild,setBuild,getBuild,newPreviewToken,customerDecision,ensureStudio,type Site,type Ask} from '../src/lib/punchsite-studio';
import {requestCorrection,runCorrection,studioWatch,corrections,isApprovalReply,studioReplyReference,fromCustomerMail} from '../src/lib/punchsite-corrections';
import {planRound,roundsLine,addWorkingDays,lateness,reminderDue,extraRoundGrossCents} from '../src/lib/punchsite-rounds';
import {auditLines,LIJNEN,WERKERS,ensurePunchsiteTeam} from '../src/lib/punchsite-team';
import {renderPage} from '../src/lib/punchsite-render';
import type {InboundMail} from '../src/lib/mail-transport';

// Isolated fixtures only: own database, fake AI, fake Mollie. Nothing real is sent or paid.
const site=(heading:string):Site=>({businessName:'Bakkerij Fixture',tagline:'Vers brood',pages:[{slug:'home',title:'Home',heading,intro:'Welkom bij onze bakkerij in het centrum, elke dag vers brood en gebak voor u.',sections:[{heading:'Aanbod',text:'Brood en gebak.'}],cta:'Contact'}],contact:{phone:'',email:'',address:'',hours:''},openPoints:[]});
const ok={approved:true,issues:[],summary:'In orde.'};
/** Fake AI: answers per phase; records what was asked. */
function fakeAsk(points:{wish:string;scope:'binnen'|'extra'|'onduidelijk'}[],heading='Nieuwe kop'){
 const phases:string[]=[];
 const ask:Ask=(async(_agent:string,phase:string)=>{phases.push(phase);
  if(phase==='correction_read')return {points};
  if(phase.startsWith('correction_build')||phase.startsWith('correction_fix'))return site(heading);
  return ok;}) as Ask;
 return {ask,phases};
}
let caseId='';
async function freshBuild(ref:string){
 caseId=randomUUID();
 await query("INSERT INTO communication_cases(id,company_id,department_id,mailbox_id,channel,external_id,sender,subject,body,received_at) VALUES($1,'punchsite','ventures-online','mail-punchsite-orders','email',$2,'klant@fixture-bakkerij.example',$3,'x',now())",[caseId,'x-'+caseId,'Betaalde bestelling '+ref+': Basic']);
 await registerBuild({reference:ref,caseId,customer:'klant@fixture-bakkerij.example',subject:'Basic'});
 await setBuild(ref,{status:'preview_sent',site:site('Oude kop'),route:{businessName:'Bakkerij Fixture',sector:'winkel',sectorReason:'bakker',goal:'klanten',wanted:[],missing:[],risks:[],replyBody:'Bedankt voor uw bestelling bij ons.'},sector:'winkel',builder_id:'ventures-online-build-winkel',preview_sent_at:new Date().toISOString()});
 return newPreviewToken(ref);
}
const outbox=(ref:string)=>query<{purpose:string;idempotency_key:string;body:string}>("SELECT purpose,idempotency_key,body FROM communication_outbox WHERE idempotency_key LIKE $1 ORDER BY created_at",['%'+ref+'%']);

before(async()=>{
 process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),'agency-corrections-')),'postgres');
 delete process.env.DATABASE_URL;delete process.env.VERCEL;delete process.env.OPENAI_API_KEY;delete process.env.MOLLIE_API_KEY;
 process.env.AGENCY_PUBLIC_URL='https://agency.fixture.test';
 process.env.AGENCY_COMMUNICATION_KEY=Buffer.alloc(32,5).toString('base64');
 await ensureCommunications();await ensureVenturesCompany('test-owner');await applyCompanySplit('test-owner');await ensureStudio();
 await query("UPDATE agency_mailboxes SET status='connected',connected_at=now(),credentials=$1 WHERE id IN ('mail-punchsite','mail-punchsite-orders')",
  [sealCommunicationSecret({email:'info@punchsite.be',password:'Isolated-Test-Password',login:'eigenaar@punchsite.be'})]);
});
after(async()=>{delete process.env.AGENCY_PUBLIC_URL;await closeDatabase();});

test('teamketen: elke schakel een persoon, elke werker werk, niets ongecontroleerd naar buiten',async()=>{
 const a=auditLines();
 assert.deepEqual(a.gaps,[]);assert.deepEqual(a.idle,[]);assert.deepEqual(a.unchecked,[]);assert.deepEqual(a.broken,[]);
 assert.equal(WERKERS.filter(w=>w.id!=='ventures-controller').length,16,'16 PunchSite-werkers plus de gedeelde controleur');
 assert.ok(LIJNEN.find(l=>l.id==='onderzoek')!.ritme.includes('21'),'sectoronderzoek elke 3 weken');
 // A broken chain is caught: a worker that does not exist, and a public step without any check.
 const bad=auditLines([{id:'x',naam:'Test',start:'',ritme:'',schakels:[{stap:'Post',door:'onbekend',levert:'',naar:'klant',stand:'getest',naarBuiten:true}]}]);
 assert.equal(bad.gaps.length,1);assert.equal(bad.unchecked.length,1);assert.ok(bad.idle.length>0);
 // All workers exist in the agency after setup; a second run adds nothing.
 const ids=(await query<{id:string}>("SELECT id FROM employees WHERE id = ANY($1)",[WERKERS.map(w=>w.id)])).map(r=>r.id);
 assert.equal(ids.length,WERKERS.length);
 assert.equal(await ensurePunchsiteTeam(),false);
 assert.match((await one<{title:string}>("SELECT title FROM employees WHERE id='ventures-online-sales'"))!.title,/Postvak/);
});

test('regels: 2 rondes inbegrepen, daarna EUR 9,99 excl. btw; klok in werkdagen; herinneringen eenmaal',()=>{
 assert.deepEqual([planRound(0).label,planRound(1).label],['Correctieronde 1 van 2','Correctieronde 2 van 2']);
 assert.equal(planRound(2).included,false);assert.match(planRound(2).label,/9,99 excl\. btw/);
 assert.equal(extraRoundGrossCents(),1209);
 assert.match(roundsLine(1),/nog één/);assert.match(roundsLine(2),/9,99/);
 const fri=new Date('2026-12-04T10:00:00Z');
 assert.equal(addWorkingDays(fri,1).toISOString().slice(0,10),'2026-12-07','vrijdag + 1 werkdag = maandag');
 assert.equal(lateness(fri,new Date('2026-12-07T10:00:00Z')),'op_tijd');
 assert.equal(lateness(fri,new Date('2026-12-08T10:00:00Z')),'elias');
 assert.equal(lateness(fri,new Date('2026-12-09T10:00:00Z')),'eigenaar');
 assert.equal(lateness(fri,new Date('2026-12-07T10:00:00Z'),true),'elias','spoed: 1 werkdag');
 const sent=new Date('2026-12-01T10:00:00Z');
 assert.equal(reminderDue(sent,new Date('2026-12-07T10:00:00Z'),[]),null);
 assert.equal(reminderDue(sent,new Date('2026-12-08T10:00:00Z'),[]),'reminder_1');
 assert.equal(reminderDue(sent,new Date('2026-12-08T10:00:00Z'),['reminder_1']),null);
 assert.equal(reminderDue(sent,new Date('2026-12-15T10:00:00Z'),['reminder_1']),'reminder_2');
 assert.equal(reminderDue(sent,new Date('2026-12-15T11:00:00Z'),['reminder_1','reminder_2']),null,'laatste mail niet op dezelfde dag');
 assert.equal(reminderDue(sent,new Date('2026-12-21T11:00:00Z'),['reminder_1','reminder_2']),'last_mail','14 werkdagen');
 assert.equal(reminderDue(sent,new Date('2027-01-15T11:00:00Z'),['reminder_1','reminder_2','last_mail']),null);
 for(const t of ['Akkoord','Perfect, mag online!','ok','Ja, prima'])assert.equal(isApprovalReply(t),true,t);
 for(const t of ['Akkoord maar de foto moet weg','Kan het logo groter?','Niet goed','Graag een andere kleur',''])assert.equal(isApprovalReply(t),false,t);
});

test('ronde 1 via de knop: teller, dubbele klik telt niet, Jules, bouwer, controle, nieuwe preview met wat aangepast is',async()=>{
 const ref='PSC0000001',token=await freshBuild(ref);
 await assert.rejects(customerDecision(token,false,'  '),/Schrijf kort/,'lege wens start niets');
 assert.match(renderPage((await getBuild(ref))!.site!,'winkel','home',{kind:'preview',base:'/site/'+token,token,status:'preview_sent',rounds:0})!,/Correctieronde 1 van 2/);
 await customerDecision(token,false,'De kop moet anders.');
 await customerDecision(token,false,'En de foto weg graag.');
 const list=await corrections(ref);
 assert.equal(list.length,1,'tweede klik hoort bij dezelfde ronde');
 assert.equal(list[0].round,1);assert.equal(list[0].status,'queued');assert.match(list[0].note,/foto weg/);
 assert.equal((await getBuild(ref))!.status,'correcting');
 const task=(await one<{agent_id:string;phase:string}>("SELECT agent_id,phase FROM assignments WHERE id=$1",['punchsite-correction-'+list[0].id]))!;
 assert.deepEqual(task,{agent_id:'ventures-online-build-winkel',phase:'punchsite_correction'},'dezelfde sectorbouwer');
 assert.ok((await outbox(ref)).some(m=>m.purpose==='site_update'&&/Correctieronde 1 van 2/.test(m.body)),'klant krijgt de ontvangstmelding');
 const {ask,phases}=fakeAsk([{wish:'Kop aanpassen',scope:'binnen'},{wish:'Webshop toevoegen',scope:'extra'}]);
 const done=(await runCorrection(list[0].id,'Bestelling '+ref,ask))!;
 assert.deepEqual(phases,['correction_read','correction_build','correction_check','correction_rules']);
 assert.equal(done.status,'sent');assert.deepEqual(done.done,['Kop aanpassen']);assert.deepEqual(done.outside,['Webshop toevoegen']);
 const b=(await getBuild(ref))!;
 assert.equal(b.status,'preview_sent');assert.equal(b.customer_rounds,1);assert.equal(b.site!.pages[0].heading,'Nieuwe kop');
 assert.equal((await one<{site:{pages:{heading:string}[]}}>("SELECT site FROM punchsite_versions WHERE reference=$1",[ref]))!.site.pages[0].heading,'Oude kop','vorige versie bewaard');
 const preview=(await outbox(ref)).filter(m=>m.purpose==='site_preview').at(-1)!;
 assert.match(preview.body,/Dit hebben we aangepast[\s\S]*Kop aanpassen/);assert.match(preview.body,/buiten uw pakket[\s\S]*Webshop/);assert.match(preview.body,/nog één correctieronde/);
 assert.doesNotMatch(preview.body,/^\s*[-–—]\s/m,'geen streepjes als opsomming');
});

test('niets binnen het pakket: ronde telt niet en gaat naar Brecht; afkeuring na herwerking ook naar Brecht',async()=>{
 const ref='PSC0000002',token=await freshBuild(ref);
 await customerDecision(token,false,'Ik wil een webshop erbij.');
 const c=(await corrections(ref))[0];
 const r=(await runCorrection(c.id,'Bestelling '+ref,fakeAsk([{wish:'Webshop',scope:'extra'}]).ask))!;
 assert.equal(r.status,'owner_review');assert.equal((await getBuild(ref))!.customer_rounds,0);assert.match((await getBuild(ref))!.blocker,/telt niet/);
 const ref2='PSC0000003',token2=await freshBuild(ref2);
 await customerDecision(token2,false,'Kop anders.');
 const c2=(await corrections(ref2))[0];
 const phases:string[]=[];
 const never:Ask=(async(_a:string,phase:string)=>{phases.push(phase);return phase==='correction_read'?{points:[{wish:'Kop',scope:'binnen'}]}:phase.startsWith('correction_build')||phase==='correction_fix'?site('x'):{approved:false,issues:['Punt niet verwerkt'],summary:'Nee'};}) as Ask;
 assert.equal((await runCorrection(c2.id,'x',never))!.status,'owner_review');
 assert.ok(phases.includes('correction_fix')&&phases.includes('correction_check_2'),'eerst één herwerking');
});

test('ronde 3: eerst online betalen (EUR 12,09 incl. btw), daarna start de bouwer; zonder sleutel een duidelijke blokkade',async()=>{
 const ref='PSC0000004';await freshBuild(ref);
 await setBuild(ref,{customer_rounds:2});
 await requestCorrection(ref,'Nog een kleine wijziging.','knop');
 let c=(await corrections(ref))[0];
 assert.equal(c.status,'awaiting_payment');assert.equal(c.included,false);
 assert.match((await getBuild(ref))!.blocker,/Koppeling nodig: Mollie-sleutel/);
 assert.equal(await one("SELECT id FROM assignments WHERE id=$1",['punchsite-correction-'+c.id]),undefined,'geen werk zonder betaling');
 const calls:{url:string;body?:string}[]=[];
 let paid=false;
 const mollie=(async(url:string,init?:RequestInit)=>{calls.push({url,body:init?.body as string});
  if(init?.method==='POST')return new Response(JSON.stringify({id:'pl_fixture1',_links:{paymentLink:{href:'https://payment-links.mollie.com/payment/fixture1'}}}));
  return new Response(JSON.stringify({id:'pl_fixture1',paidAt:paid?'2026-12-01T09:00:00Z':null}));}) as unknown as typeof fetch;
 await studioWatch(new Date(),mollie,'test_fixture');
 c=(await corrections(ref))[0];
 assert.equal(c.payment_url,'https://payment-links.mollie.com/payment/fixture1');
 assert.equal(JSON.parse(calls[0].body!).amount.value,'12.09');
 assert.ok((await outbox(ref)).some(m=>m.purpose==='site_update'&&/Betaal de extra ronde: https:\/\/payment-links\.mollie\.com/.test(m.body)));
 await studioWatch(new Date(),mollie,'test_fixture');
 assert.equal((await corrections(ref))[0].status,'awaiting_payment','niet betaald: wacht');
 paid=true;await studioWatch(new Date(),mollie,'test_fixture');
 c=(await corrections(ref))[0];
 assert.equal(c.status,'queued');assert.ok(c.paid_at);
 assert.ok(await one("SELECT id FROM assignments WHERE id=$1",['punchsite-correction-'+c.id]),'na betaling start de bouwer');
});

test('wachter: te laat eerst naar Elias, een werkdag later naar Brecht; herinneringen 5, 10 werkdagen en 14 dagen, dan rust',async()=>{
 const ref='PSC0000005',token=await freshBuild(ref);
 await customerDecision(token,false,'Andere kleur.');
 const c=(await corrections(ref))[0];
 const start=new Date(c.started_at!);
 assert.equal((await studioWatch(start)).late,0);
 await studioWatch(addWorkingDays(start,2));
 assert.equal((await corrections(ref))[0].escalated,'elias');
 await studioWatch(addWorkingDays(start,2));
 assert.equal((await corrections(ref))[0].escalated,'elias','eenmaal per stap');
 await studioWatch(addWorkingDays(start,3));
 assert.equal((await corrections(ref))[0].escalated,'eigenaar');assert.match((await getBuild(ref))!.blocker,/Eigenaarshandeling: correctieronde 1/);

 const ref2='PSC0000006';await freshBuild(ref2);
 const sent=new Date('2026-12-01T10:00:00Z');await setBuild(ref2,{preview_sent_at:sent.toISOString(),reminders:[]});
 await studioWatch(new Date('2026-12-08T11:00:00Z'));await studioWatch(new Date('2026-12-08T12:00:00Z'));
 await studioWatch(new Date('2026-12-15T11:00:00Z'));await studioWatch(new Date('2026-12-15T12:00:00Z'));
 await studioWatch(new Date('2026-12-21T11:00:00Z'));await studioWatch(new Date('2026-12-21T12:00:00Z'));
 const b=(await getBuild(ref2))!;
 assert.deepEqual(b.reminders,['reminder_1','reminder_2','last_mail']);assert.equal(b.status,'dormant');
 assert.equal((await outbox(ref2)).filter(m=>m.purpose==='site_update').length,3,'elke herinnering precies eenmaal');
 assert.equal((await studioWatch(new Date('2027-02-01T11:00:00Z'))).reminders,0,'daarna niets meer');
});

test('antwoord per mail: komt bij de juiste site, "akkoord" keurt goed, een wens opent een ronde, vreemden niet',async()=>{
 const ref='PSC0000007';await freshBuild(ref);
 assert.equal(await studioReplyReference('Re: Uw website is klaar om te bekijken ('+ref+')','vreemd@elders.example'),null);
 assert.equal(await studioReplyReference('Re: Uw website is klaar om te bekijken ('+ref+')','klant@fixture-bakkerij.example'),ref);
 assert.equal(await studioReplyReference('Gegevens '+ref+': factuur','klant@fixture-bakkerij.example'),null);
 const box=(await one<Mailbox>("SELECT * FROM agency_mailboxes WHERE id='mail-punchsite'"))!;
 const reply=(body:string):InboundMail=>({externalId:'1:'+randomUUID(),sender:'klant@fixture-bakkerij.example',subject:'Re: Uw website is klaar om te bekijken ('+ref+')',body,messageId:'<r-'+randomUUID()+'@fixture>',inReplyTo:'',receivedAt:new Date().toISOString(),automatic:false,uid:1,recipients:['info@punchsite.be']});
 const id=await ingestMail(box,reply('Het logo moet groter.\n\nOp 1 dec. schreef PunchSite:\n> oud bericht'));
 assert.equal((await one<{classification:string}>("SELECT classification FROM communication_cases WHERE id=$1",[id]))!.classification,'studio_reply');
 const list=await corrections(ref);
 assert.equal(list.length,1);assert.equal(list[0].source,'mail');assert.equal(list[0].note,'Het logo moet groter.','enkel het nieuwe deel van de mail');
 assert.equal(await one("SELECT id FROM assignments WHERE work_kind='mail_triage' AND brief LIKE $1",['%'+ref+'%']),undefined,'geen gewone triage erbovenop');
 const ref2='PSC0000008';await freshBuild(ref2);
 await fromCustomerMail(caseId,ref2,'Perfect, mag online!');
 assert.equal((await getBuild(ref2))!.status,'customer_approved');
});
