import {database,type SqlClient} from "@/lib/db";

// Central emergency stop for all Ventures background work. Halting is always allowed; resuming is an owner action.
export const controlSchema = [
  `CREATE TABLE IF NOT EXISTS ventures.ops_control (
    singleton boolean PRIMARY KEY CHECK(singleton), halted boolean NOT NULL DEFAULT false, reason text,
    changed_by text NOT NULL DEFAULT 'install', changed_at timestamptz NOT NULL DEFAULT now())`,
  "INSERT INTO ventures.ops_control(singleton) VALUES(true) ON CONFLICT DO NOTHING",
  `CREATE TABLE IF NOT EXISTS ventures.ops_control_history (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, halted boolean NOT NULL, reason text,
    changed_by text NOT NULL, changed_at timestamptz NOT NULL DEFAULT now())`,
];

// How long the worker may stay silent before it counts as unhealthy. The default suits a 15-minute schedule;
// a per-minute worker process can set VENTURES_HEARTBEAT_SECONDS=150.
export function heartbeatSeconds(){
  const value=Number(process.env.VENTURES_HEARTBEAT_SECONDS);
  return Number.isFinite(value)&&value>=60&&value<=86400?value:1200;
}

export type Control = {halted:boolean; source:"ventures"|"agency"|null; reason:string|null; changed_by:string|null; changed_at:string|null};

// Fail closed: a missing control row counts as halted. A paused central agency also halts Ventures.
export async function control(db:SqlClient):Promise<Control>{
  const own=(await db.query<{halted:boolean;reason:string|null;changed_by:string;changed_at:string}>(
    "SELECT halted,reason,changed_by,changed_at::text FROM ventures.ops_control WHERE singleton")).rows[0];
  if(!own)return {halted:true,source:"ventures",reason:"Noodstopregistratie ontbreekt.",changed_by:null,changed_at:null};
  if(own.halted)return {halted:true,source:"ventures",reason:own.reason,changed_by:own.changed_by,changed_at:own.changed_at};
  const central=(await db.query<{present:boolean}>("SELECT to_regclass('public.settings') IS NOT NULL AS present")).rows[0].present;
  if(central){
    const paused=(await db.query<{paused:boolean}>("SELECT value='true'::jsonb AS paused FROM public.settings WHERE key='paused'")).rows[0]?.paused;
    if(paused)return {halted:true,source:"agency",reason:"Agency De Lille is centraal gepauzeerd.",changed_by:null,changed_at:null};
  }
  return {halted:false,source:null,reason:null,changed_by:own.changed_by,changed_at:own.changed_at};
}
export async function halted(db:SqlClient){return (await control(db)).halted;}

export async function halt(reason:string,actor:string){
  const text=reason.trim();
  if(text.length<4||text.length>500)throw Error("Geef een reden van 4 tot 500 tekens.");
  return (await database()).transaction(async tx=>{
    await tx.query("UPDATE ventures.ops_control SET halted=true,reason=$1,changed_by=$2,changed_at=now() WHERE singleton",[text,actor]);
    await tx.query("INSERT INTO ventures.ops_control_history(halted,reason,changed_by) VALUES(true,$1,$2)",[text,actor]);
    // Withdraw running leases: an in-flight job can no longer commit its result and is requeued without losing an attempt.
    const released=await tx.query(`UPDATE ventures.ops_jobs SET status='queued',lease=NULL,expires=NULL,attempts=GREATEST(attempts-1,0),due=now()
      WHERE status='running' RETURNING id`);
    return {released:released.rows.length};
  });
}
export async function resume(actor:string){
  await (await database()).transaction(async tx=>{
    await tx.query("UPDATE ventures.ops_control SET halted=false,reason=NULL,changed_by=$1,changed_at=now() WHERE singleton",[actor]);
    await tx.query("INSERT INTO ventures.ops_control_history(halted,reason,changed_by) VALUES(false,NULL,$1)",[actor]);
  });
}
