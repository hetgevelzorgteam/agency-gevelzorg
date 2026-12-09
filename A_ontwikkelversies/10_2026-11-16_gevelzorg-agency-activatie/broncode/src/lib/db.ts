import { PGlite } from "@electric-sql/pglite";
import { Kysely, PGliteDialect, PostgresDialect } from "kysely";
import { Pool } from "pg";
import path from "node:path";
import { mkdir } from "node:fs/promises";
import { schema } from "./schema";

export interface SqlClient { query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<{ rows: T[] }>; }
type Database = SqlClient & { kysely: Kysely<any>; exec(text: string): Promise<void>; transaction<T>(fn: (tx: SqlClient) => Promise<T>): Promise<T>; close(): Promise<void>; kind: string };
const globalDb = globalThis as unknown as { agencyDb?: Promise<Database>; agencyMigration?: Promise<void>; agencySchema?:string };

export function database(): Promise<Database> {
  if (!globalDb.agencyDb) globalDb.agencyDb = openDatabase().catch(error=>{globalDb.agencyDb=undefined;throw error;});
  return globalDb.agencyDb;
}
async function openDatabase(): Promise<Database> {
  if (process.env.DATABASE_URL) {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5, connectionTimeoutMillis: 10000 });
    const query: SqlClient["query"] = async (text, params = []) => {
      const result = await pool.query(text, params);
      return { rows: result.rows };
    };
    return {
      query, kind: "PostgreSQL", kysely: new Kysely({ dialect: new PostgresDialect({ pool }) }),
      exec: async text => { await pool.query(text); },
      async transaction(fn) { const client = await pool.connect(); try { await client.query("BEGIN"); const value = await fn({ query: async (text, params = []) => ({ rows: (await client.query(text, params)).rows }) }); await client.query("COMMIT"); return value; } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); } },
      async close() { await pool.end(); }
    };
  }
  if (process.env.VERCEL) throw new Error("DATABASE_NOT_CONFIGURED: koppel een afzonderlijke PostgreSQL-database aan dit Vercel-project.");
  const dataPath=path.resolve(/* turbopackIgnore: true */ process.env.AGENCY_DATA_DIR || ".agency-data/postgres");
  await mkdir(path.dirname(dataPath),{recursive:true});
  const pglite = new PGlite(dataPath);
  await pglite.waitReady;
  const query: SqlClient["query"] = async (text, params = []) => pglite.query(text, params) as Promise<{rows: any[]}>;
  return {
    query, kind: "Lokale PostgreSQL (PGlite)",
    kysely: new Kysely({ dialect: new PGliteDialect({ pglite }) }),
    exec: async text => { await pglite.exec(text); },
    async transaction(fn) { return pglite.transaction(tx => fn({query: (text, params = []) => tx.query(text, params) as Promise<{rows: any[]}>})); },
    async close() { await pglite.close(); }
  };
}
export async function migrate() {
  if(globalDb.agencySchema!==schema){globalDb.agencyMigration=undefined;globalDb.agencySchema=schema;}
  if (!globalDb.agencyMigration) globalDb.agencyMigration = withDatabaseLock("agency-schema",async()=>{await (await database()).exec(schema);}).catch(error=>{globalDb.agencyMigration=undefined;throw error;});
  await globalDb.agencyMigration;
}
const localLocks=new Map<string,Promise<void>>();
export async function withDatabaseLock<T>(name:string,fn:()=>Promise<T>):Promise<T>{
 const db=await database();if(db.kind!=="PostgreSQL"){
  const previous=localLocks.get(name)||Promise.resolve();let release!:()=>void;
  const current=new Promise<void>(resolve=>{release=resolve;});localLocks.set(name,current);
  await previous;
  try{return await fn();}finally{release();if(localLocks.get(name)===current)localLocks.delete(name);}
 }
 return db.transaction(async tx=>{await tx.query("SELECT pg_advisory_xact_lock(hashtext($1))",[name]);return fn();});
}
export async function query<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  await migrate(); return (await (await database()).query<T>(text, params)).rows;
}
export async function one<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T | undefined> { return (await query<T>(text, params))[0]; }
export async function closeDatabase() { if (globalDb.agencyDb) await (await globalDb.agencyDb).close(); globalDb.agencyDb = undefined; globalDb.agencyMigration = undefined; }
