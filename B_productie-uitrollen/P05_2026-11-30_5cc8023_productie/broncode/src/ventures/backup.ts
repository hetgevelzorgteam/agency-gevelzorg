import type {SqlClient} from "@/lib/db";
import {appliedVenturesVersions} from "./migrations";

export type VenturesBackup = {versions:number[]; tables:Record<string,Record<string,unknown>[]>};
const name=/^[a-z_][a-z0-9_]*$/;
const quoted=(table:string)=>{if(!name.test(table))throw Error("Ongeldige tabelnaam in Ventures-back-up.");return 'ventures."'+table+'"';};

async function tables(db:SqlClient){
  return (await db.query<{table_name:string}>(`SELECT table_name FROM information_schema.tables
    WHERE table_schema='ventures' AND table_type='BASE TABLE' ORDER BY table_name`)).rows.map(r=>r.table_name);
}

// Reads every table of the ventures schema. Run inside a REPEATABLE READ transaction for a consistent snapshot.
export async function exportVentures(db:SqlClient):Promise<VenturesBackup|null>{
  if(!(await db.query<{present:boolean}>("SELECT to_regclass('ventures.departments') IS NOT NULL AS present")).rows[0].present)return null;
  const result:VenturesBackup["tables"]={};
  for(const table of await tables(db))result[table]=(await db.query(`SELECT * FROM ${quoted(table)}`)).rows;
  return {versions:await appliedVenturesVersions(db),tables:result};
}

// Parents before children, from the foreign keys in the target database.
async function insertOrder(db:SqlClient,names:string[]){
  const edges=(await db.query<{child:string;parent:string}>(`SELECT cc.relname child,pc.relname parent FROM pg_constraint c
    JOIN pg_class cc ON cc.oid=c.conrelid JOIN pg_namespace cn ON cn.oid=cc.relnamespace
    JOIN pg_class pc ON pc.oid=c.confrelid JOIN pg_namespace pn ON pn.oid=pc.relnamespace
    WHERE c.contype='f' AND cn.nspname='ventures' AND pn.nspname='ventures'`)).rows;
  const ordered:string[]=[],seen=new Set<string>(),visiting=new Set<string>();
  const visit=(table:string)=>{
    if(seen.has(table))return;
    if(visiting.has(table))throw Error("Kringverwijzing in het Ventures-schema: "+table);
    visiting.add(table);
    for(const e of edges)if(e.child===table&&e.parent!==table)visit(e.parent);
    visiting.delete(table);seen.add(table);ordered.push(table);
  };
  for(const table of names)visit(table);
  return ordered;
}

// Restores into a freshly migrated, empty ventures schema in the caller's transaction.
// Afterwards Ventures is halted, so the owner checks the restored state before any work resumes.
export async function importVentures(tx:SqlClient,backup:VenturesBackup){
  const target=await tables(tx);
  const unknown=Object.keys(backup.tables).filter(t=>!target.includes(t));
  if(unknown.length)throw Error("De doeldatabase mist Ventures-tabellen: "+unknown.join(", ")+". Voer eerst de Ventures-migratie uit.");
  for(const table of ["tasks","events","ops_jobs","ops_observations","ops_commercial","notes"])
    if(target.includes(table)&&Number((await tx.query<{n:string}>(`SELECT count(*)::text n FROM ${quoted(table)}`)).rows[0].n)>0)
      throw Error("Ventures-gegevens in de doeldatabase zijn al in gebruik ("+table+"). Herstel afgebroken.");
  const counts:Record<string,number>={};
  for(const table of await insertOrder(tx,Object.keys(backup.tables))){
    let rows=backup.tables[table]??[];
    if(table==="ops_jobs")rows=rows.map(r=>r.status==="running"?{...r,status:"queued",lease:null,expires:null}:r);
    counts[table]=rows.length;
    if(!rows.length)continue;
    const columns=(await tx.query<{column_name:string;is_identity:string}>(`SELECT column_name,is_identity FROM information_schema.columns
      WHERE table_schema='ventures' AND table_name=$1 ORDER BY ordinal_position`,[table])).rows;
    const usable=columns.filter(c=>Object.hasOwn(rows[0],c.column_name));
    const keys=(await tx.query<{attname:string}>(`SELECT a.attname FROM pg_index i JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=ANY(i.indkey)
      WHERE i.indrelid=$1::regclass AND i.indisprimary`,[quoted(table)])).rows.map(r=>r.attname);
    const projection=usable.map(c=>'"'+c.column_name+'"').join(",");
    const updates=usable.filter(c=>!keys.includes(c.column_name)).map(c=>'"'+c.column_name+'"=excluded."'+c.column_name+'"').join(",");
    const conflict=keys.length?" ON CONFLICT("+keys.map(k=>'"'+k+'"').join(",")+") "+(updates?"DO UPDATE SET "+updates:"DO NOTHING"):"";
    const identity=usable.some(c=>c.is_identity==="YES")?" OVERRIDING SYSTEM VALUE":"";
    await tx.query(`INSERT INTO ${quoted(table)} (${projection})${identity} SELECT ${projection} FROM json_populate_recordset(NULL::${quoted(table)},$1::json)${conflict}`,
      [JSON.stringify(rows)]);
    for(const c of usable.filter(c=>c.is_identity==="YES"))
      await tx.query(`SELECT setval(pg_get_serial_sequence($1,$2),COALESCE((SELECT max("${c.column_name}") FROM ${quoted(table)}),1),
        (SELECT max("${c.column_name}") FROM ${quoted(table)}) IS NOT NULL)`,[quoted(table),c.column_name]);
  }
  if(target.includes("ops_control")){
    const reason="Hersteld uit back-up. Controleer de gegevens vóór hervatten.";
    await tx.query("UPDATE ventures.ops_control SET halted=true,reason=$1,changed_by='restore',changed_at=now() WHERE singleton",[reason]);
    await tx.query("INSERT INTO ventures.ops_control_history(halted,reason,changed_by) VALUES(true,$1,'restore')",[reason]);
  }
  return counts;
}
