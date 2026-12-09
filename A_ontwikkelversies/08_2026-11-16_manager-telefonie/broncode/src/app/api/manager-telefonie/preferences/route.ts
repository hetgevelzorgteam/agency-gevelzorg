import { currentUser } from "@/lib/auth";
import { AppError,errorResponse,requireSameOrigin } from "@/lib/security";
import { preferences } from "@/telephony/policy";
import { issueCode,savePreferences } from "@/telephony/storage";
export async function POST(request:Request) {
  try {
    requireSameOrigin(request);
    const user=await currentUser(request.headers);
    if(user?.role!=="owner") throw new AppError(403,"Alleen de eigenaar heeft toegang.");
    const input=await request.json();
    if(input.action==="code") return Response.json({code:await issueCode(user.id)},{headers:{"Cache-Control":"no-store"}});
    await savePreferences(user.id,preferences.parse(input));
    return Response.json({saved:true});
  } catch(e) {return errorResponse(e);}
}
