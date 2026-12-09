import { randomUUID } from "node:crypto";
import { config, inContactHours } from "./policy";
import { availableBudget, phoneDb, setting } from "./storage";
import { carrier, hook } from "./carrier";

export async function notifyOwner() {
  const c=config();
  if(!c?.line) return "disabled";
  const db=await phoneDb();
  const id=randomUUID();
  const claimed=await db.transaction(async tx=>{
    const s=await setting(tx,true);
    if (!s?.prefs.outbound || !inContactHours(s.prefs) || !(await availableBudget(tx,s.prefs,c,"out"))) return false;
    const paused=(await tx.query<{value:boolean}>("SELECT value FROM settings WHERE key='paused'")).rows[0]?.value;
    if(paused!==false) return false;
    // An ambiguous carrier response keeps its reservation and its incident key.
    const events=await tx.query<{reason:string}>(`SELECT reason FROM (
      SELECT 'approval:'||id AS reason,created_at AS at,1 AS rank FROM approvals
      WHERE company_id=$1 AND status='pending' AND $2 IN ('approvals','both')
      UNION ALL SELECT 'critical:'||id||':'||generation,updated_at,0 FROM assignments
      WHERE company_id=$1 AND parent_id IS NULL AND status='failed' AND error_code IN ('WORKFLOW_INTERRUPTED','WORKFLOW_START_FAILED') AND $2 IN ('critical','both')
    ) incident WHERE NOT EXISTS(SELECT 1 FROM manager_phone_calls WHERE reason=incident.reason) ORDER BY rank,at DESC LIMIT 1`,[s.prefs.company,s.prefs.priority]);
    let reason=events.rows[0]?.reason;
    if(!reason && s.prefs.company==="de-lille-ventures" && s.prefs.priority!=="approvals") {
      reason=(await tx.query<{reason:string}>("SELECT 'ventures:'||id AS reason FROM ventures.tasks WHERE status='failed' AND NOT EXISTS(SELECT 1 FROM manager_phone_calls WHERE reason='ventures:'||ventures.tasks.id) ORDER BY updated_at DESC LIMIT 1")).rows[0]?.reason;
    }
    if(!reason) return false;
    return (await tx.query("INSERT INTO manager_phone_calls(id,owner_id,company,direction,reason,reserved_cents) VALUES($1,$2,$3,'out',$4,$5) ON CONFLICT DO NOTHING RETURNING id",[id,s.owner_id,s.prefs.company,reason,c.reserve])).rows.length>0;
  });
  if(!claimed) return "ineligible";
  try {
    const current=await setting(db);
    if(!current?.prefs.outbound || !inContactHours(current.prefs) || !(await db.query("SELECT id FROM manager_phone_calls WHERE id=$1 AND company=$2 AND owner_id=$3",[id,current.prefs.company,current.owner_id])).rows.length) {
      await db.query("UPDATE manager_phone_calls SET state='withdrawn',finished_at=now() WHERE id=$1",[id]);
      return "withdrawn";
    }
    const body=new URLSearchParams({To:c.owner,From:c.line,Url:c.origin+hook+"?ticket="+id,Method:"POST",TimeLimit:"120",Timeout:"18",StatusCallback:c.origin+hook+"?event=end&ticket="+id,StatusCallbackEvent:"completed"});
    const result=await carrier(c,"",body);
    if(!/^CA[0-9a-f]{32}$/i.test(result.sid)) throw new Error();
    await db.query("UPDATE manager_phone_calls SET sid=$2 WHERE id=$1 AND (sid IS NULL OR sid=$2)",[id,result.sid]);
    return "submitted";
  } catch {
    await db.query("UPDATE manager_phone_calls SET state='provider_unconfirmed' WHERE id=$1 AND state='reserved'",[id]);
    return "unconfirmed";
  }
}
