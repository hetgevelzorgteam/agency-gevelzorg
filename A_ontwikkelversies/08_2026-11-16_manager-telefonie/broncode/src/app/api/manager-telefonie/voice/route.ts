import { after } from "next/server";
import { config, verifySignature } from "@/telephony/policy";
import { carrier,hook } from "@/telephony/carrier";
import { conversation,twiml } from "@/telephony/flow";
import { phoneDb } from "@/telephony/storage";
import { dispatch } from "@/lib/dispatch";
export const runtime="nodejs";
export async function POST(request:Request) {
  const c=config();
  if(!c) return new Response(null,{status:503});
  const url=new URL(request.url),raw=await request.text();
  if (raw.length>16000) return new Response(null,{status:413});
  const fields=new URLSearchParams(raw), sid=fields.get("CallSid")||"";
  if(!verifySignature(c.origin+hook+url.search,fields,c.token,request.headers.get("X-Twilio-Signature")||"") || fields.get("AccountSid")!==c.sid || !/^CA[a-f0-9]{32}$/i.test(sid)) return new Response(null,{status:403});
  if(url.searchParams.get("event")==="end") {
    const state=fields.get("CallStatus")||"";
    if(!["completed","failed","busy","no-answer","canceled"].includes(state)) return new Response(null,{status:204});
    const db=await phoneDb();
    const row=await db.query("UPDATE manager_phone_calls SET finished_at=coalesce(finished_at,now()),state=CASE WHEN state IN ('denied','delegated','cancelled') THEN state ELSE $2 END,brief=NULL WHERE sid=$1 RETURNING id",[sid,state]);
    if(row.rows.length) after(async()=>{
      const data=await carrier(c,"/"+sid);
      if(data.sid===sid && data.price!=null && /^-?\d+(\.\d+)?$/.test(data.price)) await db.query("UPDATE manager_phone_calls SET carrier_price=$2,currency=$3 WHERE sid=$1",[sid,Math.abs(Number(data.price)),data.price_unit]);
    });
    return new Response(null,{status:204});
  }
  const result=await conversation(c,url,fields);
  if(result.capIncoming) {
    try { await carrier(c,"/"+sid,new URLSearchParams({TimeLimit:"120"})); }
    catch {return twiml('<Reject reason="rejected"/>');}
  }
  if(result.dispatchId) {const id=result.dispatchId;after(()=>dispatch(id).then(()=>{}));}
  if(result.question) {
    const q=result.question;
    const {answerQuestion}=await import("@/telephony/answer");
    return twiml(q.response(await answerQuestion(q.id,q.text,q.summary)));
  }
  return twiml(result.body);
}
