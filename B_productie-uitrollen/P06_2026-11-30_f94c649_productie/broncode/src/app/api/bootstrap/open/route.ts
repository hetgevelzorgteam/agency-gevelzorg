import { NextResponse } from "next/server";
import { hasOwner } from "@/lib/auth";
export async function GET(request:Request){
 const url=new URL(request.url);
 if(process.env.VERCEL||!["localhost","127.0.0.1"].includes(url.hostname))return Response.json({error:"Gebruik de installatiecode voor deze omgeving."},{status:403});
 if(await hasOwner())return NextResponse.redirect(new URL("/login",url));
 if(!process.env.ADMIN_SETUP_TOKEN)return Response.json({error:"De installatiecode is niet geconfigureerd."},{status:503});
 const response=NextResponse.redirect(new URL("/setup",url));
 response.cookies.set("agency-bootstrap",process.env.ADMIN_SETUP_TOKEN,{httpOnly:true,sameSite:"strict",secure:false,path:"/",maxAge:600});
 return response;
}
