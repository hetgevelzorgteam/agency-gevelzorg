import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { voiceControl } from "@/lib/voice";
import { query } from "@/lib/db";
import { requireSameOrigin,errorResponse,AppError,idSchema } from "@/lib/security";
export const runtime="nodejs";
type Context={params:Promise<{id:string}>};
export async function POST(request:Request,context:Context){try{requireSameOrigin(request);const user=await currentUser(request.headers);if(!user)throw new AppError(401,"Meld u eerst aan.");const {id}=await context.params;const {action}=z.object({action:z.enum(["stop","pause","resume"])}).parse(await request.json());return Response.json(await voiceControl(idSchema.parse(id),user.id,action));}catch(error){return errorResponse(error);}}
export async function GET(request:Request,context:Context){try{const user=await currentUser(request.headers);if(!user)throw new AppError(401,"Meld u eerst aan.");const {id}=await context.params;const rows=await query("SELECT id,status,transcript,task_ids,deadline_at FROM voice_sessions WHERE id=$1 AND user_id=$2",[idSchema.parse(id),user.id]);if(!rows.length)throw new AppError(404,"Gesprek niet gevonden.");return Response.json(rows[0],{headers:{"Cache-Control":"no-store"}});}catch(error){return errorResponse(error);}}
