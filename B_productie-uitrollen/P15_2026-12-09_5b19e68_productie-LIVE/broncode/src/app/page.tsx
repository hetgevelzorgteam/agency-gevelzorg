import { redirect } from "next/navigation";
import { currentUser,hasOwner } from "@/lib/auth";
import { guardDatabase } from "@/lib/page-guard";
import { OutageScreen } from "@/components/outage-screen";
export const dynamic="force-dynamic";
export default async function Home(){
 const target=await guardDatabase(async()=>!await hasOwner()?"/setup":await currentUser()?"/office":"/login");
 if(!target.ok)return <OutageScreen outage={target.outage}/>;
 redirect(target.value);
}
