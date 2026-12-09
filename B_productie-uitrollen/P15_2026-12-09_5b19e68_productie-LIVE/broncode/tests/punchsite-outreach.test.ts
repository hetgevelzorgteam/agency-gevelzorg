import {test,before,after,beforeEach,mock} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {query,one,closeDatabase} from '../src/lib/db';
import {ensureCommunications,ingestMail,drainOutbox,setCommunicationPolicy,outreachMaxFor,companyOutreachPolicy,AUTO_OUTREACH_MAX_PER_DAY,type Mailbox} from '../src/lib/communications';
import {sealCommunicationSecret} from '../src/lib/communication-security';
import {ensureVenturesCompany} from '../src/lib/ventures-company';
import {applyCompanySplit} from '../src/lib/split-companies';
import {queueCompanyOutreach,setCompanyOutreachPolicy} from '../src/lib/auto-outreach';
import {punchsiteDailyLimit,contactAllowed,composeOutreach,composeFollowUp,composeSampleReply,hasDashSeparator,punchsiteReplyKind,analyseSite,copyrightYear,issuesFromText,genericCompanyAddress,nextWorkingDay,type SiteIssue} from '../src/lib/punchsite-outreach-rules';
import {parseProspectList,importProspects,checkProspects,punchsiteDryRun,punchsiteOutreachStats,inspectSite,lookupKboForms,parseKboPage,KboBlockedError,type Fetcher} from '../src/lib/punchsite-outreach';
import {validEnterpriseNumber,enterpriseNumberFromText} from '../src/lib/punchsite-outreach-rules';
import type {MailTransport,MailSend,InboundMail} from '../src/lib/mail-transport';

// Isolated fixtures only: fake mail server, fake websites on example domains, fixed clock. Nothing real is sent or fetched.
const sent:MailSend[]=[];
const transport:MailTransport={verify:async()=>{},scan:async()=>({uidValidity:'1',lastUid:0,messages:[]}),send:async(_c,input)=>{sent.push(input);return {id:'<ps-'+input.id+'@punchsite.be>',response:'fixture'};}};
const MONDAY_10H=new Date('2026-12-07T09:00:00Z');
const box=async()=>(await one<Mailbox>("SELECT * FROM agency_mailboxes WHERE id='mail-punchsite'"))!;

before(async()=>{
 process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),'agency-punchsite-outreach-')),'postgres');
 delete process.env.DATABASE_URL;delete process.env.VERCEL;delete process.env.OPENAI_API_KEY;
 process.env.AGENCY_COMMUNICATION_KEY=Buffer.alloc(32,6).toString('base64');
 await ensureCommunications();await ensureVenturesCompany('test-owner');await applyCompanySplit('test-owner');await ensureCommunications();
 await query("UPDATE agency_mailboxes SET status='connected',connected_at=now(),credentials=$1 WHERE id='mail-punchsite'",[sealCommunicationSecret({email:'info@punchsite.be',password:'Isolated-Test-Password',login:'eigenaar@punchsite.be'})]);
});
beforeEach(async()=>{
 sent.length=0;mock.timers.reset();
 for(const t of ['punchsite_samples','punchsite_prospects'])await query(`DELETE FROM ${t}`).catch(()=>undefined);
 await query("DELETE FROM communication_outbox WHERE company_id='punchsite'");await query("DELETE FROM communication_cases WHERE company_id='punchsite'");
 await query("DELETE FROM outreach_drafts WHERE company_id='punchsite'");await query("DELETE FROM lead_events WHERE company_id='punchsite'");
 await query("DELETE FROM assignments WHERE id LIKE 'punchsite-sample-%'");
 await query("DELETE FROM leads WHERE company_id='punchsite'");await query('DELETE FROM suppression');
 await setCommunicationPolicy({enabled:true,b2bContinuous:true,autoHandoff:true},'test-owner');
 await query("DELETE FROM settings WHERE key='auto_outreach_policy:punchsite'");
});
after(async()=>{mock.timers.reset();await closeDatabase();});

/** A prospect as the agency's own check leaves it: site checked, issue found, address published. */
async function prospect(name:string,domain:string,o:{country?:'BE'|'NL';legalForm?:string;issues?:SiteIssue[];email?:string}={}){
 const id=randomUUID(),email=o.email||'info@'+domain;
 await importProspects([{name,town:'Gent',domain,issues:o.issues||[{kind:'no_https'}],email,source:'https://gids.example/lijst',sector:'bouw'}],{country:o.country||'BE',foundAt:'2026-11-30',actor:'test'});
 const lead=(await one<{id:string}>("SELECT id FROM leads WHERE company_id='punchsite' AND canonical_domain=$1",[domain]))!;
 await query("UPDATE leads SET verified_at=now(),qualified=true,status='researched',legal_form=$2,email_kind='generic_entity_published' WHERE id=$1",[lead.id,o.legalForm??'BV']);
 await query("UPDATE punchsite_prospects SET checked_at=now() WHERE lead_id=$1",[lead.id]);
 return lead.id||id;
}
async function enable(dailyLimit?:number){await setCompanyOutreachPolicy('punchsite',{enabled:true,dailyLimit},'test-owner');}
async function setRampStart(day:string){await query("UPDATE settings SET value=jsonb_set(value,'{rampStart}',to_jsonb($1::text)) WHERE key='auto_outreach_policy:punchsite'",[day]);}

// ── Limits ────────────────────────────────────────────────────────────────────────────────────────────────────
test('opbouw per werkdag: week 1 25, week 2 50, daarna 100, en nooit boven 100',()=>{
 assert.equal(punchsiteDailyLimit('2026-12-07','2026-12-07'),25);
 assert.equal(punchsiteDailyLimit('2026-12-07','2026-12-11'),25);
 assert.equal(punchsiteDailyLimit('2026-12-07','2026-12-14'),50);
 assert.equal(punchsiteDailyLimit('2026-12-07','2026-12-18'),50);
 assert.equal(punchsiteDailyLimit('2026-12-07','2026-12-21'),100);
 assert.equal(punchsiteDailyLimit('2026-12-07','2027-06-01',500),100,'de harde bovengrens is 100, wat er ook ingesteld is');
 assert.equal(punchsiteDailyLimit('2026-12-07','2027-06-01',40),40,'een lager eigen maximum van de eigenaar telt');
 assert.equal(punchsiteDailyLimit('2026-12-07','2026-12-01'),25,'een dag voor de start telt als week 1');
});

test('limiet per onderneming: GevelZorg en de merken blijven op 25, PunchSite hoogstens 100',async()=>{
 assert.equal(outreachMaxFor('gevelzorg'),25);assert.equal(AUTO_OUTREACH_MAX_PER_DAY,25);
 assert.equal(outreachMaxFor('punchsite'),100);
 await assert.rejects(setCompanyOutreachPolicy('punchsite',{enabled:true,dailyLimit:101},'test-owner'),/hoogstens 100/);
 await assert.rejects(setCompanyOutreachPolicy('irondeal',{enabled:true,dailyLimit:5},'test-owner'),/IronDeal/);
 await enable();
 mock.timers.enable({apis:['Date'],now:MONDAY_10H});
 await setRampStart('2026-12-07');
 assert.equal((await companyOutreachPolicy('punchsite',new Date()))?.dailyLimit,25);
 await setRampStart('2026-11-16');
 assert.equal((await companyOutreachPolicy('punchsite',new Date()))?.dailyLimit,100);
});

test('de wachtrij houdt zich aan het dagmaximum van de opbouw, ook met herinneringen erbij',async()=>{
 for(let i=0;i<30;i++)await prospect('Bouw Fixture '+i+' BV','bouw-'+i+'.example');
 await enable();
 mock.timers.enable({apis:['Date'],now:MONDAY_10H});
 await setRampStart('2026-12-07');
 const first=await queueCompanyOutreach('punchsite',new Date());
 assert.equal(first.status,'queued');assert.equal(first.queued,25);
 assert.equal((await queueCompanyOutreach('punchsite',new Date())).status,'daily_limit');
 for(let i=0;i<5;i++)await drainOutbox(transport);
 assert.equal(sent.length,25);
 assert.ok(sent.every(m=>m.email==='info@punchsite.be'),'alles vertrekt vanaf info@punchsite.be');
});

// ── Legal filter ──────────────────────────────────────────────────────────────────────────────────────────────
test('juridische filter: BE alleen rechtspersonen, NL alleen BV en NV, onbekend nooit',()=>{
 const be=(legalForm:string)=>contactAllowed({country:'BE',legalForm,email:'info@zaak.example',domain:'zaak.example'}).allowed;
 const nl=(legalForm:string)=>contactAllowed({country:'NL',legalForm,email:'info@zaak.example',domain:'zaak.example'}).allowed;
 assert.equal(be('BV'),true);assert.equal(be('NV'),true);assert.equal(be('CV'),true);assert.equal(be('VZW'),true);
 assert.equal(be('VOF'),false);assert.equal(be('eenmanszaak'),false);assert.equal(be(''),false);
 assert.equal(nl('BV'),true);assert.equal(nl('NV'),true);
 assert.equal(nl('CV'),false,'een Nederlandse CV heeft beherende vennoten: eerst toestemming');
 assert.equal(nl('VOF'),false);assert.equal(nl('eenmanszaak'),false);assert.equal(nl(''),false);
 assert.match(contactAllowed({country:'NL',legalForm:'',email:'info@zaak.example',domain:'zaak.example'}).reason,/onbekend/);
 assert.equal(contactAllowed({country:'BE',legalForm:'BV',email:'jan@zaak.example',domain:'zaak.example'}).allowed,false,'persoonlijk adres nooit');
 assert.equal(contactAllowed({country:'BE',legalForm:'BV',email:'info@gmail.com',domain:'zaak.example'}).allowed,false,'adres op een ander domein nooit');
 assert.equal(genericCompanyAddress('contact@shop.zaak.example','zaak.example'),true);
});

test('een NL-eenmanszaak, een NL-zaak zonder rechtsvorm en een BE-vof worden nooit gemaild',async()=>{
 await prospect('Kapper Fixture','kapper-nl.example',{country:'NL',legalForm:'eenmanszaak'});
 await prospect('Onbekend Fixture','onbekend-nl.example',{country:'NL',legalForm:''});
 await prospect('Vof Fixture','vof-be.example',{country:'BE',legalForm:'VOF'});
 await prospect('Studio Fixture B.V.','studio-nl.example',{country:'NL',legalForm:'BV',issues:[{kind:'not_mobile'}]});
 await enable();mock.timers.enable({apis:['Date'],now:MONDAY_10H});
 assert.equal((await queueCompanyOutreach('punchsite',new Date())).queued,1);
 for(let i=0;i<5;i++)await drainOutbox(transport);
 assert.deepEqual(sent.map(m=>m.recipient),['info@studio-nl.example']);
 assert.match(sent[0].body,/mobiel/);assert.doesNotMatch(sent[0].body,/\bgsm\b/,'Nederlandse mail zegt mobiel, niet gsm');
 const held=(await punchsiteDryRun(new Date())).held.map(h=>h.reason).join('\n');
 assert.match(held,/eenmanszaak/);assert.match(held,/onbekend/);assert.match(held,/VOF/);
});

// ── Mail text ─────────────────────────────────────────────────────────────────────────────────────────────────
test('mailtekst: één opmerking over de eigen site, vanaf €175 excl. btw, punchsite.be, gratis voorbeeld, afmelden, geen naam of telefoon',()=>{
 const be=composeOutreach({name:'Dakwerken Fixture',domain:'dak.example',country:'BE',issues:[{kind:'old_copyright',year:2015},{kind:'not_mobile'}]});
 assert.match(be.body,/gsm schaalt dak\.example niet mee/,'het belangrijkste probleem komt in de mail');
 assert.doesNotMatch(be.body,/2015/,'maar slechts één opmerking');
 for(const must of [/vanaf €175 excl\. btw/,/punchsite\.be/,/Antwoord gewoon, dan maken we gratis een eerste voorbeeld/,/Het team van PunchSite\ninfo@punchsite\.be/,/afmelden/])assert.match(be.body,must);
 for(const never of [/Brecht/,/De Lille/,/\+32|04\d\d/,/BE ?0799/,/btw BE/i,/straat|laan /i])assert.doesNotMatch(be.body,never);
 assert.equal(hasDashSeparator(be.body),false,'geen streepjes');
 const nl=composeOutreach({name:'Studio B.V.',domain:'s.example',country:'NL',issues:[{kind:'no_https'}]});
 assert.match(nl.body,/^Beste,/);assert.match(nl.body,/mobiel/);assert.doesNotMatch(nl.body,/gsm|kmo/);
 assert.throws(()=>composeOutreach({name:'X',domain:'x.example',country:'BE',issues:[]}),'zonder probleem geen mail');
 const reply=composeSampleReply({country:'BE',name:'X'});
 assert.match(reply,/https:\/\/punchsite\.be\/bestellen/);assert.match(reply,/voorbeeld/);
 assert.equal(hasDashSeparator(composeFollowUp({country:'NL',previous:be.body})),false);
});

test('sitecontrole: geen https, geen doorverwijzing, niet mobiel, copyright ouder dan 2020',async()=>{
 assert.equal(copyrightYear('<footer>&copy; 2012 - 2018 Fixture BV</footer>'),2018);
 assert.equal(copyrightYear('<p>Copyright 2024</p>'),2024);
 const old=analyseSite({httpsWorks:false,httpRedirectsToHttps:null,html:'<html><body>© 2015</body></html>'});
 assert.deepEqual(old.map(i=>i.kind),['no_https','not_mobile','old_copyright']);
 const fine=analyseSite({httpsWorks:true,httpRedirectsToHttps:true,html:'<meta name="viewport" content="width=device-width"><p>© 2025</p>'});
 assert.deepEqual(fine,[]);
 assert.deepEqual(issuesFromText('opent op http, geen doorverwijzing naar https').map(i=>i.kind),['http_no_redirect']);
 assert.deepEqual(issuesFromText('opent op http, niet gsm-vriendelijk, copyright 2011').map(i=>i.kind),['no_https','not_mobile','old_copyright']);
 const pages:Record<string,{status:number;location?:string;body?:string}>={
  'https://oud.example/':{status:0},'http://oud.example/':{status:200,body:'<html><a href="/contact">Contact</a> © 2014 Oud Fixture BV</html>'},
  'http://oud.example/robots.txt':{status:404},'http://oud.example/contact':{status:200,body:'Mail ons: info@oud.example'}};
 const fetcher:Fetcher=async(url,init)=>{const p=pages[url];if(!p||p.status===0)throw new Error('closed');return {status:init.redirect==='manual'&&p.location?301:p.status,location:p.location||null,url,body:p.body||''};};
 const site=await inspectSite('oud.example',fetcher,async()=>true);
 assert.equal(site.httpsWorks,false);assert.equal(site.generalEmail,'info@oud.example');assert.equal(site.legalForm,'BV');
 assert.deepEqual(analyseSite(site).map(i=>i.kind),['no_https','not_mobile','old_copyright']);
 // The agency's own check overrides the list: here it stores the issues and the published address.
 await importProspects([{name:'Oud Fixture',town:'Gent',domain:'oud.example',issues:[],email:'info@oud.example',source:'https://gids.example',sector:'bouw'}],{country:'BE',foundAt:'2026-11-30',actor:'test'});
 assert.equal((await checkProspects({fetcher,checkHost:async()=>true})).outdated,1);
 const lead=(await one<{qualified:boolean;legal_form:string}>("SELECT qualified,legal_form FROM leads WHERE canonical_domain='oud.example'"))!;
 assert.equal(lead.qualified,true);assert.equal(lead.legal_form,'BV');
});

test('de voorproef-lijst van 30 november levert 28 zaken met website, bevinding, algemeen adres en bron',async()=>{
 const file='C:/Users/delil/Documents/ChatGPT/Zorg-merken/online-merken/werving/voorproef-lijst.md';
 let text='';try{text=await readFile(file,'utf8');}catch{return;}
 const rows=parseProspectList(text);
 assert.equal(rows.length,28);
 assert.ok(rows.every(r=>r.domain&&r.email.includes('@')&&r.source&&r.issues.length>0));
 assert.deepEqual([...new Set(rows.map(r=>r.sector))].sort(),['beauty','bouw','horeca']);
});

// ── Replies and follow-up ─────────────────────────────────────────────────────────────────────────────────────
async function sendOne(domain='antwoord.example'){
 const lead=await prospect('Antwoord Fixture BV',domain);
 await enable();mock.timers.enable({apis:['Date'],now:MONDAY_10H});
 await queueCompanyOutreach('punchsite',new Date());await drainOutbox(transport);
 const out=(await one<{provider_id:string;case_id:string}>("SELECT provider_id,case_id FROM communication_outbox WHERE company_id='punchsite' AND purpose='outreach' AND status='sent'"))!;
 return {lead,...out};
}
const reply=(from:string,body:string,inReplyTo:string):InboundMail=>({externalId:'1:'+randomUUID(),sender:from,subject:'Re: Uw website',body,messageId:'<r-'+randomUUID()+'@x.example>',inReplyTo,receivedAt:new Date().toISOString(),automatic:false,uid:1,recipients:['info@punchsite.be']});

test('reactie op afmelden: zaak op de bloklijst, geen herinnering, nooit meer een eerste contact',async()=>{
 const {lead,provider_id}=await sendOne();
 await ingestMail(await box(),reply('info@antwoord.example','afmelden',provider_id));
 assert.ok(await one("SELECT address FROM suppression WHERE company_id='punchsite' AND address='info@antwoord.example'"));
 assert.equal((await one<{objection:string}>('SELECT objection FROM leads WHERE id=$1',[lead]))!.objection!=='',true);
 mock.timers.setTime(new Date('2026-12-14T09:00:00Z').getTime());
 await queueCompanyOutreach('punchsite',new Date());
 assert.equal((await one<{count:number}>("SELECT count(*)::int count FROM communication_outbox WHERE company_id='punchsite' AND purpose='follow_up'"))!.count,0);
});

test('hoogstens één herinnering, na 5 werkdagen, en alleen zonder antwoord',async()=>{
 await sendOne();
 const count=async()=>(await one<{count:number}>("SELECT count(*)::int count FROM communication_outbox WHERE company_id='punchsite' AND purpose='follow_up'"))!.count;
 // Friday of the same week: only 4 working days later, no reminder.
 await query("UPDATE communication_outbox SET sent_at=now()-interval '4 days' WHERE company_id='punchsite' AND purpose='outreach'");
 await queueCompanyOutreach('punchsite',new Date());assert.equal(await count(),0);
 // Monday a week later: 5 working days, one reminder.
 await query("UPDATE communication_outbox SET sent_at=now()-interval '7 days' WHERE company_id='punchsite' AND purpose='outreach'");
 await queueCompanyOutreach('punchsite',new Date());assert.equal(await count(),1);
 await queueCompanyOutreach('punchsite',new Date());assert.equal(await count(),1,'nooit een tweede herinnering');
 for(let i=0;i<5;i++)await drainOutbox(transport);
 const f=sent.find(m=>m.subject?.startsWith('Re:'))!;assert.match(f.body,/herinnering/);assert.match(f.body,/afmelden/);assert.doesNotMatch(f.body,/Brecht/);
 assert.equal(nextWorkingDay('2026-12-04'),'2026-12-07','na vrijdag komt maandag');
});

test('een antwoord stopt de herinnering; een positief antwoord wordt een taak voor Jules met concept en bestellink',async()=>{
 const {lead,provider_id}=await sendOne('positief.example');
 assert.equal(punchsiteReplyKind('Geen interesse, bedankt.'),'negative');
 assert.equal(punchsiteReplyKind('Ja graag, stuur maar een voorbeeld!'),'positive');
 assert.equal(punchsiteReplyKind('Wat kost een webshop?'),'unclear');
 // A refusal that mentions "voorbeeld" must never start a (paid) sample build.
 for(const nee of ['Geen behoefte aan een voorbeeld.','Wij hoeven geen voorbeeld, dank u.','Liever niet, we hebben een goede site.','Geen nood aan een nieuwe website.','Gelieve ons niet meer te mailen.'])assert.equal(punchsiteReplyKind(nee),'negative',nee);
 const caseId=await ingestMail(await box(),reply('info@positief.example','Ja graag, maak maar een voorbeeld.',provider_id));
 const c=(await one<{classification:string;human_owned:boolean}>('SELECT classification,human_owned FROM communication_cases WHERE id=$1',[caseId]))!;
 assert.equal(c.classification,'sample_request');
 const task=(await one<{agent_id:string;brief:string;status:string;phase:string}>("SELECT agent_id,brief,status,phase FROM assignments WHERE id=$1",['punchsite-sample-'+caseId]))!;
 // Owner 30 Nov 2026: the builder of the prospect's sector builds a real example site (punchsite-growth.ts).
 assert.match(task.agent_id,/^ventures-online-(build-[a-z]+|executor)$/,'de taak is voor de sectorbouwer');assert.equal(task.phase,'punchsite_sample');
 assert.match(task.brief,/VOORBEELD maken, zonder betaling/);assert.match(task.brief,/Niets versturen/);
 const draft=(await one<{status:string;body:string;recipient:string}>("SELECT status,body,recipient FROM communication_outbox WHERE idempotency_key=$1",['punchsite-sample-reply:'+caseId]))!;
 assert.equal(draft.status,'draft','het concept vertrekt niet zonder goedkeuring');
 assert.match(draft.body,/https:\/\/punchsite\.be\/bestellen/);assert.equal(draft.recipient,'info@positief.example');
 assert.equal((await one<{status:string}>('SELECT status FROM leads WHERE id=$1',[lead]))!.status,'interested');
 await query("UPDATE communication_outbox SET sent_at=now()-interval '8 days' WHERE company_id='punchsite' AND purpose='outreach'");
 await queueCompanyOutreach('punchsite',new Date());
 assert.equal((await one<{count:number}>("SELECT count(*)::int count FROM communication_outbox WHERE company_id='punchsite' AND purpose='follow_up'"))!.count,0,'na een antwoord geen herinnering');
 const stats=await punchsiteOutreachStats();
 assert.equal(stats.replies,1);assert.equal(stats.samples,1);assert.equal(stats.sent,1);
});

test('een "Gegevens PS..."- of bestelmail van een benaderde zaak is nooit een wervingsantwoord',async()=>{
 const {provider_id}=await sendOne('klant.example');
 const m={...reply('info@klant.example','Ja graag, hier mijn gegevens.',provider_id),subject:'Gegevens PS1A2B3C4D'};
 const caseId=await ingestMail(await box(),m);
 const c=(await one<{classification:string}>('SELECT classification FROM communication_cases WHERE id=$1',[caseId]))!;
 assert.notEqual(c.classification,'sample_request');
 assert.equal((await one<{count:number}>("SELECT count(*)::int count FROM assignments WHERE id LIKE 'punchsite-sample-%'"))!.count,0);
});

test('droge proef toont de mails van de volgende werkdag zonder iets te schrijven of te versturen',async()=>{
 await prospect('Proef Fixture BV','proef.example');
 mock.timers.enable({apis:['Date'],now:new Date('2026-12-04T15:00:00Z')});
 const before=(await one<{count:number}>('SELECT count(*)::int count FROM communication_outbox'))!.count;
 const run=await punchsiteDryRun(new Date());
 assert.equal(run.day,'2026-12-07');assert.equal(run.limit,25);assert.equal(run.policyOn,false);
 assert.equal(run.mails.length,1);assert.match(run.mails[0].body,/Het team van PunchSite/);
 assert.equal((await one<{count:number}>('SELECT count(*)::int count FROM communication_outbox'))!.count,before);
 assert.equal(sent.length,0);
});

// ── KBO public search (legal form without the Open Data file) ─────────────────────────────────────────────────
const kboHtml=(type:string,form:string,status='Actief')=>`<table><tr><td>Status:</td><td><span>${status}</span></td></tr><tr><td>Type entiteit:</td><td>${type}</td></tr>${form?`<tr><td>Rechtsvorm:</td><td>${form}<br><span>Sinds 1 januari 2020</span></td></tr>`:''}<tr><td>Aantal vestigingseenheden (VE):</td></tr></table>`;
test('ondernemingsnummer: modulo 97, nooit een telefoonnummer',()=>{
 assert.equal(validEnterpriseNumber('0202239951'),true);assert.equal(validEnterpriseNumber('0202239952'),false);
 assert.equal(enterpriseNumberFromText('Fixture BV · BTW BE 0202.239.951 · info@x.example'),'0202239951');
 assert.equal(enterpriseNumberFromText('Ondernemingsnummer: 0202239951'),'0202239951');
 assert.equal(enterpriseNumberFromText('Steenweg 26, 9090 Melle BE 0202239951 Tel 09 123 45 67'),'0202239951','BE na een gemeente, zonder punten');
 assert.equal(enterpriseNumberFromText('BTW-nr. BE0202.239.951'),'0202239951');
 assert.equal(enterpriseNumberFromText('Bel ons op 0470 98 70 76 of 0470987076'),'','een gsm-nummer is geen ondernemingsnummer');
 assert.equal(enterpriseNumberFromText('BTW BE 0202.239.951 en partner BE 0403.170.701'),'','twee ondernemingen: geen keuze');
});
test('KBO-pagina: rechtsvorm, natuurlijk persoon, en stoppen bij een CAPTCHA',()=>{
 assert.deepEqual(parseKboPage(kboHtml('Rechtspersoon','Besloten vennootschap')),{status:'Actief',entityType:'Rechtspersoon',legalFormText:'Besloten vennootschap',form:'BV'});
 assert.equal(parseKboPage(kboHtml('Rechtspersoon','Naamloze vennootschap van publiek recht'))?.form,'NV');
 assert.equal(parseKboPage(kboHtml('Natuurlijk persoon',''))?.form,'eenmanszaak');
 assert.equal(parseKboPage(kboHtml('Rechtspersoon','Vennootschap onder firma'))?.form,'','vof is geen toegelaten rechtspersoon');
 assert.throws(()=>parseKboPage('<p>Please complete the CAPTCHA</p>'),KboBlockedError);
 assert.throws(()=>parseKboPage('<p>Onderhoud</p>'),KboBlockedError,'een onverwachte pagina stopt ook');
});
test('KBO-opvraging geeft rechtsvorm met bron en datum; een blokkade stopt de ronde zonder iets te omzeilen',async()=>{
 const a=await prospect('Kbo Een','kbo-een.example',{legalForm:''}),b=await prospect('Kbo Twee','kbo-twee.example',{legalForm:'BV'}),c=await prospect('Kbo Drie','kbo-drie.example',{legalForm:''});
 await query("UPDATE punchsite_prospects SET enterprise_number=$2 WHERE lead_id=$1",[a,'0202239951']);
 await query("UPDATE punchsite_prospects SET enterprise_number=$2 WHERE lead_id=$1",[b,'0403170701']);
 await query("UPDATE punchsite_prospects SET enterprise_number=$2 WHERE lead_id=$1",[c,'0417497106']);
 const asked:string[]=[];
 const pages:Record<string,string>={'0202239951':kboHtml('Rechtspersoon','Besloten vennootschap'),'0403170701':kboHtml('Natuurlijk persoon','')};
 const r=await lookupKboForms({pauseMs:0,fetch:async url=>{const n=/ondernemingsnummer=(\d+)/.exec(url)![1];asked.push(n);return pages[n]?{status:200,body:pages[n]}:{status:200,body:'<p>captcha</p>'};}});
 assert.equal(r.looked,2);assert.equal(r.legalPerson,1);assert.equal(r.notAllowed,1);assert.match(r.stopped,/CAPTCHA/);
 assert.equal(asked.length,3,'na de blokkade geen nieuwe opvraging');
 assert.equal((await one<{legal_form:string}>('SELECT legal_form FROM leads WHERE id=$1',[a]))!.legal_form,'BV');
 assert.equal((await one<{legal_form:string}>('SELECT legal_form FROM leads WHERE id=$1',[b]))!.legal_form,'eenmanszaak','het register gaat voor de voettekst');
 assert.match((await one<{legal_form_source:string}>('SELECT legal_form_source FROM punchsite_prospects WHERE lead_id=$1',[a]))!.legal_form_source,/^KBO publieke zoekfunctie \d{4}-\d{2}-\d{2} \(https:\/\/kbopub/);
 assert.equal((await one<{kbo_checked_at:string|null}>('SELECT kbo_checked_at FROM punchsite_prospects WHERE lead_id=$1',[c]))!.kbo_checked_at,null,'de geblokkeerde zaak blijft onbekend');
 const run=await punchsiteDryRun(new Date());
 assert.deepEqual(run.mails.map(m=>m.name),['Kbo Een']);
});
