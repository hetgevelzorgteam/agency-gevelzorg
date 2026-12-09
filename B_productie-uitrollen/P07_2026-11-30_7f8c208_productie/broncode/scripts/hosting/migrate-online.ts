// Cutover step "schema": brings the ONLINE database layout up to this branch, before the merge.
// Same code the app runs at start (db.ts migrate, additive CREATE/ALTER ... IF NOT EXISTS) plus the Ventures schema.
// It does not start the login system and needs no auth secret. Nothing is deleted or rewritten.
// Usage: tsx scripts/hosting/migrate-online.ts --from-env=PROD_DATABASE_URL --confirm-host=<host>
import { connectionFromEnv } from "./sources";

const arg = (name: string) => process.argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const { url, host } = connectionFromEnv(arg("from-env") || "PROD_DATABASE_URL");
if (arg("confirm-host") !== host) throw new Error(`Bevestig de doeldatabase met --confirm-host=${host}. Er is niets gewijzigd.`);
process.env.DATABASE_URL = url; // read by src/lib/db.ts; this process only

const { database, migrate, closeDatabase } = await import("../../src/lib/db");
const { applyVenturesMigrations, appliedVenturesVersions } = await import("../../src/ventures/migrations");
try {
  await migrate();
  await (await import("../../src/lib/invoices")).ensureSchema(); // sales_invoices is otherwise created at the first invoice
  const db = await database();
  await db.transaction(tx => applyVenturesMigrations(tx));
  console.log(JSON.stringify({ database: host, schema: "bijgewerkt", ventures: await appliedVenturesVersions(db) }));
} finally { await closeDatabase(); }
