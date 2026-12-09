import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mollieFeeCents,siteMargin,FIRST_FIVE,STEADY,hostingCompare,PLANS,planMargin,simulate,fictiveDossiers,upsellPrice,referralPayable} from '../src/lib/punchsite-economics';

test('Mollie-kost: Bancontact vast, kaart 0,25 + 1,8%',()=>{
 assert.equal(mollieFeeCents(21175,'bancontact'),39);
 assert.equal(mollieFeeCents(21175,'card'),25+381);
});

test('marge eerste 5 sites positief voor elk pakket, en stijgt met een geoefende keten',()=>{
 for(const p of ['basic','professional','ultra'] as const){
  const first=siteMargin(p,FIRST_FIVE),steady=siteMargin(p,STEADY);
  assert.ok(first.margin>0,p);
  assert.ok(steady.margin>first.margin,p);
  assert.equal(first.maxCacKeepHalf,Math.round(first.margin/2));
 }
 assert.equal(siteMargin('basic',FIRST_FIVE).margin,6884);
});

test('hosting: Vercel Pro blijft één vaste plaats tot 1 TB; Cloudflare gratis past tot 100 projecten',()=>{
 assert.equal(hostingCompare(5).vercelUsdMonth,20);
 assert.equal(hostingCompare(100).vercelUsdMonth,20);
 assert.equal(hostingCompare(101).cloudflareFreeFits,false);
 assert.ok(hostingCompare(600,{gbPerSiteMonth:2,requestsMPerSiteMonth:0.05,buildsPerSiteMonth:0}).vercelUsdMonth>20,'boven 1 TB komt er verbruik bij');
});

test('abonnement €9 en €15: verlies bij 5 klanten voor plus, winst vanaf 20',()=>{
 const [basic,plus]=PLANS;
 assert.ok(planMargin(basic,20).marginCents>0);
 assert.ok(planMargin(plus,5).marginCents<0);
 assert.ok(planMargin(plus,20).marginCents>0);
});

test('20 fictieve dossiers: vast handwerk gemeten',()=>{
 const d=fictiveDossiers();
 assert.equal(d.length,20);
 assert.ok(d.every(x=>x.id.startsWith('FICTIEF-')));
 const s=simulate(d);
 assert.equal(s.totalMinutes,644);
 assert.equal(s.byStep.mailrecords,30,'6 bestaande domeinen met mail krijgen een mailcontrole');
});

test('meerwerk op tijd en kost, afgerond op 5 euro',()=>{
 assert.equal(upsellPrice(45),3000);
 assert.equal(upsellPrice(10,700),1500);
});

test('doorverwijzing: pas na de garantietermijn, niet bij terugbetaling, eigen of bestaande klant',()=>{
 const base={referrerEmail:'a@x.be',customerEmail:'b@y.be',customerDomain:'y.be',paidAt:'2026-12-01T10:00:00Z',refunded:false,earlierCustomerDomains:[] as string[]};
 assert.equal(referralPayable(base,new Date('2026-12-10')).pay,false);
 assert.equal(referralPayable(base,new Date('2026-12-17')).pay,true);
 assert.equal(referralPayable({...base,refunded:true},new Date('2027-01-01')).pay,false);
 assert.equal(referralPayable({...base,customerEmail:'A@x.be '},new Date('2027-01-01')).pay,false);
 assert.equal(referralPayable({...base,earlierCustomerDomains:['y.be']},new Date('2027-01-01')).pay,false);
});
