import { z } from "zod";
import { database } from "@/lib/db";
import { departments } from "../catalogue";

export const commercialInput=z.object({
  department:z.enum(departments.map(d=>d.id) as [string,...string[]]),
  stage:z.enum(["verified","usable","inquiry","proposal","order","invoice"]),
  reference:z.string().trim().min(1).max(180),
  source:z.string().trim().min(4).max(1000),
  amountCents:z.number().int().nonnegative().max(2147483647).nullable(),
  date:z.iso.date(),
});
export const commercialSchema=`CREATE TABLE IF NOT EXISTS ventures.ops_commercial(
  department text REFERENCES ventures.departments,stage text NOT NULL,reference text NOT NULL,source text NOT NULL,
  amount_cents integer,occurred_on date NOT NULL,actor text NOT NULL,recorded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(department,stage,reference))`;
export async function recordCommercial(raw:unknown,actor:string){
  const v=commercialInput.parse(raw);
  if(v.date>new Date().toISOString().slice(0,10))throw Error("Een gerealiseerde gebeurtenis vereist een verstreken datum.");
  const result=await (await database()).query(`INSERT INTO ventures.ops_commercial(department,stage,reference,source,amount_cents,occurred_on,actor)
    VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(department,stage,reference) DO UPDATE SET reference=excluded.reference
    WHERE ventures.ops_commercial.source=excluded.source AND ventures.ops_commercial.amount_cents IS NOT DISTINCT FROM excluded.amount_cents
    AND ventures.ops_commercial.occurred_on=excluded.occurred_on RETURNING reference`,[v.department,v.stage,v.reference,v.source,v.amountCents,v.date,actor]);
  if(!result.rows.length)throw Error("De bestaande registratie bevat afwijkende gegevens.");
}
