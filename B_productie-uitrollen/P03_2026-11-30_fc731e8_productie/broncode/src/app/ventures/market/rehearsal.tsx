import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { currentUser } from "@/lib/auth";
import { installed } from "@/ventures/store";
import { recentRehearsals,openRehearsal,recordRehearsal } from "@/ventures/order-rehearsal";
import { candidateFiles,rehearsalSteps } from "@/ventures/market";
async function testStep(form:FormData){
  "use server";
  const actor=await currentUser();
  if(actor?.role!=="owner") throw new Error("Eigenaarsrol vereist.");
  const id=String(form.get("id"));
  if(form.has("product")) await openRehearsal(id,String(form.get("product")),actor.id);
  else await recordRehearsal(id,Number(form.get("target")),actor.id);
  revalidatePath("/ventures/market");
}
export default async function Rehearsal(){
  const user=await currentUser();
  if(user?.role!=="owner" || !await installed()) return <p>De lokale bestelproef wacht op de Ventures-gegevensruimte.</p>;
  const orders=await recentRehearsals(user.id);
  return <article><p>Interne bestelproef · afzonderlijke testadministratie · €0</p>
    <form action={testStep}><input type="hidden" name="id" value={randomUUID()}/><label>Testproduct<select name="product">{candidateFiles.filter(f=>f.shortlist).map(f=><option key={f.item}>{f.item}</option>)}</select></label><button>Testorder aanmaken</button></form>
    {orders.map(o=><div key={o.id}><strong>{o.product} · {rehearsalSteps[o.stage]}</strong><p><small>Testreferentie {o.id}</small></p>
      {o.stage<6&&<form action={testStep}><input type="hidden" name="id" value={o.id}/><button name="target" value={o.stage+1}>Teststap · {rehearsalSteps[o.stage+1]}</button></form>}</div>)}</article>;
}
