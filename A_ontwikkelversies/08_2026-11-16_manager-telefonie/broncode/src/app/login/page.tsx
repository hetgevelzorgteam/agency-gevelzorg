import { redirect } from "next/navigation";
import { currentUser,hasOwner } from "@/lib/auth";
import { AuthScreen } from "@/components/auth-screen";
export const dynamic="force-dynamic";
export default async function Login(){if(!await hasOwner())redirect("/setup");if(await currentUser())redirect("/office");return <AuthScreen mode="login" pinEnabled={Boolean(process.env.AGENCY_PIN_HASH)}/>;}
