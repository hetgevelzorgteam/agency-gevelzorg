// Local, single-use test credential entry. No disk storage, logs or live calls.
import http from "node:http";
import {randomBytes} from "node:crypto";
const route="/"+randomBytes(24).toString("hex");
let origin, busy=false;
const page=(msg="")=>`<!doctype html><html lang="nl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Agency De Lille · Privé-invoer</title><style>body{font:18px system-ui;max-width:36rem;margin:10vh auto;padding:24px;color:#1c2e3c}label,input,button{display:block;margin:12px 0}input{width:95%;padding:10px}button{padding:12px 20px}p{line-height:1.5}</style><h1>Gratis Twilio-proef</h1><p>Vul hier uitsluitend de twee waarden onder <strong>Test credentials</strong> in. Dit venster draait op uw eigen pc. De gegevens gaan alleen naar Twilio voor één simulatie en worden niet bewaard.</p><p>${msg}</p><form method="post" autocomplete="off"><label>Test Account SID<input type="password" name="sid" pattern="AC[0-9a-fA-F]{32}" required autocomplete="off"></label><label>Test Auth Token<input type="password" name="token" pattern="[0-9a-fA-F]{32}" required autocomplete="off"></label><button>Gratis simulatie uitvoeren</button></form></html>`;
async function simulate(sid,token) {
  const base="https://api.twilio.com/2010-04-01/Accounts/"+sid;
  const headers={Authorization:"Basic "+Buffer.from(sid+":"+token).toString("base64")};
  const options={headers,redirect:"error",signal:AbortSignal.timeout(12000)};
  const lookup=await fetch(base+".json",options);
  if(lookup.status!==403) throw Error("Alleen testcredentials zijn toegestaan.");
  // Verify the documented test-specific failure first. Neither request uses the owner's number.
  async function send(from) {
    const r=await fetch(base+"/Calls.json",{...options,signal:AbortSignal.timeout(10000),method:"POST",body:new URLSearchParams({From:from,To:"+12025550119",Url:"https://demo.twilio.com/docs/voice.xml"})});
    return {status:r.status,data:await r.json()};
  }
  const invalid=await send("+15005550001");
  if(invalid.status!==400 || Number(invalid.data.code)!==21212) throw Error("De speciale testcredentials werden niet bevestigd.");
  const result=await send("+15005550006");
  if(result.status!==201 || !/^CA[0-9a-f]{32}$/i.test(result.data.sid)) throw Error("De gratis proef is niet bevestigd.");
}
const server=http.createServer(async(req,res)=>{
  res.setHeader("Cache-Control","no-store");
  res.setHeader("Referrer-Policy","no-referrer");
  res.setHeader("Content-Security-Policy","default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
  res.setHeader("Content-Type","text/html;charset=utf-8");
  if(req.headers.host!==new URL(origin).host || req.url!==route) {res.writeHead(404);return res.end();}
  if(req.method==="GET") return res.end(page());
  if(req.method!=="POST" || req.headers.origin!==origin || busy || req.headers["content-type"]!=="application/x-www-form-urlencoded"){res.writeHead(403);return res.end();}
  busy=true;
  try {
    let raw="";
    for await(const part of req){raw+=part;if(raw.length>1200)throw Error();}
    const f=new URLSearchParams(raw),sid=f.get("sid")||"",token=f.get("token")||"";
    if(!/^AC[0-9a-f]{32}$/i.test(sid)||!/^\w{32}$/.test(token))throw Error();
    await simulate(sid,token);
    res.end("<h1>Gratis Twilio-simulatie geslaagd.</h1><p>Er is geen echte oproep geplaatst. U kunt dit venster sluiten.</p>");
    console.log("TWILIO_TEST_PASSED");server.close();
  } catch {res.end(page("Twilio bevestigde de simulatie niet. Controleer de testgegevens."));console.log("TWILIO_TEST_NOT_CONFIRMED");}
  finally{busy=false;}
});
server.listen(0,"127.0.0.1",()=>{origin="http://127.0.0.1:"+server.address().port;console.log(origin+route);});
setTimeout(()=>server.close(),30*60*1000).unref();
