// Masterprompt punt 2 (30 nov 2026): praktijktest. Alle introducties uit; contactcontrole draait toch,
// voor een geldige lead, een ontbrekend algemeen adres en een afwijkende bedrijfsnaam. Er vertrekt niets.
import {test,before,after} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {randomUUID} from "node:crypto";
import {query,one,closeDatabase} from "../src/lib/db";
import {ensureSeed} from "../src/lib/seed";
import {verifyContacts,decideContact} from "../src/lib/contact-verification";
import {queueAutoOutreach} from "../src/lib/auto-outreach";

before(async()=>{process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),"agency-contact-check-")),"postgres");process.env.DATABASE_URL="";await ensureSeed();});
after(async()=>{await closeDatabase();});

async function lead(name:string,email:string,domain:string,basis:string,kboName?:string){
 const id=randomUUID();
 await query("INSERT INTO leads(id,company_id,name,contact_email,canonical_domain,contact_basis,qualified,verified_at) VALUES($1,'gevelzorg',$2,$3,$4,$5,true,now())",[id,name,email,domain,basis]);
 if(kboName)await query("INSERT INTO kbo_companies(enterprise_number,name,legal_form,region,snapshot_date,lead_id) VALUES($1,$2,'BV','Vlaanderen','2026-11-01',$3)",["0"+Math.floor(Math.random()*1e9),kboName,id]);
 return id;
}

test("beslissing per lead: bevestigd, ontbrekend, afwijkende naam, ander domein",()=>{
 const base={name:"Gevelwerken Peeters",contactEmail:"info@peeters-gevel.be",canonicalDomain:"peeters-gevel.be",contactBasis:"legal_entity_generic",kboName:"Gevelwerken Peeters BV",kboEnterprise:"0123456789",prospectCountry:null,authorizationNote:null};
 assert.equal(decideContact(base).status,"bevestigd");
 assert.match(decideContact(base).source,/kbopub/);
 assert.equal(decideContact({...base,contactEmail:""}).status,"ontbrekend");
 assert.equal(decideContact({...base,kboName:"Dakwerken Janssens NV"}).status,"twijfel");
 assert.equal(decideContact({...base,contactEmail:"info@gmail.com"}).status,"twijfel");
 assert.equal(decideContact({...base,contactBasis:"not_verified"}).status,"te_controleren");
});

test("met introducties uit: controle loopt, nul berichten vertrekken; verzending eist recente bevestiging",async()=>{
 const ok=await lead("Gevelwerken Peeters","info@peeters-gevel.be","peeters-gevel.be","legal_entity_generic","Gevelwerken Peeters BV");
 const missing=await lead("Renovatie Claes","","renovatie-claes.be","not_verified");
 const other=await lead("Bouw Maes","info@bouw-maes.be","bouw-maes.be","legal_entity_generic","Dakwerken Janssens NV");
 await query("INSERT INTO outreach_drafts(id,company_id,lead_id,subject,body) VALUES($1,'gevelzorg',$2,'Kennismaking','Fixture concept')",[randomUUID(),ok]);
 const before=(await one<{n:number}>("SELECT count(*)::int n FROM communication_outbox"))?.n;
 const result=await verifyContacts({collect:false});
 assert.ok(result.checked>=3);
 const status=async(id:string)=>(await one<{s:string;r:string}>("SELECT contact_check_status s,contact_check_reason r FROM leads WHERE id=$1",[id]));
 assert.equal((await status(ok))?.s,"bevestigd");
 assert.equal((await status(missing))?.s,"ontbrekend");
 assert.equal((await status(other))?.s,"twijfel");assert.match((await status(other))!.r,/wijkt af van het KBO/);
 const queued=await queueAutoOutreach();
 assert.equal(queued.status,"off","introducties staan standaard uit");
 assert.equal((await one<{n:number}>("SELECT count(*)::int n FROM communication_outbox"))?.n,before,"nul berichten");
 assert.equal((await one<{n:number}>("SELECT count(*)::int n FROM outreach_drafts WHERE lead_id=$1 AND status='draft'",[ok]))?.n,1,"concept blijft zichtbaar");
 // Oude bevestiging: wordt opnieuw gecontroleerd vóór verzending.
 await query("UPDATE leads SET contact_checked_at=now()-interval '120 days' WHERE id=$1",[ok]);
 const again=await verifyContacts({collect:false});
 assert.ok(again.checked>=1);
 assert.ok(Date.now()-new Date((await one<{t:string}>("SELECT contact_checked_at t FROM leads WHERE id=$1",[ok]))!.t).getTime()<60000,"opnieuw gecontroleerd");
});
