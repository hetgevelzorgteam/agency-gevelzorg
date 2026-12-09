import {authorized} from '@/ventures/operations/access';
import {database} from '@/lib/db';
import {appliedVenturesVersions,latestVenturesVersion} from '@/ventures/migrations';
import {tick} from '@/ventures/operations/worker';
export const runtime='nodejs';
export const maxDuration=60;
// Vercel Cron calls this with CRON_SECRET. Nothing runs until the owner sets VENTURES_SCHEDULE=on for the
// environment and the Ventures migration has been applied; the emergency stop inside tick() still applies.
export async function GET(request:Request){
 if(!authorized(request,process.env.CRON_SECRET))return Response.json({error:'Niet toegestaan.'},{status:401});
 if(process.env.VENTURES_SCHEDULE!=='on')return Response.json({status:'schedule_off'});
 if(!(await appliedVenturesVersions(await database())).includes(latestVenturesVersion))return Response.json({status:'migration_pending'},{status:409});
 return Response.json(await tick({maxJobs:16}));
}
