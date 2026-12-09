import { redirect } from "next/navigation";
import { currentUser,hasOwner } from "@/lib/auth";
import { AuthScreen } from "@/components/auth-screen";
import { guardDatabase } from "@/lib/page-guard";
import { OutageScreen } from "@/components/outage-screen";
export const dynamic="force-dynamic";
export default async function Login(){
 const state=await guardDatabase(async()=>!await hasOwner()?"/setup":await currentUser()?"/office":null);
 if(!state.ok)return <OutageScreen outage={state.outage}/>;
 if(state.value)redirect(state.value);
 return <AuthScreen mode="login" pinEnabled={Boolean(process.env.AGENCY_PIN_HASH)}/>;
}
