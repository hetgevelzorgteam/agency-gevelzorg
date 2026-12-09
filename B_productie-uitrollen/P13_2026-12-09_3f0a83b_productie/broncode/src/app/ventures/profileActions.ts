"use server";
import { currentUser } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { answerFromRecords,proposeMethod,decideMethod } from "@/ventures/memory";
export async function memoryAction(form:FormData){
  const user=await currentUser();
  if(user?.role!=="owner") throw new Error("Alleen beschikbaar voor de eigenaar.");
  const field=(k:string)=>String(form.get(k)||"").trim(),person=field("person"),action=field("action");
  if(action==="ask") await answerFromRecords(person,field("question"),user.id);
  else if(action==="propose") await proposeMethod({person,method:field("method"),evidence:field("evidence")},user.id);
  else if(action==="approved"||action==="rejected"||action==="restore") await decideMethod(person,field("id"),action,field("comparison"),user.id);
  else throw new Error("Onbekende actie.");
  revalidatePath("/ventures");
}
