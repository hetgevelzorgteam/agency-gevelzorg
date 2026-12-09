import {authorized} from "@/ventures/operations/access";
import {importOffer} from "@/ventures/operations/offers";
export const runtime="nodejs";
export async function POST(request:Request){
  if(!authorized(request,process.env.VENTURES_SUPPLIER_SECRET))return new Response(null,{status:401});
  if(!request.headers.get("content-type")?.includes("application/json"))return new Response(null,{status:415});
  const reader=request.body?.getReader();
  if(!reader)return new Response(null,{status:400});
  const chunks:Uint8Array[]=[];
  let bytes=0;
  for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    bytes+=value.byteLength;
    if(bytes>32768){await reader.cancel();return new Response(null,{status:413});}
    chunks.push(value);
  }
  let data:unknown;
  try{data=JSON.parse(Buffer.concat(chunks).toString("utf8"));}catch{return new Response(null,{status:400});}
  const {offerInput}=await import("@/ventures/operations/offers");
  if(!offerInput.safeParse(data).success)return new Response(null,{status:422});
  try{return Response.json({revision:await importOffer(data,"authorized-supplier-feed")});}
  catch(error){if(error instanceof Error&&error.message==="Controleer verificatie- en leverdatum.")return new Response(null,{status:422});throw error;}
}
