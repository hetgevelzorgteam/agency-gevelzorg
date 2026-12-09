import {timingSafeEqual} from 'node:crypto';
import {ensureOfficeDay} from '@/lib/office-scheduler';
import {classifyDatabaseError,currentOutage,noteDatabaseFailure} from '@/lib/db-health';
export const runtime='nodejs';
export const maxDuration=120;
export async function GET(request:Request){
 const secret=process.env.CRON_SECRET;
 const supplied=request.headers.get('authorization')||'';
 const expected='Bearer '+(secret||'');
 if(!secret||Buffer.byteLength(supplied)!==Buffer.byteLength(expected)||!timingSafeEqual(Buffer.from(supplied),Buffer.from(expected)))return Response.json({error:'Niet toegestaan.'},{status:401});
 // A known outage in this instance: answer without waking or retrying the database.
 const known=currentOutage();if(known)return Response.json({status:'database_unavailable',code:known.code,retryAfter:known.retryAfter},{status:503,headers:{'Retry-After':'600'}});
 try{return Response.json(await ensureOfficeDay());}
 catch(error){
  if(!classifyDatabaseError(error))throw error;
  noteDatabaseFailure(error);const outage=currentOutage();
  return Response.json({status:'database_unavailable',code:outage?.code,retryAfter:outage?.retryAfter},{status:503,headers:{'Retry-After':'600'}});
 }
}
