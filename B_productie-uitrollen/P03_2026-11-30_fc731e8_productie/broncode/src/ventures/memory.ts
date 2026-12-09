import { randomUUID } from "node:crypto";
import { z } from "zod";
import { database } from "@/lib/db";
import { people } from "./catalogue";
const proposal = z.object({person:z.string().max(80),method:z.string().trim().min(12).max(1500),evidence:z.string().trim().min(8).max(1500)});
export const memorySchema=[
  `CREATE TABLE IF NOT EXISTS ventures.methods (
    id text PRIMARY KEY,person text NOT NULL REFERENCES ventures.people,method text NOT NULL,evidence text NOT NULL,
    proposed_by text NOT NULL,reviewed_by text,comparison text,decision text NOT NULL DEFAULT 'proposed'
    CHECK(decision IN ('proposed','approved','rejected')),created_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS ventures.method_history (
    version bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,person text NOT NULL REFERENCES ventures.people,
    method_id text REFERENCES ventures.methods,actor text NOT NULL,reason text NOT NULL,created_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS ventures.messages (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,person text NOT NULL REFERENCES ventures.people,author text NOT NULL,
    question text NOT NULL,answer text NOT NULL,created_at timestamptz NOT NULL DEFAULT now())`,
];
export async function proposeMethod(input:z.infer<typeof proposal>,actor:string){
  const v=proposal.parse(input),id=randomUUID();
  await (await database()).query("INSERT INTO ventures.methods(id,person,method,evidence,proposed_by) VALUES($1,$2,$3,$4,$5)",[id,v.person,v.method,v.evidence,actor]);
  return id;
}
export async function decideMethod(person:string,id:string,decision:"approved"|"rejected"|"restore",comparison:string,actor:string){
  z.string().trim().min(12).max(1500).parse(comparison);
  await (await database()).transaction(async tx=>{
    const locked=(await tx.query("SELECT id FROM ventures.people WHERE id=$1 FOR UPDATE",[person])).rows[0];
    if(!locked) throw new Error("Onbekend profiel.");
    if(decision==="restore"){
      const prior=(await tx.query("SELECT version FROM ventures.method_history WHERE person=$1 AND method_id IS NOT DISTINCT FROM $2 LIMIT 1",[person,id || null])).rows[0];
      if(id && !prior) throw new Error("Versie hoort niet bij dit profiel.");
    }else{
      const updated=await tx.query("UPDATE ventures.methods SET decision=$3,comparison=$4,reviewed_by=$5 WHERE id=$1 AND person=$2 AND decision='proposed' RETURNING id",[id,person,decision,comparison,actor]);
      if(!updated.rows.length) throw new Error("Voorstel is reeds beoordeeld of hoort bij een ander profiel.");
    }
    if(decision!=="rejected") await tx.query("INSERT INTO ventures.method_history(person,method_id,actor,reason) VALUES($1,$2,$3,$4)",[person,id || null,actor,comparison]);
  });
}
export async function personHistory(person:string){
  const db=await database();
  const [proposals,versions,messages]=await Promise.all([
    db.query<{id:string;method:string;evidence:string;decision:string}>("SELECT id,method,evidence,decision FROM ventures.methods WHERE person=$1 ORDER BY created_at DESC",[person]),
    db.query<{method_id:string|null;method:string|null;reason:string}>(`SELECT h.method_id,m.method,h.reason FROM ventures.method_history h LEFT JOIN ventures.methods m ON m.id=h.method_id
      WHERE h.person=$1 ORDER BY h.version DESC`,[person]),
    db.query<{question:string;answer:string}>("SELECT question,answer FROM ventures.messages WHERE person=$1 ORDER BY id DESC LIMIT 20",[person]),
  ]);
  return {proposals:proposals.rows,versions:versions.rows,messages:messages.rows};
}
export async function answerFromRecords(person:string,question:string,actor:string){
  const validated=z.string().trim().min(3).max(1000).parse(question);
  const profile=people.find(p=>p.id===person);
  if(!profile) throw new Error("Onbekend profiel.");
  const db=await database();
  const result=await db.query<{title:string;status:string;review:string|null}>(`SELECT t.title,t.status,t.review FROM ventures.tasks t
    JOIN ventures.departments d ON d.id=t.department WHERE d.id=$1 OR d.division=$2 ORDER BY t.updated_at DESC LIMIT 5`,[profile.department,person]);
  const history=await personHistory(person);
  const answer=/methode|instructie|werkwijze/i.test(validated) ? profile.instructions+"\nWerkmethode: "+(history.versions[0]?.method || "basisversie")
    : /taak|opdracht|werk|status|resultaat/i.test(validated) ? (result.rows.map(t=>t.title+" · "+t.status+(t.review?" · "+t.review:"")).join("\n") || "Geen geregistreerde afdelingsopdrachten.")
    : "Dit interne dossierantwoord kan de werkmethode of de status van afdelingsopdrachten opzoeken. Vraag bijvoorbeeld: welke taken staan open?";
  await db.query("INSERT INTO ventures.messages(person,author,question,answer) VALUES($1,$2,$3,$4)",[person,actor,validated,answer]);
  return answer;
}
