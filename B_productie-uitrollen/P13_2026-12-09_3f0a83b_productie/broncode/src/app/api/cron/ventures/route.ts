import {authorized} from '@/ventures/operations/access';
import {database} from '@/lib/db';
import {appliedVenturesVersions,latestVenturesVersion} from '@/ventures/migrations';
import {tick} from '@/ventures/operations/worker';
import {LOCAL_MAX_JOBS} from '@/ventures/operations/local';
import {classifyDatabaseError,currentOutage,noteDatabaseFailure} from '@/lib/db-health';
export const runtime='nodejs';
export const maxDuration=60;
// Vercel Cron calls this with CRON_SECRET. Nothing runs until the owner sets VENTURES_SCHEDULE=on for the
// environment and the Ventures migration has been applied; the emergency stop inside tick() still applies.
export async function GET(request:Request){
 if(!authorized(request,process.env.CRON_SECRET))return Response.json({error:'Niet toegestaan.'},{status:401});
 if(process.env.VENTURES_SCHEDULE!=='on')return Response.json({status:'schedule_off'});
 const known=currentOutage();if(known)return Response.json({status:'database_unavailable',code:known.code},{status:503,headers:{'Retry-After':'600'}});
 try{
  if(!(await appliedVenturesVersions(await database())).includes(latestVenturesVersion))return Response.json({status:'migration_pending'},{status:409});
  // Same bound online as on the local clock (8 jobs per round), so the hosted database wakes as little as possible.
  return Response.json(await tick({maxJobs:LOCAL_MAX_JOBS}));
 }catch(error){
  if(!classifyDatabaseError(error))throw error;
  noteDatabaseFailure(error);
  return Response.json({status:'database_unavailable',code:currentOutage()?.code},{status:503,headers:{'Retry-After':'600'}});
 }
}
