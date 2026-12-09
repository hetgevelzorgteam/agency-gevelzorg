import { z } from "zod";
export class AppError extends Error { constructor(public status:number,message:string,public code="REQUEST_FAILED"){super(message);} }
/** Local app only (no Vercel, no shared database): localhost and 127.0.0.1 on the same http port are the same machine.
 * Browsers may resolve localhost to ::1 while the server listens on 127.0.0.1, so both spellings must work. */
export function loopbackTwins(origin:string):string[] {
  if(process.env.VERCEL||process.env.DATABASE_URL)return [];
  let url:URL;try{url=new URL(origin);}catch{return [];}
  if(url.protocol!=="http:")return [];
  const twin=url.hostname==="localhost"?"127.0.0.1":url.hostname==="127.0.0.1"?"localhost":null;
  return twin?[`http://${twin}${url.port?":"+url.port:""}`]:[];
}
export function requireSameOrigin(request:Request) {
  const origin=request.headers.get("origin");
  const expected=new URL(request.url).origin;
  if(!origin || (origin!==expected && !loopbackTwins(expected).includes(origin))) throw new AppError(403,"Deze wijziging is alleen vanuit de eigen applicatie toegestaan.","INVALID_ORIGIN");
}
export function redact(value:string) { return value.replace(/sk-[A-Za-z0-9_-]{12,}/g,"[sleutel verborgen]").replace(/Bearer\s+\S+/gi,"Bearer [verborgen]").replace(/postgres(?:ql)?:\/\/[^\s]+/gi,"[databaseverbinding verborgen]"); }
export function errorResponse(error:unknown) {
  if(error instanceof z.ZodError) return Response.json({error:"Controleer de ingevulde gegevens.",fields:error.issues.map(i=>({field:i.path.join("."),message:i.message}))},{status:400});
  // Duck-typed as well: bundled route chunks can hold a separate copy of the AppError class.
  const app=error as AppError;
  if(error instanceof AppError||(error instanceof Error&&typeof app.status==="number"&&typeof app.code==="string"&&app.status>=400&&app.status<600)) return Response.json({error:app.message,code:app.code},{status:app.status,headers:app.status===503?{"Retry-After":"600","Cache-Control":"no-store"}:undefined});
  // SQLSTATE 53000 (provider quota) from a client that bypasses the guarded pool, e.g. the auth adapter.
  if(error&&typeof error==="object"&&((error as {code?:unknown}).code==="53000"||/exceeded the (data transfer |compute time )?quota/i.test(String((error as {message?:unknown}).message||"")))) return Response.json({error:"De online database weigert tijdelijk verzoeken omdat het gratis providerquotum is bereikt. Er is niets gewist of overschreven.",code:"DATABASE_QUOTA"},{status:503,headers:{"Retry-After":"600","Cache-Control":"no-store"}});
  console.error("Agency request failed:",error instanceof Error?redact(error.message):"Onbekende fout");
  return Response.json({error:"De actie kon niet worden uitgevoerd. Bekijk de configuratie en probeer opnieuw.",code:"INTERNAL_ERROR"},{status:500});
}
export const idSchema=z.string().min(1).max(200).regex(/^[a-zA-Z0-9_-]+$/);
export const taskSchema=z.object({companyId:idSchema,departmentId:idSchema,title:z.string().trim().min(3).max(160),brief:z.string().trim().min(12).max(12000),agentId:idSchema.optional(),requestId:z.string().uuid()});
export const companySchema=z.object({name:z.string().trim().min(2).max(100),description:z.string().trim().max(1000).default(""),website:z.union([z.literal(""),z.url().startsWith("https://")]).default("")});
