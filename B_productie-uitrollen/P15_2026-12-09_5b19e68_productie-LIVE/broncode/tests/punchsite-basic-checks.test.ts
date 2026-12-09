import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {query,closeDatabase} from '../src/lib/db';
import {ensureCommunications} from '../src/lib/communications';
import {ensureVenturesCompany} from '../src/lib/ventures-company';
import {applyCompanySplit} from '../src/lib/split-companies';
import {ensureStudio,registerBuild,runStudio,getBuild,routeSchema,siteSchema,verdictSchema,SECTORS,NO_EXTRAS,studioSnapshot,type Site,type Ask} from '../src/lib/punchsite-studio';
import {basicChecks,contentPackageCheck,mobileTechCheck,orderRightsContactCheck,needsReview,reviewSummary,contrast,OPEN_SYSTEM_GAPS,BASIC_PROMISE,type BasicInput} from '../src/lib/punchsite-basic-checks';
import {renderPage} from '../src/lib/punchsite-render';

// Fictional company and fake AI only (masterprompt deel 1, proefsite 30 Nov 2026). Nothing is sent or paid.
const ORDER=['Websitebestelling PSB0000001 bij PunchSite.','zaak_naam: Renovaties Lindeveld','zaak_omschrijving: binnenrenovatie, badkamers, vloeren en zolders','zaak_paginas: home, diensten, realisaties, contact','opmerking: Telefoon 0470 00 00 00, mail info@lindeveld.example'].join('\n');
const goodSite=():Site=>({businessName:'Renovaties Lindeveld',tagline:'Binnenrenovatie in de Denderstreek',
 contact:{phone:'0470 00 00 00',email:'info@lindeveld.example',address:'',hours:''},openPoints:['foto\'s van werven'],pages:[
  {slug:'home',title:'Home',heading:'Uw badkamer, vloer of zolder vernieuwd',intro:'Wij vernieuwen badkamers, leggen vloeren en werken zolders af in de regio Aalst, Dendermonde en Ninove.',sections:[{heading:'Wat we doen',text:'Badkamers, vloeren en tegelwerk, zolders isoleren en afwerken.'},{heading:'Werkgebied',text:'Aalst, Dendermonde, Ninove en de gemeenten errond.'}],cta:'Vraag een offerte'},
  {slug:'diensten',title:'Diensten',heading:'Onze diensten',intro:'Een overzicht van de renovatiewerken die we binnenshuis uitvoeren, van badkamer tot zolder.',sections:[{heading:'Badkamers',text:'Van uitbraak tot afwerking, met één aanspreekpunt.'},{heading:'Vloeren en tegels',text:'Tegels en vloeren netjes gelegd.'}],cta:'Vraag een offerte'},
  {slug:'realisaties',title:'Realisaties',heading:'Realisaties',intro:'Hier tonen we binnenkort foto\'s van onze werven, zodra de klant ze aanlevert.',sections:[{heading:'Foto\'s',text:'[nog aan te leveren]'},{heading:'Werkwijze',text:'We komen kijken, maken een offerte en plannen samen de werken.'}],cta:'Contact'},
  {slug:'contact',title:'Contact',heading:'Vraag een offerte aan',intro:'Vertel ons kort wat u wilt laten doen. We antwoorden op werkdagen zo snel mogelijk.',sections:[{heading:'Bereikbaar',text:'Telefoon 0470 00 00 00 of info@lindeveld.example.'}],cta:''}]});
const input=(site=goodSite(),over:Partial<BasicInput>={}):BasicInput=>({site,sector:'bouw',pkg:'basic',extras:NO_EXTRAS,order:ORDER,paid:true,customer:'klant@lindeveld.example',
 pages:site.pages.map(p=>({slug:p.slug,html:renderPage(site,'bouw',p.slug,{kind:'export'})!})),...over});
const codes=(r:{findings:{code:string}[]})=>r.findings.map(f=>f.code);

test('AI-schema\'s zijn om te zetten naar JSON Schema (anders faalt elke echte bouwstap bij OpenAI)',()=>{
 for(const s of [routeSchema,siteSchema,verdictSchema])assert.doesNotThrow(()=>z.toJSONSchema(s));
 const page=goodSite().pages[0];
 assert.equal(siteSchema.safeParse({...goodSite(),pages:[{...page,slug:'Over ons'}]}).success,false,'slug moet al url-vorm hebben');
 assert.equal(siteSchema.safeParse(goodSite()).success,true);
});

test('Basic: prijs en scope zoals punchsite.be belooft',()=>{
 assert.deepEqual(BASIC_PROMISE,{priceExclVat:175,pages:4,contactForm:true,correctionRounds:2});
});

test('een goede Basic-site haalt alle drie controles; alleen het bekende systeemgat (formulier) blijft',()=>{
 const r=basicChecks(input());
 assert.deepEqual(codes(r[0]),[]);assert.deepEqual(codes(r[1]),[]);
 assert.deepEqual(codes(r[2]),['geen_formulier']);
 assert.equal(needsReview(r),false,'een systeemgat alleen parkeert niet elke bestelling');
 assert.equal(reviewSummary(r),'');
 assert.ok(OPEN_SYSTEM_GAPS.geen_formulier);
});

test('(a) inhoud en pakket: verzonnen sectorclaims, ontbrekende pagina, te veel pagina\'s, verkeerde naam',()=>{
 const s=goodSite();s.pages[1].sections[0].text='Erkend aannemer met VCA, 10 jaar ervaring en premie-advies.';
 const r=contentPackageCheck(input(s));
 assert.ok(codes(r).filter(c=>c==='sectorclaim').length>=3);
 assert.ok(r.findings.some(f=>f.severity==='kritiek'));
 const missing=goodSite();missing.pages.splice(2,1);
 assert.ok(codes(contentPackageCheck(input(missing))).includes('pagina_ontbreekt'));
 const many=goodSite();many.pages.push({...many.pages[1],slug:'extra'});
 assert.ok(codes(contentPackageCheck(input(many))).includes('paginas_te_veel'));
 assert.ok(codes(contentPackageCheck(input({...goodSite(),businessName:'Bouwbedrijf Andere'}))).includes('naam'));
 // The customer did supply it: then it may be said.
 assert.ok(!codes(contentPackageCheck(input(s,{order:ORDER+'\nzaak_moet: wij zijn erkend, VCA, 10 jaar ervaring, premie'}))).includes('sectorclaim'));
 const empty=goodSite();for(const p of empty.pages)for(const x of p.sections)x.text='[nog aan te leveren]';
 assert.ok(codes(contentPackageCheck(input(empty))).includes('te_leeg'));
});

test('(b) mobiel en techniek: viewport, dode link, script, extern beeld, contrast van elk sectorthema',()=>{
 const base=input();
 const tampered={...base,pages:base.pages.map((p,i)=>i?p:{...p,html:p.html.replace(/<meta name="viewport"[^>]*>/,'').replace('</body>','<script>x()</script><a href="weg.html">x</a><link href="https://fonts.example/x.css"></body>')})};
 const c=codes(mobileTechCheck(tampered));
 for(const k of ['viewport','script','dode_link','extern'])assert.ok(c.includes(k),k);
 for(const s of SECTORS){assert.ok(contrast('#ffffff',s.theme.primary)>=4.5,s.id+' hero');assert.ok(contrast('#1d2329',s.theme.accent)>=4.5,s.id+' knop');}
 assert.ok(Math.abs(contrast('#000000','#ffffff')-21)<0.01);
});

test('(c) bestelling, rechten en contactflow: onbetaald, beeld zonder rechten, adres online, formulier zonder bezorging',()=>{
 const base=input();
 const withImg={...base,pages:base.pages.map((p,i)=>i?p:{...p,html:p.html.replace('</main>','<img src="https://stock.example/foto.jpg" alt="werf"></main>')})};
 assert.ok(codes(orderRightsContactCheck(withImg)).includes('beeldrechten'));
 assert.ok(!codes(orderRightsContactCheck({...withImg,allowedImages:['https://stock.example/foto.jpg']})).includes('beeldrechten'),'aangeleverd met rechten mag');
 assert.ok(codes(orderRightsContactCheck({...base,paid:false})).includes('niet_betaald'));
 const addr=goodSite();addr.pages[3].sections[0].text='Kom langs in de Molenstraat 12, 9300 Aalst.';
 assert.ok(codes(orderRightsContactCheck(input(addr))).includes('adres_online'));
 const formNowhere={...base,pages:base.pages.map(p=>p.slug!=='contact'?p:{...p,html:p.html.replace('</main>','<form action="#"><input name="naam"><input name="email"><textarea name="bericht"></textarea></form></main>')})};
 const r=orderRightsContactCheck(formNowhere);
 assert.ok(codes(r).includes('formulier_bezorging'));assert.ok(!codes(r).includes('geen_formulier'));
 const formOk={...base,pages:base.pages.map(p=>p.slug!=='contact'?p:{...p,html:p.html.replace('</main>','<form action="https://formulier.punchsite.test/f/x" method="post"><input name="naam"><input name="email"><textarea name="bericht"></textarea></form></main>')})};
 assert.deepEqual(codes(orderRightsContactCheck(formOk)),[]);
 assert.equal(needsReview(basicChecks(input(addr))),true);
 assert.match(reviewSummary(basicChecks(input(addr))),/Menselijke review/);
});

// ---- In the real production line (fake AI, isolated database) ------------------------------------------------------
before(async()=>{
 process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),'agency-basic-checks-')),'postgres');
 delete process.env.DATABASE_URL;delete process.env.VERCEL;delete process.env.OPENAI_API_KEY;delete process.env.MOLLIE_API_KEY;
 process.env.AGENCY_PUBLIC_URL='https://agency.fixture.test';
 process.env.AGENCY_COMMUNICATION_KEY=Buffer.alloc(32,7).toString('base64');
 await ensureCommunications();await ensureVenturesCompany('test-owner');await applyCompanySplit('test-owner');await ensureStudio();
});
after(async()=>{delete process.env.AGENCY_PUBLIC_URL;await closeDatabase();});

async function order(ref:string,site:Site){
 const caseId=randomUUID();
 await query("INSERT INTO communication_cases(id,company_id,department_id,mailbox_id,channel,external_id,sender,subject,body,received_at) VALUES($1,'punchsite','ventures-online','mail-punchsite-orders','email',$2,'bestellingen@punchsite.be',$3,'x',now())",[caseId,'x-'+caseId,'Betaalde bestelling '+ref+': Basic']);
 await registerBuild({reference:ref,caseId,customer:'klant@lindeveld.example',subject:'Basic'});
 const ask:Ask=(async(_a:string,phase:string)=>phase==='studio_route'?{businessName:'Renovaties Lindeveld',sector:'bouw',sectorReason:'renovatie',goal:'offertes',wanted:[],missing:[],risks:[],replyBody:'Bedankt voor uw bestelling bij ons.'}
  :phase.startsWith('studio_build')||phase.startsWith('studio_revision')?site:{approved:true,issues:[],summary:'In orde.'}) as Ask;
 return runStudio(ref,ORDER.replace('PSB0000001',ref),ask);
}

test('studioketen: schone Basic-site gaat naar de testview, een afwijking naar menselijke review',async()=>{
 const clean=await order('PSB0000001',goodSite());
 assert.equal(clean?.status,'preview_sent');
 const bad=goodSite();bad.pages[0].sections[0].text='Erkend aannemer, VCA-gecertificeerd.';
 const parked=await order('PSB0000002',bad);
 assert.equal(parked?.status,'owner_review');
 assert.match(parked!.blocker,/Menselijke review \(Basic-controles\).*VCA/);
 assert.ok(parked!.checks.some(c=>c.by==='basic-inhoud'&&!c.approved));
 const mails=await query<{purpose:string}>("SELECT purpose FROM communication_outbox WHERE idempotency_key LIKE '%PSB0000002%' AND purpose='site_preview'");
 assert.equal(mails.length,0,'geen testview naar de klant zonder menselijke review');
 assert.ok((await getBuild('PSB0000002'))!.site);
 const snap=await studioSnapshot();
 assert.ok(snap.blockers.some(b=>b.includes('contactformulier')),'het systeemgat staat bij de blokkades');
});
