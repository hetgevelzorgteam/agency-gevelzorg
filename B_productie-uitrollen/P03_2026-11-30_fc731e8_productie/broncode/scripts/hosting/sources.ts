// Shared, read-only readers for the cutover scripts (reconcile.ts and merge.ts).
import { cp, mkdtemp, rm } from "node:fs/promises";
import { createConnection } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { excludedTables } from "./reconcile-lib";

export type Tables = Record<string, Record<string, unknown>[]>;
const listSql = "SELECT table_schema s, table_name t FROM information_schema.tables WHERE table_type='BASE TABLE' AND table_schema IN ('public','ventures') ORDER BY 1,2";
const nameOf = (s: string, t: string) => (s === "public" ? t : s + "." + t);

export async function portInUse(port: number) {
  return new Promise<boolean>(resolve => { const socket = createConnection({ host: "127.0.0.1", port }); socket.once("connect", () => { socket.destroy(); resolve(true); }); socket.once("error", () => resolve(false)); });
}

/** Opens a COPY of a PGlite data folder (PGlite allows one process per folder) and reads every table except auth/session ones. */
export async function readPglite(dir: string, port = 3100): Promise<Tables> {
  if (await portInUse(port)) throw new Error(`De lokale agency draait nog op poort ${port}. Stop hem eerst; de originele map wordt nooit geopend.`);
  const copy = path.join(await mkdtemp(path.join(tmpdir(), "agency-cutover-")), "postgres");
  await cp(path.resolve(dir), copy, { recursive: true });
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite(copy);
  try {
    await db.waitReady;
    const tables: Tables = {};
    for (const { s, t } of (await db.query<{ s: string; t: string }>(listSql)).rows) {
      const name = nameOf(s, t);
      if (!excludedTables.has(name)) tables[name] = (await db.query<Record<string, unknown>>(`SELECT * FROM "${s}"."${t}"`)).rows;
    }
    return tables;
  } finally { await db.close(); await rm(path.dirname(copy), { recursive: true, force: true }); }
}

/** Connection string from an environment variable that the owner fills in himself; never printed. */
export function connectionFromEnv(envName: string) {
  const url = process.env[envName];
  if (!url) throw new Error(`Omgevingsvariabele ${envName} ontbreekt. Zet de verbindingsreeks daar zelf in; ze wordt niet getoond.`);
  return { url, host: new URL(url).hostname };
}

export { listSql, nameOf };
