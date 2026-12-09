import { z } from "zod";
import { database } from "@/lib/db";
import { candidateFiles,nextRehearsalStep,rehearsalSteps } from "./market";
export const rehearsalSchema = [
  `CREATE TABLE IF NOT EXISTS ventures.order_rehearsals (
    id uuid PRIMARY KEY,actor text NOT NULL,product text NOT NULL,stage integer NOT NULL DEFAULT 0 CHECK(stage BETWEEN 0 AND 6),
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS ventures.order_rehearsal_events (
    rehearsal uuid NOT NULL REFERENCES ventures.order_rehearsals,stage integer NOT NULL,detail text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(rehearsal,stage)
  )`,
];
export async function openRehearsal(id:string,item:string,actor:string){
  z.uuid().parse(id);
  if(!candidateFiles.some(f=>f.item===item && f.shortlist)) throw new Error("Onbekende testkandidaat.");
  await (await database()).transaction(async tx=>{
    await tx.query("INSERT INTO ventures.order_rehearsals(id,actor,product) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",[id,actor,item]);
    const same=await tx.query("SELECT id FROM ventures.order_rehearsals WHERE id=$1 AND actor=$2 AND product=$3",[id,actor,item]);
    if(!same.rows.length) throw new Error("Afwijkende testreferentie.");
    await tx.query("INSERT INTO ventures.order_rehearsal_events(rehearsal,stage,detail) VALUES($1,0,$2) ON CONFLICT DO NOTHING",[id,"Interne testorder voor "+item]);
  });
}
export async function recordRehearsal(id:string,target:number,actor:string){
  z.uuid().parse(id);z.number().int().min(1).max(6).parse(target);
  await (await database()).transaction(async tx=>{
    const row=(await tx.query<{stage:number}>("SELECT stage FROM ventures.order_rehearsals WHERE id=$1 AND actor=$2 FOR UPDATE",[id,actor])).rows[0];
    if(!row) throw new Error("Testorder ontbreekt.");
    if(target<=row.stage) return;
    nextRehearsalStep(row.stage,target);
    await tx.query("UPDATE ventures.order_rehearsals SET stage=$2 WHERE id=$1",[id,target]);
    await tx.query("INSERT INTO ventures.order_rehearsal_events(rehearsal,stage,detail) VALUES($1,$2,$3)",[id,target,"Interne test · "+rehearsalSteps[target]]);
  });
}
export async function recentRehearsals(actor:string){
  return (await (await database()).query<{id:string;product:string;stage:number}>(`SELECT id,product,stage FROM ventures.order_rehearsals
    WHERE actor=$1 ORDER BY created_at DESC LIMIT 10`,[actor])).rows;
}
