"use server";
import {redirect} from "next/navigation";
import {currentUser} from "@/lib/auth";
import {database} from "@/lib/db";
import {setLimit} from "@/ventures/operations/budget";
import {importOffer} from "@/ventures/operations/offers";
import {recordCommercial} from "@/ventures/operations/commercial";
import {halt,resume} from "@/ventures/operations/control";
async function owner(){
  const user=await currentUser();
  if(user?.role!=="owner")throw Error("Eigenaarsrechten vereist.");
  return user.id;
}
const path="/ventures/operations";
export async function limit(form:FormData){
  const actor=await owner();
  const cents=String(form.get("cents")??"");
  if(!/^\d+$/.test(cents))redirect(path+"?message=invalid");
  try{await setLimit(String(form.get("scope")),Number(cents),actor);}catch{redirect(path+"?message=invalid");}
  redirect(path+"?message=saved");
}
export async function supplier(form:FormData){
  const actor=await owner();
  try{await importOffer(JSON.parse(String(form.get("offer"))),actor);}catch{redirect(path+"?message=invalid");}
  redirect(path+"?message=saved");
}
export async function commercial(form:FormData){
  const actor=await owner();
  const fields=Object.fromEntries(form.entries());
  try{await recordCommercial({...fields,amountCents:fields.amountCents?Number(fields.amountCents):null},actor);}
  catch{redirect(path+"?message=invalid");}
  redirect(path+"?message=saved");
}
export async function stop(form:FormData){
  const actor=await owner();
  try{await halt(String(form.get("reason")??""),actor);}catch{redirect(path+"?message=invalid");}
  redirect(path+"?message=halted");
}
export async function restart(form:FormData){
  const actor=await owner();
  if(String(form.get("confirm")??"")!=="HERVATTEN")redirect(path+"?message=invalid");
  await resume(actor);
  redirect(path+"?message=resumed");
}
export async function retry(form:FormData){
  const actor=await owner();
  await (await database()).transaction(async tx=>{
    const id=String(form.get("id"));
    const result=await tx.query("UPDATE ventures.ops_jobs SET status='queued',attempts=0,due=now() WHERE id=$1 AND status='failed' RETURNING id",[id]);
    if(result.rows.length)await tx.query("UPDATE ventures.ops_alerts SET body=body||$2 WHERE id=$1",[id," · Nieuwe poging door "+actor]);
  });
  redirect(path+"?message=saved");
}
