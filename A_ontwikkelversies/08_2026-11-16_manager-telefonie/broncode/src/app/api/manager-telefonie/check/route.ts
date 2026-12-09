import {secureEqual} from "@/telephony/policy";
import {notifyOwner} from "@/telephony/alerts";
export async function POST(request:Request) {
  const secret=process.env.CRON_SECRET;
  if(!secret || !secureEqual(request.headers.get("authorization")||"", "Bearer "+secret)) return new Response(null,{status:403});
  return Response.json({status:await notifyOwner()},{headers:{"Cache-Control":"no-store"}});
}
