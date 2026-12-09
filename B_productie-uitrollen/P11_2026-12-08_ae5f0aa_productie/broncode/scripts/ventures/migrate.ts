// Ventures schema migration. Without --apply it only reports; it never runs from a page request.
// Usage: pnpm exec tsx --env-file=.env.local scripts/ventures/migrate.ts [--apply --confirm-host=<database host>]
import {database,closeDatabase} from "../../src/lib/db";
import {installWith} from "../../src/ventures/store";
import {appliedVenturesVersions,venturesMigrations} from "../../src/ventures/migrations";

const apply=process.argv.includes("--apply");
const confirm=process.argv.find(a=>a.startsWith("--confirm-host="))?.slice("--confirm-host=".length);
const url=process.env.DATABASE_URL;
const host=url?new URL(url).hostname:"lokale PGlite ("+(process.env.AGENCY_DATA_DIR||".agency-data/postgres")+")";
if(apply&&url&&confirm!==host)throw Error("Bevestig de doeldatabase met --confirm-host="+host+". Er is niets gewijzigd.");
try{
  const db=await database();
  const before=await appliedVenturesVersions(db);
  const pending=venturesMigrations.filter(m=>!before.includes(m.version));
  console.log(JSON.stringify({database:host,environment:process.env.VERCEL_ENV??process.env.VENTURES_ENVIRONMENT??"onbekend",
    applied:before,pending:pending.map(m=>m.version+" "+m.name)}));
  if(!apply){console.log("Alleen controle. Voeg --apply en --confirm-host toe om de migratie uit te voeren.");}
  else{
    const recorded=await db.transaction(tx=>installWith(tx));
    console.log(JSON.stringify({migrated:true,recorded,applied:await appliedVenturesVersions(db)}));
  }
}finally{await closeDatabase();}
