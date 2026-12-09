"use client";
// Aanbestedingsradar as a shared service (owner 30 Nov 2026: "de aanbestedingsradar eerder in de zijbalk want bijna
// elke onderneming kan daar gebruik van maken"). Shows the radar team and what it found; any result can be handed to
// a company, which starts one ordinary task for that company's B2B team (the owner's click, nothing automatic).
import { useState } from "react";
import Link from "next/link";
import { Landmark, Send } from "lucide-react";
import type { Snapshot } from "@/lib/types";
import "./tender-radar.css";

export const RADAR_DEPARTMENT = "ventures-sales";

export function TenderRadar({ data, busy, onUse }: { data: Snapshot; busy: boolean; onUse: (input: { companyId: string; departmentId: string; title: string; brief: string }) => void }) {
  const team = data.employees.filter(e => (e.department_id === RADAR_DEPARTMENT || e.id === "ventures-controller") && e.role !== "reserve");
  const taskIds = new Set(data.tasks.filter(t => t.department_id === RADAR_DEPARTMENT).map(t => t.id));
  const results = data.artifacts.filter(a => taskIds.has(a.task_id)).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 12);
  // Every visible company with a team that can act on a tender: its B2B department, else its first department.
  const targets = data.companies.map(c => ({ company: c, department: data.departments.find(d => d.company_id === c.id && d.kind === "b2b") || data.departments.find(d => d.company_id === c.id) })).filter(t => t.department);
  const [choice, setChoice] = useState<Record<string, string>>({});
  return <section className="tr-wrap">
    <header className="tr-head"><Landmark size={22} /><div><span className="eyebrow">GEDEELDE DIENST</span><h2>Aanbestedingsradar</h2>
      <p>Belgische overheidsopdrachten (TED en e-Procurement) voor elke onderneming. Geef een gevonden opdracht door aan de onderneming die ze kan uitvoeren; haar B2B-team zoekt dan uit of en hoe ze meedoet. Indienen doet altijd de eigenaar.</p></div></header>
    <div className="tr-team">{team.map(p => <Link key={p.id} href={"/office/employee/" + p.id} className="tr-person"><b>{p.name}</b><span>{p.title}</span></Link>)}</div>
    <h3>Gevonden door de radar</h3>
    {!results.length && <p className="field-help">Nog geen radarresultaten. De radar plant zelf een ronde wanneer er nieuwe gegevens zijn; de eigenaar kan ook een opdracht geven aan de manager.</p>}
    <ul className="tr-results">{results.map(r => {
      const target = choice[r.id] || targets[0]?.company.id || "";
      const picked = targets.find(t => t.company.id === target);
      return <li key={r.id}>
        <Link href={"/office/task/" + r.task_id}><b>{r.title}</b><small>{new Date(r.created_at).toLocaleDateString("nl-BE")}</small></Link>
        <div className="tr-use"><select aria-label="Onderneming" value={target} onChange={e => setChoice({ ...choice, [r.id]: e.target.value })}>{targets.map(t => <option key={t.company.id} value={t.company.id}>{t.company.name}</option>)}</select>
          <button className="button secondary" disabled={busy || !picked} onClick={() => picked && onUse({ companyId: picked.company.id, departmentId: picked.department!.id,
            title: ("Aanbesteding uit de radar: " + r.title).slice(0, 160),
            brief: "Uit de aanbestedingsradar (resultaat " + r.id + ", opdracht " + r.task_id + "): " + r.title + ". Zoek uit of deze overheidsopdracht past bij onze onderneming: wat gevraagd is, vereiste erkenning en referenties, deadline, geschatte marge en wat ontbreekt. Lever een go of no-go met reden en, bij go, de stappen tot indiening. Niets indienen of versturen: dat doet de eigenaar." })}><Send size={14} />Doorgeven</button></div>
      </li>;
    })}</ul>
  </section>;
}
