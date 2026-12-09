import { z } from "zod";
export class AppError extends Error { constructor(public status:number,message:string,public code="REQUEST_FAILED"){super(message);} }
export function requireSameOrigin(request:Request) {
  const origin=request.headers.get("origin");
  const expected=new URL(request.url).origin;
  if(!origin || origin!==expected) throw new AppError(403,"Deze wijziging is alleen vanuit de eigen applicatie toegestaan.","INVALID_ORIGIN");
}
export function redact(value:string) { return value.replace(/sk-[A-Za-z0-9_-]{12,}/g,"[sleutel verborgen]").replace(/Bearer\s+\S+/gi,"Bearer [verborgen]").replace(/postgres(?:ql)?:\/\/[^\s]+/gi,"[databaseverbinding verborgen]"); }
export function errorResponse(error:unknown) {
  if(error instanceof z.ZodError) return Response.json({error:"Controleer de ingevulde gegevens.",fields:error.issues.map(i=>({field:i.path.join("."),message:i.message}))},{status:400});
  if(error instanceof AppError) return Response.json({error:error.message,code:error.code},{status:error.status});
  console.error("Agency request failed:",error instanceof Error?redact(error.message):"Onbekende fout");
  return Response.json({error:"De actie kon niet worden uitgevoerd. Bekijk de configuratie en probeer opnieuw.",code:"INTERNAL_ERROR"},{status:500});
}
export const idSchema=z.string().min(1).max(200).regex(/^[a-zA-Z0-9_-]+$/);
export const taskSchema=z.object({companyId:idSchema,departmentId:idSchema,title:z.string().trim().min(3).max(160),brief:z.string().trim().min(12).max(12000),agentId:idSchema.optional(),requestId:z.string().uuid()});
export const companySchema=z.object({name:z.string().trim().min(2).max(100),description:z.string().trim().max(1000).default(""),website:z.union([z.literal(""),z.url().startsWith("https://")]).default("")});
