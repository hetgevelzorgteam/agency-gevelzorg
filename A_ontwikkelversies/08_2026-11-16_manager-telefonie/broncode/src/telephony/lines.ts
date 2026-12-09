import { AppError } from "@/lib/security";
import type { SqlClient } from "@/lib/db";
import { config, normalizePhone, type Config } from "./policy";
import { managers } from "./managers";
import { hook } from "./carrier";
import { phoneDb, setting } from "./storage";

export type Listing = {company:string; organisation:string; manager:string; name:string; title:string; number:string|null};

export async function phoneDirectory(db:SqlClient, owner:string) {
  const companies=(await db.query<{id:string;name:string}>("SELECT id,name FROM companies ORDER BY name")).rows;
  const ventures=(await db.query<{installed:boolean}>("SELECT to_regclass('ventures.people') IS NOT NULL AS installed")).rows[0].installed;
  if(ventures && !companies.some(c=>c.id==="de-lille-ventures")) companies.push({id:"de-lille-ventures",name:"De Lille Ventures"});
  const assigned=(await db.query<{company:string;manager:string;number:string}>("SELECT company,manager,number FROM manager_phone_lines WHERE owner_id=$1",[owner])).rows;
  const entries:Listing[]=[];
  for(const c of companies) {
    if(c.id==="de-lille-ventures" && !ventures) continue;
    for(const person of await managers(db,c.id)) {
      const company=person.id==="director"?"":c.id;
      if(entries.some(row=>row.company===company && row.manager===person.id)) continue;
      const number=assigned.find(row=>row.company===company && row.manager===person.id)?.number??null;
      entries.push({company,organisation:company?c.name:"Agency De Lille",manager:person.id,name:person.name,title:person.title,number});
    }
  }
  return entries;
}

// Read the existing number resource. This endpoint never provisions a number.
export async function verifyOwnedLine(c:Config, number:string) {
  const url=new URL("https://api.twilio.com/2010-04-01/Accounts/"+c.sid+"/IncomingPhoneNumbers.json");
  url.searchParams.set("PhoneNumber",number);
  const result=await fetch(url,{headers:{Authorization:"Basic "+Buffer.from(c.sid+":"+c.token).toString("base64")},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5500)});
  if(!result.ok) throw new AppError(502,"Twilio kon het nummer niet controleren.");
  const data=await result.json() as {incoming_phone_numbers:{phone_number:string;account_sid:string;capabilities:{voice?:boolean};voice_url:string;voice_method:string;status_callback:string;status_callback_method:string;voice_application_sid:string|null;trunk_sid:string|null}[]};
  const owned=data.incoming_phone_numbers.find(row=>row.phone_number===number && row.account_sid===c.sid && row.capabilities.voice);
  if(!owned) throw new AppError(400,"Dit is geen eigen spraaknummer in het ingestelde Twilio-account.");
  if(owned.voice_application_sid || owned.trunk_sid || owned.voice_url!==c.origin+hook || owned.voice_method!=="POST") throw new AppError(400,"Stel eerst de inkomende spraakwebhook voor dit nummer in op "+c.origin+hook+" met HTTP POST.");
  if(owned.status_callback!==c.origin+hook+"?event=end" || owned.status_callback_method!=="POST") throw new AppError(400,"Stel bij dit nummer de gespreksstatuswebhook in op "+c.origin+hook+"?event=end met HTTP POST.");
}

export async function changeLine(owner:string,company:string,manager:string,number:string|null,expected:string|null) {
  const db=await phoneDb();
  let target:string|null=null;
  if(number!==null) {
    const c=config();
    if(!c) throw new AppError(400,"Configureer eerst het goedgekeurde Twilio-account.");
    try {target=normalizePhone(number);} catch {throw new AppError(400,"Vul een internationaal telefoonnummer in.");}
    if(target===c.owner || (target===c.line && (company!=="" || manager!=="director"))) throw new AppError(400,"De persoonlijke gsm is gereserveerd. Het centrale nummer kan alleen rechtstreeks aan de hoofddirecteur worden gekoppeld.");
    await verifyOwnedLine(c,target);
  }
  await db.transaction(async tx=>{
    const s=await setting(tx,true);
    if(s?.owner_id!==owner) throw new AppError(403,"Sla eerst uw telefonievoorkeuren als eigenaar op.");
    const entry=(await phoneDirectory(tx,owner)).find(row=>row.company===company && row.manager===manager);
    if(!entry) throw new AppError(404,"Deze persoon staat niet in het kantoor.");
    if(entry.number!==expected) throw new AppError(409,"Het nummer is ondertussen gewijzigd. Vernieuw de pagina.");
    if(entry.number===target) return;
    if(entry.number) {
      await tx.query("UPDATE manager_phone_calls SET finished_at=now(),state='disconnected',brief=NULL WHERE owner_id=$1 AND direct_number=$2 AND finished_at IS NULL",[owner,entry.number]);
      await tx.query("DELETE FROM manager_phone_lines WHERE owner_id=$1 AND number=$2",[owner,entry.number]);
    }
    if(target) {
      const added=await tx.query("INSERT INTO manager_phone_lines(number,owner_id,company,manager) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING number",[target,owner,company,manager]);
      if(!added.rows.length) throw new AppError(409,"Dit telefoonnummer is al gekoppeld aan een andere persoon.");
    }
  });
}
