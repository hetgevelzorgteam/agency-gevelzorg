"use client";
// The owner's start page: who does what, real progress, results, blockers, decisions, CRM, inbox and costs.
// Every number comes from the persisted snapshot. Missing connections are shown as "Koppeling nodig".
import Link from "next/link";
import { AlertTriangle, ArrowUpRight, Briefcase, CalendarClock, CheckCircle2, CircleDashed, Clock, Database, FileText, Hourglass, Inbox, Megaphone, MessageCircle, Phone, PlayCircle, Plus, ShieldCheck, Users, Wallet } from "lucide-react";
import type { Artifact, Assignment, Employee, Snapshot, TaskStatus } from "@/lib/types";
import { statusLabels } from "@/lib/types";
import type { AgentWork } from "@/lib/overview";
import { ManagersPanel } from "./team-growth";
import { OrgChart, TodayScreen } from "./today-screen";
import { KboPanel } from "./kbo-panel";
import "./owner-overview.css";

type Props = { data: Snapshot; startTask: (options?: { companyId?: string; departmentId?: string; agentId?: string }) => void; setArtifact: (value: Artifact | null) => void; setVoice: (value: boolean) => void; busy?: boolean; onLocalWork?: (enabled: boolean) => void; onAdBudget?: (monthlyCapCents: number) => void; onTeam?: (path: string, body: unknown, success: string) => void };
const tz = "Europe/Brussels";
const stamp = (value: string | null | undefined) => value ? new Intl.DateTimeFormat("nl-BE", { weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: tz }).format(new Date(value)) : "Nog niet geregistreerd";
const shortDay = (value: string) => new Intl.DateTimeFormat("nl-BE", { day: "numeric", month: "short", timeZone: tz }).format(new Date(value));
const usd = (micro: number) => new Intl.NumberFormat("nl-BE", { style: "currency", currency: "USD", minimumFractionDigits: 2 }).format(micro / 1_000_000);
const eur = (cents: number) => new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" }).format(cents / 100);
const active = ["queued", "planning", "running"], blocked = ["paused", "waiting_configuration", "waiting_budget", "waiting_approval", "failed"];
const leadLabels: Record<string, string> = { found: "Gevonden", researched: "Onderzocht", contacted: "Gecontacteerd", replied: "Antwoord", interested: "Geïnteresseerd", meeting: "Afspraak", closed: "Afgesloten" };
const resultKinds: Record<string, string> = { final: "Eindrapport", review: "Kwaliteitscontrole", contribution: "Bijdrage", report: "Rapport", plan: "Werkplan", initiative_plan: "Eigen initiatief", manager: "Managerrapport", specialist: "Bijdrage" };

export type PersonState = { key: "working" | "queued" | "paused" | "blocked" | "idle"; label: string; detail: string };
export function personState(work: AgentWork | undefined, executing: boolean, agencyPaused: boolean): PersonState {
  const task = work?.current_task;
  if (executing) return { key: "working", label: "Werkt nu", detail: task ? task.title : "Lopende uitvoering" };
  if (work && work.active > 0) return agencyPaused ? { key: "paused", label: "Gepauzeerd", detail: task?.title || "" } : { key: "queued", label: "Ingepland · wacht op uitvoering", detail: task?.title || "" };
  if (work && work.blocked > 0 && task && blocked.includes(task.status)) return { key: task.status === "paused" ? "paused" : "blocked", label: statusLabels[task.status as TaskStatus] || "Geblokkeerd", detail: task.error_message || task.title };
  return { key: "idle", label: "Geen open werk", detail: task ? `Laatste opdracht: ${task.title} (${statusLabels[task.status as TaskStatus] || task.status})` : "Nog geen opdracht uitgevoerd" };
}

function StateChip({ state }: { state: PersonState }) {
  const Icon = state.key === "working" ? PlayCircle : state.key === "queued" ? Hourglass : state.key === "blocked" ? AlertTriangle : state.key === "paused" ? Clock : CircleDashed;
  return <span className={"ov-chip " + state.key}><Icon size={14} aria-hidden="true" />{state.label}</span>;
}

function PersonTile({ person, work, executing, paused, lead = false }: { person: Employee; work?: AgentWork; executing: boolean; paused: boolean; lead?: boolean }) {
  const state = personState(work, executing, paused);
  return <Link href={"/office/employee/" + person.id} className={"ov-person " + (lead ? "lead " : "") + state.key} aria-label={`${person.name}, ${person.title}: ${state.label}`}>
    <span className="ov-initials" style={{ "--avatar-color": person.color } as React.CSSProperties}>{person.initials}</span>
    <span className="ov-person-text">
      <strong>{person.name}</strong>
      <small>{person.title}</small>
      <StateChip state={state} />
      {state.detail && <span className="ov-person-detail">{state.detail}</span>}
      {work && (work.completed > 0 || work.results > 0) && <span className="ov-person-result"><FileText size={13} aria-hidden="true" />{work.completed} afgerond · {work.results} {work.results === 1 ? "resultaat" : "resultaten"}{work.last_result ? " · laatste " + shortDay(work.last_result.created_at) : ""}</span>}
    </span>
  </Link>;
}

export function Organigram({ data }: { data: Snapshot }) {
  const work = new Map(data.overview.agents.map(row => [row.id, row]));
  const executing = new Set(data.executions.map(row => row.agent_id));
  const paused = data.settings.paused;
  const top = data.employees.find(person => person.role === "director");
  const tile = (person: Employee, lead = false) => <PersonTile key={person.id} person={person} work={work.get(person.id)} executing={executing.has(person.id)} paused={paused} lead={lead} />;
  return <section className="ov-org" aria-labelledby="org-title">
    <div className="ov-section-head"><div><span className="eyebrow">ORGANIGRAM</span><h2 id="org-title">Wie doet wat</h2><p>Klik op een medewerker voor de opdracht, fase, gesprekken en resultaten. "Ingepland" of "Geen open werk" is niet hetzelfde als werken.</p></div><Link className="button secondary" href="/office/team"><Users size={16} />Alle {data.employees.length} profielen</Link></div>
    {top && <div className="ov-org-top">{tile(top, true)}</div>}
    {data.companies.map(company => {
      const chief = data.employees.find(person => person.company_id === company.id && person.role === "company_director");
      const departments = data.departments.filter(department => department.company_id === company.id).sort((a, b) => a.kind === "marketing" ? -1 : b.kind === "marketing" ? 1 : 0);
      return <div key={company.id} className="ov-org-company">
        {chief && <div className="ov-org-top ov-org-link">{tile(chief, true)}<span className="ov-company-name">{company.name}</span></div>}
        <div className="ov-org-departments">
          {departments.map(department => {
            const manager = data.employees.find(person => person.department_id === department.id && person.role === "manager");
            const team = data.employees.filter(person => person.department_id === department.id && person.role !== "manager");
            const b2b = department.kind === "b2b";
            return <div key={department.id} className={"ov-department " + department.kind}>
              <div className="ov-department-head">
                <span className="ov-department-icon">{b2b ? <Briefcase size={20} /> : <Megaphone size={20} />}</span>
                <div><h3><Link href={"/office/department/" + department.id}>{department.name}</Link></h3>
                  <p className="ov-hours"><Clock size={14} aria-hidden="true" />{b2b ? "24/7 · begrensde servercontrole elke 30 minuten" : "07.30–19.30 Europe/Brussels · uitsluitend leadgeneratie"}</p></div>
              </div>
              {manager && tile(manager, true)}
              <div className="ov-team">{team.map(person => tile(person))}</div>
            </div>;
          })}
        </div>
      </div>;
    })}
  </section>;
}

function Panel({ title, icon: Icon, href, linkLabel, children, tone }: { title: string; icon: typeof Users; href?: string; linkLabel?: string; children: React.ReactNode; tone?: string }) {
  return <section className={"ov-panel " + (tone || "")}><div className="ov-panel-head"><h2><Icon size={19} aria-hidden="true" />{title}</h2>{href && <Link className="text-link" href={href}>{linkLabel || "Openen"} <ArrowUpRight size={14} /></Link>}</div>{children}</section>;
}

const beatLabels: Record<string, string> = { started: "dagplanner gestart", existing: "dagplanner loopt", closed: "werkdag afgesloten (na 19.30)", before_open: "wacht op 07.30", activation_required: "dagwerking staat uit", status_unknown: "status dagplanner onbekend", error: "fout bij de controle", off: "uit" };

/** The local workday: one owner switch, what is planned today and who is on it, with honest limits. */
export function WorkdayPanel({ data, busy, onLocalWork }: { data: Snapshot; busy?: boolean; onLocalWork?: (enabled: boolean) => void }) {
  const o = data.overview, lw = o.localWork;
  if (!lw?.available) return null;
  const on = lw.mode?.enabled === true && !data.settings.paused;
  const today = data.tasks.filter(task => task.operational_day === o.today || (task.created_at && new Date(task.created_at).toLocaleDateString("sv-SE", { timeZone: tz }) === o.today));
  const people = new Map<string, { name: string; title: string; tasks: Assignment[] }>();
  for (const task of today) {
    const id = task.agent_id || task.manager_id; const person = data.employees.find(p => p.id === id);
    if (!person) continue;
    const entry = people.get(id) || { name: person.name, title: person.title, tasks: [] };
    entry.tasks.push(task); people.set(id, entry);
  }
  const workingNow = new Set(data.executions.map(row => row.agent_id));
  const doneToday = today.filter(task => task.status === "completed").length;
  const blockedToday = today.filter(task => blocked.includes(task.status)).length;
  const beat = lw.heartbeat;
  const chip = !lw.aiKeyPresent ? { key: "blocked", label: "OpenAI-sleutel ontbreekt" } : on ? { key: "working", label: "Werkdag loopt" } : { key: "idle", label: "Werkdag staat uit" };
  return <section className={"ov-workday " + (on ? "on" : "off")} aria-labelledby="workday-title">
    <div className="ov-workday-head">
      <div>
        <span className="eyebrow">WERKDAG {new Intl.DateTimeFormat("nl-BE", { day: "numeric", month: "long", timeZone: tz }).format(new Date())}</span>
        <h2 id="workday-title">Uw AI-medewerkers aan het werk</h2>
        <p>{on ? "De medewerkers werken intern aan de dagplanning: onderzoek, kennisdossiers, CRM-controle, kwalificatie en conceptteksten. Alles komt hieronder en bij Resultaten." : "Eén knop zet de bestaande dagplanning aan op deze lokale kopie. De medewerkers doen dan echt intern werk; er gaat niets naar buiten."}</p>
      </div>
      <div className="ov-workday-switch">
        <span className={"ov-chip " + chip.key}>{chip.label}</span>
        {on
          ? <button className="button secondary" disabled={busy} onClick={() => onLocalWork?.(false)}><Clock size={16} />Werkdag stoppen</button>
          : <button className="button primary" disabled={busy || !lw.aiKeyPresent} onClick={() => onLocalWork?.(true)}><PlayCircle size={17} />Start de werkdag</button>}
      </div>
    </div>
    {!lw.aiKeyPresent && <div className="ov-workday-key" role="note">
      <strong>Eén handeling van u nodig: de OpenAI-sleutel lokaal invullen.</strong>
      <ol>
        <li>Maak op platform.openai.com bij <em>API keys</em> een sleutel aan in het project met het tegoed van USD 98. Dat kost niets; het tegoed blijft hetzelfde.</li>
        <li>Voer in deze werkmap in PowerShell uit: <code>.\scripts\lokale-openai-sleutel.ps1</code>. U plakt de sleutel daar onzichtbaar; hij komt alleen in het lokale bestand <code>.env.local</code>, niet in chat, code of export.</li>
        <li>Herstart de lokale app (of vraag Claude dat te doen) en klik op <strong>Start de werkdag</strong>.</li>
      </ol>
    </div>}
    <div className="ov-workday-grid">
      <dl className="ov-workday-facts">
        <div><dt>Vandaag gepland</dt><dd>{today.filter(t => !t.parent_id).length} opdracht(en) · {people.size} medewerker(s) ingezet</dd></div>
        <div><dt>Voortgang</dt><dd>{doneToday} afgerond · {workingNow.size} nu bezig · {blockedToday} wacht</dd></div>
        <div><dt>AI-kosten vandaag</dt><dd>{usd(o.costs.todayMicroUsd)} van maximaal {usd(lw.dailyCapMicroUsd)}; daarna wacht het werk tot morgen</dd></div>
        <div><dt>Klok op deze pc</dt><dd>{beat ? `${stamp(beat.at)} · ${beatLabels[beat.status] || beat.status}${beat.detail ? " — " + beat.detail : ""}` : "Nog geen controle"} · elke {lw.intervalMinutes} min</dd></div>
      </dl>
      <div className="ov-workday-people">
        <h3>Wie doet vandaag wat</h3>
        {people.size ? <ul>{[...people.entries()].slice(0, 12).map(([id, person]) => {
          const current = person.tasks.find(t => active.includes(t.status)) || person.tasks.find(t => blocked.includes(t.status)) || person.tasks[0];
          return <li key={id}><Link href={"/office/task/" + current.id}><span className={"status " + current.status}><span />{workingNow.has(id) ? "Werkt nu" : statusLabels[current.status]}</span><span><strong>{person.name}</strong> <small>{person.title}</small><em>{current.title}</em></span></Link></li>;
        })}</ul> : <p className="ov-empty">{on ? "De dagplanner verdeelt het werk bij de volgende klokslag." : "Nog niets gepland voor vandaag."}</p>}
      </div>
    </div>
    <p className="ov-note">Grenzen: werkt alleen zolang deze pc aanstaat en de lokale app draait (geen 24/7-hosting); kantooruren 07.30–19.30. Geen e-mail, WhatsApp, advertenties, telefoon of inschrijvingen. Resultaten blijven in deze lokale database en worden niet automatisch samengevoegd met de online productie.</p>
  </section>;
}

function TaskLine({ task, data }: { task: Assignment; data: Snapshot }) {
  const owner = data.employees.find(person => person.id === (task.agent_id || task.manager_id));
  return <li><Link href={"/office/task/" + task.id} className="ov-line"><span className={"status " + task.status}><span />{statusLabels[task.status]}</span><span className="ov-line-text"><strong>{task.title}</strong><small>{owner?.name || "Directie"} · bijgewerkt {stamp(task.updated_at)}</small>{task.error_message && <em>{task.error_message}</em>}</span><ArrowUpRight size={15} aria-hidden="true" /></Link></li>;
}

export function OwnerOverview({ data, startTask, setArtifact, setVoice, busy, onLocalWork, onAdBudget, onTeam }: Props) {
  const o = data.overview, roots = data.tasks.filter(task => !task.parent_id);
  const running = roots.filter(task => active.includes(task.status));
  const waiting = roots.filter(task => blocked.includes(task.status));
  const done = roots.filter(task => task.status === "completed");
  const pending = data.approvals.filter(approval => approval.status === "pending");
  const workingNow = new Set(data.executions.map(row => row.agent_id));
  const results = data.artifacts.filter(artifact => artifact.kind !== "plan").slice(0, 6);
  const integration = (id: string) => data.integrations.find(item => item.id === id);
  const connected = (id: string) => ["connected"].includes(integration(id)?.status || "");
  // A present setting is not a proven connection: configured = "nog te testen", only a passed check = "gecontroleerd".
  const providerState = (id: string): { key: PersonState["key"]; label: string } => {
    const status = integration(id)?.status;
    if (status === "connected") return { key: "working", label: "Gecontroleerd" };
    if (status === "configured") return { key: "queued", label: "Ingesteld · nog te testen" };
    if (status === "error") return { key: "blocked", label: "Controle mislukt" };
    return { key: "blocked", label: "Koppeling nodig" };
  };
  const wa = o.inbox.whatsapp;
  const whatsappState: { key: PersonState["key"]; label: string; text: string } = wa.inboundVerified
    ? { key: "working", label: "Bericht ontvangen", text: "Een echt inkomend bericht is opgeslagen. " + (wa.repliesAuthorized ? "Serviceantwoorden zijn vrijgegeven binnen 24 uur." : "Uitgaande antwoorden wachten op account- en tariefcontrole.") }
    : wa.configured
      ? { key: "queued", label: "Ingesteld · nog te testen", text: "Servergegevens zijn ingesteld; een echt inkomend bericht moet de koppeling nog bevestigen." }
      : { key: "blocked", label: "Koppeling nodig", text: "Het Meta WhatsApp-bedrijfsaccount is nog niet verbonden. Er worden geen WhatsApp-berichten verstuurd." };
  const mailConnected = o.inbox.mailboxes.some(box => box.status === "connected");
  const mailState = mailConnected ? { key: "working" as const, label: "Verbonden" } : o.inbox.mailboxes.length ? { key: "blocked" as const, label: "Gepland · niet verbonden" } : { key: "blocked" as const, label: "Koppeling nodig" };
  const dailyCap = o.office.dailyAiLimitMicroUsd || 2_000_000;
  const todayShare = Math.min(100, Math.round(o.costs.todayMicroUsd / dailyCap * 100));
  const ownerActions: { title: string; text: string; href: string }[] = [];
  if (o.mode === "recovery") ownerActions.push({ title: "Online database na quotumherstel", text: "Eerst de recentste productiegegevens exporteren en vergelijken met deze herstelkopie. Geen betaalde upgrade nodig om te beslissen.", href: "/office/settings" });
  if (o.localWork?.available && !o.localWork.aiKeyPresent) ownerActions.push({ title: "OpenAI-sleutel lokaal invullen", text: "Nodig om de medewerkers vandaag lokaal te laten werken. Zie de stappen in het werkdagblok bovenaan; de sleutel komt alleen in .env.local.", href: "/office" });
  else if (!connected("openai")) ownerActions.push({ title: "OpenAI-sleutel op de server", text: integration("openai")?.status === "not_configured" ? "Zonder API-sleutel starten AI-medewerkers niet; opdrachten wachten zichtbaar op 'Koppeling nodig'. Een ChatGPT- of Claude-abonnement is geen API-tegoed." : "Sleutel ingesteld maar nog niet gecontroleerd. Voer de verbindingscontrole uit.", href: "/office/integrations" });
  if (!mailConnected) ownerActions.push({ title: "Verzendidentiteiten Victor, Marie en Simon", text: (o.inbox.mailboxes.length ? `${o.inbox.mailboxes.length} mailbox(en) gepland, geen enkele verbonden. ` : "Geen mailbox verbonden. ") + "Betaalde extra mailboxen zijn overgeslagen; een gratis route vraagt een providerkeuze en accountcontrole door u.", href: "/office/communications" });
  if (!wa.inboundVerified) ownerActions.push({ title: "WhatsApp Business (" + o.inbox.whatsappNumber + ")", text: wa.configured ? "Servergegevens ingesteld; stuur zelf een echt testbericht naar het nummer om de koppeling te bevestigen." : "Officiële Meta-koppeling ontbreekt. Er worden geen WhatsApp-berichten verstuurd.", href: "/office/communications" });
  if (!connected("google-ads")) ownerActions.push({ title: "Google Ads API-toegang", text: integration("google-ads")?.status === "configured" ? "Gegevens ingesteld maar nog niet gecontroleerd. Voer de verbindingscontrole uit (alleen lezen)." : integration("google-ads")?.status === "error" ? "De laatste verbindingscontrole is mislukt; bekijk de melding bij Integraties." : "Account bestaat volgens u; OAuth-client, refresh-token en developer-token ontbreken. Geen campagnes gepubliceerd.", href: "/office/integrations" });
  for (const approval of pending) ownerActions.push({ title: approval.title, text: approval.description, href: "/office/finances" });

  return <div className="ov">
    <div className="page-heading ov-heading"><div><span className="eyebrow">{new Intl.DateTimeFormat("nl-BE", { weekday: "long", day: "numeric", month: "long", timeZone: tz }).format(new Date())}</span><h1>Werkoverzicht</h1><p>Wat loopt, wie wacht waarop, wat is opgeleverd en wat u moet beslissen.</p></div><div className="heading-actions"><button className="button secondary" onClick={() => setVoice(true)}><Phone size={16} />Bel de hoofddirecteur</button><button className="button primary" onClick={() => startTask()}><Plus size={17} />Nieuwe opdracht</button></div></div>

    {o.mode === "recovery" && o.recovery && <section className="ov-recovery" role="note" aria-label="Herstelstatus">
      <Database size={22} aria-hidden="true" />
      <div><strong>Lokale herstelkopie van {stamp(o.recovery.backupCreatedAt)} — niet de actuele productie.</strong>
        <p>Ingelezen op {stamp(o.recovery.importedAt)} uit een gecontroleerde export (controlesom klopt). Recentere productiegegevens staan nog in de online database; die was op 23 november geblokkeerd door het gratis providerquotum en is nog niet geëxporteerd. {o.localWork?.mode?.enabled ? "De lokale werkdag staat aan: alleen intern werk; verzending en verbindingen blijven uit." : "Planning, verzending en verbindingen staan hier uit tot u de lokale werkdag start."}</p>
        {o.recovery.adjustments.length > 0 && <details><summary>Wat bij het inlezen is uitgeschakeld</summary><ul>{o.recovery.adjustments.map(note => <li key={note}>{note}</li>)}</ul></details>}</div>
    </section>}

    <TodayScreen data={data} busy={!!busy} post={onTeam || (() => undefined)} />

    <OrgChart data={data} />

    <WorkdayPanel data={data} busy={busy} onLocalWork={onLocalWork} />
    <KboPanel owner={data.user?.role === "owner"} />

    <div className="ov-pulse" aria-label="Stand van het kantoor">
      <article className={"ov-pulse-card " + (workingNow.size ? "good" : "calm")}><span><PlayCircle size={18} aria-hidden="true" />Nu aan het werk</span><strong>{workingNow.size}</strong><small>{workingNow.size ? "medewerker(s) met een actieve uitvoering" : running.length ? `${running.length} opdracht(en) ingepland, niemand voert nu uit` : "Niemand voert nu werk uit"}</small></article>
      <article className={"ov-pulse-card " + (waiting.length + o.issues.length ? "warn" : "calm")}><span><AlertTriangle size={18} aria-hidden="true" />Wacht of geblokkeerd</span><strong>{waiting.length + o.issues.length}</strong><small>{waiting.length} opdracht(en) · {o.issues.length} open melding(en)</small></article>
      <article className="ov-pulse-card done"><span><CheckCircle2 size={18} aria-hidden="true" />Opgeleverd</span><strong>{done.length}</strong><small>afgeronde opdrachten · {data.artifacts.length} bewaarde resultaten</small></article>
      <article className={"ov-pulse-card " + (pending.length ? "warn" : "calm")}><span><ShieldCheck size={18} aria-hidden="true" />Uw beslissingen</span><strong>{pending.length}</strong><small>{pending.length ? "voorstel(len) wachten op u" : "Geen voorstel wacht op goedkeuring"}</small></article>
    </div>

    <dl className="ov-clock">
      <div><dt><Database size={15} aria-hidden="true" />Laatste opslag</dt><dd>{stamp(o.lastSavedAt)}</dd></div>
      <div><dt><CalendarClock size={15} aria-hidden="true" />Laatste servercontrole</dt><dd>{stamp(o.lastServerCheckAt)}</dd></div>
      <div><dt><Clock size={15} aria-hidden="true" />Volgende geplande uitvoering</dt><dd>{o.nextRun.at ? stamp(o.nextRun.at) + " · " : ""}{o.nextRun.label}</dd></div>
    </dl>

    <div className="ov-grid">
      <div className="ov-col">
        <Panel title="Wat loopt nu" icon={PlayCircle} href="/office/tasks" linkLabel="Alle opdrachten">
          {running.length ? <ul className="ov-list">{running.slice(0, 6).map(task => <TaskLine key={task.id} task={task} data={data} />)}</ul> : <p className="ov-empty">Er loopt nu geen opdracht. {o.nextRun.label}</p>}
        </Panel>
        <Panel title="Wie wacht waarop" icon={Hourglass} tone="warn" href="/office/operations" linkLabel="Directiekamer">
          {waiting.length || o.issues.length ? <ul className="ov-list">
            {waiting.slice(0, 6).map(task => <TaskLine key={task.id} task={task} data={data} />)}
            {o.issues.map(issue => <li key={issue.id}><div className="ov-line"><span className="status waiting_configuration"><span />Melding</span><span className="ov-line-text"><strong>{issue.kind.replaceAll("_", " ")}</strong><small>{stamp(issue.created_at)}</small><em>{issue.body}</em></span></div></li>)}
          </ul> : <p className="ov-empty">Niets geblokkeerd.</p>}
        </Panel>
        <Panel title="Recent opgeleverd" icon={FileText} href="/office/results" linkLabel="Resultatenarchief">
          {results.length ? <ul className="ov-list">{results.map(result => <li key={result.id}><button className="ov-line" onClick={() => setArtifact(result)}><span className="status completed"><span />{resultKinds[result.kind] || "Resultaat"}</span><span className="ov-line-text"><strong>{result.title}</strong><small>{data.employees.find(person => person.id === result.agent_id)?.name} · {stamp(result.created_at)}</small></span><ArrowUpRight size={15} aria-hidden="true" /></button></li>)}</ul> : <p className="ov-empty">Nog geen opgeslagen resultaten.</p>}
        </Panel>
      </div>
      <div className="ov-col">
        <Panel title="Wat er van u nodig is" icon={ShieldCheck} tone="decide">
          <ol className="ov-actions">{ownerActions.map(action => <li key={action.title}><Link href={action.href}><strong>{action.title}</strong><span>{action.text}</span></Link></li>)}</ol>
        </Panel>
        <Panel title="Kosten en budget" icon={Wallet} href="/office/finances" linkLabel="Financiën">
          <div className="ov-meter" role="img" aria-label={`Vandaag ${usd(o.costs.todayMicroUsd)} van ${usd(dailyCap)} automatisch AI-dagplafond`}><span style={{ width: todayShare + "%" }} /></div>
          <dl className="ov-facts">
            <div><dt>Vandaag (gemeten raming)</dt><dd>{usd(o.costs.todayMicroUsd)} van {usd(dailyCap)} per Belgische dag</dd></div>
            <div><dt>Deze maand</dt><dd>{usd(o.costs.monthMicroUsd)}</dd></div>
            <div><dt>Totaal gemeten sinds start</dt><dd>{usd(o.costs.totalMicroUsd)} · {o.costs.measuredTokens.toLocaleString("nl-BE")} tokens</dd></div>
            <div><dt>Open reserveringen</dt><dd>{usd(o.costs.reservedMicroUsd)}</dd></div>
            {o.costs.grant && <div><dt>OpenAI-tegoed (vastgesteld)</dt><dd>{usd(o.costs.grant.grantMicroUsd)} geldig tot {shortDay(o.costs.grant.validUntil)} · gecontroleerd {shortDay(o.costs.grant.checkedAt)} — geen actueel saldo</dd></div>}
            <div><dt>Google Ads-advertentiebudget</dt><dd>{o.advertising ? `Goedgekeurd: maximaal ${eur(o.advertising.monthlyCapCents)} per maand (particulier en B2B samen) · besluit ${shortDay(o.advertising.approvedAt)}` : "Nog geen budget goedgekeurd"} · publicatie pas na uw eindcontrole; de agency heeft geen schrijftoegang tot Google Ads</dd></div>
            <div><dt>Extra hosting</dt><dd>Maximaal {eur(500)} per maand{o.office.infrastructureMonthlyCents ? ` · vroege projectpauze ingesteld op USD ${(o.office.infrastructureMonthlyCents / 100).toFixed(0)}` : ""}</dd></div>
          </dl>
          <p className="ov-note">Ramingen op basis van gemeten tokens; geen bevestigde factuur. Geen aankopen, abonnementen of opwaarderingen.</p>
          {onAdBudget && <form className="ov-adbudget" onSubmit={event => { event.preventDefault(); const euros = Number(new FormData(event.currentTarget).get("euros")); if (Number.isFinite(euros) && euros >= 0) onAdBudget(Math.round(euros * 100)); }}>
            <label>Google Ads-maandbudget (EUR)<input name="euros" type="number" min={0} max={1000} step={1} defaultValue={o.advertising ? o.advertising.monthlyCapCents / 100 : ""} required /></label>
            <button className="button secondary" disabled={busy}>Budget vastleggen</button>
          </form>}
        </Panel>
        <Panel title="CRM · zakelijke relaties" icon={Briefcase} href="/office/commercial" linkLabel="CRM openen">
          <p className="ov-big">{o.crm.total} <small>relaties · {o.crm.qualified} gekwalificeerd · {o.crm.contactVerified} met gecontroleerde contactgrondslag</small></p>
          <div className="ov-tags">{Object.entries(o.crm.byStatus).map(([status, count]) => <span key={status}>{leadLabels[status] || status}: <strong>{count}</strong></span>)}</div>
          {o.crm.recent.length > 0 && <ul className="ov-mini">{o.crm.recent.map(lead => <li key={lead.id}>{lead.name}<small>{leadLabels[lead.status] || lead.status}</small></li>)}</ul>}
          {o.crm.total > 0 && o.crm.contactVerified === 0 && <p className="ov-note">Geen enkele relatie heeft al een gecontroleerde contactgrondslag; er is niemand benaderd.</p>}
        </Panel>
        <Panel title="Postvak en kanalen" icon={Inbox} href="/office/communications" linkLabel="Postvak openen">
          <ul className="ov-channels">
            <li><span className={"ov-chip " + providerState("openai").key}>{providerState("openai").label}</span><strong>OpenAI · AI-medewerkers</strong></li>
            <li><span className={"ov-chip " + mailState.key}>{mailState.label}</span><strong>E-mail · {o.inbox.ownerEmail}</strong><small>{o.inbox.mailboxes.length} agency-mailbox(en) geregistreerd · {o.inbox.openCases} zaak/zaken open · {o.inbox.outbox.draft || 0} concept(en)</small></li>
            <li><span className={"ov-chip " + whatsappState.key}>{whatsappState.label}</span><strong><MessageCircle size={14} aria-hidden="true" /> WhatsApp · {o.inbox.whatsappNumber}</strong><small>{whatsappState.text}</small></li>
            <li><span className={"ov-chip " + providerState("google-ads").key}>{providerState("google-ads").label}</span><strong>Google Ads</strong><small>Alleen lezen; geen campagnes</small></li>
            <li><span className={"ov-chip " + providerState("meta-ads").key}>{providerState("meta-ads").label}</span><strong>Meta Ads</strong><small>{integration("meta-ads")?.status === "not_configured" ? "Geen account bevestigd" : "Alleen lezen; geen campagnes"}</small></li>
          </ul>
          {(o.inbox.outbox.uncertain || 0) > 0 && <p className="ov-note">{o.inbox.outbox.uncertain} verzending(en) met onzekere uitkomst: niet automatisch opnieuw verzonden.</p>}
        </Panel>
      </div>
    </div>

    <ManagersPanel data={data} busy={!!busy} post={onTeam || (() => undefined)} />

    <details className="ov-org-details"><summary>Uitgebreid organigram met de huidige opdracht per medewerker</summary><Organigram data={data} /></details>
  </div>;
}
