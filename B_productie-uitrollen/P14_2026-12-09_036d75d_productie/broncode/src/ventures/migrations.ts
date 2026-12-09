import type {SqlClient} from "@/lib/db";
import {statements} from "./schema";
import {controlSchema} from "./operations/control";

// Ventures uses versions 101-199 of the central agency_migrations series.
// Every statement must stay idempotent (IF NOT EXISTS / ON CONFLICT): the full list is re-applied on each run,
// in the same way as the central schema. A new change gets a new version number; never edit a released one.
export const venturesMigrations: {version:number; name:string; statements:readonly string[]}[] = [
  {version:101, name:"Ventures-basisschema", statements},
  {version:102, name:"Centrale noodstop", statements:controlSchema},
];
export const latestVenturesVersion = Math.max(...venturesMigrations.map(m=>m.version));

export async function appliedVenturesVersions(db:SqlClient){
  const present=(await db.query<{present:boolean}>("SELECT to_regclass('public.agency_migrations') IS NOT NULL AS present")).rows[0].present;
  if(!present)return [] as number[];
  return (await db.query<{version:number}>("SELECT version FROM agency_migrations WHERE version BETWEEN 101 AND 199 ORDER BY version")).rows.map(r=>Number(r.version));
}

// Runs inside the caller's transaction, so a failed migration leaves no partial schema.
export async function applyVenturesMigrations(tx:SqlClient){
  await tx.query("SELECT pg_advisory_xact_lock(hashtext('ventures-schema'))");
  await tx.query("CREATE TABLE IF NOT EXISTS agency_migrations (version integer PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  const before=new Set(await appliedVenturesVersions(tx));
  const recorded:number[]=[];
  for(const migration of venturesMigrations){
    for(const sql of migration.statements)await tx.query(sql);
    if(!before.has(migration.version)){
      await tx.query("INSERT INTO agency_migrations(version) VALUES($1) ON CONFLICT DO NOTHING",[migration.version]);
      recorded.push(migration.version);
    }
  }
  return recorded;
}
