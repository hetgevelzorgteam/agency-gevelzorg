import { randomUUID, createHash } from "node:crypto";
import { z } from "zod";
import { database, type SqlClient } from "@/lib/db";
import { departments, people, protectedInstructions, retired } from "./catalogue";
import { sources, studies, observed } from "./research/evidence";
import products from "./research/market.json";
import { checkWorksite, digitalRegister } from "./product";
import { applyVenturesMigrations } from "./migrations";
import { halted } from "./operations/control";

export type Result = { findings: string[]; gaps: string[]; next: string; recheck: string;
  evidence: { type: string; url: string; fact: string; observed: string }[]; analysis?: string[] };
export type Task = { id: string; department: string; title: string; created_by: string; from_department: string | null;
  opportunity: string; reason: string; status: string; due: string; next_step: number; result: Result | null; review: string | null };
export type Event = { id: number; task: string; actor: string; kind: string; detail: string; created_at: string };
export type Signal = { id: string; title: string; facts: string; source: string; checked: string };
export type Note = { person: string; body: string; created_at: string };
export type Prospect = { name:string; domain:string; qualification:string; source:string; contact_state:string; department:string };

export async function installed() {
  const db = await database();
  return Boolean((await db.query<{ present: boolean }>("SELECT to_regclass('ventures.tasks') IS NOT NULL AS present")).rows[0].present);
}
async function log(tx: SqlClient, task: string, actor: string, kind: string, detail: string) {
  await tx.query("INSERT INTO ventures.events(task,actor,kind,detail) VALUES($1,$2,$3,$4)", [task,actor,kind,detail]);
}
export async function install() {
  return (await database()).transaction(tx => installWith(tx));
}
// Schema migrations plus the fixed catalogue, in the caller's transaction. Returns newly recorded versions.
export async function installWith(tx: SqlClient) {
  const recorded = await applyVenturesMigrations(tx);
  for (const d of departments) {
    await tx.query("INSERT INTO ventures.departments(id,division,brand,revenue) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",
      [d.id,d.division,d.brand,d.revenue]);
  }
  for (const p of people) {
    await tx.query("INSERT INTO ventures.people(id,name,title,manager,department,instructions) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING",
      [p.id,p.name,p.title,p.manager,p.department,p.instructions + "\n" + protectedInstructions]);
  }
  return recorded;
}
export async function initialResearch(actor: string) {
  await (await database()).transaction(async tx => {
    for (const d of departments) {
      const study = studies[d.id];
      const primary = sources[study.sources[0]];
      await tx.query("INSERT INTO ventures.opportunities(id,title,source,facts,checked) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING",
        [study.key,study.key === "be-werfdocumenten" ? "Werfdocumenten en digitale overdracht" : study.title,primary[1],primary[2],observed]);
      const id = "005-" + d.id;
      const created = await tx.query("INSERT INTO ventures.tasks(id,department,title,created_by,reason,due,opportunity) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING RETURNING id",
        [id,d.id,d.assignment,actor,"Eerste intern onderzoeksdossier",study.recheck,study.key]);
      if (created.rows.length) await log(tx,id,actor,"intake","Onderzoek uit masterprompt 005 geregistreerd.");
    }
  });
}
export function analyse(department: string): Result {
  const study = studies[department];
  if (!study) throw new Error("Onbekende afdeling.");
  const result: Result = {findings: study.findings, gaps: study.gaps, next: study.next, recheck: study.recheck,
    evidence: study.sources.map(id => ({type:sources[id][0],url:sources[id][1],fact:sources[id][2],observed}))};
  if (department === "market") result.analysis = products.map(p => p.item + " · " + p.reference + " · benchmark €" +
    (p.benchmarkCents / 100).toFixed(2) + " · " + p.check + (p.shortlist ? " · shortlist" : " · geparkeerd"));
  if (department === "services") {
    const example = checkWorksite({reference:"VOORBEELD-ORDER",quantity:12}, [{type:"Leverbon",reference:"VOORBEELD-BON",quantity:10,orderReference:"VOORBEELD-ORDER"}]);
    result.analysis = ["Interne praktijktest met fictieve bonnen (geen klantgegevens).", ...example.issues];
  }
  if (department === "digital") result.analysis = ["Bestandsgrootte " + Buffer.byteLength(digitalRegister()) + " bytes.",
    "SHA-256 " + createHash("sha256").update(digitalRegister()).digest("hex")];
  return result;
}

// Each bounded, internal-only step and its audit event commit together. An interrupted transaction rolls back.
export async function advance(taskId?: string) {
  return (await database()).transaction(async tx => {
    if (await halted(tx)) return false;
    const row = await tx.query<Task>(`SELECT * FROM ventures.tasks WHERE status IN ('queued','running')
      AND from_department IS NULL AND ($1::text IS NULL OR id=$1) ORDER BY created_at,id LIMIT 1 FOR UPDATE SKIP LOCKED`, [taskId ?? null]);
    const task = row.rows[0];
    if (!task) return false;
    const dept = departments.find(d => d.id === task.department)!;
    const stage = task.next_step;
    const result = stage === 3 ? analyse(dept.id) : null;
    const manager = dept.id + "-manager";
    const steps = [
      ["director","routing","Toegewezen aan divisie " + dept.division],
      [dept.division,"delegation","Onderzoek gedelegeerd aan " + dept.manager],
      [manager,"distribution","Broncontrole en dossieranalyse verdeeld over " + dept.roles[0] + " en " + dept.roles[1]],
      [dept.id + "-2","result","Bronnen en bevindingen verwerkt door de interne dossierfunctie. Managercontrole staat open."],
    ];
    if (result) {
      await log(tx,task.id,dept.id+"-1","evidence",result.evidence.length + " vastgelegde bronobservaties gecontroleerd op herkomst en datum.");
      if (dept.id === "sales") await tx.query(`INSERT INTO ventures.prospects(domain,name,department,source,qualification,checked)
        VALUES('tectumgroup.be','Tectum Constructors','sales',$1,$2,$3) ON CONFLICT(domain) DO NOTHING`,
        [sources.partner[1],result.findings[0],observed]);
    }
    const [actor,kind,detail] = steps[stage];
    await log(tx,task.id,actor,kind,detail);
    await tx.query("UPDATE ventures.tasks SET status=$2,next_step=next_step+1,result=$3::jsonb,updated_at=now() WHERE id=$1",
      [task.id,result ? "review" : "running",result ? JSON.stringify(result) : null]);
    return true;
  });
}
const textField = z.string().trim().min(4).max(1200);
const departmentId = z.enum(departments.map(d => d.id) as [string,...string[]]);
export const handoffInput = z.object({from:departmentId,to:departmentId,task:z.string().min(1).max(120),
  reason:textField,goal:textField,due:z.iso.date()}).refine(v => v.from !== v.to);
export async function handoff(input: z.infer<typeof handoffInput>, user: string) {
  const v = handoffInput.parse(input);
  if (retired[v.from] || retired[v.to]) throw new Error("Deze afdeling is gestopt door de eigenaar.");
  if (v.due < new Date().toISOString().slice(0,10)) throw new Error("De termijn is verstreken.");
  return (await database()).transaction(async tx => {
    const source = (await tx.query<Task>("SELECT * FROM ventures.tasks WHERE id=$1 AND department=$2 AND from_department IS NULL AND status <> 'cancelled' FOR UPDATE",[v.task,v.from])).rows[0];
    if (!source) throw new Error("De bronopdracht ontbreekt of is een overdracht.");
    const id = randomUUID();
    const inserted = await tx.query(`INSERT INTO ventures.tasks(id,department,title,from_department,created_by,status,reason,due,opportunity)
      VALUES($1,$2,$3,$4,$5,'review',$6,$7,$8) ON CONFLICT(opportunity,department) DO NOTHING RETURNING id`,
      [id,v.to,v.goal,v.from,user,v.reason,v.due,source.opportunity]);
    if (!inserted.rows.length) throw new Error("Deze afdeling behandelt dit kansendossier al.");
    await log(tx,id,user,"handoff",v.from + " → " + v.to + " · " + v.reason);
    await log(tx,source.id,user,"handoff_created","Overgedragen aan " + v.to + " · " + id);
    return id;
  });
}
export async function transition(id: string, action: "pause"|"resume"|"stop"|"accept", actor: string, review = "") {
  return (await database()).transaction(async tx => {
    const t = (await tx.query<Task>("SELECT * FROM ventures.tasks WHERE id=$1 FOR UPDATE",[id])).rows[0];
    if (!t) throw new Error("Onbekende taak.");
    const active = ["queued","running","review"];
    const status = action === "pause" && active.includes(t.status) ? "paused"
      : action === "resume" && t.status === "paused" ? (t.from_department || t.result ? "review" : "queued")
      : action === "stop" && [...active,"paused"].includes(t.status) ? "cancelled"
      : action === "accept" && t.status === "review" && review.trim().length >= 12 ? "completed" : null;
    if (!status) throw new Error("Ongeldige statusovergang of ontbrekende beoordeling.");
    await tx.query("UPDATE ventures.tasks SET status=$2,review=COALESCE($3,review),updated_at=now() WHERE id=$1",[id,status,action==="accept"?review.trim().slice(0,4000):null]);
    await log(tx,id,actor,action,action === "accept" ? review.trim().slice(0,4000) : status);
  });
}
export async function addNote(person: string, body: string, actor: string) {
  await (await database()).query("INSERT INTO ventures.notes(person,body,author) VALUES($1,$2,$3)",[person,textField.parse(body),actor]);
}
export async function snapshot() {
  const db = await database();
  const [tasks,events,signals,notes,prospects] = await Promise.all([
    db.query<Task>("SELECT * FROM ventures.tasks ORDER BY created_at,id"),
    db.query<Event>("SELECT * FROM ventures.events ORDER BY id DESC LIMIT 500"),
    db.query<Signal>("SELECT * FROM ventures.opportunities ORDER BY id"),
    db.query<Note>("SELECT * FROM ventures.notes ORDER BY id DESC LIMIT 200"),
    db.query<Prospect>("SELECT * FROM ventures.prospects ORDER BY domain")
  ]);
  return {tasks:tasks.rows,events:events.rows,signals:signals.rows,notes:notes.rows,prospects:prospects.rows};
}
