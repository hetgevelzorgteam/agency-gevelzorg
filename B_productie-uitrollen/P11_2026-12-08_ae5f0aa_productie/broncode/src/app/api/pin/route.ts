import {cookies} from "next/headers";
import {z} from "zod";
import {getAuth} from "@/lib/auth";
import {issuePinSession,pinCookie,revokePinSession} from "@/lib/pin";
import {requireSameOrigin,errorResponse} from "@/lib/security";
export const runtime="nodejs";
export async function POST(request:Request){try{
 requireSameOrigin(request);await getAuth();
 const {pin}=z.object({pin:z.string().regex(/^\d{4}$/)}).parse(await request.json());
 const token=await issuePinSession(pin,request);
 (await cookies()).set(pinCookie,token,{httpOnly:true,sameSite:"strict",secure:Boolean(process.env.VERCEL)||new URL(request.url).protocol==="https:",path:"/",maxAge:28800});
 return Response.json({ok:true},{headers:{"Cache-Control":"no-store"}});
}catch(error){return errorResponse(error);}}
export async function DELETE(request:Request){try{
 requireSameOrigin(request);const jar=await cookies();await revokePinSession(jar.get(pinCookie)?.value);jar.delete(pinCookie);return Response.json({ok:true});
}catch(error){return errorResponse(error);}}
