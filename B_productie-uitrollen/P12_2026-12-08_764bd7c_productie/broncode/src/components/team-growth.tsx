"use client";
// Mindset per medewerker, doelen per manager en zelfstandige managerinitiatieven.
// Alles komt uit de opgeslagen snapshot; niets wordt geschat of gesimuleerd.
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Compass, Flag, LoaderCircle, MessageSquare, Pause, Play, Rocket, Sparkles, Target } from "lucide-react";
import type { Employee, Snapshot, TaskStatus } from "@/lib/types";
import { statusLabels } from "@/lib/types";
import "./team-growth.css";

type Post = (path: string, body: unknown, success: string) => void;
const MANAGERS = ["marketing-manager", "b2b-manager"];
const metricLabels: Record<string, string> = { particuliere_aanvragen: "Particuliere offerteaanvragen", b2b_samenwerkingen: "B2B-samenwerkingen", b2b_gekwalificeerd: "Gekwalificeerde B2B-relaties", b2b_crm_relaties: "Potentiële B2B-klanten in het CRM", vrij: "Vrij doel" };
const sourceLabels: Record<string, string> = { basis: "Startmindset", eigenaar: "Door u aangepast", zelfontwikkeling: "Zelf ontwikkeld", coaching: "Coaching door manager", startvoorstel: "Startvoorstel · pas gerust aan", gesprek: "Afgesproken in gesprek" };
const stamp = (value: string) => new Intl.DateTimeFormat("nl-BE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Brussels" }).format(new Date(value));

function GoalList({ data, managerId, post, busy, owner }: { data: Snapshot; managerId: string; post: Post; busy: boolean; owner: boolean }) {
  const goals = data.growth.goals.filter(goal => goal.manager_id === managerId);
  if (!goals.length) return <p className="tg-empty">Nog geen doel. Leg er een vast of spreek het af in het gesprek.</p>;
  return <ul className="tg-goals">{goals.map(goal => {
    const measure = data.growth.measures[goal.metric];
    return <li key={goal.id} className={"tg-goal " + goal.status}>
      <div className="tg-goal-head"><Target size={16} aria-hidden="true" /><strong>{goal.title}</strong><span className={"tg-tag p" + goal.priority}>Prioriteit {goal.priority}</span>{goal.status !== "active" && <span className="tg-tag">{goal.status === "paused" ? "Gepauzeerd" : "Afgerond"}</span>}</div>
      <p>{goal.target}</p>
      <p className="tg-measure"><span>{metricLabels[goal.metric]}: <strong>{measure.value === null ? "niet gemeten" : measure.value}</strong>{goal.target_value !== null ? " van " + goal.target_value + " per " + goal.period : ""}</span><small>{measure.note}</small></p>
      <small className="tg-source">{sourceLabels[goal.source] || goal.source} · {stamp(goal.created_at)}</small>
      {owner && <div className="tg-actions">
        {goal.status !== "active" && <button className="button secondary small" disabled={busy} onClick={() => post("team/goals/" + goal.id, { status: "active" }, "Doel opnieuw actief.")}>Activeren</button>}
        {goal.status === "active" && <button className="button secondary small" disabled={busy} onClick={() => post("team/goals/" + goal.id, { status: "paused" }, "Doel gepauzeerd.")}>Pauzeren</button>}
        {goal.status !== "done" && <button className="button secondary small" disabled={busy} onClick={() => post("team/goals/" + goal.id, { status: "done" }, "Doel afgerond.")}>Afgerond</button>}
      </div>}
    </li>;
  })}</ul>;
}

function InitiativeList({ data, managerId }: { data: Snapshot; managerId: string }) {
  const rows = data.growth.initiatives.filter(row => row.manager_id === managerId).slice(0, 5);
  if (!rows.length) return <p className="tg-empty">Nog geen eigen initiatiefronde. De eerste start automatisch tijdens de werkdag, of meteen met de knop.</p>;
  return <ul className="tg-initiatives">{rows.map(row => <li key={row.id}><Link href={"/office/task/" + row.task_id} className="tg-initiative">
    <span className={"status " + row.status}><span />{statusLabels[row.status as TaskStatus] || row.status}</span>
    <span><strong>{row.title}</strong><small>{row.trigger === "automatisch" ? "Eigen dagelijkse ronde" : "Op uw verzoek"} · {stamp(row.created_at)} · {row.actions} zelf gegeven opdracht(en)</small>{row.error_message && <em>{row.error_message}</em>}</span>
    <ArrowUpRight size={15} aria-hidden="true" />
  </Link></li>)}</ul>;
}

export function MindsetPanel({ data, person, post, busy }: { data: Snapshot; person: Employee; post: Post; busy: boolean }) {
  const mindset = data.growth.mindsets.find(row => row.agent_id === person.id);
  const history = data.growth.revisions.filter(row => row.agent_id === person.id);
  const owner = data.user.role === "owner";
  const manager = MANAGERS.includes(person.id);
  const [editing, setEditing] = useState(false);
  return <div className="tg-columns">
    <section className="panel tg-mindset">
      <div className="section-heading"><div><span className="eyebrow">EIGEN MINDSET</span><h2>Hoe {person.name.split(" ")[0]} denkt en werkt</h2></div>{mindset && <span className="tg-tag">Versie {mindset.revision} · {sourceLabels[mindset.updated_by] || mindset.updated_by}</span>}</div>
      {mindset ? (editing && owner ? <form className="stack" onSubmit={event => { event.preventDefault(); const form = new FormData(event.currentTarget); post("team/mindset", { agentId: person.id, mindset: form.get("mindset"), drive: form.get("drive"), growthFocus: form.get("growthFocus") }, "Mindset bijgewerkt."); setEditing(false); }}>
        <label>Werkhouding<textarea name="mindset" rows={4} minLength={10} maxLength={1500} required defaultValue={mindset.mindset} /></label>
        <label>Drijfveer<textarea name="drive" rows={2} minLength={5} maxLength={600} required defaultValue={mindset.drive} /></label>
        <label>Ontwikkelfocus<textarea name="growthFocus" rows={2} minLength={5} maxLength={600} required defaultValue={mindset.growth_focus} /></label>
        <div className="tg-actions"><button className="button primary" disabled={busy}>Opslaan als nieuwe versie</button><button type="button" className="button secondary" onClick={() => setEditing(false)}>Annuleren</button></div>
      </form> : <>
        <dl className="tg-facts">
          <div><dt><Compass size={15} aria-hidden="true" />Werkhouding</dt><dd>{mindset.mindset}</dd></div>
          <div><dt><Flag size={15} aria-hidden="true" />Drijfveer</dt><dd>{mindset.drive}</dd></div>
          <div><dt><Sparkles size={15} aria-hidden="true" />Ontwikkelfocus</dt><dd>{mindset.growth_focus}</dd></div>
        </dl>
        <p className="tg-note">Een mindset stuurt hoe de medewerker denkt en werkt. Het geeft nooit bevoegdheid over budget, verzending of publicatie. {manager ? "Deze manager mag de eigen mindset zelf bijstellen en teamleden coachen." : "De manager kan de ontwikkelfocus coachen; feedback in het gesprek wordt ook verwerkt."}</p>
        {owner && <button className="button secondary" onClick={() => setEditing(true)}>Mindset aanpassen</button>}
      </>) : <p className="tg-empty">Mindset wordt geladen.</p>}
      {history.length > 0 && <details className="tg-history"><summary>Ontwikkelgeschiedenis ({history.length})</summary><ol>{history.map(row => <li key={row.revision}><strong>Versie {row.revision}</strong> · {sourceLabels[row.source] || row.source} · {stamp(row.created_at)}<span>{row.growth_focus}</span>{row.note && <small>{row.note}</small>}</li>)}</ol></details>}
    </section>
    {manager && <section className="panel tg-goals-panel">
      <div className="section-heading"><div><span className="eyebrow">DOELEN VAN DE EIGENAAR</span><h2>Waar {person.name.split(" ")[0]} op stuurt</h2></div><Link className="button secondary small" href={"/office/employee/" + person.id + "?tab=chat"}><MessageSquare size={15} />Bijsturen in gesprek</Link></div>
      <GoalList data={data} managerId={person.id} post={post} busy={busy} owner={owner} />
      {owner && <details className="tg-new-goal"><summary>Zelf een doel vastleggen</summary><form className="stack" onSubmit={event => { event.preventDefault(); const form = new FormData(event.currentTarget); const value = String(form.get("targetValue") || ""); post("team/goals", { managerId: person.id, title: form.get("title"), target: form.get("target"), metric: form.get("metric"), targetValue: value ? Number(value) : null, priority: Number(form.get("priority")) }, "Doel vastgelegd."); event.currentTarget.reset(); }}>
        <label>Titel<input name="title" minLength={3} maxLength={160} required placeholder="Bv. Meer aanvragen voor gevelreiniging in Gent" /></label>
        <label>Wat wilt u bereiken<textarea name="target" rows={3} minLength={5} maxLength={1500} required /></label>
        <div className="form-grid"><label>Meting<select name="metric" defaultValue={person.id === "b2b-manager" ? "b2b_samenwerkingen" : "particuliere_aanvragen"}>{Object.entries(metricLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label><label>Streefwaarde per maand (optioneel)<input name="targetValue" type="number" min={0} max={100000} /></label></div>
        <label>Prioriteit<select name="priority" defaultValue="2"><option value="1">1 · hoogst</option><option value="2">2 · normaal</option><option value="3">3 · laag</option></select></label>
        <button className="button primary" disabled={busy}>Doel vastleggen</button>
      </form></details>}
      <div className="section-heading tg-sub"><h3>Eigen initiatieven</h3>{owner && <button className="button primary small" disabled={busy} onClick={() => post("team/initiative", { managerId: person.id }, person.name + " start nu een eigen initiatiefronde.")}>{busy ? <LoaderCircle className="spin" size={15} /> : <Rocket size={15} />}Nu zelf aan de slag</button>}</div>
      <InitiativeList data={data} managerId={person.id} />
    </section>}
  </div>;
}

export function ManagersPanel({ data, post, busy }: { data: Snapshot; post: Post; busy: boolean }) {
  const owner = data.user.role === "owner";
  const settings = data.growth.autonomy;
  const workday = data.overview.office.enabled && data.overview.office.infrastructureApproved && !data.settings.paused;
  return <section className="ov-org tg-managers" aria-labelledby="managers-title">
    <div className="ov-section-head"><div><span className="eyebrow">MANAGERS AAN HET STUUR</span><h2 id="managers-title">Zelf opdrachten, eigen doelen, vrij bij te sturen</h2>
      <p>Charlotte en Mathieu kiezen elke werkdag zelf maximaal {settings.maxActionsPerRound} acties met de hoogste verwachte opbrengst en geven die aan hun eigen team. Binnen het AI-dagplafond van USD 4, met hoogstens USD {(settings.roundLimitMicroUsd / 1_000_000).toFixed(2)} per ronde. Niets wordt verzonden, gepubliceerd of aangekocht.</p></div>
      {owner && <button className={"button " + (settings.enabled ? "secondary" : "primary")} disabled={busy} onClick={() => post("team/autonomy", { enabled: !settings.enabled }, settings.enabled ? "Zelfstandige initiatieven gepauzeerd." : "Managers nemen weer zelf initiatief.")}>{settings.enabled ? <><Pause size={16} />Zelf initiatief pauzeren</> : <><Play size={16} />Zelf initiatief toestaan</>}</button>}
    </div>
    <p className={"tg-state " + (settings.enabled && workday ? "on" : "off")}>{!settings.enabled ? "Zelfstandige initiatieven staan uit. Gesprekken en uw eigen opdrachten blijven werken." : workday ? "Aan: de dagelijkse rondes starten automatisch tijdens de werkdag (Charlotte 07.30–19.30, Mathieu volgens de B2B-uren)." : "Toegestaan, maar de werkdag staat uit: automatische rondes starten pas na 'Start de werkdag'. 'Nu zelf aan de slag' werkt wel meteen."}</p>
    <div className="tg-manager-grid">{["marketing-manager", "b2b-manager"].map(id => {
      const person = data.employees.find(row => row.id === id);
      const mindset = data.growth.mindsets.find(row => row.agent_id === id);
      if (!person) return null;
      return <article key={id} className="tg-manager">
        <div className="tg-manager-head"><span className="ov-initials" style={{ "--avatar-color": person.color } as React.CSSProperties}>{person.initials}</span><div><strong>{person.name}</strong><small>{person.title}</small></div></div>
        {mindset && <p className="tg-quote">“{mindset.mindset}”</p>}
        <h3><Target size={15} aria-hidden="true" />Actieve doelen</h3>
        <GoalList data={{ ...data, growth: { ...data.growth, goals: data.growth.goals.filter(goal => goal.status === "active") } }} managerId={id} post={post} busy={busy} owner={false} />
        <h3><Rocket size={15} aria-hidden="true" />Laatste eigen initiatieven</h3>
        <InitiativeList data={data} managerId={id} />
        <div className="tg-actions">
          <Link className="button primary small" href={"/office/employee/" + id + "?tab=chat"}><MessageSquare size={15} />Babbel en stuur bij</Link>
          <Link className="button secondary small" href={"/office/employee/" + id + "?tab=mindset"}><Compass size={15} />Mindset & doelen</Link>
          {owner && <button className="button secondary small" disabled={busy} onClick={() => post("team/initiative", { managerId: id }, person.name + " start nu een eigen initiatiefronde.")}><Rocket size={15} />Nu zelf aan de slag</button>}
        </div>
      </article>;
    })}</div>
    <TeamTalk data={data} />
  </section>;
}

/** Handoff notes between colleagues, per company. Only stored notes from real rounds; nothing is generated here. */
function TeamTalk({ data }: { data: Snapshot }) {
  const talk = data.growth.teamTalk || [];
  const companies = [...new Set(talk.map(row => row.company || "Agency"))];
  return <div className="tg-talk">
    <h3><MessageSquare size={15} aria-hidden="true" />Teamoverleg per onderneming</h3>
    <p className="tg-talk-intro">Elke medewerker geeft zijn werk met een kort bericht door aan de collega die na hem komt; de manager sluit af met feedback bij naam.</p>
    {!talk.length ? <p className="tg-empty">Nog geen overdrachtsberichten. Ze verschijnen hier na de eerstvolgende teamronde.</p> :
      <div className="tg-talk-grid">{companies.map(company => <article key={company} className="tg-talk-company">
        <strong>{company}</strong>
        <ul>{talk.filter(row => (row.company || "Agency") === company).slice(0, 6).map(row => <li key={row.id}>
          <span className="tg-talk-who">{row.from_name?.split(" ")[0] || "Collega"}{row.to_name ? " → " + row.to_name.split(" ")[0] : ""}</span>
          <span className="tg-talk-text">{row.text}</span>
          <small>{stamp(row.created_at)}</small>
        </li>)}</ul>
      </article>)}</div>}
  </div>;
}
