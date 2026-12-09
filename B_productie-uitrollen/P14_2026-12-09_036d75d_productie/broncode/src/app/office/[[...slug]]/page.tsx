import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { snapshot } from "@/lib/store";
import { Office } from "@/components/office";
import { guardDatabase } from "@/lib/page-guard";
import { OutageScreen } from "@/components/outage-screen";
export const dynamic="force-dynamic";
export default async function OfficePage({params}:{params:Promise<{slug?:string[]}>}){
 const {slug}=await params;const taskId=slug?.[0]==='task'?slug[1]:undefined;
 const state=await guardDatabase(async()=>{const user=await currentUser();return user?JSON.parse(JSON.stringify(await snapshot(user,taskId))):null;});
 if(!state.ok)return <OutageScreen outage={state.outage}/>;
 if(!state.value)redirect("/login");
 return <Office initial={state.value} />;
}
