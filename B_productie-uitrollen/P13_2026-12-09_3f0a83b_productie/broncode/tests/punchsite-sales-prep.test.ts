import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {query,one,closeDatabase} from '../src/lib/db';
import {assessDossier,duplicates,selectBatch,siteObjections,bouncedRecipient,hardBounce,scaleDecision,type DossierInput} from '../src/lib/punchsite-dossiers';
import {wantsSample,composeWarmIntro,sectorExample,intakeSocialMessage,prepareWarmIntro,recordConversationPayment,recordCaseConsent,channelStats,SOCIAL_ROLES} from '../src/lib/punchsite-social';
import {hasDashSeparator} from '../src/lib/punchsite-outreach-rules';
import {WERKERS,LIJNEN,auditLines} from '../src/lib/punchsite-team';

// Masterprompt 30 nov 2026, chat C: dossierregister, warme introducties en social naar verkoopdossier. Alleen fixtures.
const base:DossierInput={name:'Bouw Voorbeeld',domain:'bouw.example',email:'info@bouw.example',country:'BE',sector:'bouw',source:'https://gids.example/bouw',foundAt:'2026-11-29',
 siteChecked:true,siteReachable:true,emailPublished:true,issues:[{kind:'no_https'}],enterpriseNumber:'0799832009',
 kbo:{checkedOn:'2026-11-30',entityType:'Rechtspersoon',form:'BV',active:true,source:'KBO publieke zoekfunctie 2026-11-30'},
 siteLegalForm:'',siteText:'Welkom bij ons bouwbedrijf',suppressed:false,duplicateOf:''};

test('dossier: alleen een actieve rechtspersoon uit de KBO met alles in orde is voorlopig geschikt',()=>{
 const d=assessDossier(base);
 assert.equal(d.status,'voorlopig geschikt');assert.equal(d.contactCategory,'rechtspersoon, algemeen adres');
 assert.match(d.channel,/na vrijgave door Brecht/);assert.deepEqual(d.objections,[]);
});

test('dossier: rechtsvorm alleen van de eigen site blijft in beoordeling (rechtsvorm geeft geen toestemming)',()=>{
 const d=assessDossier({...base,kbo:null,siteLegalForm:'BV'});
 assert.equal(d.status,'in beoordeling');assert.ok(d.missing.some(m=>/niet in de KBO nagekeken/.test(m)));
 const noNr=assessDossier({...base,kbo:null,enterpriseNumber:'',siteLegalForm:'BV'});
 assert.equal(noNr.status,'in beoordeling');assert.ok(noNr.missing.includes('geen ondernemingsnummer op de eigen site'));
});

test('dossier: eenmanszaak afgewezen zonder KBO-persoonsgegevens over te nemen',()=>{
 const d=assessDossier({...base,kbo:{checkedOn:'2026-11-30',entityType:'Natuurlijk persoon',form:'eenmanszaak',active:true,source:'KBO'}});
 assert.equal(d.status,'afgewezen');assert.equal(d.enterpriseNumber,'');assert.equal(d.contactCategory,'natuurlijk persoon');
 assert.match(d.legalFormSource,/verder niets bewaard/);
});

test('dossier: afmeldlijst, dubbel, bezwaar, niet actief en persoonlijk adres zijn een harde nee',()=>{
 assert.equal(assessDossier({...base,suppressed:true}).status,'afgewezen');
 assert.equal(assessDossier({...base,duplicateOf:'Ander'}).status,'afgewezen');
 assert.equal(assessDossier({...base,siteText:'Acquisitie naar aanleiding van deze website wordt niet op prijs gesteld.'}).status,'afgewezen');
 assert.equal(assessDossier({...base,kbo:{...base.kbo!,active:false}}).status,'afgewezen');
 assert.equal(assessDossier({...base,email:'jan@bouw.example'}).status,'afgewezen');
 assert.deepEqual(siteObjections('Geen reclame aub. Pas de démarchage.'),['vraagt geen reclame','pas de démarchage']);
 assert.deepEqual(siteObjections('Wij bouwen sinds 1990 woningen.'),[]);
});

test('dossier: geen vastgesteld probleem of adres niet op de site: in beoordeling',()=>{
 assert.equal(assessDossier({...base,issues:[]}).status,'in beoordeling');
 assert.equal(assessDossier({...base,emailPublished:false}).status,'in beoordeling');
 assert.equal(assessDossier({...base,siteReachable:false}).status,'in beoordeling');
});

test('ontdubbeling op adres en domein en batch met limiet',()=>{
 const d=duplicates([{name:'A',email:'info@a.be',domain:'a.be'},{name:'B',email:'info@a.be',domain:'b.be'},{name:'C',email:'info@c.be',domain:'www.a.be'},{name:'D',email:'info@d.be',domain:'d.be'}]);
 assert.deepEqual([...d.entries()],[[1,'A'],[2,'A']]);
 const ok=assessDossier(base),wait=assessDossier({...base,kbo:null});
 const {batch,later}=selectBatch([ok,wait,{...ok,name:'Twee'},{...ok,name:'Drie'}],2);
 assert.deepEqual(batch.map(b=>b.name),['Bouw Voorbeeld','Twee']);assert.equal(later.length,1);
 assert.equal(selectBatch([ok,{...ok,name:'X'}],5,1).batch.length,1);
});

test('bounce: ontvanger uit DSN, harde bounce, en opschalen alleen op meting',()=>{
 const dsn={from:'MAILER-DAEMON@mx.example',subject:'Undelivered Mail Returned to Sender',body:'Final-Recipient: rfc822; info@weg.example\nStatus: 5.1.1 user unknown'};
 assert.equal(bouncedRecipient(dsn),'info@weg.example');assert.ok(hardBounce(dsn.body));
 assert.equal(bouncedRecipient({from:'klant@zaak.example',subject:'Re: Uw website',body:'Graag een voorbeeld'}),'');
 assert.equal(hardBounce('452 4.2.2 mailbox full'),false);
 assert.equal(scaleDecision({sent:30,bounced:0,complaints:1,replies:2,positive:1,paid:0},25,50).action,'pauze');
 assert.equal(scaleDecision({sent:40,bounced:3,complaints:0,replies:1,positive:0,paid:0},25,50).action,'pauze');
 assert.deepEqual(scaleDecision({sent:20,bounced:0,complaints:0,replies:1,positive:1,paid:0},25,50).nextLimit,25);
 assert.equal(scaleDecision({sent:120,bounced:1,complaints:0,replies:4,positive:2,paid:1},25,50).action,'opschalen');
 assert.equal(scaleDecision({sent:120,bounced:1,complaints:0,replies:0,positive:0,paid:0},25,50).action,'gelijk houden');
});

test('warme introductie: concept uit de masterprompt, geverifieerde prijs, sectorvoorbeeld, geen streepjes',()=>{
 const t=composeWarmIntro({voornaam:'An',sector:'Dakwerken'});
 assert.match(t,/^Dag An,/);assert.match(t,/vanaf €175 excl\. btw/);assert.match(t,/punchsite\.be\/websites\/bouw/);
 assert.equal(hasDashSeparator(t),false);assert.doesNotMatch(t,/\+32|straat|review/i);
 assert.equal(sectorExample('kapsalon'),'https://punchsite.be/websites/kappers');assert.equal(sectorExample('boekhouder'),'https://punchsite.be/voorbeelden');
});

test('CTA "Stuur VOORBEELD" herkend, "geen voorbeeld" niet',()=>{
 assert.ok(wantsSample('Stuur VOORBEELD'));assert.ok(wantsSample('graag een voorbeeldje'));
 assert.equal(wantsSample('mooie video!'),false);assert.equal(wantsSample('nee, geen voorbeeld nodig'),false);
});

test('rollen staan op bestaande profielen en de social-lijn sluit in het taakbord',()=>{
 const ids=new Set(WERKERS.map(w=>w.id));
 for(const r of SOCIAL_ROLES)assert.ok(ids.has(r.id),r.rol+' heeft geen profiel');
 assert.ok(LIJNEN.some(l=>l.id==='social'));
 const a=auditLines();assert.deepEqual(a.gaps,[]);assert.deepEqual(a.unchecked,[]);assert.deepEqual(a.broken,[]);
});

before(async()=>{
 process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),'agency-punchsite-sales-prep-')),'postgres');
 delete process.env.DATABASE_URL;delete process.env.OPENAI_API_KEY;
 const {ensureCommunications}=await import('../src/lib/communications');
 const {ensureVenturesCompany}=await import('../src/lib/ventures-company');
 const {applyCompanySplit}=await import('../src/lib/split-companies');
 await ensureCommunications();await ensureVenturesCompany('test-owner');await applyCompanySplit('test-owner');
});
after(async()=>{await closeDatabase();});

test('intern testbericht met "Stuur VOORBEELD" landt in een verkoopdossier en wordt per kanaal gemeten',async()=>{
 const first=await intakeSocialMessage({channel:'instagram',handle:'@bakkerij.test',text:'Mooie video!',actor:'test'});
 assert.equal(first.dossierId,null);
 const r=await intakeSocialMessage({channel:'instagram',handle:'@Bakkerij.Test',text:'Stuur VOORBEELD',name:'Bakkerij Test',sector:'horeca',actor:'test'});
 assert.equal(r.leadId,first.leadId);assert.ok(r.dossierId);
 const task=await one<{status:string;agent_id:string;brief:string;phase:string}>('SELECT status,agent_id,brief,phase FROM assignments WHERE id=$1',[r.dossierId]);
 assert.equal(task?.status,'waiting_approval');assert.equal(task?.phase,'punchsite_sales_dossier');
 assert.match(task!.brief,/websites\/horeca/);assert.match(task!.brief,/onbetrouwbare gegevens/);
 const lead=await one<{status:string;qualified:boolean;company_id:string}>('SELECT status,qualified,company_id FROM leads WHERE id=$1',[r.leadId]);
 assert.equal(lead?.status,'interested');assert.equal(lead?.qualified,true);assert.equal(lead?.company_id,'punchsite');
 const again=await intakeSocialMessage({channel:'instagram',handle:'@bakkerij.test',text:'voorbeeld nog eens?',actor:'test'});
 assert.equal(again.dossierId,r.dossierId);
 assert.equal((await query('SELECT id FROM assignments WHERE phase=$1',['punchsite_sales_dossier'])).length,1);
 await recordConversationPayment({channel:'instagram',handle:'@bakkerij.test',cents:21175,reference:'tr_test',actor:'test'});
 await assert.rejects(()=>recordConversationPayment({channel:'instagram',handle:'@bakkerij.test',cents:-1,reference:'x',actor:'test'}));
 assert.equal(await recordCaseConsent({channel:'instagram',handle:'@bakkerij.test',naam:true,beelden:true,resultaten:false,actor:'test'}),false);
 const warm=await prepareWarmIntro({bedrijf:'Schrijnwerk Test',voornaam:'Piet',sector:'bouw',actor:'test'});
 assert.ok(warm.created);assert.match(warm.concept,/Dag Piet/);
 const stats=await channelStats();
 assert.deepEqual(stats.find(s=>s.channel==='instagram'),{channel:'instagram',gesprekken:1,aanvragen:1,betalingen:1,cents:21175});
 assert.deepEqual(stats.find(s=>s.channel==='warm'),{channel:'warm',gesprekken:0,aanvragen:0,betalingen:0,cents:0});
 assert.equal(stats.find(s=>s.channel==='tiktok')?.gesprekken,0);
});
