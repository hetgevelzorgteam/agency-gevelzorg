"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Listing } from "@/telephony/lines";

function PersonLine({entry,enabled}:{entry:Listing;enabled:boolean}) {
  const [number,setNumber]=useState(entry.number??""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
  const router=useRouter();
  async function save(value:string|null) {
    setBusy(true);
    try {
      const response=await fetch("/api/manager-telefonie/lines",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({company:entry.company,manager:entry.manager,number:value,expected:entry.number})});
      const data=await response.json();
      if(!response.ok) {setMessage(data.error||"Opslaan mislukt.");return;}
      setMessage(value?"Nummer gekoppeld.":"Nummer losgekoppeld.");router.refresh();
    } catch {setMessage("Verbinding onderbroken. Vernieuw de pagina om de koppeling te controleren.");}
    finally {setBusy(false);}
  }
  return <li><strong>{entry.name}</strong> · {entry.title} · {entry.organisation}<br/>
    {entry.number?<a href={"tel:"+entry.number}>Bel {entry.number}</a>:<span>Nog geen eigen nummer</span>}
    <details><summary>Nummer beheren</summary><form onSubmit={e=>{e.preventDefault();void save(number);}}>
      <label>Eigen Twilio-nummer voor {entry.name} <input type="tel" required value={number} onChange={e=>setNumber(e.target.value)} placeholder="+32…"/></label>{" "}
      <button disabled={!enabled||busy}>Koppelen</button>{" "}
      {entry.number&&<button type="button" disabled={busy} onClick={()=>void save(null)}>Loskoppelen</button>}
    </form></details><output aria-live="polite">{message}</output>
  </li>;
}
export function DirectLines({entries,webhook}:{entries:Listing[];webhook:string|null}) {
  return <section><h2>Rechtstreekse telefoonnummers</h2>
    <p>Bel het eigen nummer van de persoon met uw geregistreerde gsm. Na uw eenmalige belcode spreekt u rechtstreeks met die directeur of manager.</p>
    <p>{webhook?<>Stel bij elk eigen Twilio-nummer de inkomende spraakwebhook in op <code>{webhook}</code> en de gespreksstatus op <code>{webhook+"?event=end"}</code>, beide met HTTP POST. </>:"Configureer de provider om nummers te koppelen. "}Koppelen gebruikt een nummer dat u al bezit.</p>
    <ul>{entries.map(e=><PersonLine key={JSON.stringify([e.company,e.manager,e.number])} entry={e} enabled={!!webhook}/>)}</ul></section>;
}
