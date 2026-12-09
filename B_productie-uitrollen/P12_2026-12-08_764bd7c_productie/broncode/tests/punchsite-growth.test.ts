import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {query,one,closeDatabase} from '../src/lib/db';
import {ensureCommunications} from '../src/lib/communications';
import {sealCommunicationSecret} from '../src/lib/communication-security';
import {ensureVenturesCompany} from '../src/lib/ventures-company';
import {applyCompanySplit} from '../src/lib/split-companies';
import {ensureStudio,getBuild,buildByToken,type Ask,type Site} from '../src/lib/punchsite-studio';
import {onPositiveReply} from '../src/lib/punchsite-outreach';
import {prospectingTarget,overpassQuery,parseOverpass,outlineOf,researchDue,findCustomers,planResearch,runResearch,sectorGuide,runSample,REGIONS,type Directory} from '../src/lib/punchsite-growth';
import {auditLines} from '../src/lib/punchsite-team';
import {renderPage} from '../src/lib/punchsite-render';

// Isolated fixtures only: own database, fake directory, fake websites, fake AI. Nothing is fetched, sent or paid.
const osm=(n:number,prefix='zaak')=>({elements:[
 ...Array.from({length:n},(_,i)=>({type:'node',id:1000+i,tags:{name:'Zaak '+i,website:'https://www.'+prefix+i+'.example/',['addr:city']:'Gent'}})),
 {type:'node',id:1,tags:{name:'Enkel Facebook',website:'https://facebook.com/iets'}},
 {type:'node',id:2,tags:{name:'Dubbel',website:'zaak0.example'}},
 {type:'node',id:3,tags:{website:'https://naamloos.example'}},
]});
const modernHtml=(i:number)=>`<html><head><title>Bakkerij ${i}</title><meta name="viewport" content="width=device-width"></head><body><header><nav><a href="/">Home</a><a href="/aanbod">Aanbod</a><a href="/contact">Contact</a></nav></header><h1>Vers brood elke dag</h1><p>Een lange alinea met eigen tekst van dit bedrijf die we nooit willen overnemen omdat ze van iemand anders is.</p><h2>Openingsuren</h2><a class="btn" href="/bestel">Bestel online</a><a href="tel:+3290000000">Bel</a><form></form><footer>© 2025</footer></body></html>`;
const site=(heading:string):Site=>({businessName:'Bakkerij Voorbeeld',tagline:'Vers',pages:[{slug:'home',title:'Home',heading,intro:'Welkom bij de bakker uit uw buurt, elke ochtend vers brood en gebak voor u klaar.',sections:[{heading:'Aanbod',text:'Brood en gebak.'}],cta:'Contact'}],contact:{phone:'',email:'',address:'',hours:''},openPoints:[]});
const ok={approved:true,issues:[],summary:'In orde.'};

before(async()=>{
 process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),'agency-growth-')),'postgres');
 delete process.env.DATABASE_URL;delete process.env.VERCEL;delete process.env.OPENAI_API_KEY;delete process.env.MOLLIE_API_KEY;
 process.env.AGENCY_PUBLIC_URL='https://agency.fixture.test';
 process.env.AGENCY_COMMUNICATION_KEY=Buffer.alloc(32,6).toString('base64');
 await ensureCommunications();await ensureVenturesCompany('test-owner');await applyCompanySplit('test-owner');await ensureStudio();
 await query("UPDATE agency_mailboxes SET status='connected',connected_at=now(),credentials=$1 WHERE id IN ('mail-punchsite','mail-punchsite-orders')",
  [sealCommunicationSecret({email:'info@punchsite.be',password:'Isolated-Test-Password',login:'eigenaar@punchsite.be'})]);
});
after(async()=>{delete process.env.AGENCY_PUBLIC_URL;await closeDatabase();});

test('gids: elke dag een andere sector en provincie, eigen sites zonder platformen, enkel opbouw van een site',()=>{
 const days=['2026-12-01','2026-12-02','2026-12-03'].map(d=>prospectingTarget(d,'BE'));
 assert.equal(new Set(days.map(d=>d.sector)).size,3,'elke dag een andere sector');
 assert.ok(REGIONS.BE.some(r=>r[0]===days[0].region[0]));
 const q=overpassQuery('horeca',['Oost-Vlaanderen',6]);
 assert.match(q,/area\["name"="Oost-Vlaanderen"\]\["boundary"="administrative"\]\["admin_level"="6"\]/);assert.match(q,/"amenity"~"\^\(restaurant/);assert.match(q,/\["website"\]/);
 const found=parseOverpass(osm(3));
 assert.deepEqual(found.map(f=>f.domain),['zaak0.example','zaak1.example','zaak2.example'],'geen Facebook, geen dubbel, geen zaak zonder naam');
 assert.equal(found[0].source,'https://www.openstreetmap.org/node/1000');
 const o=outlineOf('bakkerij.example',modernHtml(1));
 assert.deepEqual(o.menu,['Home','Aanbod','Contact']);assert.deepEqual(o.headings,['Vers brood elke dag','Openingsuren']);assert.deepEqual(o.buttons,['Bestel online']);
 assert.equal(o.phone&&o.form,true);
 assert.ok(!JSON.stringify(o).includes('lange alinea'),'nooit de tekst van een ander bedrijf');
 assert.equal(researchDue(null,new Date()),true);assert.equal(researchDue('2026-11-20T10:00:00Z',new Date('2026-12-10T10:00:00Z')),false);assert.equal(researchDue('2026-11-19T10:00:00Z',new Date('2026-12-10T10:00:00Z')),true);
});

test('Lotte vult de werving elke werkdag één keer; Daan wacht op de eerste betaalde klant in België',async()=>{
 const now=new Date('2026-12-01T09:00:00Z');let calls=0;
 const directory:Directory=async ql=>{calls++;assert.match(ql,/out tags/);return osm(5);};
 const first=await findCustomers('BE',now,directory);
 assert.equal(first.status,'found');assert.equal((first as {added:number}).added,5);
 const rows=await query<{country:string;source_url:string;status:string}>("SELECT p.country,p.source_url,l.status FROM punchsite_prospects p JOIN leads l ON l.id=p.lead_id");
 assert.equal(rows.length,5);assert.ok(rows.every(r=>r.country==='BE'&&r.status==='found'&&r.source_url.startsWith('https://www.openstreetmap.org/')));
 assert.equal((await findCustomers('BE',now,directory)).status,'done_today');assert.equal(calls,1,'één keer per werkdag');
 assert.equal((await findCustomers('NL',now,directory)).status,'waiting_for_first_be_sale');
 const failing:Directory=async()=>{throw new Error('down');};
 assert.equal((await findCustomers('BE',new Date('2026-12-02T09:00:00Z'),failing)).status,'directory_error');
 assert.ok(await one("SELECT id FROM activities WHERE kind='prospects_failed'"),'fout is zichtbaar');
});

test('Kato: sectorboek uit goede sites in stappen, Ilse keurt, de bouwers krijgen het; afgekeurd boek wordt niet gebruikt',async()=>{
 const now=new Date('2026-12-01T09:00:00Z');
 const id=await planResearch(now);
 assert.match(id!,/^punchsite-research-bouw-BE-/);
 assert.equal(await planResearch(now),null,'hoogstens één onderzoek tegelijk');
 const directory:Directory=async()=>osm(14,'bouwer');
 let read=0;const reader=async(domain:string)=>{read++;const i=Number(domain.replace(/\D/g,''));return {html:i%5===4?'<html><body>oud</body></html>':modernHtml(i),httpsWorks:i%5!==4,httpRedirectsToHttps:true};};
 const phases:string[]=[];
 const ask:Ask=(async(_a:string,phase:string,prompt:string)=>{phases.push(phase);
  if(phase==='research_book'){assert.ok(!prompt.includes('lange alinea'));assert.match(prompt,/menu: Home \/ Aanbod \/ Contact/);
   return {pages:[{name:'Home',purpose:'eerste indruk'},{name:'Realisaties',purpose:'bewijs'}],homeOrder:['kop','diensten','realisaties','offerte'],buttons:['Offerte aanvragen'],mustHave:['werkgebied'],customerQuestions:['Hoe snel kunt u starten?'],avoid:['vage beloftes'],fromCorrections:[],summary:'Kort.'};}
  return ok;}) as Ask;
 assert.equal(await runResearch(id!,ask,now,directory,reader),'continue','eerste 10 sites');
 assert.equal(await runResearch(id!,ask,now,directory,reader),'done','rest van de kandidaten, daarna het boek');
 // 14 builders plus one other business in the directory answer; two builders have an old site (no https, no viewport).
 assert.equal(read,15);assert.deepEqual(phases,['research_book','research_check']);
 assert.equal((await one<{n:number}>("SELECT count(*)::int n FROM punchsite_sector_sites WHERE good"))!.n,13,'enkel moderne sites tellen als goed voorbeeld');
 assert.match(await sectorGuide('bouw','BE'),/Sectorboek \(13 goede sites.*Realisaties.*Offerte aanvragen/);
 assert.equal(await sectorGuide('horeca','BE'),'');
 // A rejected book is stored but never given to the builders.
 const no:Ask=(async(_a:string,phase:string)=>phase==='research_book'?{pages:[{name:'X',purpose:'y'}],homeOrder:[],buttons:[],mustHave:[],customerQuestions:[],avoid:[],fromCorrections:[],summary:'x'}:{approved:false,issues:['Neemt een slogan over'],summary:'Nee'}) as Ask;
 await query("UPDATE assignments SET status='completed' WHERE id=$1",[id]);
 const id2='punchsite-research-horeca-BE-2026-12-02';
 assert.equal(await runResearch(id2,no,now,async()=>osm(3,'resto'),reader),'done');
 assert.equal(await sectorGuide('horeca','BE'),'');
 assert.ok(await one("SELECT id FROM activities WHERE kind='research_rejected'"));
});

test('ja op de werving: de sectorbouwer bouwt een echt voorbeeld, Elias en Ilse keuren, de mail met link wacht op één klik',async()=>{
 const lead=(await one<{id:string;canonical_domain:string}>("SELECT l.id,l.canonical_domain FROM leads l JOIN punchsite_prospects p ON p.lead_id=l.id ORDER BY l.created_at LIMIT 1"))!;
 await query("UPDATE punchsite_prospects SET sector='horeca' WHERE lead_id=$1",[lead.id]);
 const caseId=randomUUID();
 await query("INSERT INTO communication_cases(id,company_id,department_id,mailbox_id,channel,external_id,sender,subject,body,received_at,lead_id,classification,status) VALUES($1,'punchsite','ventures-online','mail-punchsite','email',$2,$3,'Re: Uw website','Ja graag, toon maar eens.',now(),$4,'sample_request','sample_request')",
  [caseId,'x-'+caseId,'info@'+lead.canonical_domain,lead.id]);
 await onPositiveReply(caseId);
 const task=(await one<{agent_id:string;phase:string}>("SELECT agent_id,phase FROM assignments WHERE id=$1",['punchsite-sample-'+caseId]))!;
 assert.deepEqual(task,{agent_id:'ventures-online-build-horeca',phase:'punchsite_sample'},'de bouwer van hun sector, geen tekstopdracht');
 const phases:string[]=[];
 const ask:Ask=(async(agent:string,phase:string,prompt:string)=>{phases.push(agent+':'+phase);
  if(phase==='sample_build'){assert.match(prompt,/GRATIS VOORBEELD/);assert.match(prompt,/Menu van de zaak/);assert.match(prompt,/'u'/);return site('Uw bakker');}
  return ok;}) as Ask;
 assert.equal(await runSample(caseId,ask,async()=>'Menu van de zaak: pannenkoeken en wafels.'),'ready');
 assert.deepEqual(phases,['ventures-online-build-horeca:sample_build','ventures-online-manager:sample_check','ventures-controller:sample_rules']);
 const out=(await one<{status:string;body:string;approved_by:string|null}>("SELECT status,body,approved_by FROM communication_outbox WHERE idempotency_key=$1",['punchsite-sample-link:'+caseId]))!;
 assert.notEqual(out.status,'approved','wacht op de eigenaar');assert.equal(out.approved_by,null);
 const link=out.body.match(/https:\/\/agency\.fixture\.test\/site\/(\S+)/)!;
 const build=(await buildByToken(link[1]))!;
 assert.equal(build.status,'sample_ready');assert.equal(build.builder_id,'ventures-online-build-horeca');
 assert.match(renderPage(build.site!,build.sector!,'home',{kind:'preview',base:'/site/x',token:link[1],status:build.status})!,/Gratis voorbeeld van PunchSite[\s\S]*punchsite\.be\/bestellen/);
 assert.equal(await runSample(caseId,ask),null,'eenmalig');
 assert.equal((await getBuild(build.reference))!.status,'sample_ready');
 // A sample is not a sale: the Dutch finder keeps waiting.
 assert.equal((await findCustomers('NL',new Date('2026-12-03T09:00:00Z'),async()=>osm(2))).status,'waiting_for_first_be_sale');
});

test('teamketen na de uitbouw: enkel de social-keten en de tekstdiensten zijn nog te bouwen, en de ketting sluit',()=>{
 const a=auditLines();
 assert.deepEqual([a.gaps,a.idle,a.unchecked,a.broken],[[],[],[],[]]);
 // Social chain added 30 Nov 2026 (masterprompt chat C) with steps still to build.
 assert.deepEqual([...new Set(a.open.filter(o=>o.stand==='te_bouwen').map(o=>o.lijn))].sort(),['Social gesprek tot betaling','Tekstdiensten (copywriting, productbeschrijvingen)']);
});
