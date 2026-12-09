import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { database } from "@/lib/db";
import { getSettings } from "@/lib/store";
import { voiceContacts } from "@/lib/voice-people";
import { ManagerConversation } from "./manager-conversation";

export const dynamic="force-dynamic";
export default async function VoicePage({searchParams}:{searchParams:Promise<{company?:string;person?:string}>}) {
  const user=await currentUser();
  if(!user) redirect("/login");
  if(user.role!=="owner") redirect("/office");
  const settings=await getSettings();
  const contacts=await voiceContacts(await database());
  const params=await searchParams;
  const selected=contacts.find(p=>p.company===params.company && p.id===params.person);
  return <main className="office-content" style={{maxWidth:760,margin:"auto"}}>
    <Link href="/office">← Hoofdkantoor</Link><h1>Spreek met je team</h1>
    {selected?<><Link href="/spraak">← Andere gesprekspartner kiezen</Link>
      <section className="panel"><p>{selected.organisation}</p><ManagerConversation key={JSON.stringify([selected.company,selected.id])} contact={selected} enabled={settings.voice_enabled && !settings.paused} paused={settings.paused}/></section></>:
      <>{params.person&&<p role="status">Deze gesprekspartner is niet beschikbaar. Kies iemand uit je kantoor.</p>}
      {Array.from(new Set(contacts.map(p=>p.company))).map(company=>{
        const people=contacts.filter(p=>p.company===company);
        return <section key={company} className="panel"><h2>{people[0].organisation}</h2><ul>{people.map(p=><li key={p.id}><Link className="text-link" href={"/spraak?"+new URLSearchParams({company,person:p.id})}>{p.name} · {p.title}</Link></li>)}</ul></section>;
      })}{!contacts.length&&<p>Er zijn nog geen gesprekspartners in dit kantoor.</p>}</>}
  </main>;
}
