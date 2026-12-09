"use client";
// Werving PunchSite (eigenaar 30 november 2026): wat er echt verstuurd is, antwoorden, afmeldingen, voorbeelden en
// bestellingen, plus de droge proef van de volgende werkdag. Alleen lezen: deze kaart verstuurt niets.
import { useEffect, useState } from "react";
import { Target } from "lucide-react";

type Mail = { leadId: string; name: string; to: string; country: "BE" | "NL"; legal: string; subject: string; body: string };
type Data = {
  stats: { perDay: { day: string; sent: number }[]; sent?: number; first?: number; follow_up?: number; waiting?: number; replies?: number; opt_outs?: number;
    samples?: number; samples_made?: number; prospects?: number; mailable?: number; blocked_legal?: number; orders: { total: number; from_outreach: number } };
  dryRun: { day: string; window: string; policyOn: boolean; rampStart: string; limit: number; sender: { email: string; status: string } | null;
    mails: Mail[]; held: { name: string; to: string; reason: string }[]; followUps: string[] };
};

export function PunchsiteOutreachPanel() {
  const [data, setData] = useState<Data | null>(null), [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    fetch("/api/agency/werving/punchsite", { cache: "no-store" }).then(async r => { if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "Niet geladen."); return r.json(); })
      .then(d => { if (live) setData(d); }).catch(e => { if (live) setError(e instanceof Error ? e.message : "Niet geladen."); });
    return () => { live = false; };
  }, []);
  if (error) return <section className="panel"><p className="alert-banner" role="note">Werving PunchSite: {error}</p></section>;
  if (!data) return <section className="panel"><p className="field-help">Werving PunchSite laden...</p></section>;
  const s = data.stats, d = data.dryRun;
  const figures: [string, number][] = [["Verstuurd", s.sent || 0], ["Antwoorden", s.replies || 0], ["Afmeldingen", s.opt_outs || 0], ["Voorbeelden gemaakt", s.samples_made || 0], ["Bestellingen uit werving", s.orders.from_outreach]];
  return <section className="panel communications-policy" aria-labelledby="punchsite-werving">
    <h2 id="punchsite-werving"><Target size={18} aria-hidden="true" /> Werving PunchSite (B2B, België en Nederland)</h2>
    <div className="metric-row">{figures.map(([label, value]) => <div className="metric" key={label}><strong>{value}</strong><span>{label}</span></div>)}</div>
    <p className="field-help">{s.prospects || 0} zaken in het CRM · {s.mailable || 0} juridisch vrijgegeven · {s.blocked_legal || 0} tegengehouden door de juridische filter · {s.samples || 0} voorbeeld(en) gevraagd · {s.waiting || 0} klaar om te vertrekken · {s.orders.total} bestelling(en) in de studio in totaal.</p>
    <h3>Verstuurd per dag</h3>
    {s.perDay.length ? <ul className="field-help">{s.perDay.map(p => <li key={p.day}>{p.day}: {p.sent}</li>)}</ul> : <p className="field-help">Nog niets verstuurd.</p>}
    <h3>Droge proef voor {d.day}</h3>
    <p className="field-help">Er wordt niets verstuurd. {d.policyOn ? `Werving staat aan (opbouw sinds ${d.rampStart}).` : "Werving staat nog uit; de proef rekent alsof ze op deze dag start."} Maximum die dag: {d.limit} · venster {d.window} · afzender {d.sender ? `${d.sender.email} (${d.sender.status === "connected" ? "verbonden" : "Koppeling nodig"})` : "Koppeling nodig"}.</p>
    <p><strong>{d.mails.length}</strong> mail(s) zouden vertrekken, <strong>{d.followUps.length}</strong> herinnering(en), <strong>{d.held.length}</strong> tegengehouden.</p>
    {d.mails.slice(0, 5).map(m => <details key={m.leadId}><summary>{m.name} ({m.country}) aan {m.to}</summary><p className="field-help">{m.legal}</p><pre className="mail-preview">{"Onderwerp: " + m.subject + "\n\n" + m.body}</pre></details>)}
    {d.held.length > 0 && <details><summary>Tegengehouden en waarom</summary><ul className="field-help">{d.held.slice(0, 60).map(h => <li key={h.to + h.name}>{h.name}: {h.reason}</li>)}</ul></details>}
  </section>;
}
