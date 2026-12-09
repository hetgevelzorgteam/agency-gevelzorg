"use client";
// Werkplek per onderneming (eigenaar 30 nov 2026): praten met de bedrijfsleider, het team live zien werken,
// alles wat op de eigenaar wacht op één plek, de verkooptrechter, en met één knop iedereen aan het werk zetten.
// Alle cijfers komen uit /api/agency/workplace/<id>; niets wordt geschat.
import { useCallback, useState } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import { AlertCircle, ArrowUpRight, Bot, CheckCircle2, Clock, LoaderCircle, MessageSquare, Play, Send, Sparkles, Target, Users, Zap } from "lucide-react";
import type { Company, Snapshot } from "@/lib/types";
import type { CompanyWorkspace } from "@/lib/company-workspace";
import { usePolling } from "./use-polling";
import "./company-workplace.css";

type Message = { id: string; role: string; body: string; task_id: string | null; created_at: string };
const stateLabel: Record<string, string> = { working: "Werkt nu", queued: "In de wachtrij", blocked: "Zit vast", idle: "Geen open werk", paused: "Gepauzeerd" };
const usd = (micro: number) => new Intl.NumberFormat("nl-BE", { style: "currency", currency: "USD", minimumFractionDigits: 2 }).format(micro / 1e6);
const when = (v: string | null) => { if (!v) return "nog nooit"; const m = Math.round((Date.now() - new Date(v).getTime()) / 60000); return m < 1 ? "zojuist" : m < 60 ? m + " min geleden" : m < 1440 ? Math.round(m / 60) + " u geleden" : Math.round(m / 1440) + " d geleden"; };
const QUICK = ["Wat is de stand vandaag en wat heb je van mij nodig?", "Duw deze week harder op nieuwe B2B-leads en eerste contacten.", "Welke drie acties leveren deze week het meeste omzet op?"];

async function call(path: string, body?: unknown) {
  const r = await fetch("/api/agency/" + path, { method: body === undefined ? "GET" : "POST", headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body), cache: "no-store" });
  const v = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(v.error || "De actie is niet gelukt."), { code: v.code });
  return v;
}

export function CompanyWorkplace({ company, data, busy, act }: { company: Company; data: Snapshot; busy: boolean; act: (fn: () => Promise<unknown>, success?: string) => Promise<void> }) {
  const [ws, setWs] = useState<CompanyWorkspace | null>(null), [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState(""), [focus, setFocus] = useState(""), [error, setError] = useState("");
  const chief = data.employees.find(e => e.id === ws?.chiefId) || data.employees.find(e => e.company_id === company.id && e.role === "company_director") || data.employees.find(e => e.company_id === company.id && e.role === "manager");
  const load = useCallback(async () => {
    try {
      const next: CompanyWorkspace = await call("workplace/" + company.id); setWs(next); setError("");
      const chiefId = next.chiefId || chief?.id;
      if (chiefId) setMessages(await call("messages?agentId=" + chiefId + "&companyId=" + company.id));
    } catch (e) { setError(e instanceof Error ? e.message : "Werkplek niet geladen."); throw e; }
  }, [company.id, chief?.id]);
  usePolling(load, 15000, [load]);

  const send = (body: string) => {
    if (!chief || !body.trim()) return;
    void act(async () => { await call("messages", { agentId: chief.id, companyId: company.id, text: body.trim(), requestId: crypto.randomUUID() }); setText(""); await load().catch(() => undefined); }, "Bericht bewaard. " + chief.name.split(" ")[0] + " antwoordt zo.");
  };
  const kickoff = () => void act(async () => { const r = await call("workplace/" + company.id + "/kickoff", { focus }); setFocus(""); await load().catch(() => undefined); return r; }, "Het team is aan het werk gezet.");

  const f = ws?.funnel;
  const working = ws?.board.filter(b => b.state === "working").length || 0, blocked = ws?.board.filter(b => b.state === "blocked").length || 0;
  return <section className="wp" aria-label={"Werkplek " + company.name}>
    <header className="wp-head">
      <div><span className="eyebrow">WERKPLEK</span><h2>{company.name} aan het werk</h2>
        <p>{ws ? <>{working} werkt nu · {ws.board.filter(b => b.state === "queued").length} in de wachtrij · {blocked} zit vast · laatste managerronde {when(ws.lastRound.at)} · AI vandaag {usd(ws.ai.todayMicroUsd)}</> : "Werkplek laden…"}</p></div>
      <form className="wp-kickoff" onSubmit={e => { e.preventDefault(); kickoff(); }}>
        <label className="sr-only" htmlFor={"focus-" + company.id}>Focus voor deze ronde</label>
        <input id={"focus-" + company.id} value={focus} onChange={e => setFocus(e.target.value)} maxLength={1500} placeholder="Focus voor iedereen (optioneel), bv. syndici in Gent" />
        <button className="button primary" disabled={busy || !ws?.managers.length}><Zap size={16} />Zet iedereen aan het werk</button>
      </form>
    </header>
    {error && <p className="wp-error" role="alert"><AlertCircle size={15} />{error}</p>}

    <div className="wp-funnel" aria-label="Verkooptrechter">
      {([["Gevonden", f?.found, "in het CRM"], ["Gekwalificeerd", f?.qualified, "passend"], ["Benaderd", f?.contacted, (f?.contactedThisWeek || 0) + " deze week"], ["Antwoord", f?.replied, "reacties"], ["Afspraak", f?.meeting, "gesprekken"], ["Gewonnen", f?.won, "klanten"]] as [string, number | undefined, string][]).map(([label, value, note], i) =>
        <div key={label} className={"wp-step s" + i}><small>{label}</small><strong>{value ?? "…"}</strong><em>{note}</em></div>)}
      <div className="wp-step new"><small>Nieuw</small><strong>{f?.newThisWeek ?? "…"}</strong><em>leads deze week</em></div>
    </div>

    <div className="wp-grid">
      <article className="wp-card wp-chat">
        <div className="wp-card-head"><h3><MessageSquare size={16} />Gesprek met {chief?.name || "de bedrijfsleider"}</h3>{chief && <Link href={"/office/employee/" + chief.id}>Profiel <ArrowUpRight size={13} /></Link>}</div>
        <p className="wp-hint">Zeg wat er moet gebeuren. {chief?.name.split(" ")[0] || "De bedrijfsleider"} verdeelt het over het team, zet doelen vast, start iedereen of zet een ontwikkelvraag klaar. Budgetten en verzendregels veranderen nooit via een gesprek.</p>
        <div className="wp-messages">{messages.length ? messages.slice(-30).map(m => {
          const linked = data.tasks.find(t => t.id === m.task_id);
          return <div key={m.id} className={"wp-msg " + m.role}><span>{m.role === "user" ? data.user.name : m.role === "system" ? "Bevestiging" : chief?.name}</span><ReactMarkdown>{m.body}</ReactMarkdown>{linked && m.role === "assistant" && <Link className="wp-link" href={"/office/task/" + linked.id}><Clock size={12} />Opdracht volgen <ArrowUpRight size={12} /></Link>}</div>;
        }) : <p className="wp-empty">Nog geen gesprek. Begin met een van de vragen hieronder of typ zelf.</p>}</div>
        <div className="wp-quick">{QUICK.map(q => <button key={q} type="button" className="wp-chip" disabled={busy || !chief} onClick={() => send(q)}><Sparkles size={12} />{q}</button>)}</div>
        <form className="wp-compose" onSubmit={e => { e.preventDefault(); send(text); }}>
          <label className="sr-only" htmlFor={"wp-msg-" + company.id}>Uw bericht</label>
          <textarea id={"wp-msg-" + company.id} value={text} onChange={e => setText(e.target.value)} rows={2} maxLength={12000} placeholder={"Wat moet " + company.name + " bereiken?"} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(text); } }} />
          <button className="button primary" disabled={busy || !text.trim() || !chief} aria-label="Versturen">{busy ? <LoaderCircle className="spin" size={17} /> : <Send size={17} />}</button>
        </form>
      </article>

      <div className="wp-side">
        <article className="wp-card">
          <div className="wp-card-head"><h3><Target size={16} />Wacht op u</h3><span className="wp-count">{ws?.waiting.length ?? 0}</span></div>
          {ws?.waiting.length ? <ul className="wp-wait">{ws.waiting.slice(0, 8).map(w => <li key={w.kind + w.id}><Link href={w.url}><span className={"wp-kind " + w.kind}>{w.kind === "approval" ? "Goedkeuring" : w.kind === "mail" ? "Mail" : "Opdracht"}</span><strong>{w.title}</strong><em>{w.detail}</em></Link></li>)}</ul>
            : <p className="wp-empty"><CheckCircle2 size={14} />Niets wacht op u.</p>}
        </article>
        <article className="wp-card">
          <div className="wp-card-head"><h3><Bot size={16} />Teamoverleg</h3></div>
          {ws?.teamNotes.length ? <ul className="wp-notes">{ws.teamNotes.slice(0, 5).map((n, i) => <li key={i}><strong>{n.from}</strong><span>{n.message}</span><em>{when(n.at)}</em></li>)}</ul> : <p className="wp-empty">Nog geen overdrachtsberichten. Die verschijnen na de eerste ronde.</p>}
        </article>
      </div>
    </div>

    <article className="wp-card">
      <div className="wp-card-head"><h3><Users size={16} />Wie doet wat</h3><span className="wp-legend"><i className="working" />werkt nu <i className="queued" />wachtrij <i className="blocked" />zit vast <i className="idle" />geen open werk</span></div>
      <div className="wp-board">{(ws?.board || []).map(p => <div key={p.id} className={"wp-person " + p.state}>
        <span className="wp-avatar" style={{ background: p.color }}>{p.initials}</span>
        <div className="wp-person-main"><Link href={"/office/employee/" + p.id}><strong>{p.name}</strong></Link><small>{p.title}</small>
          {p.current ? <Link className="wp-task" href={"/office/task/" + p.current.id}>{p.current.title}</Link> : <span className="wp-task none">{p.lastResult ? "Laatste resultaat: " + p.lastResult.title : "Nog geen resultaat"}</span>}
          {p.blockedReason && <em className="wp-block">{p.blockedReason.slice(0, 180)}</em>}</div>
        <span className={"wp-state " + p.state}>{p.state === "working" ? <LoaderCircle className="spin" size={12} /> : p.state === "blocked" ? <AlertCircle size={12} /> : p.state === "queued" ? <Clock size={12} /> : <Play size={12} />}{stateLabel[p.state]}{p.doneToday ? " · " + p.doneToday + " klaar" : ""}</span>
      </div>)}</div>
    </article>
  </section>;
}
