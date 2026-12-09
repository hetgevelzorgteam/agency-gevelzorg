import { PGlite } from "@electric-sql/pglite";
const db = new PGlite(process.argv[2]); await db.waitReady;
for (const s of process.argv.slice(3)) console.table((await db.query(s)).rows);
await db.close();
