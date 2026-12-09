import { cookies } from "next/headers";
import { z } from "zod";
import { bootstrapOwner,hasOwner } from "@/lib/auth";
import { requireSameOrigin,errorResponse,AppError } from "@/lib/security";
export const runtime="nodejs";
export async function POST(request:Request){try{
 requireSameOrigin(request);
 const body=z.object({name:z.string().trim().min(2).max(100),password:z.string().min(12).max(128),token:z.string().max(200).optional()}).parse(await request.json());
 const localInstall=!process.env.VERCEL&&["localhost","127.0.0.1"].includes(new URL(request.url).hostname);
 const token=localInstall?(process.env.ADMIN_SETUP_TOKEN||""):body.token||(await cookies()).get("agency-bootstrap")?.value||"";
 const email=await bootstrapOwner(body.name,body.password,token);
 (await cookies()).delete("agency-bootstrap");
 return Response.json({ok:true,email});
}catch(error){if(error instanceof Error&&! (error instanceof AppError))return Response.json({error:error.message},{status:400});return errorResponse(error);}}
export async function GET(){return Response.json({ownerConfigured:await hasOwner()},{headers:{"Cache-Control":"no-store"}});}
