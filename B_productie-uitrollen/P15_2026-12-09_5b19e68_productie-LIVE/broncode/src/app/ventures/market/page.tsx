import { redirect } from "next/navigation";
import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { candidateFiles,assessProduct,campaign } from "@/ventures/market";
import { sources } from "@/ventures/research/evidence";
import Rehearsal from "./rehearsal";
import "../ventures.css";
export default async function Market(){
  if ((await currentUser())?.role!=="owner") redirect("/login");
  return <main className="ventures"><Link href="/ventures?dept=market">← De Lille Market</Link><header><small>Productonderzoek · 16 november 2026</small><h1>Seizoenscollectie in onderzoek</h1></header>
    <p>Black Friday, Cyber Monday, Sinterklaas en Kerstmis · {campaign.join(" / ")}</p>
    <h2>Vijf kandidaten voor leverancierscontrole</h2><div className="vgrid">{candidateFiles.filter(f=>f.shortlist).map(f=><article key={f.item}><h3>{f.item}</h3><p>{f.check}</p><small>Winkelbenchmark €{(f.benchmarkCents/100).toFixed(2)}</small></article>)}</div>
    <h2>Alle productdossiers</h2>{candidateFiles.map(f=>{const score=assessProduct(f,"2026-11-16",campaign[0]);return <details key={f.item}><summary>{f.item} · {f.reference}</summary>
      <p>Onderzoekspunt · {f.check}</p><p>Referentieprijs bij concurrent €{(f.benchmarkCents/100).toFixed(2)}. <a href={sources[f.source as "reis"|"bureau"][1]}>Belgische catalogus</a></p>
      <p>Openstaande controles · {score.gaps.join(", ")}.</p><p>Inkoop, transport, betaal- en advertentiekosten, verpakking, retourreserve en marge zijn onbekend.</p></details>})}
    <h2>Bestelproces intern testen</h2><Rehearsal/><p>Beoordeel een echte retour op herroeping, defect of andere grond, registreer de aanvraagdatum en bevestig instructies en het retouradres. De verkoper blijft het aanspreekpunt. Een financiële terugbetaling loopt via de bevoegde betaalmodule. <a href="https://europa.eu/youreurope/citizens/consumers/shopping/returns/index_en.htm">Europese consumentenrechten</a></p></main>;
}
