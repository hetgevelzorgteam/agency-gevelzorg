import {authorized} from "@/ventures/operations/access";
import {costInput,importCost} from "@/ventures/operations/cost-import";
export const runtime="nodejs";
export async function POST(request:Request){
  if(!authorized(request,process.env.VENTURES_FINANCE_SECRET))return new Response(null,{status:401});
  const raw=await request.json().catch(()=>null);
  if(!costInput.safeParse(raw).success)return new Response(null,{status:422});
  try{return Response.json({id:await importCost(raw)});}
  catch(error){
    if(error instanceof Error && ["Ongeldige kostendatum.","Kostencontext wijkt af.","Onbekende of afwijkende kostenboeking."].includes(error.message))
      return new Response(null,{status:409});
    throw error;
  }
}
