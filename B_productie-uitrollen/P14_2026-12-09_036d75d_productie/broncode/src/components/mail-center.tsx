"use client";
// Ingebouwde mailbox (29 november 2026): onderneming → afdeling → adres → mappen. Leest dezelfde opgeslagen
// berichten als het Postvak en gebruikt dezelfde acties (goedkeuren, stoppen, overdragen). Niets wordt hier verstuurd
// zonder de bestaande controle; een niet verbonden adres staat duidelijk op "Koppeling nodig".
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Archive, CheckCircle2, ChevronDown, FileEdit, Inbox, Mail, MessageCircle, RefreshCw, Send, ShieldCheck, Ban, Clock, Search, Settings2 } from "lucide-react";
import type { Snapshot } from "@/lib/types";
import { CommunicationsView } from "./communications";
import "./mail-center.css";

type Box = { id: string; company_id: string; agent_id: string | null; email: string; department_id: string; display_name: string; provider: string; status: string; last_checked_at: string | null; last_error: string | null };
type Case = { id: string; company_id: string; mailbox_id: string | null; channel: "email" | "whatsapp"; sender: string; subject: string; body: string; received_at: string; classification: string; classification_reason: string; human_owned: boolean; department_id: string };
type Out = { id: string; company_id: string; case_id: string | null; mailbox_id: string | null; recipient: string; subject: string; body: string; purpose: string; status: string; sent_at: string | null; created_at: string; last_error: string | null };
type Data = { mailboxes: Box[]; cases: Case[]; outbox: Out[] };
type Props = { office: Snapshot; busy: boolean; act: (fn: () => Promise<unknown>, success?: string) => Promise<void> };
type Folder = "inbox" | "sent" | "drafts" | "queue" | "spam" | "stopped";
type Item = { kind: "in"; row: Case } | { kind: "out"; row: Out };

const WHATSAPP = "whatsapp";
const SPAM = ["automatic"];
const folders: [Folder, string, typeof Inbox][] = [["inbox", "Ontvangen", Inbox], ["sent", "Verzonden", Send], ["drafts", "Concepten", FileEdit], ["queue", "Wachtrij", Clock], ["spam", "Spam & automatisch", Archive], ["stopped", "Gestopt", Ban]];
const outFolder: Record<string, Folder> = { draft: "drafts", approved: "queue", sending: "queue", sent: "sent", uncertain: "sent", blocked: "stopped", cancelled: "stopped" };
const outLabel: Record<string, string> = { draft: "Concept · wacht op uw controle", approved: "Goedgekeurd · wacht op verzending", sending: "Verzending gestart", sent: "Door provider geaccepteerd", uncertain: "Uitkomst onzeker", blocked: "Geblokkeerd", cancelled: "Gestopt" };
const inLabel: Record<string, string> = { pending: "Wacht op beoordeling", interested: "Concrete interesse", question: "Vraag", not_interested: "Geen interesse", opt_out: "Afmelding", automatic: "Automatisch", private_lead: "Particuliere lead", route_needed: "Doelgroep kiezen", other: "Handmatig", owner_review: "Antwoord voor Brecht", sourcing: "Inkoop", sourcing_draft: "Inkoopconcept", website_order: "Websitebestelling", order_draft: "Opbouwdossier", outreach: "Introductie" };
const when = (v: string | null) => v ? new Date(v).toLocaleString("nl-BE", { timeZone: "Europe/Brussels", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
const connectedLabel = (b: Box) => b.status === "connected" ? "Verbonden" : "Koppeling nodig";

async function api(path: string, body?: unknown) {
  const r = await fetch("/api/agency/communications" + path, { method: body === undefined ? "GET" : "POST", headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body), cache: "no-store" });
  const v = await r.json(); if (!r.ok) throw new Error(v.error || "De actie is niet gelukt."); return v;
}

export function MailCenter({ office, busy, act }: Props) {
  const [mode, setMode] = useState<"mail" | "rules">("mail");
  const [data, setData] = useState<Data | null>(null), [error, setError] = useState("");
  const [box, setBox] = useState<string | null>(null), [folder, setFolder] = useState<Folder>("inbox"), [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState(""), [closed, setClosed] = useState<Set<string>>(new Set());
  const refresh = useCallback(async () => { try { setData(await api("")); setError(""); } catch (e) { setError(e instanceof Error ? e.message : "Verbinding verbroken."); } }, []);
  useEffect(() => { void refresh(); const t = setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, 30000); return () => clearInterval(t); }, [refresh]);
  const change = (path: string, body: unknown, msg: string) => act(async () => { await api(path, body); await refresh(); }, msg);

  // Adressenboom: onderneming → afdeling → adressen. WhatsApp hangt als eigen "adres" onder GevelZorg.
  const tree = useMemo(() => {
    if (!data) return [];
    const boxes = [...data.mailboxes];
    if (data.cases.some(c => c.channel === "whatsapp")) boxes.push({ id: WHATSAPP, company_id: "gevelzorg", agent_id: null, email: "WhatsApp 0470 98 70 76", department_id: "", display_name: "WhatsApp", provider: "meta", status: "connected", last_checked_at: null, last_error: null });
    return office.companies.map(c => {
      const own = boxes.filter(b => b.company_id === c.id);
      const depIds = [...new Set(own.map(b => b.department_id || ""))];
      const deps = depIds.map(id => ({ id, name: office.departments.find(d => d.id === id)?.name || "Algemeen", boxes: own.filter(b => (b.department_id || "") === id) }))
        .sort((a, b) => a.name === "Algemeen" ? -1 : b.name === "Algemeen" ? 1 : a.name.localeCompare(b.name));
      return { company: c, deps, total: own.length };
    }).filter(c => c.total);
  }, [data, office.companies, office.departments]);

  const inboxOf = useCallback((id: string) => data?.cases.filter(c => (id === WHATSAPP ? c.channel === "whatsapp" : c.mailbox_id === id)) || [], [data]);
  const outOf = useCallback((id: string) => data?.outbox.filter(o => o.mailbox_id === id) || [], [data]);
  const current = data?.mailboxes.find(b => b.id === box) || (box === WHATSAPP ? tree.flatMap(t => t.deps.flatMap(d => d.boxes)).find(b => b.id === WHATSAPP) : undefined);
  useEffect(() => { if (data && !box && tree[0]?.deps[0]?.boxes[0]) setBox(tree[0].deps[0].boxes[0].id); }, [data, box, tree]);

  const items: Item[] = useMemo(() => {
    if (!box) return [];
    const ins = inboxOf(box), outs = outOf(box), term = q.trim().toLowerCase();
    const list: Item[] = folder === "inbox" ? ins.filter(c => !SPAM.includes(c.classification)).map(row => ({ kind: "in", row }))
      : folder === "spam" ? ins.filter(c => SPAM.includes(c.classification)).map(row => ({ kind: "in", row }))
      : outs.filter(o => outFolder[o.status] === folder).map(row => ({ kind: "out", row }));
    return term ? list.filter(i => (i.kind === "in" ? i.row.sender + " " + i.row.subject : i.row.recipient + " " + i.row.subject).toLowerCase().includes(term)) : list;
  }, [box, folder, q, inboxOf, outOf]);
  const count = (f: Folder) => !box ? 0 : f === "inbox" ? inboxOf(box).filter(c => !SPAM.includes(c.classification)).length : f === "spam" ? inboxOf(box).filter(c => SPAM.includes(c.classification)).length : outOf(box).filter(o => outFolder[o.status] === f).length;
  const selected = items.find(i => i.row.id === open);
  const agent = (id: string | null) => office.employees.find(e => e.id === id);

  if (mode === "rules") return <><MailTabs mode={mode} setMode={setMode} /><CommunicationsView busy={busy} act={act} /></>;
  return <div className="mail-center">
    <MailTabs mode={mode} setMode={setMode} />
    <div className="page-heading"><div><span className="eyebrow">INTERN POSTVAK</span><h1>Mailbox</h1><p>Kies een afdeling en een adres. Ontvangen, verzonden, concepten en spam per adres, met wie het beheert.</p></div>
      <button className="button secondary" onClick={() => void refresh()}><RefreshCw size={16} />Vernieuwen</button></div>
    {error && <p className="alert-banner" role="alert">{error}</p>}
    {!data ? <section className="panel"><p>Opgeslagen berichten laden…</p></section> :
      <div className="mail-grid">
        <aside className="mail-tree panel" aria-label="Afdelingen en adressen">
          <div className="mail-tree-summary"><span><strong>{data.mailboxes.length}</strong>adressen</span><span><strong>{data.mailboxes.filter(b => b.status === "connected").length}</strong>verbonden</span></div>
          {tree.map(({ company, deps }) => <div key={company.id} className="mail-company">
            <button className="mail-company-head" onClick={() => setClosed(s => { const n = new Set(s); if (n.has(company.id)) n.delete(company.id); else n.add(company.id); return n; })}>
              <ChevronDown size={14} className={closed.has(company.id) ? "rot" : ""} />{company.name}</button>
            {!closed.has(company.id) && deps.map(d => <div key={d.id} className="mail-dep"><span className="mail-dep-name">{d.name}</span>
              {d.boxes.map(b => <button key={b.id} className={"mail-address" + (box === b.id ? " selected" : "")} onClick={() => { setBox(b.id); setOpen(null); setFolder("inbox"); }}>
                {b.id === WHATSAPP ? <MessageCircle size={14} /> : <Mail size={14} />}
                <span><strong>{b.email}</strong><small>{agent(b.agent_id)?.name || b.display_name}</small></span>
                <i className={b.status === "connected" ? "on" : "off"} title={connectedLabel(b)} />
                {inboxOf(b.id).length > 0 && <em>{inboxOf(b.id).length}</em>}
              </button>)}</div>)}
          </div>)}
        </aside>
        <section className="mail-list panel">
          {current && <div className="mail-box-head">
            <div><strong>{current.email}</strong><small>{agent(current.agent_id) ? "Beheerd door " + agent(current.agent_id)!.name : current.display_name} · {connectedLabel(current)}{current.last_checked_at ? " · gecontroleerd " + when(current.last_checked_at) : ""}</small></div>
            {current.status !== "connected" && <button className="button small secondary" onClick={() => setMode("rules")}><Settings2 size={13} />Verbinden</button>}
          </div>}
          {current?.last_error && <p className="mail-warn"><AlertTriangle size={14} />{current.last_error}</p>}
          <nav className="mail-folders" aria-label="Mappen">{folders.map(([id, label, Icon]) => <button key={id} className={folder === id ? "selected" : ""} onClick={() => { setFolder(id); setOpen(null); }}><Icon size={14} />{label}<span>{count(id)}</span></button>)}</nav>
          <label className="mail-search"><Search size={14} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Zoek afzender, ontvanger of onderwerp" type="search" /></label>
          <div className="mail-rows">
            {items.map(i => <button key={i.row.id} className={"mail-row" + (open === i.row.id ? " selected" : "")} onClick={() => setOpen(i.row.id)}>
              <span className="mail-row-top"><strong>{i.kind === "in" ? i.row.sender : "Aan: " + i.row.recipient}</strong><time>{when(i.kind === "in" ? i.row.received_at : i.row.sent_at || i.row.created_at)}</time></span>
              <span className="mail-row-subject">{i.row.subject || "(geen onderwerp)"}</span>
              <span className="mail-row-tag">{i.kind === "in" ? inLabel[i.row.classification] || i.row.classification : outLabel[i.row.status] || i.row.status}</span>
            </button>)}
            {!items.length && <p className="mail-empty">{current?.status === "connected" || box === WHATSAPP ? "Deze map is leeg." : "Leeg. Dit adres is nog niet verbonden, dus er komt nog geen echte post binnen."}</p>}
          </div>
        </section>
        <article className="mail-read panel">
          {!selected ? <div className="mail-read-empty"><Mail size={28} /><p>Kies een bericht om het te lezen.</p></div> : selected.kind === "in" ? <>
            <h2>{selected.row.subject || "(geen onderwerp)"}</h2>
            <p className="mail-meta">Van <strong>{selected.row.sender}</strong> · {when(selected.row.received_at)} · {selected.row.channel === "email" ? "e-mail" : "WhatsApp"}</p>
            <span className="mail-chip">{inLabel[selected.row.classification] || selected.row.classification}</span>
            <pre>{selected.row.body}</pre>
            {selected.row.classification_reason && <p className="mail-note">Beoordeling: {selected.row.classification_reason}</p>}
            {selected.row.human_owned && <p className="mail-note"><ShieldCheck size={14} />Een mens volgt dit op; geen automatische opvolging.</p>}
            {["interested", "owner_review"].includes(selected.row.classification) && !selected.row.human_owned &&
              <button className="button primary" disabled={busy} onClick={() => void change("/handoff", { id: selected.row.id }, "Overdracht klaargezet in de wachtrij.")}>Doorsturen naar Brecht klaarzetten</button>}
          </> : <>
            <h2>{selected.row.subject || "(geen onderwerp)"}</h2>
            <p className="mail-meta">Van <strong>{current?.email}</strong> aan <strong>{selected.row.recipient}</strong>{selected.row.sent_at ? " · " + when(selected.row.sent_at) : ""}</p>
            <span className="mail-chip">{outLabel[selected.row.status] || selected.row.status}</span>
            <pre>{selected.row.body}</pre>
            {selected.row.last_error && <p className="mail-warn"><AlertTriangle size={14} />{selected.row.last_error}</p>}
            <div className="mail-actions">
              {selected.row.status === "draft" && <button className="button primary" disabled={busy} onClick={() => void change("/approve", { id: selected.row.id }, "Ontvanger en tekst goedgekeurd.")}><CheckCircle2 size={15} />Goedkeuren</button>}
              {["draft", "approved", "blocked"].includes(selected.row.status) && <button className="button secondary" disabled={busy} onClick={() => void change("/cancel", { id: selected.row.id }, "Bericht gestopt.")}><Ban size={15} />Stoppen</button>}
            </div>
            <p className="mail-note">Geaccepteerd door de provider bewijst geen aflevering. Bij een onzekere uitkomst probeert de agency niet opnieuw.</p>
          </>}
        </article>
      </div>}
  </div>;
}

function MailTabs({ mode, setMode }: { mode: "mail" | "rules"; setMode: (m: "mail" | "rules") => void }) {
  return <nav className="tabs lower-tabs mail-mode" aria-label="Postvak">
    <button className={mode === "mail" ? "selected" : ""} onClick={() => setMode("mail")}><Inbox size={14} /> Mailbox</button>
    <button className={mode === "rules" ? "selected" : ""} onClick={() => setMode("rules")}><Settings2 size={14} /> Verbindingen & regels</button>
  </nav>;
}
