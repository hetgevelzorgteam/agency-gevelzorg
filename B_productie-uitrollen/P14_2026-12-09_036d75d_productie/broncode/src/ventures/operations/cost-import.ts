import {z} from "zod";
import {database} from "@/lib/db";
import {company,departments} from "../catalogue";
import {settle} from "./budget";
import {sha} from "./research";
export const costInput=z.object({
  company:z.literal(company),department:z.enum(departments.map(d=>d.id) as [string,...string[]]),
  category:z.enum(["model","hosting","search","external","infrastructure"]),
  currency:z.literal("EUR"),invoice:z.string().trim().min(1).max(300),line:z.string().trim().min(1).max(180),
  provider:z.string().trim().min(1).max(160),cents:z.number().int().nonnegative().max(2147483647),
  incurred:z.iso.date(),reservation:z.string().min(1).max(250).optional(),
});
export async function importCost(raw:unknown){
  const cost=costInput.parse(raw);
  if(cost.incurred>new Date().toISOString().slice(0,10))throw Error("Ongeldige kostendatum.");
  const evidence=JSON.stringify([cost.provider,cost.invoice,cost.line]);
  return (await database()).transaction(async tx=>{
    await tx.query("SELECT scope FROM ventures.ops_limits WHERE scope='company' FOR UPDATE");
    const applied=(await tx.query<{id:string}>("SELECT id FROM ventures.ops_usage WHERE evidence=$1",[evidence])).rows[0];
    if(applied&&cost.reservation&&cost.reservation!==applied.id)throw Error("Kostencontext wijkt af.");
    const id=cost.reservation??applied?.id??"invoice:"+sha(evidence);
    if(!cost.reservation)await tx.query(`INSERT INTO ventures.ops_usage(id,department,category,period,reserved,actual,evidence)
      VALUES($1,$2,$3,date_trunc('month',$4::date)::date,0,$5,$6) ON CONFLICT DO NOTHING`,[id,cost.department,cost.category,cost.incurred,cost.cents,evidence]);
    const row=(await tx.query<{department:string;category:string;period:string}>("SELECT department,category,to_char(period,'YYYY-MM') period FROM ventures.ops_usage WHERE id=$1 FOR UPDATE",[id])).rows[0];
    if(!row||row.department!==cost.department||row.category!==cost.category||(!cost.reservation&&row.period!==cost.incurred.slice(0,7)))throw Error("Kostencontext wijkt af.");
    await settle(tx,id,cost.cents,evidence);
    return id;
  });
}
