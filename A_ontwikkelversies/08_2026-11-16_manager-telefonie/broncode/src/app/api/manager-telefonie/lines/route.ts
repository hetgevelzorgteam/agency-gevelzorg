import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { AppError, errorResponse, requireSameOrigin } from "@/lib/security";
import { changeLine } from "@/telephony/lines";

const input=z.object({company:z.string().max(150),manager:z.string().min(1).max(150),number:z.string().min(1).max(32).nullable(),expected:z.string().max(32).nullable()});
export async function POST(request:Request) {
  try {
    requireSameOrigin(request);
    const user=await currentUser(request.headers);
    if(user?.role!=="owner") throw new AppError(403,"Alleen de eigenaar heeft toegang.");
    const data=input.parse(await request.json());
    await changeLine(user.id,data.company,data.manager,data.number,data.expected);
    return Response.json({saved:true});
  } catch(error) {return errorResponse(error);}
}
