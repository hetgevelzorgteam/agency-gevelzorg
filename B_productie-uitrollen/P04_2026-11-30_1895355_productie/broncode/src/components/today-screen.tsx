"use client";
// Morning screen and compact org chart: what waits on the owner today, one real line per department,
// and who stands where — all counted from stored records, never a promise that "everything is done".
import Link from "next/link";
import { ArrowUpRight, Check, Mail, ShieldCheck, Sparkles, X } from "lucide-react";
import type { Employee, Snapshot } from "@/lib/types";
import type { Decision, DepartmentDay } from "@/lib/today-brief";
import { personState, type PersonState } from "./owner-overview";
import { divisions as ventureDivisions, departments as ventureDepartments, retired as ventureRetired } from "@/ventures/catalogue";
import "./today-screen.css";

const tz = "Europe/Brussels";
const usd = (micro: number) => new Intl.NumberFormat("nl-BE", { style: "currency", currency: "USD", minimumFractionDigits: 2 }).format(micro / 1_000_000);
const time = (value: string) => new Intl.DateTimeFormat("nl-BE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: tz }).format(new Date(value));
const purposeLabels: Record<string, string> = { outreach: "Introductie", follow_up: "Opvolging", reply: "Antwoord", owner_handoff: "Overdracht aan u", handoff_notice: "Overdrachtsbericht" };

type Post = (path: string, body: unknown, success: string) => void;

function DecisionCard({ decision, post, busy, owner }: { decision: Decision; post: Post; busy: boolean; owner: boolean }) {
  const label = decision.kind === "approval" ? "Voorstel" : decision.kind === "outbox" ? (purposeLabels[decision.purpose] || "Bericht") + " · naar " + decision.recipient : "Concrete interesse";
  return <li className="td-card">
    <span className="td-card-kind">{decision.kind === "outbox" ? <Mail size={14} aria-hidden="true" /> : decision.kind === "interest" ? <Sparkles size={14} aria-hidden="true" /> : <ShieldCheck size={14} aria-hidden="true" />}{label}</span>
    <strong>{decision.title}</strong>
    <p>{decision.detail}</p>
    <small>{time(decision.createdAt)}</small>
    <div className="td-card-actions">
      {decision.kind === "approval" && owner && <>
        <button className="button primary" disabled={busy} onClick={() => post("approvals/" + decision.id, { approved: true }, "Goedgekeurd.")}><Check size={16} />Goedkeuren</button>
        <button className="button secondary" disabled={busy} onClick={() => post("approvals/" + decision.id, { approved: false }, "Afgewezen.")}><X size={16} />Afwijzen</button>
      </>}
      {decision.kind === "outbox" && owner && <>
        <button className="button primary" disabled={busy} onClick={() => post("communications/approve", { id: decision.id }, "Bericht goedgekeurd; het vertrekt bij het volgende verzendmoment.")}><Check size={16} />Goedkeuren</button>
        <button className="button secondary" disabled={busy} onClick={() => post("communications/cancel", { id: decision.id }, "Bericht gestopt; er is niets verzonden.")}><X size={16} />Afwijzen</button>
        <Link className="text-link" href="/office/communications">Volledige tekst <ArrowUpRight size={14} /></Link>
      </>}
      {decision.kind === "interest" && <Link className="button primary" href="/office/communications">Openen in Postvak <ArrowUpRight size={15} /></Link>}
      {!owner && decision.kind !== "interest" && <span className="td-muted">Alleen de eigenaar beslist.</span>}
    </div>
  </li>;
}

function departmentLine(row: DepartmentDay) {
  const parts: string[] = [];
  if (row.completed) parts.push(`${row.completed} opdracht${row.completed === 1 ? "" : "en"} afgerond`);
  if (row.results) parts.push(`${row.results} resulta${row.results === 1 ? "at" : "ten"}`);
  if (row.newLeads) parts.push(`${row.newLeads} nieuwe relatie${row.newLeads === 1 ? "" : "s"} in het CRM`);
  if (row.mailsSent) parts.push(`${row.mailsSent} mail${row.mailsSent === 1 ? "" : "s"} verstuurd`);
  if (row.active) parts.push(`${row.active} bezig of ingepland`);
  if (row.waiting) parts.push(`${row.waiting} wacht`);
  return parts.length ? parts.join(" · ") : "Vandaag nog niets afgerond";
}

/** "Vandaag: N beslissingen." — the owner's decisions first, then what each department really did today. */
export function TodayScreen({ data, post, busy }: { data: Snapshot; post: Post; busy: boolean }) {
  const brief = data.today;
  if (!brief) return null;
  const owner = data.user.role === "owner";
  const count = brief.decisions.length;
  const totalCost = brief.departments.reduce((sum, row) => sum + row.costMicroUsd, 0);
  const company = (id: string) => data.companies.find(item => item.id === id)?.name || id;
  const multiCompany = new Set(brief.departments.map(row => row.companyId)).size > 1;
  return <section className="td" aria-labelledby="today-title">
    <div className="td-head">
      <span className="eyebrow">VANDAAG · {new Intl.DateTimeFormat("nl-BE", { weekday: "long", day: "numeric", month: "long", timeZone: tz }).format(new Date())}</span>
      <h2 id="today-title">{count === 0 ? "Geen beslissingen." : count === 1 ? "1 beslissing." : `${count} beslissingen.`}</h2>
      <p>{count === 0 ? "Er wacht niets op uw goedkeuring. Hieronder staat wat elke afdeling vandaag werkelijk deed." : "Dit wacht op u. Het team werkt intussen verder; hieronder staat wat elke afdeling vandaag werkelijk deed."}</p>
    </div>
    {count > 0 && <ul className="td-cards">{brief.decisions.map(decision => <DecisionCard key={decision.kind + decision.id} decision={decision} post={post} busy={busy} owner={owner} />)}</ul>}
    <ul className="td-departments" aria-label="Resultaat per afdeling vandaag">
      {brief.departments.map(row => <li key={row.id} className={row.completed + row.results + row.newLeads + row.mailsSent > 0 ? "done" : ""}>
        <Check size={16} aria-hidden="true" />
        <Link href={"/office/department/" + row.id}><strong>{multiCompany ? company(row.companyId) + " · " : ""}{row.name}</strong></Link>
        <span>{departmentLine(row)}</span>
        <small>{usd(row.costMicroUsd)}</small>
      </li>)}
    </ul>
    <AgentLog data={data} day={brief.day} />
    <p className="td-note">AI-kosten vandaag samen {usd(totalCost)} (gemeten tokens, geen factuur). Een afdeling zonder regel heeft vandaag nog niets opgeleverd; dat is geen fout.</p>
  </section>;
}

// Routine bookkeeping lines (start of a step, budget reservations) would drown out the real work.
const quietKinds = new Set(["agent_started", "budget_reserved", "budget_settled", "office_tick", "integration_checked"]);
const logTone = (kind: string): keyof typeof logLabels => /fail|error|blocked|waiting|budget_exceeded/.test(kind) ? "wait" : /finished|completed|saved|sent|approved/.test(kind) ? "done" : "info";
// A plain event is just a note in the log; only real outcomes get a status word.
const logLabels = { wait: "wacht", done: "klaar", info: "" } as const;

/** "Agentlog vanochtend": the latest real events of today, newest first, with who did it. */
function AgentLog({ data, day }: { data: Snapshot; day: string }) {
  const sameDay = (value: string) => new Date(value).toLocaleDateString("sv-SE", { timeZone: tz }) === day;
  const rows = data.activities.filter(row => row.agent_id && !quietKinds.has(row.kind) && sameDay(row.created_at)).slice(0, 8);
  const name = (id: string | null) => data.employees.find(person => person.id === id)?.name || "Agency";
  const clock = (value: string) => new Intl.DateTimeFormat("nl-BE", { hour: "2-digit", minute: "2-digit", timeZone: tz }).format(new Date(value));
  return <div className="td-log">
    <h3>Agentlog vandaag</h3>
    {rows.length ? <ol>{rows.map(row => { const tone = logTone(row.kind); return <li key={row.id} className={tone}>
      <time dateTime={row.created_at}>{clock(row.created_at)}</time>
      <strong>{name(row.agent_id)}</strong>
      <span>{row.message}</span>
      <em>{logLabels[tone]}</em>
    </li>; })}</ol> : <p className="td-muted">Vandaag nog geen werk van medewerkers geregistreerd.</p>}
  </div>;
}

function OrgRow({ person, state }: { person: Employee; state: PersonState }) {
  return <li className={"oc-row " + state.key}>
    <Link href={"/office/employee/" + person.id} title={state.label + (state.detail ? " — " + state.detail : "")}>
      <span className="oc-dot" aria-hidden="true" /><span className="oc-name">{person.name}</span><span className="oc-title">{person.title}</span>
      <span className="sr-only">: {state.label}</span>
    </Link>
  </li>;
}

/** Compact tree like "You → director → departments": every profile, with its live state as a coloured dot plus text. */
export function OrgChart({ data }: { data: Snapshot }) {
  const work = new Map(data.overview.agents.map(row => [row.id, row]));
  const executing = new Set(data.executions.map(row => row.agent_id));
  const state = (person: Employee) => personState(work.get(person.id), executing.has(person.id), data.settings.paused);
  const director = data.employees.find(person => person.role === "director");
  const busyCount = data.employees.filter(person => ["working", "queued"].includes(state(person).key)).length;
  return <section className="oc" aria-labelledby="oc-title">
    <div className="oc-head"><div><span className="eyebrow">ORGANIGRAM</span><h2 id="oc-title">{data.employees.filter(person => person.role !== "reserve").length} AI-medewerkers · 1 mens</h2><p>{busyCount ? `${busyCount} van hen werken nu of staan ingepland.` : "Niemand werkt op dit moment."} Klik op een naam voor opdracht, gesprek en resultaten.</p></div>
      <ul className="oc-legend" aria-label="Legende"><li className="working"><span className="oc-dot" />Werkt nu</li><li className="queued"><span className="oc-dot" />Ingepland</li><li className="blocked"><span className="oc-dot" />Wacht</li><li className="idle"><span className="oc-dot" />Geen open werk</li></ul></div>
    <div className="oc-spine">
      <span className="oc-node you">U <small>de enige mens · beslist</small></span>
      {director && <Link className={"oc-node " + state(director).key} href={"/office/employee/" + director.id}>{director.name} <small>{director.title}</small></Link>}
    </div>
    {data.companies.map(company => {
      const chief = data.employees.find(person => person.company_id === company.id && person.role === "company_director");
      const departments = data.departments.filter(department => department.company_id === company.id);
      // A brand whose whole team is paused (not yet approved by the owner) shows as one compact line.
      const people = data.employees.filter(person => person.company_id === company.id);
      if (people.length && people.every(person => person.role === "reserve"))
        return <div key={company.id} className="oc-company oc-company-paused"><div className="oc-spine"><span className="oc-node">{company.name} <small>Op pauze tot u dit merk vrijgeeft · {people.length} profielen bewaard</small></span></div></div>;
      return <div key={company.id} className="oc-company">
        <div className="oc-spine">{chief ? <Link className={"oc-node " + state(chief).key} href={"/office/employee/" + chief.id}>{company.name} <small>{chief.name} · {chief.title}</small></Link> : <span className="oc-node">{company.name}</span>}</div>
        <div className="oc-departments">
          {departments.map(department => {
            const rank = (p: Employee) => p.role === "manager" ? 0 : p.role === "specialist" && !p.title.startsWith("Hulpfunctie") ? 1 : 2;
            const all = data.employees.filter(person => person.department_id === department.id);
            const members = all.filter(person => person.role !== "reserve").sort((a, b) => rank(a) - rank(b));
            const paused = all.filter(person => person.role === "reserve");
            return <div key={department.id} className="oc-department">
              <div className="oc-department-head"><Link href={"/office/department/" + department.id}><strong>{department.name}</strong></Link><small>{members.filter(p => rank(p) < 2).length} in het team</small></div>
              <ul>{members.map(person => <OrgRow key={person.id} person={person} state={state(person)} />)}</ul>
              {paused.length > 0 && <details className="oc-paused"><summary>{paused.length} gepauzeerde profielen (geschiedenis bewaard)</summary><ul>{paused.map(person => <OrgRow key={person.id} person={person} state={{ key: "idle", label: "Gepauzeerd", detail: "Geen automatisch werk in het slanke team" } as PersonState} />)}</ul></details>}
            </div>;
          })}
        </div>
      </div>;
    })}
    <VenturesBlock />
  </section>;
}

/** Online diensten and trade/import-export run in De Lille Ventures, a separate workspace with its own schema. */
function VenturesBlock() {
  // Retired departments (owner decision) stay visible as history but no longer count as active profiles.
  const headcount = (division: string) => ventureDepartments.filter(d => d.division === division && !ventureRetired[d.id]).reduce((sum, d) => sum + 1 + d.roles.length, 1);
  return <div className="oc-company oc-ventures">
    <div className="oc-spine"><Link className="oc-node" href="/ventures">De Lille Ventures · onderzoek <small>marktonderzoek per afdeling met bronnen · eigen werkruimte</small></Link></div>
    <div className="oc-departments">
      {ventureDivisions.map(division => <div key={division.id} className="oc-department">
        <div className="oc-department-head"><Link href="/ventures"><strong>{division.name}</strong></Link><small>{headcount(division.id)} profielen</small></div>
        <ul>{ventureDepartments.filter(d => d.division === division.id).map(d => <li key={d.id} className={"oc-vrow" + (ventureRetired[d.id] ? " oc-vrow-retired" : "")}><Link href="/ventures" title={ventureRetired[d.id]}><span className="oc-dot" aria-hidden="true" /><span className="oc-name">{d.name}</span><span className="oc-title">{ventureRetired[d.id] ? "gestopt · geschiedenis bewaard" : d.manager}</span></Link></li>)}</ul>
      </div>)}
    </div>
  </div>;
}
