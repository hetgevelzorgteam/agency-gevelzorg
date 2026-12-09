"use client";
// All-in dashboard (29 november 2026). Alles komt uit opgeslagen gegevens: snapshot + /api/agency/dashboard.
// Valuta worden niet omgerekend: AI-kosten blijven in USD, advertenties, hosting en facturen in EUR.
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Activity, AlertTriangle, ArrowUpRight, Bot, Building2, Cpu, FileText, Inbox, Receipt, TrendingUp, Users, Wallet, Zap } from "lucide-react";
import type { Artifact, Snapshot } from "@/lib/types";
import type { DashboardData } from "@/lib/dashboard";
import { MONTHLY_AI_CAP_MICRO_USD, MONTHLY_AI_WARNING_MICRO_USD, HOURLY_AI_BRAKE_MICRO_USD } from "@/lib/ai-limits";
import "./command-dashboard.css";

const eur = (cents: number) => new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" }).format(cents / 100);
const usd = (micro: number) => new Intl.NumberFormat("nl-BE", { style: "currency", currency: "USD", minimumFractionDigits: 2 }).format(micro / 1e6);
const ago = (v: string | null) => { if (!v) return "nog niets"; const m = Math.round((Date.now() - new Date(v).getTime()) / 60000); return m < 1 ? "zojuist" : m < 60 ? m + " min geleden" : m < 1440 ? Math.round(m / 60) + " u geleden" : Math.round(m / 1440) + " d geleden"; };
const monthName = (m: string) => new Intl.DateTimeFormat("nl-BE", { month: "short" }).format(new Date(m + "-15T12:00:00Z"));
const phaseLabel: Record<string, string> = { planning: "plant", running: "voert uit", queued: "in wachtrij", review: "controleert", report: "rondt af" };

export function CommandDashboard({ data, onArtifact }: { data: Snapshot; onArtifact: (a: Artifact) => void }) {
  const [fin, setFin] = useState<DashboardData | null>(null), [error, setError] = useState("");
  const load = useCallback(async () => {
    try { const r = await fetch("/api/agency/dashboard", { cache: "no-store" }); const v = await r.json(); if (!r.ok) throw new Error(v.error || "Dashboard niet geladen."); setFin(v); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : "Dashboard niet geladen."); }
  }, []);
  useEffect(() => { void load(); const t = setInterval(() => { if (document.visibilityState === "visible") void load(); }, 60000); return () => clearInterval(t); }, [load]);

  const o = data.overview, people = new Map(data.employees.map(e => [e.id, e])), companyName = new Map(data.companies.map(c => [c.id, c.name]));
  const working = new Set(data.executions.map(x => x.agent_id));
  const busyAgents = o.agents.filter(a => a.current_task && ["queued", "planning", "running"].includes(a.current_task.status));
  const blockedAgents = o.agents.filter(a => a.blocked > 0);
  const roots = data.tasks.filter(t => !t.parent_id);
  const results7d = data.artifacts.filter(a => Date.now() - new Date(a.created_at).getTime() < 7 * 864e5).length;
  const hostingCents = o.office.infrastructureMonthlyCents;
  const adsCents = fin?.expenses.adsMonthCents || 0;
  const aiToday = o.costs.todayMicroUsd;
  const maxBar = Math.max(1, ...(fin?.months || []).map(m => Math.max(m.incomeCents, m.adsCents + hostingCents)));
  const maxAi = Math.max(1, ...(fin?.months || []).map(m => m.aiMicroUsd));
  const mailOn = o.inbox.mailboxes.filter(m => m.status === "connected").length;

  return <div className="cmd">
    <header className="cmd-hero">
      <div>
        <span className="cmd-live"><i />{data.settings.paused ? "Gepauzeerd" : working.size ? working.size + " medewerker(s) nu aan het werk" : "Niemand voert op dit moment een stap uit"}</span>
        <h1>Commandocentrum</h1>
        <p>Geld, mensen, werk en resultaten van de hele agency in één oogopslag.</p>
      </div>
      <div className="cmd-next"><small>Volgende ronde</small><strong>{o.nextRun.at ? new Date(o.nextRun.at).toLocaleString("nl-BE", { timeZone: "Europe/Brussels", weekday: "short", hour: "2-digit", minute: "2-digit" }) : "Niet gepland"}</strong><span>{o.nextRun.label}</span></div>
    </header>
    {o.mode === "recovery" && <p className="cmd-honest"><AlertTriangle size={15} />Lokale herstelkopie{o.lastSavedAt ? " (laatst bewaard " + new Date(o.lastSavedAt).toLocaleDateString("nl-BE") + ")" : ""}: dit zijn geen live productiecijfers.</p>}
    {error && <p className="cmd-honest"><AlertTriangle size={15} />{error}</p>}

    <section className="cmd-kpis">
      <Kpi icon={Receipt} label="Inkomsten deze maand" value={fin ? eur(fin.income.monthCents) : "…"} note={fin ? (fin.sources.invoices ? fin.income.invoices + " factuur(en) in totaal · " + eur(fin.income.totalCents) : "Nog geen facturen aangemaakt") : ""} tone="good" />
      <Kpi icon={Wallet} label="Uitgaven deze maand" value={fin ? eur(adsCents + hostingCents) : "…"} note={"Advertenties " + eur(adsCents) + " · hosting " + eur(hostingCents)} tone="warn" />
      <Kpi icon={Cpu} label="AI-kosten" value={usd(o.costs.monthMicroUsd)} note={"Vandaag " + usd(aiToday) + " · maandlimiet " + usd(MONTHLY_AI_CAP_MICRO_USD) + " · noodrem " + usd(HOURLY_AI_BRAKE_MICRO_USD) + "/uur" + (o.costs.monthMicroUsd >= MONTHLY_AI_CAP_MICRO_USD ? " bereikt: verhoog de limiet" : o.costs.monthMicroUsd >= MONTHLY_AI_WARNING_MICRO_USD ? " · let op, boven " + usd(MONTHLY_AI_WARNING_MICRO_USD) : "")} />
      <Kpi icon={Users} label="Aan het werk" value={String(working.size)} note={busyAgents.length + " met een lopende opdracht"} tone="live" />
      <Kpi icon={Activity} label="Lopende opdrachten" value={String(roots.filter(t => ["queued", "planning", "running"].includes(t.status)).length)} note={roots.filter(t => t.status === "completed").length + " afgerond in totaal"} />
      <Kpi icon={FileText} label="Resultaten (7 dagen)" value={String(results7d)} note={o.crm.qualified + " gekwalificeerde leads"} tone="good" />
      <Kpi icon={AlertTriangle} label="Blokkades" value={String(o.issues.length)} note={blockedAgents.length + " medewerker(s) geblokkeerd"} tone={o.issues.length ? "bad" : undefined} />
      <Kpi icon={Inbox} label="Postvak" value={o.inbox.openCases + " open"} note={mailOn + " van " + o.inbox.mailboxes.length + " mailboxen verbonden"} tone={mailOn ? undefined : "warn"} />
    </section>

    <div className="cmd-cols">
      <section className="cmd-card cmd-finance">
        <div className="cmd-card-head"><h2><TrendingUp size={16} />Financiën · 6 maanden</h2><Link href="/office/finances">Details <ArrowUpRight size={13} /></Link></div>
        {!fin ? <p className="muted">Laden…</p> : <>
          <div className="cmd-bars" role="img" aria-label="Inkomsten en uitgaven per maand">
            {fin.months.map(m => <div key={m.month} className="cmd-bar-col">
              <div className="cmd-bar-pair">
                <span className="in" style={{ height: (m.incomeCents / maxBar) * 100 + "%" }} title={"Inkomsten " + eur(m.incomeCents)} />
                <span className="out" style={{ height: ((m.adsCents + hostingCents) / maxBar) * 100 + "%" }} title={"Uitgaven " + eur(m.adsCents + hostingCents)} />
              </div>
              <span className="cmd-ai" style={{ opacity: .25 + (m.aiMicroUsd / maxAi) * .75 }} title={"AI " + usd(m.aiMicroUsd)}>{usd(m.aiMicroUsd)}</span>
              <small>{monthName(m.month)}</small>
            </div>)}
          </div>
          <div className="cmd-legend"><span><i className="in" />inkomsten (facturen)</span><span><i className="out" />advertenties + hosting</span><span><i className="ai" />AI in USD</span></div>
          {!fin.sources.invoices && <p className="cmd-small">Inkomsten tellen pas mee zodra de agency facturen maakt (PunchSite-bestellingen). Andere omzet staat in Billit en is hier niet gekoppeld.</p>}
        </>}
      </section>

      <section className="cmd-card">
        <div className="cmd-card-head"><h2><Bot size={16} />Wie doet wat</h2><Link href="/office/team">Team <ArrowUpRight size={13} /></Link></div>
        <div className="cmd-who">
          {busyAgents.slice(0, 9).map(a => { const p = people.get(a.id); if (!p) return null; return <Link key={a.id} href={"/office/task/" + a.current_task!.id} className="cmd-who-row">
            <span className={"cmd-dot-avatar" + (working.has(a.id) ? " live" : "")} style={{ "--c": p.color } as React.CSSProperties}>{p.initials}</span>
            <span><strong>{p.name}</strong><small>{companyName.get(p.company_id || "") || "Agency"} · {phaseLabel[a.current_task!.phase] || phaseLabel[a.current_task!.status] || a.current_task!.status}</small><em>{a.current_task!.title}</em></span>
          </Link>; })}
          {!busyAgents.length && <p className="muted cmd-small">Geen lopende opdrachten. Start de werkdag of geef een opdracht.</p>}
        </div>
      </section>
    </div>

    <section className="cmd-card">
      <div className="cmd-card-head"><h2><Building2 size={16} />Ondernemingen</h2><Link href="/office/companies">Alle <ArrowUpRight size={13} /></Link></div>
      <div className="cmd-companies">
        {(fin?.companies || data.companies.map(c => ({ id: c.id, name: c.name, active: 0, blocked: 0, done7d: 0, results7d: 0, aiMonthMicroUsd: 0, lastActivity: null }))).map(c => {
          const team = data.employees.filter(e => e.company_id === c.id && e.role !== "reserve"), live = team.filter(e => working.has(e.id)).length;
          return <Link key={c.id} href={"/office/company/" + c.id} className={"cmd-company" + (c.active || live ? " on" : "")}>
            <span className="cmd-company-top"><strong>{c.name}</strong><i title={c.active || live ? "Aan het werk" : "Stil"} /></span>
            <span className="cmd-company-stats"><b>{c.active}</b>lopend<b>{c.done7d}</b>klaar 7d<b>{c.results7d}</b>resultaten<b className={c.blocked ? "bad" : ""}>{c.blocked}</b>blokkades</span>
            <small>{team.length} actief in team · {live} nu bezig · AI {usd(c.aiMonthMicroUsd)} deze maand · {ago(c.lastActivity)}</small>
          </Link>;
        })}
      </div>
    </section>

    <div className="cmd-cols">
      <section className="cmd-card">
        <div className="cmd-card-head"><h2><Zap size={16} />Laatste resultaten</h2><Link href="/office/results">Archief <ArrowUpRight size={13} /></Link></div>
        <div className="cmd-list">{data.artifacts.slice(0, 7).map(a => <button key={a.id} onClick={() => onArtifact(a)}>
          <strong>{a.title}</strong><small>{people.get(a.agent_id)?.name || "Medewerker"} · {companyName.get(a.company_id)} · {ago(a.created_at)}</small></button>)}
          {!data.artifacts.length && <p className="muted cmd-small">Nog geen resultaten.</p>}</div>
      </section>
      <section className="cmd-card">
        <div className="cmd-card-head"><h2><AlertTriangle size={16} />Blokkades & eigenaarshandelingen</h2><Link href="/office/operations">Directiekamer <ArrowUpRight size={13} /></Link></div>
        <div className="cmd-list">{o.issues.slice(0, 7).map(i => <Link key={i.id} href={i.task_id ? "/office/task/" + i.task_id : "/office/operations"}>
          <strong>{i.body.length > 140 ? i.body.slice(0, 140) + "…" : i.body}</strong><small>{people.get(i.agent_id || "")?.name || "Agency"} · {ago(i.created_at)}</small></Link>)}
          {!o.issues.length && <p className="muted cmd-small">Geen open blokkades.</p>}</div>
      </section>
      {fin?.flow && <section className="cmd-card">
        <div className="cmd-card-head"><h2><Activity size={16} />Opdrachten: doorloop</h2><Link href="/office/operations">Directiekamer <ArrowUpRight size={13} /></Link></div>
        <p className="cmd-small"><b>{fin.flow.running}</b> bezig · <b>{fin.flow.open}</b> open · <b className={fin.flow.neverPicked ? "bad" : ""}>{fin.flow.neverPicked}</b> nooit opgepakt · <b className={fin.flow.stalled ? "bad" : ""}>{fin.flow.stalled}</b> stil (&gt;30 min) · <b className={fin.flow.blocked ? "bad" : ""}>{fin.flow.blocked}</b> gestopt · <b>{fin.flow.completed7d}</b> klaar in 7 d{fin.flow.medianHours7d !== null && <> (mediaan {fin.flow.medianHours7d} u)</>}{fin.flow.completedWithoutResult7d > 0 && <> · <b className="bad">{fin.flow.completedWithoutResult7d}</b> klaar zonder resultaat</>}</p>
        <div className="cmd-list">{fin.flow.blockers.slice(0, 7).map(b => <Link key={b.taskId} href={"/office/task/" + b.taskId}>
          <strong>{b.title} · {companyName.get(b.companyId) || b.companyId}</strong><small>{b.reason.length > 120 ? b.reason.slice(0, 120) + "…" : b.reason}</small><small><b>Wat nu:</b> {b.action} · {ago(b.since)}</small></Link>)}
          {!fin.flow.blockers.length && <p className="muted cmd-small">Geen gestopte opdrachten.</p>}</div>
      </section>}
    </div>
  </div>;
}

function Kpi({ icon: Icon, label, value, note, tone, bar }: { icon: typeof Wallet; label: string; value: string; note?: string; tone?: "good" | "warn" | "bad" | "live"; bar?: number }) {
  return <div className={"cmd-kpi " + (tone || "")}><span className="cmd-kpi-icon"><Icon size={16} /></span><small>{label}</small><strong>{value}</strong>{note && <em>{note}</em>}
    {bar !== undefined && <span className="cmd-kpi-bar"><span style={{ width: bar + "%" }} /></span>}</div>;
}
