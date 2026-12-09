"use client";
import {useState} from "react";
import type {Preferences} from "@/telephony/policy";
export function PhoneForm({initial,companies}:{initial:Preferences;companies:{id:string;name:string}[]}) {
  const [p,set]=useState(initial),[message,show]=useState(""),[busy,wait]=useState(false);
  async function submit(code:boolean) {
    wait(true);show("");
    try {
      const r=await fetch("/api/manager-telefonie/preferences",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(code?{action:"code"}:p)});
      const v=await r.json();show(r.ok?(v.code?"Eenmalige belcode (3 minuten geldig) "+v.code:"Voorkeuren opgeslagen."):v.error||"Opslaan mislukt.");
    } catch {show("Verbinding onderbroken. Controleer uw instellingen.");} finally {wait(false);}
  }
  return <form style={{display:"grid",gap:14}} onSubmit={e=>{e.preventDefault();void submit(false);}}>
    <label>Onderneming voor gesprekken <select value={p.company} onChange={e=>set({...p,company:e.target.value})}>{companies.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
    <label><input type="checkbox" checked={p.outbound} onChange={e=>set({...p,outbound:e.target.checked})}/> Managers mogen mijn persoonlijke gsm bellen</label>
    <label>Belprioriteit <select value={p.priority} onChange={e=>set({...p,priority:e.target.value as Preferences["priority"]})}><option value="critical">Kritieke taakstoring</option><option value="approvals">Open goedkeuringsverzoek</option><option value="both">Beide, kritieke storing eerst</option></select></label>
    <label>Bereikbaar vanaf (uur) <input type="number" min="0" max="23" value={p.start} onChange={e=>set({...p,start:Number(e.target.value)})}/></label>
    <label>Bereikbaar tot (uur) <input type="number" min="1" max="24" value={p.end} onChange={e=>set({...p,end:Number(e.target.value)})}/></label>
    <label>Maximum terugbelpogingen per dag <input type="number" min="1" max="5" value={p.daily} onChange={e=>set({...p,daily:Number(e.target.value)})}/></label>
    <label>Maandplafond voor gespreksreserveringen (USD) <input type="number" min="0" max="100" step=".01" value={p.monthlyCents/100} onChange={e=>set({...p,monthlyCents:Math.round(Number(e.target.value)*100)})}/></label>
    <div><button type="submit" className="button primary" disabled={busy}>Voorkeuren opslaan</button>{" "}<button type="button" className="button secondary" disabled={busy} onClick={()=>void submit(true)}>Eenmalige belcode ophalen</button></div><output aria-live="polite">{message}</output>
  </form>;
}
