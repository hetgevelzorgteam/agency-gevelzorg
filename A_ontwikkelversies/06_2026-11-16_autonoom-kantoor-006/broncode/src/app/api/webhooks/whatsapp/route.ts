import {receiveWhatsApp,verifyWhatsAppChallenge} from '@/lib/whatsapp';
import {AppError,errorResponse} from '@/lib/security';
export const runtime='nodejs';
export const maxDuration=30;
export async function GET(request:Request){
 try{return new Response(verifyWhatsAppChallenge(new URL(request.url)),{headers:{'Cache-Control':'no-store'}});}catch(error){return errorResponse(error);}
}
export async function POST(request:Request){
 try{
  if(Number(request.headers.get('content-length'))>262144)throw new AppError(413,'Bericht te groot.');
  const reader=request.body?.getReader();if(!reader)throw new AppError(400,'Bericht ontbreekt.');
  const parts:Uint8Array[]=[];let size=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>262144){await reader.cancel();throw new AppError(413,'Bericht te groot.');}parts.push(value);}}finally{reader.releaseLock();}
  return Response.json(await receiveWhatsApp(Buffer.concat(parts),request.headers.get('x-hub-signature-256')||''),{headers:{'Cache-Control':'no-store'}});
 }catch(error){return errorResponse(error);}
}
