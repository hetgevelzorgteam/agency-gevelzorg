"use client";
import Link from "next/link";
import type {Snapshot} from "@/lib/types";
type Props={data:Snapshot};
const statuses=new Set(["running","planning"]);
export function StaffPulse({data}:Props){
 const people=data.employees.filter(p=>p.company_id==="gevelzorg"||p.id==="director");
 const rows=people.map(person=>{
  const executing=data.executions.some(e=>e.agent_id===person.id);
  const assigned=data.tasks.filter(t=>(t.agent_id===person.id||t.manager_id===person.id)&&statuses.has(t.status));
  const waiting=data.tasks.filter(t=>(t.agent_id===person.id||t.manager_id===person.id)&&["waiting_configuration","waiting_budget","waiting_approval","failed"].includes(t.status));
  const latest=assigned[0]||waiting[0];
  const status=executing?"Werkelijk uitvoerend":waiting.length?"Vraagt aandacht":assigned.length?"Opdracht open, geen uitvoering":"Beschikbaar";
  return {person,latest,status};
 });
 return <section className="panel staff-pulse" aria-label="Werkelijke teamstatus"><div className="section-heading"><div><h2>Wie werkt aan wat?</h2><p>Live uit taken en uitvoeringsregistraties. Een open opdracht is niet hetzelfde als actieve uitvoering.</p></div><Link className="text-link" href="/office/operations">Directiekamer openen</Link></div>
 <div className="staff-pulse-list">{rows.map(({person,latest,status})=><div key={person.id} className="staff-pulse-row"><div className="staff-pulse-person"><Link href={"/office/employee/"+person.id}>{person.name}</Link><small>{person.title}</small></div><span className="staff-pulse-status">{status}</span><div className="staff-pulse-task">{latest?<Link href={"/office/task/"+latest.id}>{latest.title}</Link>:<span>Geen actieve opdracht vastgelegd</span>}</div><Link className="staff-pulse-chat" href={"/office/employee/"+person.id+"?tab=chat"}>Chat</Link></div>)}</div></section>;
}
