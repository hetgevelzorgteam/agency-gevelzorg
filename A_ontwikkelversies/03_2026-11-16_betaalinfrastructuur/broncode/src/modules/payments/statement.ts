import { createHash } from "node:crypto";
import type { SqlClient } from "../../lib/db";
import { json,setting } from "./http";
import { minor,record } from "./journal";
import { sandboxHeaders } from "./paypal";

type StatementItem = {
  transaction_id:string; transaction_event_code:string; transaction_status:string; transaction_initiation_date:string;
  transaction_amount:{value:string;currency_code:string}; fee_amount?:{value:string;currency_code:string};
};
export async function reconcileStatement(db:{transaction<T>(fn:(tx:SqlClient)=>Promise<T>):Promise<T>},from:Date,to:Date) {
  const span=to.getTime()-from.getTime();
  if (!Number.isFinite(span) || span<=0 || span>31*86400000 || to.getTime()>Date.now()) throw Error("Invalid reporting window");
  const headers=await sandboxHeaders(),account=setting("VENTURES_PAYPAL_MERCHANT_ID"),entity=setting("VENTURES_LEGAL_ENTITY_ID");
  const rows:StatementItem[]=[];
  const seen=new Set<string>();
  let expected=-1,asOf="";
  for (let page=1;;page++) {
    const params=new URLSearchParams({start_date:from.toISOString(),end_date:to.toISOString(),fields:"transaction_info",
      balance_affecting_records_only:"Y",page_size:"500",page:String(page)});
    const r=await json("https://api-m.sandbox.paypal.com/v1/reporting/transactions?"+params,{headers});
    if (r.account_number!==account || r.page!==page || !Number.isInteger(r.total_pages) || r.total_pages<0 || r.total_pages>20 ||
      !Number.isInteger(r.total_items) || r.total_items<0 || !Array.isArray(r.transaction_details) ||
      Date.parse(r.start_date)!==from.getTime() || Date.parse(r.end_date)!==to.getTime() ||
      !(Date.parse(r.last_refreshed_datetime)>=to.getTime())) throw Error("Incomplete or stale statement");
    if (page>1 && (expected!==r.total_items || asOf!==r.last_refreshed_datetime)) throw Error("Statement changed during pagination");
    asOf=r.last_refreshed_datetime; expected=r.total_items;
    for (const item of r.transaction_details) {
      const info=item.transaction_info,key=info?.transaction_event_code+":"+info?.transaction_id;
      if (!info?.transaction_id || !/^T\d{4}$/.test(info.transaction_event_code) || seen.has(key)) throw Error("Ambiguous statement item");
      seen.add(key); rows.push(info);
    }
    if (page>=r.total_pages) break;
  }
  if (rows.length!==expected) throw Error("Truncated statement");
  return db.transaction(async tx=>{
    const exceptions:string[]=[],matched=new Set<string>();
    for (const row of rows) {
      const code=row.transaction_event_code,id=row.transaction_id,currency=row.transaction_amount?.currency_code;
      if (row.transaction_status!=="S" || !currency || row.fee_amount?.currency_code!==currency) {
        exceptions.push(code+":"+id); continue;
      }
      const gross=minor(row.transaction_amount.value,currency),fee=-minor(row.fee_amount.value,currency);
      const time=Date.parse(row.transaction_initiation_date);
      if (!(time>=from.getTime() && time<=to.getTime())) throw Error("Item outside statement window");
      if (["T0400","T0401","T0403"].includes(code) && gross<0n) {
        const key="payout:"+code+":"+id;
        await record(tx,{entity,department:"ventures",provider:"paypal",mode:"test",account,movement:key,
          reference:id,occurredAt:row.transaction_initiation_date,currency,kind:"payout",gross,fee,net:gross-fee});
        matched.add(key); continue;
      }
      const key=code==="T1107"?"refund:"+id:id;
      if (!(code==="T1107" || ["T0000","T0006","T0007"].includes(code))) { exceptions.push(code+":"+id); continue; }
      const result=await tx.query("SELECT 1 FROM pay_journal WHERE entity=$1 AND provider='paypal' AND mode='test' AND account=$2 AND movement=$3 AND currency=$4 AND gross_minor=$5 AND fee_minor=$6 AND kind=$7",
        [entity,account,key,currency,String(gross),String(fee),code==="T1107"?"refund":"receipt"]);
      if (result.rows.length===1) matched.add(key); else exceptions.push(code+":"+id);
    }
    const local=await tx.query<{movement:string}>("SELECT movement FROM pay_journal WHERE entity=$1 AND provider='paypal' AND account=$2 AND mode='test' AND occurred_at BETWEEN $3 AND $4",
      [entity,account,from.toISOString(),to.toISOString()]);
    const absent=local.rows.map(r=>r.movement).filter(id=>!matched.has(id)).sort();
    const result={matched:matched.size,exceptions:exceptions.sort(),unmatchedLocal:absent,complete:exceptions.length===0 && absent.length===0};
    const evidence=JSON.stringify([entity,account,from.toISOString(),to.toISOString(),asOf,result]);
    await tx.query("INSERT INTO pay_statement_checks(id,entity,account,period_from,period_to,as_of,result) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb) ON CONFLICT DO NOTHING",
      [createHash("sha256").update(evidence).digest("hex"),entity,account,from.toISOString(),to.toISOString(),asOf,JSON.stringify(result)]);
    return result;
  });
}
