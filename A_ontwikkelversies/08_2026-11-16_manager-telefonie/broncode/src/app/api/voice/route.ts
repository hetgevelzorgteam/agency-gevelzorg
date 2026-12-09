import { after } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { createVoice,finishVoice } from "@/lib/voice";
import { requireSameOrigin,errorResponse,AppError,idSchema } from "@/lib/security";
export const runtime="nodejs";
export const maxDuration=300;
export async function POST(request:Request){try{
 requireSameOrigin(request);const user=await currentUser(request.headers);if(!user)throw new AppError(401,"Meld u eerst aan.");if(user.role!=="owner")throw new AppError(403,"Alleen de eigenaar kan bellen.");
 const input=z.object({sdp:z.string().min(50).max(30000),companyId:idSchema,agentId:idSchema.default("director")}).parse(await request.json());
 const call=await createVoice(input.sdp,input.companyId,user.id,input.agentId);
 after(async()=>{await call.finished;});
 return Response.json({id:call.id,sdp:call.sdp,maximumSeconds:120},{headers:{"Cache-Control":"no-store"}});
}catch(error){return errorResponse(error);}}
