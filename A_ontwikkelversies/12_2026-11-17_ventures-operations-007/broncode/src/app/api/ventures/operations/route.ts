import {database} from "@/lib/db";
import {authorized} from "@/ventures/operations/access";
import {tick} from "@/ventures/operations/worker";
export const runtime="nodejs";
export const maxDuration=60;
export async function GET(request:Request){
  if(!authorized(request,process.env.VENTURES_WORKER_SECRET))return new Response(null,{status:401});
  const db=await database();
  const {rows}=await db.query<{healthy:boolean;last_tick:string|null}>("SELECT COALESCE(last_tick>now()-interval '150 seconds',false) healthy,last_tick::text FROM ventures.ops_clock");
  return Response.json(rows[0],{status:rows[0]?.healthy?200:503,headers:{"Cache-Control":"no-store"}});
}
export async function POST(request:Request){
  if(!authorized(request,process.env.VENTURES_WORKER_SECRET))return new Response(null,{status:401});
  return Response.json(await tick());
}
