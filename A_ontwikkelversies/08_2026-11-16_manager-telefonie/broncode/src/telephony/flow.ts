import { randomUUID } from "node:crypto";
import { availableBudget, consumeCode, phoneDb, setting } from "./storage";
import { escapeXml, inContactHours, spoken, type Config } from "./policy";
import { delegate, managers, receivingDepartment, selectManager, updates } from "./managers";
import { hook } from "./carrier";

const say=(s:string)=>'<Say language="nl-NL" voice="Polly.Lotte">'+escapeXml(s)+'</Say>';
const hang=(s:string)=>say(s)+"<Hangup/>";
const reject='<Reject reason="rejected"/>';
function gather(step:number, question:string,mode:"menu"|"speech"|"code"|"confirm") {
  const input=mode==="menu"?"dtmf speech":mode==="speech"?"speech":"dtmf";
  const digits=mode==="code"?' numDigits="8"':mode==="confirm"?' numDigits="1"':"";
  return '<Gather action="'+hook+'?step='+step+'" method="POST" input="'+input+'" language="nl-NL" speechTimeout="auto" timeout="6"'+digits+'>'+say(question)+'</Gather><Hangup/>';
}
export function twiml(body:string) {return new Response('<?xml version="1.0" encoding="UTF-8"?><Response>'+body+'</Response>',{headers:{"Content-Type":"text/xml; charset=utf-8","Cache-Control":"no-store"}});}
type Call={id:string;sid:string;owner_id:string;company:string;direction:string;step:number;verified:boolean;manager:string|null;brief:string|null;reason:string|null};
export async function conversation(c:Config, url:URL, fields:URLSearchParams) {
  const db=await phoneDb(), sid=fields.get("CallSid")||"";
  const called=fields.get("To")||"";
  const inbound=fields.get("From")===c.owner && called!==c.owner && /^\+[1-9]\d{7,14}$/.test(called);
  const outbound=!!c.line && fields.get("From")===c.line && fields.get("To")===c.owner;
  if(!inbound&&!outbound) return {body:reject};
  return db.transaction(async tx=>{
    const s=await setting(tx,true);
    if(!s || (await tx.query<{value:boolean}>("SELECT value FROM settings WHERE key='paused'")).rows[0]?.value!==false) return {body:reject};
    const line=inbound?(await tx.query<{company:string;manager:string}>("SELECT company,manager FROM manager_phone_lines WHERE owner_id=$1 AND number=$2",[s.owner_id,called])).rows[0]:undefined;
    if(inbound && called!==c.line && !line) return {body:reject};
    const company=line?.company || s.prefs.company;
    if(outbound && (!s.prefs.outbound || !inContactHours(s.prefs))) return {body:reject};
    if(!url.searchParams.has("step")) {
      if(inbound) {
        if(!await availableBudget(tx,s.prefs,c,"in") || !s.code_hash) return {body:reject};
        const added=await tx.query("INSERT INTO manager_phone_calls(id,sid,owner_id,company,direction,step,reserved_cents,manager,direct_number) VALUES($1,$2,$3,$4,'in',1,$5,$6,$7) ON CONFLICT DO NOTHING RETURNING id",[randomUUID(),sid,s.owner_id,company,c.reserve,line?.manager??null,line?called:null]);
        if(!added.rows.length) return {body:reject};
      } else {
        const ticket=url.searchParams.get("ticket")||"";
        if(!/^[a-f0-9-]{36}$/i.test(ticket)) return {body:reject};
        const bound=await tx.query("UPDATE manager_phone_calls SET sid=$2,step=1 WHERE id=$1 AND direction='out' AND step=0 AND finished_at IS NULL AND (sid IS NULL OR sid=$2) AND owner_id=$3 AND company=$4 AND created_at>now()-interval '2 minutes' RETURNING id",[ticket,sid,s.owner_id,s.prefs.company]);
        if(!bound.rows.length) return {body:reject};
      }
      return {body:gather(1,"Agency De Lille. Open Manager Telefonie in uw kantoor en toets de eenmalige achtcijferige code in.","code"),capIncoming:inbound};
    }
    const step=Number(url.searchParams.get("step"));
    const row=(await tx.query<Call>("SELECT * FROM manager_phone_calls WHERE sid=$1 AND owner_id=$2 AND company=$3 AND step=$4 AND direction=$5 AND direct_number IS NOT DISTINCT FROM $6 AND ($6::text IS NULL OR manager=$7) AND finished_at IS NULL AND created_at>now()-interval '2 minutes' FOR UPDATE",[sid,s.owner_id,company,step,inbound?"in":"out",line?called:null,line?.manager??null])).rows[0];
    if(!row || !Number.isInteger(step) || step<1 || step>8) return {body:"<Hangup/>"};
    const move=async(state:string)=>{await tx.query("UPDATE manager_phone_calls SET step=step+1,state=$2 WHERE id=$1",[row.id,state]);};
    const digits=fields.get("Digits")||"", speech=(fields.get("SpeechResult")||"").trim().slice(0,600);
    if(step===1) {
      if(!/^\d{8}$/.test(digits)||!await consumeCode(tx,row.owner_id,digits)) {
        await tx.query("UPDATE manager_phone_calls SET state='denied',finished_at=now() WHERE id=$1",[row.id]);
        return {body:hang("Identiteitscontrole mislukt.")};
      }
      await tx.query("UPDATE manager_phone_calls SET verified=true WHERE id=$1",[row.id]);
      const people=await managers(tx,row.company);
      if(line) {
        const recipient=people.find(person=>person.id===line.manager);
        if(!recipient) return {body:hang("Deze telefoonlijn is niet beschikbaar.")};
        await move("manager");
        return {body:gather(2,"U spreekt met "+recipient.name+", "+recipient.title+". Vraag een update, stel een vraag of zeg opdracht gevolgd door uw instructie.","speech")};
      }
      let alert="";
      if(row.reason) {
        const [kind,key]=row.reason.split(":");
        const details=kind==="approval"?await tx.query<{title:string}>("SELECT title FROM approvals WHERE id=$1 AND company_id=$2 AND status='pending'",[key,row.company]):
          kind==="ventures"?await tx.query<{title:string}>("SELECT title FROM ventures.tasks WHERE id=$1 AND status='failed'",[key]):
          await tx.query<{title:string}>("SELECT title FROM assignments WHERE id=$1 AND company_id=$2 AND status='failed'",[key,row.company]);
        alert=details.rows.length?(kind==="approval"?"Goedkeuring gevraagd voor ":"Belangrijk probleem bij ")+details.rows[0].title.slice(0,140)+". ":"De melding is inmiddels afgehandeld. ";
      }
      await move("menu");
      return {body:gather(2,alert+"Zeg de naam of functie van uw manager, of kies een nummer. "+people.map((p,i)=>(i+1)+" "+p.title).join(". "),"menu")};
    }
    if(!row.verified) return {body:"<Hangup/>"};
    const people=await managers(tx,row.company);
    const m=row.manager?people.find(p=>p.id===row.manager):selectManager(people,speech,digits);
    if(!m) return {body:hang("Geen eenduidige manager gevonden. Bel opnieuw met de naam van uw manager.")};
    if(!row.manager) {
      await tx.query("UPDATE manager_phone_calls SET manager=$2 WHERE id=$1",[row.id,m.id]);
      await move("manager");
      return {body:gather(step+1,"U spreekt met de digitale manager "+m.name+". Vraag een update, stel een vraag of zeg opdracht gevolgd door uw instructie.","speech")};
    }
    if(row.brief) {
      if(digits!=="1") {await move("cancelled");return {body:hang("Opdracht geannuleerd.")};}
      const taskId=randomUUID();
      await delegate(tx,row.company,m,row.owner_id,taskId,row.brief);
      await tx.query("UPDATE manager_phone_calls SET task_id=$2,brief=NULL,step=99,state='delegated' WHERE id=$1",[row.id,taskId]);
      return {body:hang("Uw opdracht is geregistreerd voor "+m.name+"."),dispatchId:row.company==="de-lille-ventures"?undefined:taskId};
    }
    if(step>=7) return {body:hang("De maximale gesprekslengte is bereikt.")};
    if(/^opdracht\b/i.test(speech)) {
      const brief=speech.replace(/^opdracht\b[\s,:.-]*/i,"");
      if(brief.length>=12 && (row.company!=="de-lille-ventures" || await receivingDepartment(tx,m,brief))) {
        await tx.query("UPDATE manager_phone_calls SET brief=$2 WHERE id=$1",[row.id,brief]);await move("confirm");
        return {body:gather(step+1,"Opdracht voor "+m.name+". "+brief+". Toets één om deze opdracht te registreren of nul om te annuleren.","confirm")};
      }
      await move("manager");return {body:gather(step+1,"Geef een concrete opdracht van minstens twaalf tekens. Bij een Ventures-directeur zegt u opdracht voor, gevolgd door de volledige naam van de afdelingsmanager en uw instructie.","speech")};
    }
    if(spoken(speech)==="stop") return {body:hang("Tot ziens.")};
    const summary=await updates(tx,row.company,m);
    await move("manager");
    const response=(text:string)=>gather(step+1,text+". Zeg opdracht gevolgd door uw instructie, stel een vraag of zeg stop.","speech");
    return {body:response(summary),question:spoken(speech)!=="update"&&speech?{id:row.id,text:speech,summary,response}:undefined};
  });
}
