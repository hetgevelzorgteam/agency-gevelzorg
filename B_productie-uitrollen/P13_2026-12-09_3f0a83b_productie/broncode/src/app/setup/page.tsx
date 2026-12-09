import { redirect } from "next/navigation";
import { hasOwner } from "@/lib/auth";
import { AuthScreen } from "@/components/auth-screen";
import { headers } from "next/headers";
import { guardDatabase } from "@/lib/page-guard";
import { OutageScreen } from "@/components/outage-screen";
export const dynamic="force-dynamic";
export default async function Setup(){
 const owner=await guardDatabase(hasOwner);
 if(!owner.ok)return <OutageScreen outage={owner.outage}/>;
 if(owner.value)redirect("/login");
 const host=(await headers()).get("host")?.split(":")[0];const localActivated=!process.env.VERCEL&&["localhost","127.0.0.1"].includes(host||"");
 return <AuthScreen mode="setup" email={process.env.OWNER_EMAIL} localActivated={localActivated}/>;
}
