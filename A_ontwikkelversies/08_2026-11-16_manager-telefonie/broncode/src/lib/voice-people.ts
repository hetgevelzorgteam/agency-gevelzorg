import { randomUUID } from "node:crypto";
import type { SqlClient } from "./db";
import { AppError } from "./security";
import { managers, updates, delegate, type Manager } from "@/telephony/managers";

const venturesCompany="de-lille-ventures";
export type VoiceContact={company:string;organisation:string;id:string;name:string;title:string};
export type VoicePerson=Manager & {company:string;instructions:string;ventures:boolean};
async function venturesInstalled(db:SqlClient) {
  return (await db.query<{ok:boolean}>("SELECT to_regclass('ventures.people') IS NOT NULL AS ok")).rows[0].ok;
}
export async function voiceContacts(db:SqlClient) {
  const core=(await db.query<VoiceContact>(`SELECT c.id AS company,c.name AS organisation,e.id,e.name,e.title FROM companies c JOIN employees e
    ON (e.company_id=c.id AND e.role IN ('company_director','manager')) OR (e.company_id IS NULL AND e.role='director')
    WHERE c.id<>$1 ORDER BY c.name,e.company_id NULLS FIRST,e.name`,[venturesCompany])).rows;
  if(await venturesInstalled(db)) {
    for(const p of await managers(db,venturesCompany)) {
      if(p.id!=="director") core.push({company:venturesCompany,organisation:"De Lille Ventures",id:p.id,name:p.name,title:p.title});
    }
  }
  return core;
}
export async function voicePerson(db:SqlClient,company:string,id:string):Promise<VoicePerson> {
  if(company===venturesCompany && await venturesInstalled(db)) {
    const people=await managers(db,company);
    const person=people.find(p=>p.id===id && id!=="director");
    if(person) {
      const profile=(await db.query<{instructions:string}>("SELECT instructions FROM ventures.people WHERE id=$1",[id])).rows[0];
      if(profile) return {...person,...profile,company,ventures:true};
    }
  }
  const employee=(await db.query<Manager & {instructions:string}>(`SELECT e.id,e.name,e.title,e.department_id AS department,e.instructions
    FROM employees e JOIN companies c ON c.id=$1 WHERE e.id=$2 AND ((e.company_id=c.id AND e.role IN ('company_director','manager')) OR (e.company_id IS NULL AND e.role='director'))`,[company,id])).rows[0];
  if(!employee) throw new AppError(404,"Deze gesprekspartner is niet beschikbaar voor de gekozen onderneming.");
  return {...employee,company,ventures:false};
}
export function speakingInstructions(p:VoicePerson) {
  if(p.id==="director") return p.instructions;
  return p.instructions.replace("Jij bent de algemene AI hoofddirecteur van Agency De Lille.","Jij bent "+p.name+", "+p.title+".")
    .replace("Je mag meerdere afdelingen betrekken.","Werk uitsluitend met de voor dit gesprek toegestane afdelingen.");
}
export async function voiceDepartments(db:SqlClient,p:VoicePerson) {
  if(p.ventures) return (await db.query<{id:string;name:string}>(`SELECT id,brand AS name FROM ventures.departments WHERE ($1::text IS NULL OR id=$1) AND ($2::text IS NULL OR division=$2) ORDER BY id`,[p.department,p.division??null])).rows;
  return (await db.query<{id:string;name:string}>("SELECT id,name FROM departments WHERE company_id=$1 AND ($2::text IS NULL OR id=$2) ORDER BY CASE WHEN kind='marketing' THEN 0 ELSE 1 END,id",[p.company,p.department])).rows;
}
export async function contextForVoice(db:SqlClient,p:VoicePerson) {
  return updates(db,p.company,p);
}
// Ventures has its own staff catalogue. Keep the call ledger within Ventures,
// with the central director as custodian of its office archive.
export async function voiceRecord(tx:SqlClient,p:VoicePerson,owner:string,department:string) {
  let ledgerDepartment=department;
  const custodian=p.ventures?"director":p.id;
  if(p.ventures) {
    ledgerDepartment="de-lille-ventures-voice";
    await tx.query("INSERT INTO companies(id,name,slug) VALUES($1,'De Lille Ventures',$1) ON CONFLICT(id) DO NOTHING",[p.company]);
    await tx.query("INSERT INTO departments(id,company_id,name,description,kind) VALUES($1,$2,'Spraakgesprekken','Gespreksadministratie voor Ventures','voice') ON CONFLICT(id) DO NOTHING",[ledgerDepartment,p.company]);
  }
  const id=randomUUID();
  const saved=await tx.query(`INSERT INTO assignments(id,company_id,department_id,agent_id,manager_id,created_by,title,brief,status,phase,started_at,run_limit_micro_usd)
    SELECT $1,d.company_id,d.id,$2,$2,$3,$4,'Gesprek via Agency De Lille','running','voice',now(),(s.value::text)::integer
    FROM departments d JOIN settings s ON s.key='task_limit_micro_usd' WHERE d.company_id=$5 AND d.id=$6 RETURNING id`,[id,custodian,owner,"Spraakgesprek met "+p.name,p.company,ledgerDepartment]);
  if(!saved.rows.length) throw new AppError(409,"De gespreksadministratie is niet beschikbaar.");
  return id;
}

export async function venturesVoiceTask(tx:SqlClient,p:VoicePerson,dept:string,owner:string,id:string,title:string,brief:string) {
  if(!(await voiceDepartments(tx,p)).some(d=>d.id===dept)) throw new AppError(403,"Deze afdeling valt buiten uw gesprek.");
  if(!(await tx.query("SELECT id FROM ventures.tasks WHERE id=$1",[id])).rows.length) {
    await delegate(tx,p.company,{...p,department:dept},owner,id,brief,"agency");
    await tx.query("UPDATE ventures.tasks SET title=$2 WHERE id=$1",[id,title]);
  }
}
