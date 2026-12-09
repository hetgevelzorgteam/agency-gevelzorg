import type { SqlClient } from "@/lib/db";
import { spoken } from "./policy";
export type Manager={id:string;name:string;title:string;department:string|null;division?:string|null};
const ventures="de-lille-ventures";
export async function managers(tx:SqlClient,company:string) {
  const core=(await tx.query<Manager>("SELECT id,name,title,department_id AS department FROM employees WHERE (company_id=$1 AND role IN ('manager','company_director')) OR (company_id IS NULL AND role='director') ORDER BY company_id NULLS FIRST,name",[company])).rows;
  if(company===ventures) {
    const rows=await tx.query<Manager>("SELECT p.id,p.name,p.title,p.department,CASE WHEN p.department IS NULL THEN p.id END AS division FROM ventures.people p WHERE (p.department IS NOT NULL AND p.id=p.department||'-manager') OR (p.department IS NULL AND EXISTS(SELECT 1 FROM ventures.departments d WHERE d.division=p.id)) ORDER BY p.name");
    core.push(...rows.rows);
  }
  return core;
}
export function selectManager(people:Manager[],speech:string,digits:string) {
  if (/^[1-9]\d?$/.test(digits)) return people[Number(digits)-1];
  const word=spoken(speech);
  if(!word) return;
  const matches=people.filter(p=>[p.name,p.title,p.id,p.id==="director"?"hoofddirecteur":""].filter(Boolean).some(s=>spoken(s).includes(word)||word.includes(spoken(s))));
  return matches.length===1?matches[0]:undefined;
}
export async function updates(tx:SqlClient,company:string,m:Manager) {
  const rows=company===ventures
    ? await tx.query<{title:string;status:string}>("SELECT t.title,t.status FROM ventures.tasks t JOIN ventures.departments d ON d.id=t.department WHERE ($1::text IS NULL OR t.department=$1) AND ($2::text IS NULL OR d.division=$2) ORDER BY t.updated_at DESC LIMIT 3",[m.department,m.division??null])
    : await tx.query<{title:string;status:string}>("SELECT title,status FROM assignments WHERE company_id=$1 AND ($2::text IS NULL OR department_id=$2) ORDER BY updated_at DESC LIMIT 3",[company,m.department]);
  return rows.rows.length?rows.rows.map(r=>r.title.slice(0,110)+", status "+r.status).join(". "):"Er zijn geen geregistreerde opdrachten in dit bereik.";
}
export async function receivingDepartment(tx:SqlClient,m:Manager,brief:string) {
  if(m.department) return m.department;
  const candidates=await tx.query<{department:string;name:string}>(`SELECT p.department,p.name FROM ventures.people p
    JOIN ventures.departments d ON d.id=p.department WHERE p.id=p.department||'-manager' AND ($1::text IS NULL OR d.division=$1)`,[m.division??null]);
  const words=spoken(brief)+" ";
  const selected=candidates.rows.filter(p=>words.startsWith("voor "+spoken(p.name)+" "));
  return selected.length===1?selected[0].department:null;
}
export async function delegate(tx:SqlClient,company:string,m:Manager,owner:string,id:string,brief:string,channel:"telephone"|"agency"="telephone") {
  if(company===ventures) {
    const destination=await receivingDepartment(tx,m,brief);
    if(!destination) throw new Error("Kies een Ventures-afdelingsmanager voor een opdracht.");
    await tx.query("INSERT INTO ventures.opportunities(id,title,source,facts,checked) VALUES($1,$2,$4,$3,current_date)",[id,brief.slice(0,150),brief,channel==="agency"?"Spraakopdracht in Agency De Lille":"Telefonische eigenaarsopdracht"]);
    await tx.query("INSERT INTO ventures.tasks(id,department,title,created_by,reason,due,opportunity) VALUES($1,$2,$3,$4,$5,current_date+7,$1)",[id,destination,brief.slice(0,150),owner,brief]);
    await tx.query("INSERT INTO ventures.events(task,actor,kind,detail) VALUES($1,$2,'intake',$3)",[id,owner,channel==="agency"?"Vanuit het spraakgesprek geregistreerd voor "+m.name+".":"Door de eigenaar telefonisch bevestigd."]);
    return;
  }
  const department=m.department || (await tx.query<{id:string}>("SELECT id FROM departments WHERE company_id=$1 ORDER BY CASE WHEN kind='marketing' THEN 0 ELSE 1 END,id LIMIT 1",[company])).rows[0]?.id;
  const inserted=await tx.query(`INSERT INTO assignments(id,company_id,department_id,agent_id,manager_id,created_by,title,brief,status,run_limit_micro_usd)
    SELECT $1,d.company_id,d.id,$2,e.id,$3,$4,$5,'queued',(s.value::text)::integer FROM departments d JOIN employees e ON e.department_id=d.id AND e.role='manager'
    JOIN settings s ON s.key='task_limit_micro_usd' WHERE d.id=$6 AND d.company_id=$7 LIMIT 1 RETURNING id`,[id,m.id,owner,brief.slice(0,150),brief,department,company]);
  if(!inserted.rows.length) throw new Error("De afdeling is niet beschikbaar.");
  await tx.query("INSERT INTO activities(company_id,task_id,agent_id,actor_id,kind,message) VALUES($1,$2,$3,$4,'task_created',$5)",[company,id,m.id,owner,"Telefonisch bevestigde opdracht voor "+m.name]);
}
