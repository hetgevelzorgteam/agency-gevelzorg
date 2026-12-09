import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sectionOf,splitSections} from '../src/lib/team-sections';
import {WERKERS} from '../src/lib/punchsite-team';

test('secties in het organigram: dezelfde plek als in de teamketen, vaste volgorde, andere teams blijven één blok',()=>{
 // Elias leads the whole team; every other PunchSite worker sits in the section of his place in the chain.
 for(const w of WERKERS.filter(w=>w.plek!=='Leiding'))assert.equal(sectionOf(w.id),w.plek,w.naam);
 const staff=WERKERS.filter(w=>w.plek!=='Leiding'&&w.id!=='ventures-controller').map(w=>({id:w.id}));
 const parts=splitSections(staff);
 assert.deepEqual(parts.map(p=>p.label),['Postvak','Bouwers','Onderzoek','Marketing','Verkoop']);
 assert.equal(parts.find(p=>p.label==='Bouwers')!.staff.length,9);
 assert.equal(parts.reduce((n,p)=>n+p.staff.length,0),staff.length,'niemand valt weg');
 assert.deepEqual(splitSections([{id:'b2b-prospector'},{id:'b2b-closer'}]).map(p=>p.label),[null],'GevelZorg blijft één blok');
});
