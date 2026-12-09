"use client";
// PunchSite-studio (29 november 2026): het AI-team dat betaalde websitebestellingen bouwt. Toont wie wat doet, de
// echte stand van elke bestelling, de controles van de drie supervisors, wat blokkeert en wat de eigenaar moet doen.
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Circle, Download, ExternalLink, Rocket, ShieldCheck, UserRound, XCircle } from "lucide-react";
import "./punchsite-studio.css";

type Verdict = { by: string; name: string; approved: boolean; issues: string[]; summary: string };
type Mail = { purpose: string; status: string; error: string | null };
type Build = { reference: string; customer: string; package: string; sector: string | null; builder_id: string | null; status: string; checks: Verdict[]; revisions: number; blocker: string;
  live_url: string | null; review_note: string | null; coupon_code: string | null; created_at: string; updated_at: string; route: { businessName: string; missing: string[] } | null; site: { pages: { title: string }[] } | null; mails: Mail[]; tasks: string[] };
type Person = { id: string; name: string; title?: string };
type Data = { policy: { autoMail: boolean; reviewUrl: string }; blockers: string[]; builds: Build[];
  team: { dispatcher: Person | null; supervisors: Person[]; builders: { sector: string; label: string; id: string; name: string }[] } };
type Props = { busy: boolean; act: (fn: () => Promise<unknown>, success?: string) => Promise<void> };

const STEPS: [string, string][] = [["confirmed", "Betaald + factuur"], ["routed", "Toegewezen"], ["built", "Gebouwd"], ["checked", "3× gecontroleerd"], ["preview", "Testview klant"], ["approved", "Klant akkoord"], ["live", "Live"], ["coupon", "Online-mail + 10%-bon"]];
const ORDER = ["queued", "routed", "building", "checking", "revising", "owner_review", "preview_waiting", "preview_sent", "customer_approved", "live", "review_claimed", "coupon_sent"];
const LABEL: Record<string, string> = { queued: "In de wachtrij", routed: "Toegewezen", building: "Wordt gebouwd", checking: "In controle", revising: "Wordt herwerkt", owner_review: "Wacht op Brecht", preview_waiting: "Testview klaar, link wacht", preview_sent: "Testview bij klant", customer_approved: "Klant akkoord · live zetten", live: "Live", review_claimed: "Review gemeld", coupon_sent: "Online, bon en reviewvraag gemeld", stopped: "Gestopt" };
const MAIL: Record<string, string> = { order_confirmation: "Bevestiging", site_invoice: "Factuur", reply: "Vraag (concept)", site_preview: "Testview", site_live: "Live + review", review_coupon: "Kortingsbon" };
const MAILSTATE: Record<string, string> = { draft: "concept", approved: "in wachtrij", sending: "wordt verstuurd", sent: "verstuurd", uncertain: "onzeker", blocked: "geblokkeerd", cancelled: "gestopt" };

function reached(b: Build, step: string) {
  const i = ORDER.indexOf(b.status);
  const confirmed = b.mails.some(m => m.purpose === "site_invoice" && m.status === "sent");
  switch (step) {
    case "confirmed": return confirmed ? "done" : b.mails.some(m => m.purpose === "site_invoice") || b.status !== "stopped" ? "wait" : "todo";
    case "routed": return b.sector ? "done" : "todo";
    case "built": return b.site ? "done" : b.status === "building" ? "busy" : "todo";
    case "checked": return i >= ORDER.indexOf("preview_waiting") && b.status !== "owner_review" ? "done" : ["checking", "revising"].includes(b.status) ? "busy" : b.status === "owner_review" ? "fail" : "todo";
    case "preview": return i >= ORDER.indexOf("preview_sent") ? (b.mails.some(m => m.purpose === "site_preview" && m.status === "sent") ? "done" : "wait") : b.status === "preview_waiting" ? "wait" : "todo";
    case "approved": return i >= ORDER.indexOf("customer_approved") ? "done" : "todo";
    case "live": return i >= ORDER.indexOf("live") ? "done" : b.status === "customer_approved" ? "wait" : "todo";
    default: return b.status === "coupon_sent" ? "done" : b.status === "live" ? "wait" : "todo";
  }
}
const icon = (s: string) => s === "done" ? <CheckCircle2 size={16} /> : s === "fail" ? <XCircle size={16} /> : s === "todo" ? <Circle size={16} /> : <AlertTriangle size={16} />;

async function call(path: string, body?: unknown) {
  const r = await fetch("/api/agency/punchsite" + path, { method: body === undefined ? "GET" : "POST", headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body), cache: "no-store" });
  const v = await r.json(); if (!r.ok) throw new Error(v.error || "De actie is niet gelukt."); return v;
}

export function PunchSiteStudio({ busy, act }: Props) {
  const [data, setData] = useState<Data | null>(null), [error, setError] = useState("");
  const [live, setLive] = useState<Record<string, string>>({}), [review, setReview] = useState("");
  const refresh = useCallback(async () => { try { const d = await call(""); setData(d); setReview(r => r || d.policy.reviewUrl); setError(""); } catch (e) { setError(e instanceof Error ? e.message : "Verbinding verbroken."); } }, []);
  useEffect(() => { void refresh(); const t = setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, 20000); return () => clearInterval(t); }, [refresh]);
  const run = (path: string, body: unknown, msg: string) => act(async () => { await call(path, body); await refresh(); }, msg);
  if (!data) return <div className="ps-studio"><p className="ps-muted">{error || "Studio laden…"}</p></div>;
  const active = data.builds.filter(b => !["coupon_sent", "stopped"].includes(b.status)).length;
  return <div className="ps-studio">
    <header className="ps-head"><div><span className="ps-eyebrow">DE LILLE VENTURES · PUNCHSITE</span><h1>PunchSite-studio</h1>
      <p>Elke betaalde bestelling: bevestiging en factuur naar de klant, Jules verdeelt per sector, de sectorbouwer bouwt, drie supervisors keuren, de klant krijgt een testview, na akkoord gaat de site live en volgt de reviewvraag met 10% korting.</p></div>
      <div className="ps-kpis"><div><strong>{data.builds.length}</strong><span>bestellingen</span></div><div><strong>{active}</strong><span>lopend</span></div><div><strong>{data.builds.filter(b => ORDER.indexOf(b.status) >= ORDER.indexOf("live")).length}</strong><span>live</span></div></div></header>

    <section className="ps-team" aria-label="Wie doet wat">
      <div className="ps-col"><h2><UserRound size={16} />Algemene AI</h2><div className="ps-person lead"><b>{data.team.dispatcher?.name || "Jules Goossens"}</b><span>Neemt elke bestelling door en kiest de bouwer</span></div></div>
      <div className="ps-col wide"><h2><Rocket size={16} />Sectorbouwers</h2><div className="ps-grid">{data.team.builders.map(b => {
        const busyNow = data.builds.filter(x => x.builder_id === b.id && ["building", "checking", "revising"].includes(x.status)).length;
        return <div key={b.id} className={"ps-person" + (busyNow ? " busy" : "")}><b>{b.name}</b><span>{b.label}</span>{busyNow > 0 && <em>bouwt nu {busyNow}</em>}</div>; })}</div></div>
      <div className="ps-col"><h2><ShieldCheck size={16} />Supervisors</h2>{data.team.supervisors.map(s => <div key={s.id} className="ps-person"><b>{s.name}</b><span>{s.id === "ventures-online-manager" ? "Klantwens en inhoud" : "Feiten en sectorregels"}</span></div>)}<div className="ps-person"><b>Technische controle</b><span>Automatisch, geen AI-kosten</span></div></div>
    </section>

    <section className="ps-blockers"><h2><AlertTriangle size={16} />Wat de lijn nog tegenhoudt</h2><ul>{data.blockers.map(b => <li key={b}>{b}</li>)}</ul>
      <div className="ps-policy"><label><input type="checkbox" checked={data.policy.autoMail} disabled={busy} onChange={e => void run("/policy", { autoMail: e.target.checked }, e.target.checked ? "Automatische klantmails aan." : "Automatische klantmails uit; ze wachten als concept.")} /> Klantmails automatisch versturen (bevestiging, testview, live, kortingsbon)</label>
        <form onSubmit={e => { e.preventDefault(); void run("/policy", { reviewUrl: review }, "Google-reviewlink opgeslagen."); }}><input value={review} onChange={e => setReview(e.target.value)} placeholder="Google-reviewlink van PunchSite (https://g.page/…)" /><button className="button" disabled={busy || !review}>Opslaan</button></form></div></section>

    <section className="ps-orders"><h2>Bestellingen</h2>
      {!data.builds.length && <p className="ps-muted">Nog geen betaalde bestelling binnengekomen. Een bestelling verschijnt hier zodra de bestelmail van punchsite.be in bestellingen@punchsite.be binnenkomt.</p>}
      {data.builds.map(b => <article key={b.reference} className="ps-order">
        <div className="ps-order-head"><div><b>{b.route?.businessName || b.customer}</b><span>{b.reference} · {b.package} · {b.customer}</span></div><span className={"ps-badge s-" + b.status}>{LABEL[b.status] || b.status}</span></div>
        <ol className="ps-steps">{STEPS.map(([key, label]) => { const s = reached(b, key); return <li key={key} className={"st-" + s}>{icon(s)}<span>{label}</span></li>; })}</ol>
        <div className="ps-detail">
          <div><h3>Wie</h3><p>{b.sector ? data.team.builders.find(x => x.sector === b.sector)?.name + " (" + data.team.builders.find(x => x.sector === b.sector)?.label + ")" : "Nog niet toegewezen"}{b.site ? " · " + b.site.pages.length + " pagina's" : ""}{b.revisions ? " · " + b.revisions + " herwerking" : ""}</p>
            {b.route?.missing.length ? <p className="ps-muted">Ontbreekt bij de klant: {b.route.missing.join("; ")}</p> : null}</div>
          <div><h3>Controle</h3>{b.checks.length ? <ul className="ps-checks">{b.checks.map(c => <li key={c.by} className={c.approved ? "ok" : "no"}>{c.approved ? <CheckCircle2 size={14} /> : <XCircle size={14} />}<b>{c.name}</b> {c.summary}{!c.approved && c.issues.length > 0 && <small>{c.issues.slice(0, 3).join(" · ")}</small>}</li>)}</ul> : <p className="ps-muted">Nog geen controle.</p>}</div>
          <div><h3>Mails</h3>{b.mails.length ? <ul className="ps-mails">{b.mails.map((m, i) => <li key={i}>{MAIL[m.purpose] || m.purpose}: <b>{MAILSTATE[m.status] || m.status}</b></li>)}</ul> : <p className="ps-muted">Nog geen.</p>}</div>
        </div>
        {b.tasks.length > 0 && <ul className="ps-tasks">{b.tasks.map(t => <li key={t}>{t}</li>)}</ul>}
        {b.blocker && <p className="ps-block"><AlertTriangle size={14} />{b.blocker}</p>}
        {b.review_note && <p className="ps-muted">Opmerking klant: {b.review_note}</p>}
        <div className="ps-actions">
          {b.site && <a className="button" href={"/api/agency/punchsite/" + b.reference + "/preview"} target="_blank" rel="noreferrer"><ExternalLink size={15} />Bekijk site</a>}
          {b.site && <a className="button" href={"/api/agency/punchsite/" + b.reference + "/zip"}><Download size={15} />Download bestanden</a>}
          {b.status === "customer_approved" && <form onSubmit={e => { e.preventDefault(); void run("/live", { reference: b.reference, url: live[b.reference] || "" }, "Website als live gemarkeerd."); }}><input value={live[b.reference] || ""} onChange={e => setLive({ ...live, [b.reference]: e.target.value })} placeholder="https://domein-van-de-klant.be" /><button className="button primary" disabled={busy}>Staat live</button></form>}
          {b.coupon_code && <span className="ps-muted">Kortingscode {b.coupon_code}</span>}
        </div>
      </article>)}
    </section>
  </div>;
}
