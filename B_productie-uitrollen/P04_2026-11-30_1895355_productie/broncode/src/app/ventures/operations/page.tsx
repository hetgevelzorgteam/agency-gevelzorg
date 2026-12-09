import Link from "next/link";
import {redirect} from "next/navigation";
import {currentUser} from "@/lib/auth";
import {departments,people,retired} from "@/ventures/catalogue";
import {specialists} from "@/ventures/operations/research";
import {euroMinor} from "@/ventures/ledger";
import {overview} from "@/ventures/operations/overview";
import {commercial,limit,restart,retry,stop,supplier} from "./actions";
import "../ventures.css";
const date=(s:string)=>new Intl.DateTimeFormat("nl-BE",{timeZone:"Europe/Brussels",dateStyle:"short",timeStyle:"short"}).format(new Date(s));
const options=departments.map(d=><option key={d.id} value={d.id}>{d.name}</option>);
const stages={verified:"Geverifieerde kansen",usable:"Bruikbare dossiers",inquiry:"Klantaanvragen",proposal:"Goedgekeurde voorstellen",order:"Opdrachten",invoice:"Facturen"};
const emptyOffer={department:"stock",source:"",sku:"",item:"",supplier:"",country:"BE",verified:"",promiseDate:"",stock:null,arrival:null,specification:null,safetyEvidence:null,euOperator:null,taxTreatment:null,returnAddress:null,localDemandEvidence:null,sellingPriceCents:null,costs:{netSales:null,wholesale:null,transport:null,payment:null,packaging:null,advertising:null,returns:null,other:null}};
export default async function Operations({searchParams}:{searchParams:Promise<{message?:string}>}){
  if((await currentUser())?.role!=="owner")redirect("/login");
  const state=await overview();
  const {message}=await searchParams;
  return <main className="ventures"><nav><Link href="/ventures">De Lille Ventures</Link></nav>
    <header><small>Directiekamer · Europe/Brussels</small><h1>Bedrijfsvoering</h1></header>
    {message==="saved"&&<p role="status">Registratie bewaard.</p>}{message==="invalid"&&<p role="alert">Controleer de ingevoerde gegevens en de bronreferentie.</p>}
    {message==="halted"&&<p role="status">Noodstop actief. Er worden geen nieuwe taken meer gestart.</p>}{message==="resumed"&&<p role="status">Verwerking hervat.</p>}
    {!state?<p>De operationele migratie wacht op uitvoering.</p>:<>
      <section aria-labelledby="noodstop"><h2 id="noodstop">Noodstop</h2>
        {state.control.halted?<>
          <p role="alert"><strong>Alle Ventures-achtergrondverwerking staat stil.</strong> {state.control.reason}{state.control.changed_at&&" · "+date(state.control.changed_at)+(state.control.changed_by?" · "+state.control.changed_by:"")}</p>
          {state.control.source==="ventures"?<form action={restart}><label>Typ HERVATTEN om de verwerking opnieuw toe te laten<input name="confirm" required pattern="HERVATTEN" autoComplete="off"/></label><button>Verwerking hervatten</button></form>
            :<p>Hervat eerst de centrale agency in het kantoor.</p>}
        </>:<form action={stop}><p>Stopt onmiddellijk alle geplande en lopende Ventures-taken. Lopend werk wordt niet afgerond en blijft in de wachtrij.</p>
          <label>Reden<input name="reason" required minLength={4} maxLength={500}/></label><button>Alles stoppen</button></form>}
      </section>
      <p><strong>{state.clock.healthy?"Achtergrondwerker bereikbaar":state.clock.last_tick?"Achtergrondwerker heeft zich niet tijdig gemeld":"Wachten op de eerste uitvoering"}</strong>
      {state.clock.last_tick&&" · laatste verwerking "+date(state.clock.last_tick)}. Volgende zoekronde vanaf {date(state.clock.next_scan)}.</p>
      <p>{state.schedule.enabled?"Lokale planning aan: elke "+state.schedule.intervalMinutes+" minuten maximaal "+state.schedule.maxJobs+" taken, zolang de lokale app op deze pc draait. Dit is geen 24/7-hosting."
        :state.schedule.local?"Lokale planning uit (VENTURES_LOCAL_SCHEDULE=off).":"Planning via de servercron; alleen actief met VENTURES_SCHEDULE=on."}{" "}
        Deze planning gebruikt geen betaalde AI: alleen de gratis TED-bron en vaste rekenregels, zonder mail, contact of uitgaven. De AI-ronde voor het Ventures-team loopt apart via het agency-budget (hoogstens USD 0,40 per dag).</p>
      <section aria-labelledby="stand"><h2 id="stand">Stand per afdeling</h2><div className="vtable"><table><thead><tr><th>Afdeling</th><th>Wie</th><th>Voortgang</th><th>Laatste resultaat en bron</th><th>Blokkades</th><th>Kosten</th></tr></thead><tbody>
        {state.rows.map(d=>{const last=state.latest[d.id]?.[0];const source=last?.result.evidence[0];const worker=people.find(p=>p.id===d.id+"-"+specialists[d.id]);
          return <tr key={d.id}><td><Link href={"/ventures?dept="+d.id}>{departments.find(x=>x.id===d.id)?.name}</Link></td>
          <td>{d.manager} (manager){worker&&<><br/>{worker.name}: {retired[d.id]?"gestopt, geen nieuw werk":"automatisch brononderzoek"}</>}</td>
          <td>{retired[d.id]?<strong>{retired[d.id]}</strong>:<>{d.running} bezig · {d.queued} wachtend · {d.done} analyses klaar · {d.review} wachten op jouw besluit</>}</td>
          <td>{last?<>{last.title}<br/><small>{last.result.next}</small>{source&&<><br/><a href={source.url}>{source.type}</a> · {source.observed}</>}</>:"Nog geen opgeslagen resultaat."}</td>
          <td>{d.faults?<strong>{d.faults} storing(en). </strong>:null}{state.blockers[d.id]?.length?state.blockers[d.id].join("; "):d.faults?"":"Geen open punten geregistreerd."}</td>
          <td>{euroMinor(d.cost)} geboekt · limiet {euroMinor(String(d.cap))}/maand</td></tr>;})}
      </tbody></table></div></section>
      <section><h2>Storingen</h2>{state.alerts.length?state.alerts.map(a=><article key={a.id}><strong>{a.body}</strong><p>{date(a.raised_at)} · {a.id}</p>
        <form action={retry}><input type="hidden" name="id" value={a.id}/><button>Onderzoek opnieuw proberen</button></form></article>):<p>Geen openstaande taakmeldingen.</p>}</section>
      <section><h2>Afdelingen</h2>{state.rows.map(d=><details key={d.id}><summary>{departments.find(x=>x.id===d.id)?.name} · {d.manager}{retired[d.id]&&" · gestopt"}</summary>{retired[d.id]&&<p role="status">{retired[d.id]}</p>}
        <ul>{people.filter(p=>p.manager===d.id+"-manager"&&d.team.includes(p.name)).map(p=>{
          const direct=p.id===d.id+"-"+specialists[d.id];
          const dossier=p.id===d.id+"-2";
          const offer=["stock","trading"].includes(d.id)&&p.id===d.id+"-4";
          return <li key={p.id}><Link href={"/ventures?person="+p.id}>{p.name}</Link> · {p.title} · {[
            direct&&"automatisch brononderzoek",dossier&&"interne dossierverwerking",offer&&"aangeleverd aanbod"].filter(Boolean).join(", ")||"functieprofiel beschikbaar"}</li>;
        })}</ul><p>{d.running} in uitvoering · {d.queued} wachtend · {d.done} afgeronde analyses · {d.signals} onderzochte kansen · {d.review} open beslissingen · {d.faults} storingen</p>
        {state.latest[d.id]?.length?<><h3>Recente resultaten</h3><ul>{state.latest[d.id].map(r=><li key={r.id}>{r.title} · {date(r.updated)} · {r.result.evidence.length} bron(nen){r.result.evidence.slice(0,2).map(e=><span key={e.url}> · <a href={e.url}>{e.type}</a></span>)}</li>)}</ul></>:null}
        <p>{d.next?"Eerstvolgende taak beschikbaar vanaf "+date(d.next):"Nieuwe onderzoekstaken volgen bij een relevante bronwijziging."}</p>
        <p>{Object.entries(stages).map(([stage,label])=>{const v=state.commercial.find(c=>c.department===d.id&&c.stage===stage);return label+" "+(v?.n??0)+(v?.amount!=null?" ("+euroMinor(v.amount)+")":"");}).join(" · ")}</p>
        <p>Geboekte uitvoeringskosten {euroMinor(d.cost)} · gereserveerd {euroMinor(d.reserve)} · maandlimiet {euroMinor(String(d.cap))}.</p>
        <p>{state.cash[d.id]?.length?"Ontvangen "+euroMinor(state.cash[d.id][0].received)+" · terugbetaald "+euroMinor(state.cash[d.id][0].refunds):"Geen toegerekende ontvangst in het live betaaljournaal."} Erkende omzet en operationele winst wachten op de financiële aansluiting.</p>
        <Link href={"/ventures?dept="+d.id}>Open afdelingsdossiers</Link></details>)}</section>
      <section><h2>Directierapporten</h2>{!state.reports.length&&<p>Het eerste rapport verschijnt bij de eerstvolgende verwerking na 08.00 of 20.00 uur.</p>}
        {state.reports.map(r=><details key={r.cutoff}><summary>{date(r.cutoff)} · afgelopen 24 uur</summary>{r.body.map(d=><p key={d.department}>{departments.find(x=>x.id===d.department)?.name} · {d.results} resultaten · {d.open_decisions} beslissingen open bij samenstelling · {d.incidents} storingen · kosten {euroMinor(d.research_cost_cents)}
          {d.new_dossiers!==undefined&&" · "+d.new_dossiers+" nieuwe dossiers"}{d.commercial&&" · "+Object.entries(stages).map(([k,v])=>v+" "+(d.commercial?.[k]??0)).join(" · ")}</p>)}</details>)}</section>
      <section><h2>Recente werkzaamheden</h2>{state.work.length?state.work.map(j=><details key={j.id}><summary>{j.worker} · {({queued:"wachtend",running:"toegewezen",failed:"onderbroken",done:"afgerond"})[j.status]}</summary><p>{j.id}</p><p>{j.detail||j.result?.result?.next}</p>{j.result?.task&&<p>Dossier {j.result.task}</p>}</details>):<p>Er zijn nog geen werkopdrachten ingepland.</p>}</section>
      <section><h2>Kostenlimieten</h2><p>Maandlimiet onderneming {euroMinor(String(state.company))}. Externe infrastructuurkosten blijven onbekend totdat de financiële verantwoordelijke bewijs aanlevert. Een limiet verleent geen betaalbevoegdheid.</p>
        <form action={limit}><label>Budget<select name="scope"><option value="company">Hele onderneming</option>{options}</select></label><label>Maandlimiet in eurocent<input type="number" name="cents" min="0" max="2147483647" required/></label><button>Limiet bewaren</button></form></section>
      <details><summary>Commerciële gebeurtenis registreren</summary><form action={commercial}><label>Afdeling<select name="department">{options}</select></label>
        <label>Gebeurtenis<select name="stage">{Object.entries(stages).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
        <label>Unieke dossierreferentie<input name="reference" required maxLength={180}/></label><label>Bewijsreferentie<input name="source" minLength={4} maxLength={1000} required/></label>
        <label>Datum<input name="date" type="date" required/></label><label>Bedrag in eurocent indien bekend<input name="amountCents" type="number" min="0" max="2147483647"/></label><button>Gebeurtenis bewaren</button></form></details>
      <details><summary>Leveranciersaanbod onderzoeken</summary><p>Vul de gegevens uit een toegestane leveranciersbron in. Gebruik ISO-datums en eurocenten. Laat onbekende waarden op null staan.</p>
      <form action={supplier}><label>Leveranciersgegevens (JSON)<textarea rows={15} cols={65} name="offer" defaultValue={JSON.stringify(emptyOffer,null,2)} required/></label><button>Aanbod registreren</button></form></details>
    </>}</main>;
}
