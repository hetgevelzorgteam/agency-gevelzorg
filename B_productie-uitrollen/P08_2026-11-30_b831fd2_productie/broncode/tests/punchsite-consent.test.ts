import {test} from 'node:test';
import assert from 'node:assert/strict';
import {acceptAll,rejectAll,decide,parseConsent,serializeConsent,readCookie,consentSetCookie,changeConsent,needsBanner,allowed,bannerModel,pageScripts,ESSENTIAL_SCRIPTS,sanitizeEvent,trackingTargets,confirmedTotals,CONSENT_COOKIE,CONSENT_MAX_AGE_DAYS} from '../src/lib/punchsite-consent';

const now=new Date('2026-11-30T10:00:00Z');
const roundTrip=(setCookie:string,at=now)=>parseConsent(readCookie(setCookie.split(';')[0]),at);

test('eerste bezoek: banner, niets aangevinkt, geen meetscript, site niet geblokkeerd',()=>{
 assert.equal(needsBanner(parseConsent(null,now)),true);
 const b=bannerModel('nl');
 assert.equal(b.blocksPage,false);
 assert.ok(b.toggles.every(t=>t.checked===false));
 const [accept,reject]=b.buttons;
 assert.equal(accept.style,reject.style,'weigeren even zichtbaar als aanvaarden');
 assert.deepEqual(pageScripts(null),ESSENTIAL_SCRIPTS);
 assert.deepEqual(trackingTargets(null,'purchase'),[]);
});

test('aanvaarden: keuze bewaard 6 maanden, meetscripts laden, daarna opnieuw vragen',()=>{
 const c=acceptAll(now,'bezoeker_ABC123');
 const header=consentSetCookie(c);
 assert.match(header,new RegExp('^'+CONSENT_COOKIE+'='));
 assert.match(header,new RegExp('Max-Age='+CONSENT_MAX_AGE_DAYS*86400));
 const back=roundTrip(header);
 assert.ok(back&&back.analytics&&back.marketing);
 assert.equal(needsBanner(back),false);
 assert.ok(pageScripts(back).includes('/meting/statistiek.js'));
 assert.deepEqual(trackingTargets(back,'page_view'),['analytics'],'pixel krijgt geen gewone paginabezoeken');
 assert.deepEqual(trackingTargets(back,'purchase'),['analytics','marketing']);
 const later=new Date(now.getTime()+(CONSENT_MAX_AGE_DAYS+1)*86400000);
 assert.equal(roundTrip(header,later),null,'na 6 maanden opnieuw vragen');
});

test('weigeren: geen banner meer, geen meting, bestellen blijft werken',()=>{
 const c=rejectAll(now,'bezoeker_DEF456');
 const back=roundTrip(consentSetCookie(c));
 assert.equal(needsBanner(back),false);
 assert.equal(allowed(back,'analytics'),false);
 assert.deepEqual(pageScripts(back),ESSENTIAL_SCRIPTS);
 assert.deepEqual(trackingTargets(back,'purchase'),[]);
});

test('wijzigen: van ja naar nee wist de cookies van dat doel meteen',()=>{
 const before=acceptAll(now,'bezoeker_GHI789');
 const after=decide({analytics:true,marketing:false},new Date(now.getTime()+60000),'bezoeker_GHI789');
 const headers=changeConsent(before,after);
 assert.equal(roundTrip(headers[0])?.marketing,false);
 for(const name of ['_fbp','_ttp','_gcl_au'])assert.ok(headers.some(h=>h.startsWith(name+'=; Max-Age=0')),name+' gewist');
 assert.ok(!headers.some(h=>h.startsWith('_pk_id=')),'statistiek blijft');
 assert.equal(changeConsent(null,rejectAll(now,'bezoeker_JKL012')).length,1,'niets te wissen zonder eerdere toestemming');
});

test('checkout werkt met en zonder toestemming: bestelscript laadt altijd',()=>{
 for(const c of [null,rejectAll(now,'bezoeker_x00001'),acceptAll(now,'bezoeker_x00002'),decide({marketing:true},now,'bezoeker_x00003')])
  assert.ok(pageScripts(c).includes('/bestel.js'));
});

test('ongeldige, vervalste of oude keuze telt niet',()=>{
 assert.equal(parseConsent('1.1.1.zz.kort',now),null);
 assert.equal(parseConsent('0'+serializeConsent(acceptAll(now,'bezoeker_ABC123')).slice(1),now),null,'oude versie');
 assert.equal(parseConsent(serializeConsent(acceptAll(new Date(now.getTime()+5*86400000),'bezoeker_ABC123')),now),null,'datum in de toekomst');
 assert.equal(decide({analytics:'ja' as unknown as boolean},now,'bezoeker_ABC123').analytics,false,'alleen een echte ja telt');
});

test('geen contactgegevens naar analyse',()=>{
 const out=sanitizeEvent({event:'purchase',page:'/bestel?mail=jan@voorbeeld.be#x',package:'pro',value:219,currency:'EUR',email:'jan@voorbeeld.be',naam:'Jan Peeters',telefoon:'+32 470 00 00 00',referentie:'PS5DC13A1E',source:'jan@voorbeeld.be',opmerking:'bel mij'});
 assert.deepEqual(out,{event:'purchase',page:'/bestel',package:'pro',value:219,currency:'EUR'});
 assert.equal(JSON.stringify(out).includes('@'),false);
 assert.deepEqual(sanitizeEvent({source:'0470 12 34 56'}),{});
 assert.deepEqual(sanitizeEvent({source:'BE68 5390 0754 7034'}),{});
 assert.deepEqual(sanitizeEvent({source:'facebook'}),{source:'facebook'});
});

test('interne totalen: alleen betaald, één keer per bestelnummer, terugbetaling eraf',()=>{
 const t=confirmedTotals([
  {reference:'PS0001',paymentId:'tr_1',status:'paid',amountCents:21175,paidAt:'2026-12-01T09:00:00Z'},
  {reference:'PS0001',paymentId:'tr_1',status:'paid',amountCents:21175,paidAt:'2026-12-01T09:00:00Z'}, // herhaalde webhook
  {reference:'PS0002',paymentId:'tr_2',status:'open',amountCents:26499},
  {reference:'PS0002',paymentId:'tr_3',status:'paid',amountCents:26499,paidAt:'2026-12-01T10:00:00Z'},
  {reference:'PS0002',paymentId:'tr_4',status:'paid',amountCents:26499,paidAt:'2026-12-01T10:05:00Z'}, // dubbel betaald
  {reference:'PS0003',paymentId:'tr_5',status:'failed',amountCents:36179},
  {reference:'PS0004',paymentId:'tr_6',status:'paid',amountCents:21175,refundedCents:21175,paidAt:'2026-12-02T08:00:00Z'},
  {reference:'',paymentId:'tr_7',status:'paid',amountCents:999},
 ]);
 assert.equal(t.orders,3);
 assert.equal(t.grossCents,21175+26499+21175);
 assert.equal(t.refundedCents,21175);
 assert.equal(t.netCents,21175+26499);
 assert.equal(t.fullyRefunded,1);
 assert.deepEqual(t.duplicatePayments,['tr_4']);
});
