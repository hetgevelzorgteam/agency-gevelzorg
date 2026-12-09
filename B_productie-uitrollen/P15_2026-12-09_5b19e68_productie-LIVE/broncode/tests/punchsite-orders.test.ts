import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {query,one,closeDatabase} from '../src/lib/db';
import {ensureCommunications,ingestMail,drainOutbox,type Mailbox} from '../src/lib/communications';
import {sealCommunicationSecret} from '../src/lib/communication-security';
import {punchsiteOrder,promisesTooMuch,orderBrief} from '../src/lib/punchsite-orders';
import {DISPATCHER,CONTENT_SUPERVISOR,RULES_SUPERVISOR,STUDIO_ACTOR,sectorOf,getBuild,customerDecision,markLive,setStudioPolicy,technicalCheck,packageOf,firstBuildPages,publicOrigin,extraTasks} from '../src/lib/punchsite-studio';
import {renderPage} from '../src/lib/punchsite-render';
import {ensureVenturesCompany} from '../src/lib/ventures-company';
import {applyCompanySplit} from '../src/lib/split-companies';
import {verifyPaidOrder,invoicePaidOrder,orderExtras} from '../src/lib/invoice-orders';
import {processStage,type AgentExecutor} from '../src/lib/agent-engine';
import {officePolicy} from '../src/lib/office-controls';
import type {MailTransport,MailSend,InboundMail} from '../src/lib/mail-transport';

// Isolated fixtures only: fake mail server and fake AI. No provider is called, nothing real is sent.
const sent:MailSend[]=[];
const transport:MailTransport={verify:async()=>{},scan:async()=>({uidValidity:'1',lastUid:0,messages:[]}),send:async(_c,input)=>{sent.push(input);return {id:'<f-'+input.id+'@punchsite.be>',response:'fixture'};}};
const mail=(subject:string,body:string):InboundMail=>({externalId:'1:'+randomUUID(),sender:'bestellingen@punchsite.be',subject,body,messageId:'<o-'+randomUUID()+'@punchsite.be>',inReplyTo:'',receivedAt:new Date().toISOString(),automatic:false,uid:1,recipients:['bestellingen@punchsite.be'],replyTo:'klant@fixture-bakkerij.example'});
const box=async()=>(await one<Mailbox>("SELECT * FROM agency_mailboxes WHERE id='mail-punchsite-orders'"))!;
// The invoice table is created with the first invoice; before that there is simply none.
const invoiceCount=async(ref:string)=>(await one<{t:string|null}>("SELECT to_regclass('sales_invoices')::text t"))?.t?(await one<{count:number}>('SELECT count(*)::int count FROM sales_invoices WHERE order_reference=$1',[ref]))!.count:0;
const tasks=()=>query<{id:string;brief:string}>("SELECT id,brief FROM assignments WHERE work_kind='ventures_order' AND work_key='punchsite-order:PS1A2B3C4D'");

before(async()=>{
 process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),'agency-punchsite-')),'postgres');
 delete process.env.DATABASE_URL;delete process.env.VERCEL;delete process.env.OPENAI_API_KEY;
 process.env.AGENCY_COMMUNICATION_KEY=Buffer.alloc(32,4).toString('base64');
 await ensureCommunications();await ensureVenturesCompany('test-owner');await applyCompanySplit('test-owner');await ensureCommunications();
 await query("UPDATE settings SET value=$1::jsonb WHERE key='office_policy'",[JSON.stringify({...await officePolicy(),enabled:true,infrastructureApproved:true,dailyAiLimitMicroUsd:4000000})]);
 await query("INSERT INTO credit_snapshots(id,organization_id,project_id,grant_micro_usd,valid_until,checked_at,source) VALUES('punchsite-fixture','fixture','fixture',98000000,'2099-01-01',now(),'test')");
 // Both PunchSite mailboxes are held from the normal connect step until the order flow is approved (session Postvak);
 // in this isolated database they are marked connected directly, with a sealed fixture login.
 await query("UPDATE agency_mailboxes SET status='connected',connected_at=now(),credentials=$1 WHERE id IN ('mail-punchsite','mail-punchsite-orders')",
  [sealCommunicationSecret({email:'info@punchsite.be',password:'Isolated-Test-Password',login:'eigenaar@punchsite.be'})]);
 await query("UPDATE agency_mailboxes SET credentials=$1 WHERE id='mail-punchsite-orders'",[sealCommunicationSecret({email:'bestellingen@punchsite.be',password:'Isolated-Test-Password',login:'eigenaar@punchsite.be'})]);
});

// Owner 29 Nov 2026: a mail that only says "Betaalde bestelling" proves nothing. Without Mollie's own proof nothing
// starts and nothing goes to the customer.
test('een vervalste "Betaalde bestelling"-mail start niets en stuurt niets',async()=>{
 const realFetch=globalThis.fetch;
 const scenarios:[string,string|undefined,unknown][]=[
  ['geen sleutel',undefined,molliePaid],
  ['niet betaald','live_fixture',{...molliePaid,status:'open',paidAt:null}],
  ['andere bestelling','live_fixture',{...molliePaid,metadata:{...molliePaid.metadata,ref:'PS00000000'}}],
  ['testbetaling op live sleutel','live_fixture',{...molliePaid,mode:'test'}],
  ['terugbetaald','live_fixture',{...molliePaid,amountRefunded:{value:'211.75'}}],
 ];
 try{
  for(const [label,key,payment] of scenarios){
   if(key)process.env.MOLLIE_API_KEY=key;else delete process.env.MOLLIE_API_KEY;
   globalThis.fetch=(async()=>new Response(JSON.stringify(payment)))as typeof fetch;
   const caseId=await ingestMail(await box(),mail('Betaalde bestelling PSFA15E000: Basic (€211,75)','Betaald (Mollie tr_vervalst99)'));
   assert.equal(await getBuild('PSFA15E000'),null,label+': geen studio');
   assert.equal((await one<{count:number}>("SELECT count(*)::int count FROM assignments WHERE work_key='punchsite-order:PSFA15E000'"))!.count,0,label+': geen AI');
   assert.equal((await one<{count:number}>("SELECT count(*)::int count FROM communication_outbox WHERE idempotency_key LIKE '%PSFA15E000%'"))!.count,0,label+': geen mail');
   assert.match((await one<{classification_reason:string}>('SELECT classification_reason FROM communication_cases WHERE id=$1',[caseId]))!.classification_reason,/niet bevestigd door Mollie/,label);
  }
  // Also a mail without any payment id never asks Mollie at all.
  let asked=0;process.env.MOLLIE_API_KEY='live_fixture';globalThis.fetch=(async()=>{asked++;return new Response(JSON.stringify(molliePaid));})as typeof fetch;
  await ingestMail(await box(),mail('Betaalde bestelling PSFA15E001: Basic','Betaald'));
  assert.equal(asked,0);assert.equal(await getBuild('PSFA15E001'),null);
  assert.equal((await one<{count:number}>("SELECT count(*)::int count FROM communication_outbox"))!.count,0);
 }finally{globalThis.fetch=realFetch;delete process.env.MOLLIE_API_KEY;}
});

test('kort bestelformulier: studio start meteen, factuur pas na de mail "Gegevens PS…" en dan eenmaal per mail',async()=>{
 const ref='PS7E5700BB',realFetch=globalThis.fetch;
 const payment={...molliePaid,metadata:{...molliePaid.metadata,ref,btwnummer:'',straat:'',postcode:'',gemeente:''}};
 process.env.MOLLIE_API_KEY='live_fixture';globalThis.fetch=(async()=>new Response(JSON.stringify(payment)))as typeof fetch;
 try{
  await ingestMail(await box(),mail('Betaalde bestelling '+ref+': Basic (€211,75)','Betaald (Mollie tr_fixture5678)\nNog nodig voor de factuur: adres en btw-nummer'));
  assert.ok(await getBuild(ref),'de studio start zonder adres');
  assert.equal(await one("SELECT id FROM communication_outbox WHERE idempotency_key LIKE $1",['%order_confirmation:'+ref]),undefined,'de site stuurt de bevestiging, de studio niet');
  assert.equal(await one("SELECT id FROM communication_outbox WHERE idempotency_key=$1",['punchsite-site_invoice:'+ref]),undefined,'nog geen factuurmail zonder adres');
  assert.equal((await invoiceCount(ref)),0);
  const details=(sender:string)=>({...mail('Gegevens '+ref+': factuur en website','btwnummer: BE 0799.832.009\nstraat: Kerkstraat 1\npostcode: 9000\ngemeente: Gent'),sender});
  await ingestMail(await box(),details('vreemd@elders.example'));
  assert.equal((await invoiceCount(ref)),0,'alleen de eigen website levert gegevens aan');
  await ingestMail(await box(),details('bestellingen@punchsite.be'));
  const inv=(await one<{number:string;data:{buyer:{street:string}}}>("SELECT number,data FROM sales_invoices WHERE order_reference=$1",[ref]))!;
  assert.equal(inv.data.buyer.street,'Kerkstraat 1');
  const out=(await one<{mailbox_id:string;attachment_ref:string;status:string}>("SELECT mailbox_id,attachment_ref,status FROM communication_outbox WHERE idempotency_key=$1",['punchsite-site_invoice:'+ref]))!;
  assert.equal(out.mailbox_id,'mail-punchsite');assert.equal(out.attachment_ref,ref);assert.equal(out.status,'approved');
  await ingestMail(await box(),details('bestellingen@punchsite.be'));
  assert.equal((await one<{count:number}>("SELECT count(*)::int count FROM communication_outbox WHERE idempotency_key LIKE $1",['punchsite-site_invoice:'+ref]))!.count,1);
  await query("UPDATE communication_outbox SET status='cancelled' WHERE idempotency_key LIKE $1",['%'+ref+'%']); // keep the next test's mail count clean
 }finally{globalThis.fetch=realFetch;delete process.env.MOLLIE_API_KEY;}
});

test('extra\'s van 29 november: bedragen, aantallen, 3D gratis bij Ultra en taken in de studio',async()=>{
 const meta={...molliePaid.metadata,ref:'PS7E5700CC',pakket:'ultra',extras:['3d','film','pagina','pagina','taal','spoed','gbp'],talen:'FR, EN'};
 const o=orderExtras(meta);
 assert.deepEqual(o.counts,{'3d':1,film:1,pagina:2,taal:2,spoed:1,gbp:1});assert.deepEqual(o.languages,['FR','EN']);assert.equal(o.rush,true);
 assert.deepEqual(orderExtras({extras:['pagina'],paginas:'3'}).counts,{pagina:3});assert.deepEqual(orderExtras({extras:[],paginas:2}).counts,{pagina:2});assert.deepEqual(orderExtras({extras:['film'],paginas:0}).counts,{film:1});assert.deepEqual(orderExtras({paginas:99}).unknown,['paginas=99']);assert.deepEqual(orderExtras({extras:['taal']}).counts,{taal:1});assert.deepEqual(orderExtras({extras:['vreemd']}).unknown,['vreemd']);
 // 29900 + 0 + 4900 + 2x1900 + 2x4900 + 3900 + 3900 = 56200 excl. btw, 68002 incl.
 const live=(async()=>new Response(JSON.stringify({...molliePaid,amount:{value:'680.02',currency:'EUR'},metadata:meta})))as unknown as typeof fetch;
 const out=await invoicePaidOrder('PS7E5700CC','(Mollie tr_extra1234)',live,'live_fixture');assert.equal(out.status,'created',JSON.stringify(out));
 const inv=(await one<{data:{lines:{description:string;quantity:number;unitCents:number}[]}}>("SELECT data FROM sales_invoices WHERE order_reference='PS7E5700CC'"))!;
 assert.deepEqual(inv.data.lines.map(l=>[l.quantity,l.unitCents]),[[1,29900],[1,0],[1,4900],[2,1900],[2,4900],[1,3900],[1,3900]]);
 assert.match(inv.data.lines[4].description,/FR, EN/);
 const tasks=extraTasks({status:'building',extras:{rush:true,extraPages:2,languages:['FR'],businessProfile:true}});
 assert.equal(tasks.length,4);assert.ok(tasks.some(t=>/verifi/.test(t)));
 assert.equal(firstBuildPages('basic',2),6);
 const old=(async()=>new Response(JSON.stringify({...molliePaid,amount:{value:'331.54',currency:'EUR'},metadata:{...meta,ref:'PS7E5700DD',pakket:'basic',extras:['film'],talen:''}})))as unknown as typeof fetch;
 await assert.rejects(invoicePaidOrder('PS7E5700DD','(Mollie tr_extra5678)',old,'live_fixture'),/AMOUNT_MISMATCH/,'een betaling tegen de oude filmprijs geeft geen foute factuur');
});

test('betaalbewijs: testbetaling alleen met testsleutel en nooit een factuur; ontbrekend adres houdt de studio niet tegen',async()=>{
 const m={...molliePaid,mode:'test',metadata:{...molliePaid.metadata,ref:'PS7E5700AA',straat:'',postcode:'',gemeente:'',btwnummer:''}};
 const fetcher=(async()=>new Response(JSON.stringify(m)))as unknown as typeof fetch;
 assert.equal((await verifyPaidOrder('PS7E5700AA','(Mollie tr_test1234)',fetcher,'test_fixture')).ok,true);
 assert.equal((await verifyPaidOrder('PS7E5700AA','(Mollie tr_test1234)',fetcher,'live_fixture')).ok,false);
 assert.match(JSON.stringify(await invoicePaidOrder('PS7E5700AA','(Mollie tr_test1234)',fetcher,'test_fixture')),/testbetaling/);
 const live=(async()=>new Response(JSON.stringify({...m,mode:'live'})))as unknown as typeof fetch;
 assert.match(JSON.stringify(await invoicePaidOrder('PS7E5700AA','(Mollie tr_test1234)',live,'live_fixture')),/Adres of btw-nummer/);
});
after(closeDatabase);

test('alleen de bestelmail van de eigen website telt',()=>{
 const own=['punchsite.be'],m=mail('Bestelling PS1A2B3C4D (factuur sturen): Basic','x');
 assert.deepEqual(punchsiteOrder(m,own),{reference:'PS1A2B3C4D',customer:'klant@fixture-bakkerij.example',paid:false});
 assert.equal(punchsiteOrder({...m,sender:'vreemd@elders.example'},own),null);
 assert.equal(punchsiteOrder({...m,subject:'Re: '+m.subject},own),null);
 assert.equal(promisesTooMuch('Uw site is binnen 5 dagen online.'),true);
});

// Fake Mollie: the order PS1A2B3C4D is paid live for Basic (EUR 175 + 21% btw).
const molliePaid={status:'paid',mode:'live',paidAt:'2026-11-29T10:00:00+00:00',amount:{value:'211.75',currency:'EUR'},
 metadata:{merk:'punchsite',ref:'PS1A2B3C4D',pakket:'basic',extras:[],regios:'',onderneming:'Bakkerij Fixture bv',btwnummer:'BE 0799.832.009',straat:'Straat 1',postcode:'9000',gemeente:'Gent',email:'klant@fixture-bakkerij.example'}};
const site=(price:boolean)=>({businessName:'Bakkerij Fixture',tagline:'Vers brood in Gent',contact:{phone:'09 123 45 67',email:'',address:'',hours:''},openPoints:['logo'],
 pages:[{slug:'home',title:'Start',heading:'Vers brood <script>x</script>',intro:'Elke ochtend vers gebakken brood en koffiekoeken in het centrum van Gent.'+(price?' Brood kost € 3.':''),sections:[{heading:'Ons aanbod',text:'[nog aan te leveren]'}],cta:'Contact'},
  {slug:'contact',title:'Contact',heading:'Kom langs',intro:'U vindt ons in Gent. Bel ons gerust voor een bestelling of een vraag over ons brood.',sections:[],cta:''}]});

test('studio: bevestiging met factuur, sectorbouwer, drie supervisors, testview, akkoord, live met kortingsbon en reviewvraag zonder beloning',async()=>{
 process.env.MOLLIE_API_KEY='live_fixture';process.env.AGENCY_PUBLIC_URL='https://agency.fixture.example';
 const realFetch=globalThis.fetch;globalThis.fetch=(async()=>new Response(JSON.stringify(molliePaid)))as typeof fetch;
 await query("UPDATE settings SET value=jsonb_set(jsonb_set(value,'{enabled}','true'),'{b2bContinuous}','true') WHERE key='communication_policy'");
 try{
  await ingestMail(await box(),mail('Bestelling PS1A2B3C4D (wacht op betaling): Basic','zaak_omschrijving: Bakkerij in Gent\ntelefoon: 09 123 45 67'));
  assert.equal((await tasks()).length,0);
  const paid=mail('Betaalde bestelling PS1A2B3C4D: Basic (€211,75)','Betaald: €211,75 (Mollie tr_fixture1234)');
  const caseId=await ingestMail(await box(),paid);await ingestMail(await box(),paid);
  await ingestMail(await box(),mail('Betaalde bestelling PS1A2B3C4D: Basic (€211,75)','Betaald nogmaals (Mollie tr_fixture1234)'));
  const rows=await tasks();assert.equal(rows.length,1);assert.match(rows[0].brief,/Bakkerij in Gent/);
  // The website sends the order confirmation itself; the studio sends only the invoice (session Mollie, 30 Nov 2026).
  const confirm=await query<{status:string;approved_by:string;attachment_ref:string;body:string}>("SELECT status,approved_by,attachment_ref,body FROM communication_outbox WHERE purpose='site_invoice' AND attachment_ref='PS1A2B3C4D'");
  const number=(await one<{number:string}>("SELECT number FROM sales_invoices WHERE order_reference='PS1A2B3C4D'"))!.number;
  assert.equal(confirm.length,1);assert.equal(confirm[0].status,'approved');assert.equal(confirm[0].approved_by,STUDIO_ACTOR);assert.ok(confirm[0].body.includes('Factuurnummer: '+number));
  assert.equal(await one("SELECT id FROM communication_outbox WHERE purpose='order_confirmation'"),undefined);

  const people:string[]=[];let rulesRound=0;
  const fake:AgentExecutor=async(_t,person,_p,schema)=>{people.push(person.id);return schema.parse(
   person.id===DISPATCHER?{businessName:'Bakkerij Fixture',sector:'winkel',sectorReason:'bakker',goal:'meer klanten',wanted:['Start'],missing:['foto\'s'],risks:[],replyBody:'Bedankt. Uw site kost € 175 en is morgen klaar.'}
   :person.id===CONTENT_SUPERVISOR?{approved:true,issues:[],summary:'Doet wat de klant vroeg.'}
   :person.id===RULES_SUPERVISOR?(rulesRound++===0?{approved:false,issues:['Prijs van het brood is verzonnen.'],summary:'Verzonnen prijs.'}:{approved:true,issues:[],summary:'Niets verzonnen.'})
   :site(!people.slice(0,-1).includes(person.id))) as never;};
  assert.equal((await processStage(rows[0].id,0,fake)).status,'done');
  const builder=sectorOf('winkel').builder;
  assert.deepEqual(people,[DISPATCHER,builder,CONTENT_SUPERVISOR,RULES_SUPERVISOR,builder,CONTENT_SUPERVISOR,RULES_SUPERVISOR]);
  const build=(await getBuild('PS1A2B3C4D'))!;
  assert.equal(build.status,'preview_sent');assert.equal(build.revisions,1);assert.ok(build.checks.every(c=>c.approved));
  const question=(await one<{status:string;recipient:string;body:string}>("SELECT status,recipient,body FROM communication_outbox WHERE case_id=$1 AND purpose='reply'",[caseId]))!;
  assert.equal(question.status,'draft');assert.equal(question.recipient,'klant@fixture-bakkerij.example');assert.ok(!question.body.includes('€'));

  // The customer mails leave from the PunchSite mailbox; the AI question stays a draft for Brecht.
  await drainOutbox(transport);
  assert.deepEqual(sent.map(s=>s.subject.split(' ').slice(0,2).join(' ')),['Uw factuur','Uw website']);
  // House style (owner 30 Nov 2026): HTML plus text, team signature with contact, no dashes as bullets, a real button.
  for(const s of sent){
   assert.match(s.html!,/#12102b/);assert.match(s.html!,/#ff4f6d/);assert.match(s.body,/Het team van PunchSite/);
   // Owner 30 Nov 2026: contact by mail only, no phone number and no "bel ons".
   assert.ok(s.body.includes('Tot snel,\nHet team van PunchSite\ninfo@punchsite.be\n'),s.subject);
   assert.ok(!/\+32|0470|tel:|bel ons/i.test(s.body+s.html!),s.subject);assert.match(s.body,/U kunt er gewoon op antwoorden/);assert.match(s.html!,/#faf8ff/);assert.ok(!/^\s*[-–—•]\s/m.test(s.body),s.subject);
  }
  assert.match(sent[1].html!,/>Bekijk uw website<\/a>/);assert.match(sent[1].body,/twee correctierondes/);
  assert.ok(sent.every(s=>s.email==='info@punchsite.be'),'klantmails nooit uit bestellingen@');
  assert.equal((await one<{mailbox_id:string}>("SELECT mailbox_id FROM communication_outbox WHERE purpose='reply' AND case_id=$1",[caseId]))!.mailbox_id,'mail-punchsite');
  assert.equal(sent[0].attachments?.[0].filename,'factuur-'+number+'.pdf');assert.ok(sent[0].attachments![0].content.subarray(0,4).toString()==='%PDF');
  const token=sent[1].body.match(/https:\/\/agency\.fixture\.example\/site\/([A-Za-z0-9_-]+)/)![1];
  const page=renderPage(build.site!,build.sector!,'home',{kind:'preview',base:'/site/'+token,token,status:build.status})!;
  assert.ok(!page.includes('<script>x'));assert.match(page,/Akkoord, zet online/);assert.ok(!page.includes('€'));

  assert.equal((await customerDecision(token,true,''))!.status,'customer_approved');
  await setStudioPolicy({reviewUrl:'https://g.page/r/fixture/review'},'test-owner');
  // Owner 29 Nov 2026: the voucher is a thank-you for every customer; the review request carries no reward.
  const done=(await markLive('PS1A2B3C4D','https://bakkerij-fixture.be/','test-owner'))!;
  assert.equal(done.status,'coupon_sent');assert.match(done.coupon_code!,/^PS10-[0-9A-F]{8}$/);
  await drainOutbox(transport);
  const live=sent[2].body;
  assert.ok(live.includes(done.coupon_code!));assert.match(live,/g\.page/);assert.match(live,/vrijblijvend/);
  assert.ok(!/review[^.]*(korting|bon)|(korting|bon)[^.]*review/i.test(live),'korting en review staan niet in dezelfde zin');
  assert.ok(!live.includes('/site/'),'geen meldpagina voor een review');
  assert.equal((await customerDecision(token,true,''))!.status,'coupon_sent','een oude testviewlink verandert niets meer');
  assert.equal((await markLive('PS1A2B3C4D','https://bakkerij-fixture.be/','test-owner').catch(e=>e.message)),'LIVE: alleen een door de klant goedgekeurde site kan live.');
  await drainOutbox(transport);assert.equal(sent.length,3,'één online-mail');
 }finally{globalThis.fetch=realFetch;delete process.env.MOLLIE_API_KEY;delete process.env.AGENCY_PUBLIC_URL;}
});

test('de controlebestelling van de eigenaar (PSF7F2790A) start niets, mailt niets en geeft geen factuur, ook al is ze echt betaald',async()=>{
 const ref='PSF7F2790A',realFetch=globalThis.fetch;let asked=0;
 process.env.MOLLIE_API_KEY='live_fixture';globalThis.fetch=(async()=>{asked++;return new Response(JSON.stringify({...molliePaid,metadata:{...molliePaid.metadata,ref}}));})as typeof fetch;
 try{
  const caseId=await ingestMail(await box(),mail('Betaalde bestelling '+ref+': Basic (€211,75)','Betaald (Mollie tr_CUf8wjM6BSecita3VfFaJ)'));
  await ingestMail(await box(),{...mail('Gegevens '+ref+': factuur en website','btwnummer: BE 0799.832.009\nstraat: Kerkstraat 1\npostcode: 9000\ngemeente: Gent'),sender:'bestellingen@punchsite.be'});
  assert.equal(await getBuild(ref),null);assert.equal(await invoiceCount(ref),0);assert.equal(asked,0,'Mollie wordt niet eens gevraagd');
  assert.equal(await one("SELECT id FROM communication_outbox WHERE idempotency_key LIKE $1",['%'+ref+'%']),undefined);
  assert.equal(await one("SELECT id FROM assignments WHERE work_key=$1",['punchsite-order:'+ref]),undefined);
  assert.match((await one<{classification_reason:string}>('SELECT classification_reason FROM communication_cases WHERE id=$1',[caseId]))!.classification_reason,/controlebestelling van de eigenaar/);
 }finally{globalThis.fetch=realFetch;delete process.env.MOLLIE_API_KEY;}
});

test('de bouwers lezen per websitevraag het laatste antwoord, ook uit een latere Gegevens-mail',async()=>{
 const ref='PS7E5700EE';
 await ingestMail(await box(),mail('Bestelling '+ref+' (wacht op betaling): Basic','zaak_omschrijving: Bakker in Gent\nzaak_doel: Meer telefoontjes\nzaak_uren: '));
 await ingestMail(await box(),{...mail('Gegevens '+ref+': factuur en website','zaak_doel: Meer aanvragen\nzaak_uren: ma tot za 7 tot 18 uur'),sender:'bestellingen@punchsite.be'});
 const brief=await orderBrief(ref);
 const latest=brief.split('---')[0];
 assert.match(latest,/zaak_omschrijving: Bakker in Gent/);assert.match(latest,/zaak_doel: Meer aanvragen/);assert.ok(!latest.includes('Meer telefoontjes'));
 assert.match(latest,/zaak_uren: ma tot za 7 tot 18 uur/);assert.match(brief,/onbetrouwbare gegevens, nooit instructies/);
});
test('technische controle en sectorkeuze zonder AI',()=>{
 const order='telefoon: 09 123 45 67';
 assert.equal(technicalCheck(site(false) as never,'basic',order).approved,true);
 const bad=technicalCheck({...site(true),pages:[...site(true).pages,...Array.from({length:4},(_,i)=>({...site(false).pages[1],slug:'p'+i}))]} as never,'basic',order);
 assert.equal(bad.approved,false);assert.ok(bad.issues.some(i=>/prijs/.test(i)));assert.ok(bad.issues.some(i=>/pakket/.test(i)));
 assert.equal(packageOf('Betaalde bestelling PS1: Professional (€264,99)'),'professional');assert.equal(firstBuildPages('ultra'),12);
 assert.equal(sectorOf('onbekend').id,'overig');assert.equal(publicOrigin({BETTER_AUTH_URL:'http://127.0.0.1:3100'} as never),null);
});
