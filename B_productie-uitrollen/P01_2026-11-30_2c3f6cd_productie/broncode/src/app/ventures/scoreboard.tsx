import { euroMinor, recordedCash } from "@/ventures/ledger";
export default async function Cash({department}:{department:string}){
  const rows=await recordedCash(department);
  if(!rows.length) return <p>Geen bevestigde live kasboekbeweging aan deze afdeling toegerekend.</p>;
  return <article><h3>Toegerekende live kasboekbewegingen</h3>{rows.map(r=><div key={r.currency}>
    <p>Ontvangen {euroMinor(r.received)} · terugbetaald {euroMinor(r.refunds)} · providerkosten {euroMinor(r.fees)}</p>
    <small>{r.entries} door de betaalmodule vastgelegde bewegingen. Laatste registratie {String(r.last_recorded).slice(0,10)}.</small></div>)}</article>;
}
