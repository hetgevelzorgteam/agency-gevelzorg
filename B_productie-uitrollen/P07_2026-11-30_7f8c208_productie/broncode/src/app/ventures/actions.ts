"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { start } from "workflow/api";
import { currentUser } from "@/lib/auth";
import { addNote, handoff, initialResearch, installed, snapshot, transition } from "@/ventures/store";
import { researchWorkflow } from "@/ventures/workflow";
import { registerNotice } from "@/ventures/ted";

async function owner() {
  const user = await currentUser();
  if (!user || user.role !== "owner") throw new Error("Alleen beschikbaar voor de eigenaar.");
  if (!await installed()) throw new Error("De Ventures-migratie is nog niet toegepast.");
  return user.id;
}
const field = (form:FormData,key:string) => String(form.get(key) || "").trim();
export async function launch() {
  const actor = await owner();
  await initialResearch(actor);
  const state = await snapshot();
  for (const task of state.tasks.filter(t => ["queued","running"].includes(t.status))) {
    await start(researchWorkflow,[task.id]);
  }
  revalidatePath("/ventures");
}
export async function taskAction(form: FormData) {
  const actor = await owner();
  const verb = field(form,"action");
  if (verb!=="pause" && verb!=="resume" && verb!=="stop" && verb!=="accept") throw new Error("Onbekende opdracht.");
  const id = field(form,"id");
  await transition(id,verb,actor,field(form,"review"));
  if (verb==="resume") await start(researchWorkflow,[id]);
  revalidatePath("/ventures");
}
export async function delegate(form: FormData) {
  const actor = await owner();
  await handoff({from:field(form,"from"),to:field(form,"to"),task:field(form,"task"),goal:field(form,"goal"),
    due:field(form,"due"),reason:field(form,"reason")},actor);
  redirect("/ventures?dept=" + encodeURIComponent(field(form,"to")));
}
export async function note(form: FormData) {
  const actor = await owner();
  await addNote(field(form,"person"),field(form,"body"),actor);
  revalidatePath("/ventures");
}
export async function lookup(form: FormData) {
  const actor = await owner();
  const dept = field(form,"department");
  let failed = false;
  try { await registerNotice(field(form,"number"),dept,actor); } catch { failed = true; }
  redirect(failed ? "/ventures?status=bronfout" : "/ventures?dept=" + encodeURIComponent(dept));
}
