import {createHash,randomBytes,scryptSync,timingSafeEqual} from "node:crypto";
import {database,one,query} from "./db";
import {AppError} from "./security";
export const pinCookie="agency-pin-session";
export function pinHash(pin:string,salt=randomBytes(16).toString("hex")){return "v1:"+salt+":"+scryptSync(pin,salt,64).toString("hex");}
function correctPin(pin:string,encoded:string){const [version,salt,digest]=encoded.split(":");if(version!=="v1"||!salt||!digest)return false;const expected=Buffer.from(digest,"hex"),actual=scryptSync(pin,salt,64);return expected.length===actual.length&&timingSafeEqual(expected,actual);}
const digest=(value:string)=>createHash("sha256").update(value).digest("hex");
export async function issuePinSession(pin:string,request:Request){
 const hash=process.env.AGENCY_PIN_HASH;if(!hash)throw new AppError(404,"Pincode is niet ingeschakeld.");
 const ip=process.env.VERCEL?request.headers.get("x-vercel-forwarded-for")||"unknown":"local";
 const ipKey="ip:"+digest(ip),keys=["global",ipKey].sort();
 const result=await (await database()).transaction(async tx=>{
  for(const key of keys)await tx.query("INSERT INTO pin_attempts(key) VALUES($1) ON CONFLICT DO NOTHING",[key]);
  const rows=(await tx.query<{key:string;attempts:number;window_started:string}>("SELECT * FROM pin_attempts WHERE key IN ($1,$2) ORDER BY key FOR UPDATE",keys)).rows;
  for(const row of rows){const windowMs=row.key==="global"?3600000:900000;if(Date.now()-new Date(row.window_started).getTime()>=windowMs){row.attempts=0;await tx.query("UPDATE pin_attempts SET attempts=0,window_started=now() WHERE key=$1",[row.key]);}}
  if(rows.some(row=>row.attempts>=(row.key==="global"?20:5)))return{status:"locked" as const};
  if(!correctPin(pin,hash)){await tx.query("UPDATE pin_attempts SET attempts=attempts+1 WHERE key IN($1,$2)",keys);return{status:"wrong" as const};}
  const owner=(await tx.query<{id:string}>('SELECT u.id FROM "user" u JOIN roles r ON r.user_id=u.id WHERE r.role=\'owner\' AND lower(u.email)=lower($1) LIMIT 1',[process.env.OWNER_EMAIL||""])).rows[0];
  if(!owner)return{status:"missing" as const};
  const token=randomBytes(32).toString("base64url");
  await tx.query("INSERT INTO pin_sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '8 hours')",[digest(token),owner.id]);
  await tx.query("UPDATE pin_attempts SET attempts=0,window_started=now() WHERE key=$1",[ipKey]);
  await tx.query("INSERT INTO activities(actor_id,kind,message) VALUES($1,'security','Eigenaar aangemeld met pincode.')",[owner.id]);
  await tx.query("DELETE FROM pin_sessions WHERE expires_at<now()");
  return{status:"ok" as const,token};
 });
 if(result.status==="locked")throw new AppError(429,"Te veel foutieve pogingen. Probeer later opnieuw of gebruik uw wachtwoord.","PIN_LOCKED");
 if(result.status==="wrong")throw new AppError(401,"Deze pincode is niet correct.","INVALID_PIN");
 if(result.status==="missing")throw new AppError(503,"Stel eerst het eigenaarsaccount in.");
 return result.token;
}
export async function pinUser(headers:Headers){
 if(!process.env.AGENCY_PIN_HASH)return null;
 const token=headers.get("cookie")?.split(";").map(s=>s.trim()).find(s=>s.startsWith(pinCookie+"="))?.slice(pinCookie.length+1);
 if(!token||!/^[A-Za-z0-9_-]{40,60}$/.test(token))return null;
 return await one<{id:string;name:string;email:string;role:string}>('SELECT u.id,u.name,u.email,r.role FROM pin_sessions s JOIN "user" u ON u.id=s.user_id JOIN roles r ON r.user_id=u.id WHERE s.token_hash=$1 AND s.expires_at>now() AND r.role=\'owner\'',[digest(token)])||null;
}
export async function revokePinSession(token?:string){if(token)await query("DELETE FROM pin_sessions WHERE token_hash=$1",[digest(token)]);}
