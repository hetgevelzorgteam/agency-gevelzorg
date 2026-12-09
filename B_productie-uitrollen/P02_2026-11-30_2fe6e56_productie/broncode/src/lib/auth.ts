import { betterAuth, type BetterAuthOptions } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { database, query, one, withDatabaseLock } from "./db";
import { ensureSeed } from "./seed";
import {pinUser} from "./pin";
import {loopbackTwins} from "./security";

type Auth = ReturnType<typeof betterAuth>;
const authGlobal = globalThis as unknown as { agencyAuth?: Promise<Auth> };
export function getAuth(): Promise<Auth> {
  if(!authGlobal.agencyAuth) authGlobal.agencyAuth = (async()=>{
    const secret=process.env.BETTER_AUTH_SECRET;
    if(!secret || secret.length<32) throw new Error("AUTH_NOT_CONFIGURED: voer eerst de veilige lokale initialisatie uit.");
    const db=await database();
    const options:BetterAuthOptions={
      appName:"Agency De Lille", secret, baseURL:process.env.BETTER_AUTH_URL||(process.env.VERCEL_PROJECT_PRODUCTION_URL?"https://"+process.env.VERCEL_PROJECT_PRODUCTION_URL:undefined),
      // Local `next start` runs as production; there the loopback twin of BETTER_AUTH_URL (localhost <-> 127.0.0.1) is trusted too.
      trustedOrigins:process.env.NODE_ENV!=="production"?["http://localhost:3100","http://127.0.0.1:3100"]:process.env.BETTER_AUTH_URL?loopbackTwins(new URL(process.env.BETTER_AUTH_URL).origin):undefined,
      database:{db:db.kysely,type:"postgres",transaction:true},
      emailAndPassword:{enabled:true,disableSignUp:true,minPasswordLength:12},
      session:{expiresIn:60*60*8,updateAge:60*60},
      rateLimit:{enabled:true,window:60,max:30,storage:"database"},
      advanced:{cookiePrefix:"agency",defaultCookieAttributes:{httpOnly:true,sameSite:"lax",secure:Boolean(process.env.VERCEL)||Boolean(process.env.BETTER_AUTH_URL?.startsWith("https://"))}},
      plugins:[nextCookies()]
    };
    const auth=betterAuth(options);
    await withDatabaseLock("agency-auth-schema",async()=>{const migration=await getMigrations(auth.options);await migration.runMigrations();});
    await ensureSeed();
    return auth;
  })().catch(error=>{authGlobal.agencyAuth=undefined;throw error;});
  return authGlobal.agencyAuth!;
}
export async function currentUser(requestHeaders?: Headers) {
  const auth=await getAuth();
  const incoming=requestHeaders||await headers();
  const session=await auth.api.getSession({headers:incoming});
  if(!session) return pinUser(incoming);
  const role=await one<{role:string}>("SELECT role FROM roles WHERE user_id=$1",[session.user.id]);
  const isOwner=session.user.email.toLowerCase()===(process.env.OWNER_EMAIL||"").toLowerCase();
  return {id:session.user.id,name:session.user.name,email:session.user.email,role:role?.role||(isOwner?"owner":"viewer")};
}
export async function hasOwner() {
  await getAuth(); const row=await one<{count:string}>('SELECT count(*)::text AS count FROM "user"');
  return Number(row?.count)>0;
}
export async function bootstrapOwner(name: string,password: string,token: string) {
  await getAuth();
  const {timingSafeEqual,createHash}=await import("node:crypto");
  const expected=process.env.ADMIN_SETUP_TOKEN;
  if(!expected || !token || !timingSafeEqual(createHash("sha256").update(token).digest(),createHash("sha256").update(expected).digest())) throw new Error("Ongeldige installatiecode.");
  if(await hasOwner()) throw new Error("De eigenaar is al ingesteld.");
  const ownerEmail=process.env.OWNER_EMAIL;
  if(!ownerEmail) throw new Error("OWNER_EMAIL ontbreekt.");
  const claim=await query("INSERT INTO settings(key,value) VALUES('owner_bootstrap_claim',to_jsonb(now()+interval '2 minutes')) ON CONFLICT(key) DO UPDATE SET value=excluded.value WHERE CASE WHEN settings.value::text='true' THEN true ELSE (settings.value #>> '{}')::timestamptz<now() END RETURNING key");
  if(!claim.length) throw new Error("De installatie wordt al verwerkt.");
  try {
    const db=await database();
    const bootstrap=betterAuth({appName:"Agency De Lille",secret:process.env.BETTER_AUTH_SECRET,database:{db:db.kysely,type:"postgres",transaction:true},emailAndPassword:{enabled:true,disableSignUp:false,minPasswordLength:12,autoSignIn:false}});
    const result=await bootstrap.api.signUpEmail({body:{email:ownerEmail,name,password}});
    await query("INSERT INTO roles(user_id,role) VALUES($1,'owner') ON CONFLICT(user_id) DO NOTHING",[result.user.id]);
    await query("INSERT INTO activities(actor_id,kind,message) VALUES($1,'security','Het eigenaarsaccount is veilig ingesteld.')",[result.user.id]);
    return result.user.email;
  } catch(error) {
    await query("DELETE FROM settings WHERE key='owner_bootstrap_claim'");
    throw error;
  }
}
