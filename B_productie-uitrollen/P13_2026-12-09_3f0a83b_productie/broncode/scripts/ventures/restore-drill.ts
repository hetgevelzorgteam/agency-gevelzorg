// Restore drill for the ventures schema on real PostgreSQL.
// Reads a consistent snapshot from the source database, restores it into a brand-new temporary database on the
// same server, compares every table and the emergency stop, and drops the temporary database again.
// The source is only read. Usage (unpooled connection string of a TEST database):
//   DRILL_SOURCE_URL=... pnpm exec tsx scripts/ventures/restore-drill.ts --confirm-host=<host> [--keep]
import pg from "pg";
import type {SqlClient} from "../../src/lib/db";
import {exportVentures,importVentures} from "../../src/ventures/backup";
import {installWith} from "../../src/ventures/store";

const source=process.env.DRILL_SOURCE_URL;
if(!source)throw Error("DRILL_SOURCE_URL ontbreekt.");
const host=new URL(source).hostname;
if(process.argv.find(a=>a.startsWith("--confirm-host="))?.slice(15)!==host)throw Error("Bevestig de bron met --confirm-host="+host+".");
const keep=process.argv.includes("--keep");
const wrap=(client:pg.ClientBase):SqlClient=>({query:async(text,params=[])=>({rows:(await client.query(text,params)).rows})});

const admin=new pg.Client({connectionString:source});
await admin.connect();
const name="ventures_drill_"+Date.now();
let created=false;
try{
  await admin.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  const backup=await exportVentures(wrap(admin));
  await admin.query("COMMIT");
  if(!backup)throw Error("De bron bevat geen Ventures-schema.");
  // Round-trip through JSON exactly like the encrypted backup file.
  const copy=JSON.parse(JSON.stringify(backup)) as typeof backup;
  await admin.query(`CREATE DATABASE "${name}"`);created=true;
  const url=new URL(source);url.pathname="/"+name;
  const target=new pg.Client({connectionString:url.toString()});
  await target.connect();
  try{
    await target.query("BEGIN");
    const tx=wrap(target);
    await installWith(tx);
    const restored=await importVentures(tx,copy);
    await target.query("COMMIT");
    const mismatches:string[]=[];
    for(const [table,rows] of Object.entries(backup.tables)){
      const n=Number((await target.query(`SELECT count(*)::text n FROM ventures."${table}"`)).rows[0].n);
      const expected=rows.length+(table==="ops_control_history"?1:0);
      if(n!==expected||restored[table]!==rows.length)mismatches.push(table+": bron "+rows.length+", hersteld "+n);
    }
    const stop=(await target.query("SELECT halted,changed_by FROM ventures.ops_control WHERE singleton")).rows[0];
    const versions=(await target.query("SELECT version FROM agency_migrations WHERE version BETWEEN 101 AND 199 ORDER BY version")).rows.map(r=>r.version);
    console.log(JSON.stringify({source:host,drillDatabase:name,tables:Object.keys(backup.tables).length,
      rows:Object.values(backup.tables).reduce((s,r)=>s+r.length,0),sourceVersions:backup.versions,restoredVersions:versions,
      haltedAfterRestore:stop?.halted===true&&stop?.changed_by==="restore",mismatches,passed:!mismatches.length&&stop?.halted===true}));
    if(mismatches.length)process.exitCode=1;
  }finally{await target.end();}
}finally{
  if(created&&!keep)await admin.query(`DROP DATABASE "${name}"`);
  await admin.end();
}
