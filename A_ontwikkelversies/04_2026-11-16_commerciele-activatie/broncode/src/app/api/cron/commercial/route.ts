import {timingSafeEqual} from 'node:crypto';
import {dailyCommercial} from '@/lib/daily-commercial';
export const runtime='nodejs';
export const maxDuration=120;
export async function GET(request:Request){
 const secret=process.env.CRON_SECRET;
 const supplied=request.headers.get('authorization')||'';
 const expected='Bearer '+(secret||'');
 if(!secret||Buffer.byteLength(supplied)!==Buffer.byteLength(expected)||!timingSafeEqual(Buffer.from(supplied),Buffer.from(expected)))return Response.json({error:'Niet toegestaan.'},{status:401});
 return Response.json(await dailyCommercial());
}
