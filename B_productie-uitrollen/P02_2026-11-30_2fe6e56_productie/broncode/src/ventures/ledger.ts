import { database, type SqlClient } from "@/lib/db";
// The payments module owns pay_journal. Only explicitly attributed live movements enter this view.
export const attributionSchema = `CREATE TABLE IF NOT EXISTS ventures.attributions (
  provider text NOT NULL,account text NOT NULL,mode text NOT NULL CHECK(mode='live'),movement text NOT NULL,
  entity text NOT NULL,department text NOT NULL REFERENCES ventures.departments,reference text NOT NULL,
  PRIMARY KEY(provider,account,mode,movement)
)`;
type MovementTotal = { currency:string; received:string; refunds:string; fees:string; entries:number; last_recorded:string };
export async function recordedCash(department:string,sql?:SqlClient) {
  const db=sql || await database();
  const readiness=(await db.query<{available:boolean}>("SELECT to_regclass('public.pay_journal') IS NOT NULL AND to_regclass('ventures.attributions') IS NOT NULL AS available")).rows[0];
  if(!readiness.available) return [];
  return (await db.query<MovementTotal>(`SELECT j.currency,
    COALESCE(SUM(j.gross_minor) FILTER(WHERE j.kind='receipt'),0)::text AS received,
    COALESCE(-SUM(j.gross_minor) FILTER(WHERE j.kind='refund'),0)::text AS refunds,
    SUM(j.fee_minor)::text AS fees,COUNT(*)::int AS entries,MAX(j.recorded_at)::text AS last_recorded
    FROM ventures.attributions a JOIN public.pay_journal j USING(provider,account,mode,movement,entity,reference)
    WHERE a.department=$1 AND a.mode='live' AND j.department IN ('ventures',$1) AND j.currency='EUR'
    AND j.kind IN ('receipt','refund') GROUP BY j.currency`,[department])).rows;
}
export function euroMinor(minor:string){
  const n=BigInt(minor),value=n<0n?-n:n;
  return (n<0n?"−€":"€")+(value/100n).toString()+","+(value%100n).toString().padStart(2,"0");
}
