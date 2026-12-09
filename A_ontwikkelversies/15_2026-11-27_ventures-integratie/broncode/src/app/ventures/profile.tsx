import { personHistory } from "@/ventures/memory";
import { memoryAction } from "./profileActions";
export default async function Profile({person}:{person:string}){
  const h=await personHistory(person);
  return <><section><h2>Dossierchat</h2><p>Vraag naar geregistreerde opdrachten of de huidige werkmethode.</p>
    <form action={memoryAction}><input type="hidden" name="person" value={person}/><label>Bericht<textarea name="question" required minLength={3} maxLength={1000}/></label><button name="action" value="ask">Vraag stellen</button></form>
    {h.messages.map((m,i)=><article key={i}><strong>{m.question}</strong><p style={{whiteSpace:"pre-line"}}>{m.answer}</p></article>)}</section>
    <section><h2>Ontwikkelingsdossier</h2><p>Actieve werkmethode · {h.versions[0]?.method || "Basisversie"}</p>
    <details><summary>Verbetering voorstellen</summary><form action={memoryAction}><input type="hidden" name="person" value={person}/>
    <label>Voorgestelde werkwijze<textarea name="method" required minLength={12} maxLength={1500}/></label>
    <label>Onderbouwend resultaat<textarea name="evidence" required minLength={8} maxLength={1500}/></label><button name="action" value="propose">Voorstel bewaren</button></form></details>
    {h.proposals.map(m=><details key={m.id}><summary>{m.method} · {m.decision}</summary><p>{m.evidence}</p>{m.decision==="proposed"&&<form action={memoryAction}><input type="hidden" name="person" value={person}/><input type="hidden" name="id" value={m.id}/>
    <label>Testresultaat vergeleken met de vorige werkwijze<textarea name="comparison" minLength={12} maxLength={1500} required/></label><button name="action" value="approved">Goedkeuren</button><button name="action" value="rejected">Afwijzen</button></form>}</details>)}
    {h.versions.length>0&&<details><summary>Versiegeschiedenis en herstel</summary>{h.versions.map((v,i)=><p key={i}>{v.method||"Basisversie"} · {v.reason}</p>)}
    <form action={memoryAction}><input type="hidden" name="person" value={person}/><label>Te herstellen methode<select name="id"><option value="">Basisversie</option>{h.proposals.filter(p=>p.decision==="approved").map(p=><option key={p.id} value={p.id}>{p.method}</option>)}</select></label>
    <label>Reden en vergelijking<textarea name="comparison" minLength={12} maxLength={1500} required/></label><button name="action" value="restore">Herstellen</button></form></details>}</section></>;
}
