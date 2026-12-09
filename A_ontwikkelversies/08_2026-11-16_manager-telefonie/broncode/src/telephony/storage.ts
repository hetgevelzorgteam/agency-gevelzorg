import { createHmac, randomInt } from "node:crypto";
import { database, migrate, type SqlClient } from "@/lib/db";
import { defaults, type Preferences, type Config } from "./policy";

const ddl = `
CREATE TABLE IF NOT EXISTS manager_phone_settings (
 singleton int PRIMARY KEY CHECK(singleton=1), owner_id text NOT NULL REFERENCES roles(user_id),
 prefs jsonb NOT NULL, code_hash text, code_until timestamptz, attempts int NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS manager_phone_calls (
 id uuid PRIMARY KEY, sid text UNIQUE, owner_id text NOT NULL, company text NOT NULL,
 direction text NOT NULL, reason text UNIQUE, state text NOT NULL DEFAULT 'reserved',
 step int NOT NULL DEFAULT 0, verified boolean NOT NULL DEFAULT false, manager text,
 brief text, task_id text, reserved_cents int NOT NULL, carrier_price numeric, currency text,
 created_at timestamptz NOT NULL DEFAULT now(), finished_at timestamptz);
ALTER TABLE manager_phone_calls ADD COLUMN IF NOT EXISTS direct_number text;
CREATE TABLE IF NOT EXISTS manager_phone_lines (
 number text PRIMARY KEY, owner_id text NOT NULL REFERENCES roles(user_id), company text NOT NULL,
 manager text NOT NULL, UNIQUE(owner_id,company,manager));
`;
let init:Promise<void>|undefined;
export async function phoneDb() {
  await migrate();
  const db=await database();
  await (init??=db.exec(ddl).catch(e=>{init=undefined;throw e;}));
  return db;
}
export type Setting = {owner_id:string; prefs:Preferences; code_hash:string|null; attempts:number};
export async function setting(tx:SqlClient,lock=false) {
  return (await tx.query<Setting>("SELECT s.* FROM manager_phone_settings s JOIN roles r ON r.user_id=s.owner_id AND r.role='owner' WHERE singleton=1"+(lock?" FOR UPDATE OF s":""),[])).rows[0];
}
export async function savePreferences(owner:string,prefs:Preferences) {
  const db=await phoneDb();
  if (!(await db.query("SELECT id FROM companies WHERE id=$1",[prefs.company])).rows.length && !(prefs.company==="de-lille-ventures" && (await db.query<{ok:boolean}>("SELECT to_regclass('ventures.people') IS NOT NULL AS ok")).rows[0].ok)) throw new Error("Onderneming ontbreekt.");
  const row=await db.query("INSERT INTO manager_phone_settings(singleton,owner_id,prefs) VALUES(1,$1,$2::jsonb) ON CONFLICT(singleton) DO UPDATE SET prefs=excluded.prefs,code_hash=NULL WHERE manager_phone_settings.owner_id=excluded.owner_id RETURNING singleton",[owner,JSON.stringify(prefs)]);
  if(!row.rows.length) throw new Error("Deze lijn is gekoppeld aan een andere eigenaar.");
}
function hashCode(value:string) {
  const key=process.env.BETTER_AUTH_SECRET;
  if(!key || key.length<32) throw new Error("Eigenaarsauthenticatie ontbreekt.");
  return createHmac("sha256",key).update("manager-phone:"+value).digest("hex");
}
export async function issueCode(owner:string) {
  const code=randomInt(10000000,100000000).toString();
  const db=await phoneDb();
  const row=await db.query("UPDATE manager_phone_settings SET code_hash=$2,code_until=now()+interval '3 minutes',attempts=0 WHERE owner_id=$1 RETURNING singleton",[owner,hashCode(code)]);
  if(!row.rows.length) throw new Error("Sla eerst de instellingen op.");
  return code;
}
export async function consumeCode(tx:SqlClient, owner:string, code:string) {
  const row=await tx.query<{valid:boolean}>("UPDATE manager_phone_settings SET attempts=attempts+1,code_hash=CASE WHEN code_hash=$2 THEN NULL ELSE code_hash END WHERE owner_id=$1 AND code_until>now() AND code_hash IS NOT NULL AND attempts<3 RETURNING code_hash IS NULL AS valid",[owner,hashCode(code)]);
  return row.rows[0]?.valid===true;
}
export async function availableBudget(tx:SqlClient,p:Preferences,c:Config,direction:string) {
  const row=(await tx.query<{spent:string;n:string}>(`SELECT coalesce(sum(reserved_cents),0) AS spent,
    count(*) FILTER (WHERE direction=$1 AND (created_at AT TIME ZONE 'Europe/Brussels')::date=(now() AT TIME ZONE 'Europe/Brussels')::date) AS n
    FROM manager_phone_calls WHERE date_trunc('month',created_at AT TIME ZONE 'Europe/Brussels')=date_trunc('month',now() AT TIME ZONE 'Europe/Brussels')`,[direction])).rows[0];
  return Number(row.spent)+c.reserve<=p.monthlyCents && Number(row.n)<(direction==="out"?p.daily:10);
}
export async function dashboard(owner:string) {
  const db=await phoneDb(), settings=await setting(db);
  const companies=(await db.query<{id:string;name:string}>("SELECT id,name FROM companies ORDER BY name")).rows;
  if ((await db.query<{ok:boolean}>("SELECT to_regclass('ventures.people') IS NOT NULL AS ok")).rows[0].ok && !companies.some(x=>x.id==="de-lille-ventures")) companies.push({id:"de-lille-ventures",name:"De Lille Ventures"});
  const calls=(await db.query<{direction:string;state:string;created_at:string;reserved_cents:number;carrier_price:string|null;currency:string|null;task_id:string|null}>("SELECT direction,state,created_at,reserved_cents,carrier_price,currency,task_id FROM manager_phone_calls WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 40",[owner])).rows;
  return {prefs:settings?.owner_id===owner?settings.prefs:{...defaults,company:companies[0]?.id||""},companies,calls};
}
