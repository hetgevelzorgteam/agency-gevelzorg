import { currentUser } from "@/lib/auth";
import { digitalRegister,registerFilename } from "@/ventures/product";
export async function GET() {
  const user = await currentUser();
  if (user?.role !== "owner") return new Response(null,{status:user?403:401});
  return new Response(digitalRegister(),{headers:{"Content-Type":"text/csv; charset=utf-8",
    "Content-Disposition":'attachment; filename="' + registerFilename + '"',"Cache-Control":"private, no-store"}});
}
