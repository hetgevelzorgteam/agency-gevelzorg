import { database,type SqlClient } from "@/lib/db";
import { departments } from "../catalogue";
const scopeIds=new Set(["company",...departments.map(d=>d.id)]);
function amount(n:number){if(!Number.isSafeInteger(n)||n<0||n>2147483647)throw Error("Ongeldig bedrag in eurocenten.");}
export async function setLimit(scope:string,cents:number,owner:string) {
  amount(cents);
  if(!scopeIds.has(scope))throw Error("Onbekend budget.");
  await (await database()).transaction(async tx=>{
    await tx.query(`INSERT INTO ventures.ops_limits(scope,cents,updated_by) VALUES($1,$2,$3)
      ON CONFLICT(scope) DO UPDATE SET cents=excluded.cents,updated_by=excluded.updated_by,updated_at=now()`,[scope,cents,owner]);
    await tx.query("INSERT INTO ventures.ops_limit_history(scope,cents,owner_id) VALUES($1,$2,$3)",[scope,cents,owner]);
  });
}
export async function reserve(id:string,dept:string,category:string,max:number){
  amount(max);
  if(!departments.some(d=>d.id===dept)||!id.trim())throw Error("Onbekende reservering.");
  return (await database()).transaction(async tx=>{
    const limits=(await tx.query<{scope:string;cents:number}>("SELECT scope,cents FROM ventures.ops_limits WHERE scope IN ('company',$1) ORDER BY scope FOR UPDATE",[dept])).rows;
    const existing=(await tx.query<{department:string;reserved:number;category:string}>("SELECT * FROM ventures.ops_usage WHERE id=$1",[id])).rows[0];
    if(existing){if(existing.department!==dept||existing.reserved!==max||existing.category!==category)throw Error("Afwijkende reservering.");return false;}
    for(const scope of ["company",dept]){
      const used=(await tx.query<{cents:string}>(`SELECT COALESCE(SUM(COALESCE(actual,reserved)),0)::text AS cents FROM ventures.ops_usage
        WHERE (period=date_trunc('month',now() AT TIME ZONE 'Europe/Brussels')::date OR actual IS NULL) AND ($1='company' OR department=$1)`,[scope])).rows[0];
      if(Number(used.cents)+max>(limits.find(l=>l.scope===scope)?.cents??0))throw Error("Budgetruimte ontbreekt.");
    }
    await tx.query(`INSERT INTO ventures.ops_usage(id,department,category,period,reserved)
      VALUES($1,$2,$3,date_trunc('month',now() AT TIME ZONE 'Europe/Brussels')::date,$4)`,[id,dept,category,max]);
    return true;
  });
}
export async function settle(tx:SqlClient,id:string,actual:number,reference:string){
  amount(actual);
  if(!reference.trim())throw Error("Bronreferentie ontbreekt.");
  const r=await tx.query(`UPDATE ventures.ops_usage SET actual=$2,evidence=$3 WHERE id=$1 AND
    (actual IS NULL OR (actual=$2 AND evidence=$3)) RETURNING id`,[id,actual,reference]);
  if(!r.rows.length)throw Error("Onbekende of afwijkende kostenboeking.");
}
