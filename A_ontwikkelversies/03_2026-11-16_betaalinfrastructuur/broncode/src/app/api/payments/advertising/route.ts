import { currentUser } from "@/lib/auth";
import { database } from "@/lib/db";
import { requireSameOrigin } from "@/lib/security";
import { advertisingReport, channels, refreshChannel } from "@/modules/payments/ads";
export const runtime = "nodejs";
export async function GET(request:Request) {
  if ((await currentUser(request.headers))?.role !== "owner") return new Response(null,{status:403});
  try { return Response.json(await advertisingReport(await database()),{headers:{"Cache-Control":"no-store"}}); }
  catch { return Response.json({error:"Financiële rapportering is niet beschikbaar."},{status:503}); }
}
export async function POST(request:Request) {
  try { requireSameOrigin(request); } catch { return new Response(null,{status:403}); }
  if ((await currentUser(request.headers))?.role !== "owner") return new Response(null,{status:403});
  const db=await database();
  const result=await Promise.allSettled(channels.map(channel=>refreshChannel(db,channel)));
  if(result.some(r=>r.status==="rejected")) return Response.json({error:"Controle onvolledig. Controleer accounttoegang en periode."},{status:503});
  return GET(request);
}
