import {redirect} from "next/navigation";
import {currentUser} from "@/lib/auth";
import { DirectLines } from "./direct-lines";
import { phoneDirectory } from "@/telephony/lines";
import {dashboard,phoneDb} from "@/telephony/storage";
import {config} from "@/telephony/policy";
import {PhoneForm} from "./phone-form";
export const dynamic="force-dynamic";
export default async function ManagerPhonePage() {
  const user=await currentUser();
  if(!user) redirect("/login");
  if(user.role!=="owner") redirect("/office");
  const data=await dashboard(user.id);
  const directory=await phoneDirectory(await phoneDb(),user.id);
  const connection=config();
  return <main style={{maxWidth:820,margin:"2rem auto",padding:"1rem"}}>
    <a href="/office/settings">← Kantoorinstellingen</a><h1>Manager Telefonie</h1>
    <p>{connection?(connection.line?"Centrale telefoonlijn "+connection.line:"Provider ingesteld voor persoonlijke lijnen."):"Externe telefoonlijn uitgeschakeld."}</p>
    <p>Terugbelnummer {process.env.MANAGER_PHONE_OWNER?"•••• "+process.env.MANAGER_PHONE_OWNER.slice(-4):"nog niet ingesteld"} · tijdzone Brussel</p>
    <PhoneForm initial={data.prefs} companies={data.companies}/>
    <DirectLines entries={directory} webhook={connection?connection.origin+"/api/manager-telefonie/voice":null}/>
    <h2>Gesprekslog</h2><p>De reservering telt volledig mee voor het maandplafond. Het providertarief voor de verbinding verschijnt zodra de provider het terugstuurt. Spraakherkenning, nummerhuur en eventuele AI-kosten worden afzonderlijk berekend.</p>
    {data.calls.length?<ul>{data.calls.map((c,i)=><li key={i}>{new Intl.DateTimeFormat("nl-BE",{timeZone:"Europe/Brussels",dateStyle:"short",timeStyle:"short"}).format(new Date(c.created_at))} · {c.direction==="in"?"Inkomend":"Uitgaand"} · {c.state} · US$ {(c.reserved_cents/100).toFixed(2)} gereserveerd · {c.carrier_price==null?"providerprijs onbekend":c.carrier_price+" "+c.currency}{c.task_id?" · taak "+c.task_id:""}</li>)}</ul>:<p>Er zijn nog geen gesprekken geregistreerd.</p>}
  </main>;
}
