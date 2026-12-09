import {database} from "@/lib/db";
import {authorized} from "@/ventures/operations/access";
import {control,halt} from "@/ventures/operations/control";
export const runtime="nodejs";
// Monitoring or an operator can stop Ventures with VENTURES_CONTROL_SECRET. Resuming is only possible as owner in the directiekamer.
export async function GET(request:Request){
  if(!authorized(request,process.env.VENTURES_CONTROL_SECRET))return new Response(null,{status:401});
  return Response.json(await control(await database()),{headers:{"Cache-Control":"no-store"}});
}
export async function POST(request:Request){
  if(!authorized(request,process.env.VENTURES_CONTROL_SECRET))return new Response(null,{status:401});
  const body=await request.json().catch(()=>null) as {reason?:unknown}|null;
  const reason=typeof body?.reason==="string"?body.reason:"";
  try{return Response.json(await halt(reason,"control-api"));}
  catch(error){if(error instanceof Error&&error.message.startsWith("Geef een reden"))return new Response(null,{status:422});throw error;}
}
