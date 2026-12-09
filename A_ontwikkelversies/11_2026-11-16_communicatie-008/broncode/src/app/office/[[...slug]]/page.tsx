import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { snapshot } from "@/lib/store";
import { Office } from "@/components/office";
export const dynamic="force-dynamic";
export default async function OfficePage({params}:{params:Promise<{slug?:string[]}>}){const user=await currentUser();if(!user)redirect("/login");const {slug}=await params;const taskId=slug?.[0]==='task'?slug[1]:undefined;return <Office initial={JSON.parse(JSON.stringify(await snapshot(user,taskId)))} />;}
