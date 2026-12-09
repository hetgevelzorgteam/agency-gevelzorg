import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { snapshot } from "@/lib/store";
import { Office } from "@/components/office";
export const dynamic="force-dynamic";
export default async function OfficePage(){const user=await currentUser();if(!user)redirect("/login");return <Office initial={JSON.parse(JSON.stringify(await snapshot(user)))} />;}
