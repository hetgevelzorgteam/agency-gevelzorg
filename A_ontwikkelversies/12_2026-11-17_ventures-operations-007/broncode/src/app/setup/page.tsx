import { redirect } from "next/navigation";
import { hasOwner } from "@/lib/auth";
import { AuthScreen } from "@/components/auth-screen";
import { headers } from "next/headers";
export const dynamic="force-dynamic";
export default async function Setup(){if(await hasOwner())redirect("/login");const host=(await headers()).get("host")?.split(":")[0];const localActivated=!process.env.VERCEL&&["localhost","127.0.0.1"].includes(host||"");return <AuthScreen mode="setup" email={process.env.OWNER_EMAIL} localActivated={localActivated}/>;}
