import { z } from "zod";
import { database,type SqlClient } from "@/lib/db";
import { assessProduct } from "../market";
import { sha } from "./research";
import type { Result } from "../store";
const money=z.number().int().nonnegative().max(2147483647).nullable();
const label=z.string().trim().min(1).max(500);
const safeUrl=z.url().startsWith("https://").max(1000);
export const offerInput=z.object({
  department:z.enum(["market","stock","trading"]),source:safeUrl,sku:label,item:label,supplier:label,
  country:z.enum(["BE","NL","DE","FR","XK"]),verified:z.iso.date(),promiseDate:z.iso.date(),
  stock:z.number().int().nonnegative().nullable(),arrival:z.iso.date().nullable(),specification:label.nullable(),
  safetyEvidence:safeUrl.nullable(),euOperator:label.nullable(),taxTreatment:label.nullable(),returnAddress:label.nullable(),
  localDemandEvidence:safeUrl.nullable(),sellingPriceCents:money,costs:z.object({
    netSales:money,wholesale:money,transport:money,payment:money,packaging:money,advertising:money,returns:money,other:money
  }),
});
export type Offer=z.infer<typeof offerInput>;
export const offerSchema=`CREATE TABLE IF NOT EXISTS ventures.ops_offers(
  id text PRIMARY KEY, opportunity text NOT NULL REFERENCES ventures.opportunities,body jsonb NOT NULL,
  actor text NOT NULL,received_at timestamptz NOT NULL DEFAULT now())`;
export async function importOffer(raw:unknown,actor:string,now=new Date()){
  const o=offerInput.parse(raw),day=now.toISOString().slice(0,10);
  if(o.verified>day || o.promiseDate<o.verified)throw Error("Controleer verificatie- en leverdatum.");
  const key="offer-"+sha(JSON.stringify([new URL(o.source).origin,o.supplier,o.sku,o.country]));
  const id=key+":"+sha(JSON.stringify(o));
  return (await database()).transaction(async tx=>{
    await tx.query(`INSERT INTO ventures.opportunities(id,title,source,facts,checked) VALUES($1,$2,$3,$4,$5)
      ON CONFLICT(id) DO UPDATE SET checked=GREATEST(ventures.opportunities.checked,excluded.checked)`,[key,o.item,o.source,o.supplier+" · "+o.sku,o.verified]);
    await tx.query("INSERT INTO ventures.ops_offers(id,opportunity,body,actor) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",[id,key,JSON.stringify(o),actor]);
    for(const dept of new Set([o.department,"compare"])){
      await tx.query(`INSERT INTO ventures.ops_jobs(id,kind,department,worker,input,due) VALUES($1,'analyse',$2,$3,$4,$5)
        ON CONFLICT DO NOTHING`,["offer:"+dept+":"+id,dept,dept+"-"+(dept==="compare"?3:4),JSON.stringify({offer:id}),now]);
    }
    return id;
  });
}
export async function offerResult(tx:SqlClient,id:string,department:string,now:Date){
  const row=(await tx.query<{opportunity:string;body:Offer}>("SELECT opportunity,body FROM ventures.ops_offers WHERE id=$1",[id])).rows[0];
  const o=row.body;
  const assessment=assessProduct({...o,stockChecked:o.verified},now.toISOString().slice(0,10),o.promiseDate);
  const estimate=assessment.contribution===null?"onbekend":(assessment.contribution/100).toFixed(2)+" EUR per eenheid";
  const result:Result={findings:[o.supplier+" · "+o.item+" · "+o.country,"Waargenomen voorraad: "+(o.stock??"onbekend"),
    "Verwachte bijdrage op aangeleverde gegevens: "+estimate],gaps:assessment.gaps,
    next:assessment.readyForOwnerReview?"Leg het dossier met de bronstukken voor aan de eigenaar.":"Vraag de ontbrekende leverings- en conformiteitsgegevens op binnen de toegestane bevoegdheden.",
    recheck:o.promiseDate,evidence:[{url:o.source,type:"Aangeleverd leveranciersbewijs",fact:o.item+" · "+o.sku,observed:o.verified}]};
  const task="007-"+sha(row.opportunity+"|"+department).slice(0,32);
  await tx.query(`INSERT INTO ventures.tasks(id,department,title,created_by,from_department,reason,due,opportunity,status,next_step,result)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,'review',4,$9) ON CONFLICT(opportunity,department) DO NOTHING`,
    [task,department,o.item,o.department+"-manager",department===o.department?null:o.department,result.next,o.promiseDate,row.opportunity,JSON.stringify(result)]);
  const actual=(await tx.query<{id:string}>("SELECT id FROM ventures.tasks WHERE opportunity=$1 AND department=$2",[row.opportunity,department])).rows[0];
  return {task:actual.id,result};
}
