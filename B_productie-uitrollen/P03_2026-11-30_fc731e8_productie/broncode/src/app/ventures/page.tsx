import Cash from "./scoreboard";
import Profile from "./profile";
import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { one } from "@/lib/db";
import { departments, divisions, people, protectedInstructions, retired } from "@/ventures/catalogue";
import { installed, snapshot, type Task } from "@/ventures/store";
import { qualify,initialAssessments } from "@/ventures/qualification";
import { financials } from "@/ventures/finance";
import { delegate, launch, lookup, note, taskAction } from "./actions";
import "./ventures.css";

const labels: Record<string,string> = {queued:"In wachtrij",running:"In verwerking",paused:"Gepauzeerd",cancelled:"Gestopt",review:"Ter beoordeling",completed:"Beoordeeld",failed:"Onderbroken"};
const deptLink = (id:string) => "/ventures?dept="+encodeURIComponent(id);
const personLink = (id:string) => "/ventures?person="+encodeURIComponent(id);
const nameOf = (id:string) => people.find(p=>p.id===id)?.name || (id==="director"?"Algemeen directeur":id);
function Case({task:t}:{task:Task}) {
  return <details><summary>{t.title} · {labels[t.status]}</summary>
    <p><small>Taak {t.id} · termijn {String(t.due).slice(0,10)} · {t.from_department ? "Overdracht vanuit "+t.from_department : "Intern onderzoek"}</small></p>
    <p>{t.reason}</p>
    {t.result && <><h3>Bevindingen</h3><ul>{t.result.findings.map(s=><li key={s}>{s}</li>)}</ul>
      {t.result.analysis && <ul>{t.result.analysis.map(s=><li key={s}>{s}</li>)}</ul>}
      <h3>Open voor verificatie</h3><ul>{t.result.gaps.map(s=><li key={s}>{s}</li>)}</ul>
      <p>{t.result.next} Hercontrole vanaf {t.result.recheck}.</p>
      <h3>Bronobservaties</h3><ul>{t.result.evidence.map(e=><li key={e.url}>{e.fact} <a href={e.url}>{e.type}</a> · {e.observed}</li>)}</ul></>}
    {t.review&&<p><strong>Beoordeling</strong> {t.review}</p>}
    {t.status==="review"&&<form action={taskAction}><input type="hidden" name="id" value={t.id}/>
      <label>Besluit en motivering<textarea name="review" required minLength={12} maxLength={4000}/></label><button name="action" value="accept">Beoordeling opslaan</button></form>}
    {["queued","review","running","paused"].includes(t.status)&&<form action={taskAction}><input type="hidden" name="id" value={t.id}/>
      {t.status==="paused"?<button name="action" value="resume">Hervatten</button>:<button name="action" value="pause">Pauzeren</button>}<button name="action" value="stop">Stoppen</button></form>}
  </details>;
}
function Roster({ids}:{ids:string[]}) {
  return <div className="vgrid">{ids.map(id=>{const p=people.find(p=>p.id===id)!;return <Link className="vcard" key={id} href={personLink(id)}><strong>{p.name}</strong><span>{p.title}</span></Link>})}</div>;
}
export default async function Ventures({searchParams}:{searchParams:Promise<{dept?:string;person?:string;status?:string}>}) {
  const user = await currentUser();
  if (user?.role!=="owner") redirect("/login");
  const {dept,person,status} = await searchParams;
  const ready = await installed();
  const state = ready ? await snapshot() : {tasks:[],events:[],signals:[],notes:[],prospects:[]};
  const p = people.find(row=>row.id===person);
  const d = departments.find(row=>row.id===dept);
  if ((person && !p) || (dept && !d)) notFound();
  const director = await one<{name:string}>("SELECT name FROM employees WHERE id='director'");
  const tasks = state.tasks.filter(t=>t.department===(d?.id||p?.department));
  const money = d ? await financials(d.id) : null;
  return <main className="ventures"><nav><Link href="/office">Agency De Lille</Link>{(d||p)&&<Link href="/ventures">Directiekamer</Link>}
    {p?.department&&<Link href={deptLink(p.department)}>{departments.find(d=>d.id===p.department)?.brand}</Link>}</nav>
    <header><small>{p?p.title:d?d.name:"Agency De Lille · Directiekamer"}</small><h1>{p?.name || d?.brand || "De Lille Ventures"}</h1><Link href="/ventures/operations">Bedrijfsvoering en directierapporten</Link></header>
    {!ready&&<p className="status">De gegevensruimte wacht op de Ventures-migratie.</p>}
    {status==="bronfout"&&<p role="alert">Bronraadpleging mislukt. Controleer het publicatienummer en probeer opnieuw.</p>}
    {p ? <><p>Rapporteert aan {nameOf(p.manager)}.</p><article><h2>Werkinstructie · versie 1</h2><p>{p.instructions}</p><p>{protectedInstructions}</p></article>
      {people.some(row=>row.manager===p.id)&&<section><h2>Team</h2><Roster ids={people.filter(row=>row.manager===p.id).map(row=>row.id)}/></section>}
      <section><h2>Werkgeschiedenis</h2>{state.events.filter(e=>e.actor===p.id).length?state.events.filter(e=>e.actor===p.id).map(e=><p key={e.id}>{e.detail} · {e.task}</p>):<p>Er zijn nog geen handelingen voor dit profiel vastgelegd.</p>}</section>
      <section><h2>Browser en kosten</h2><p>Geen Ventures-browsersessie geregistreerd. De interne dossierstappen roepen geen betaalde modellen aan.</p></section>
      <section><h2>Werknotities en feedback</h2>{state.notes.filter(n=>n.person===p.id).map((n,i)=><p key={i}>{n.body}</p>)}
      {ready&&<form action={note}><input type="hidden" name="person" value={p.id}/><label>Notitie voor {p.name}<textarea name="body" minLength={4} maxLength={1200} required/></label><button>Bewaren</button></form>}</section>
      {ready&&<Profile person={p.id}/>}
      {p.department&&<section><h2>Afdelingsopdrachten</h2>{tasks.map(t=><Case key={t.id} task={t}/>)}</section>}</> :
    d ? <>{retired[d.id]&&<p role="status">{retired[d.id]}</p>}<article><h2>Verdienmodel</h2><p>{d.revenue}</p><Link href={personLink(d.id+"-manager")}>Manager {d.manager}</Link></article>
      <section><h2>Scorebord</h2><p>{new Set(tasks.map(t=>t.opportunity)).size} kansendossiers · {tasks.filter(t=>t.result).length} onderzoeksresultaten · {state.prospects.filter(p=>p.department===d.id).length} gekwalificeerde bedrijfsprofielen</p>
      <p>{money ? "Ontvangen €"+(money.receivedCents/100).toFixed(2) : "De boekhoudrapportage is nog niet aangesloten. Erkende omzet, betalende klanten en operationele marge zijn onbekend."}</p>{ready&&<Cash department={d.id}/>}<small>Interne uitvoeringslimiet €0 per transactie. Leveranciers en advertenties hebben geen uitvoerbevoegdheid.</small></section>
      <section><h2>Onderzoek en overdrachten</h2>{tasks.map(t=><Case key={t.id} task={t}/>)}{!tasks.length&&<p>Er is nog geen opdracht geregistreerd.</p>}</section>
      {d.id==="market"&&<p><Link href="/ventures/market">Bekijk 25 productdossiers en test het bestelproces</Link></p>}
      {d.id==="digital"&&<p><a href="/ventures/download">Download werfregister v1 (CSV)</a></p>}
      {d.id==="trading"&&<p><Link href="/ventures/kosovo">Open het handelsdossier België en Kosovo</Link></p>}
      {d.id==="sales"&&state.prospects.map(s=><article key={s.domain}><strong>{s.name}</strong><p>{s.qualification}</p><a href={s.source}>Bedrijfsbron</a><p>Contactstatus · uitsluitend onderzoek</p></article>)}
      {!retired[d.id]&&tasks.some(t=>!t.from_department&&t.status!=="cancelled")&&<details><summary>Andere manager inschakelen</summary><form action={delegate}>
        <input type="hidden" name="from" value={d.id}/><label>Bronopdracht<select name="task">{tasks.filter(t=>!t.from_department&&t.status!=="cancelled").map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select></label>
        <label>Afdeling<select name="to">{departments.filter(o=>o.id!==d.id&&!retired[o.id]).map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
        <label>Aanleiding<input required minLength={4} maxLength={1200} name="reason"/></label><label>Gewenst resultaat<input required minLength={4} maxLength={1200} name="goal"/></label>
        <label>Uiterste datum<input type="date" name="due" required/></label><button>Overdracht registreren</button></form></details>}
      <section><h2>Specialisten</h2><Roster ids={people.filter(p=>p.manager===d.id+"-manager").map(p=>p.id)}/></section></> :
    <><p>Algemeen directeur · <strong>{director?.name}</strong></p><p><Link href="/ventures/kosovo">Gespreksdossier België en Kosovo · 17 november</Link></p>
      {divisions.map(v=><section key={v.id}><h2>{v.name}</h2><p><Link href={personLink(v.id)}>Directeur {v.director}</Link></p>
        <div className="vgrid">{departments.filter(d=>d.division===v.id).map(d=><Link key={d.id} className="vcard" href={deptLink(d.id)}><strong>{d.brand}</strong><span>{d.name}{retired[d.id]&&" · gestopt"}</span><span>{d.manager}</span></Link>)}</div></section>)}
      <section><h2>Commerciële kansen</h2>{state.signals.map(s=><details key={s.id}><summary>{s.title}</summary><p>{s.facts}</p><p>Onderbouwde criteria · {qualify(initialAssessments[s.id] || {}).supported} van 11. Menselijke beoordeling vereist.</p><p>Te onderzoeken · {qualify(initialAssessments[s.id] || {}).missing.join(", ")}.</p><a href={s.source}>Bron</a><p>{state.tasks.filter(t=>t.opportunity===s.id).map(t=><Link key={t.id} href={deptLink(t.department)}>{departments.find(d=>d.id===t.department)?.name} · </Link>)}</p></details>)}
        {ready&&<form action={lookup}><label>TED-publicatienummer<input name="number" placeholder="774824-2026" pattern="[0-9]{1,8}-20[0-9]{2}" required/></label><label>Afdeling<select name="department">{departments.filter(d=>["trading","connect","stock","sales"].includes(d.id)).map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label><button>Officiële bron raadplegen</button></form>}</section>
      <section><h2>Opdrachten</h2><p>{state.tasks.length} geregistreerd · {state.tasks.filter(t=>t.status==="review").length} ter beoordeling</p>
        {ready&&<form action={launch}><button>Onderzoek starten of wachtrij hervatten</button></form>}</section>
      <section><h2>Recente activiteit</h2>{state.events.slice(0,10).map(e=><p key={e.id}>{e.detail} <small>· {e.task}</small></p>)}</section></>}
    </main>;
}
