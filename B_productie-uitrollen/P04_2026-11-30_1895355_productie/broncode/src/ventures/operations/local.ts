import {database} from "@/lib/db";
import {appliedVenturesVersions,latestVenturesVersion} from "../migrations";
import {install,initialResearch} from "../store";
import {tick} from "./worker";

// Local Ventures schedule. The agency's local clock (src/lib/local-clock.ts) calls this once per tick, every 10 minutes,
// only while the local app runs on the separate local database. It is not 24/7 hosting.
// Bounds: at most LOCAL_MAX_JOBS jobs per round; TED is queried at most once per stream per 6-hour window (worker plan).
// Only free public sources and fixed rules run here: no paid model, no mail, no contact, no spending.
// The Ventures emergency stop and a central agency pause both halt it (see control.ts).
export const LOCAL_MAX_JOBS = 8;
export const LOCAL_INTERVAL_MINUTES = 10;
export type LocalRun = {status:"not_local"|"schedule_off"|"halted"|"ran"|"error";processed?:number;reports?:number;installed?:boolean;detail?:string;queue?:Queue};
// Queue state after the round: shows in the log whether work succeeds, waits or fails. Counts only, no content.
export type Queue={done:number;queued:number;failed:number;observations:number;sourced:number};

export function localSchedule(){
  const local=!process.env.DATABASE_URL&&!process.env.VERCEL;
  return {local,enabled:local&&process.env.VENTURES_LOCAL_SCHEDULE!=="off"&&process.env.AGENCY_LOCAL_SCHEDULER!=="0",
    intervalMinutes:LOCAL_INTERVAL_MINUTES,maxJobs:LOCAL_MAX_JOBS};
}

// One non-sensitive status line per round in the server log, so a run can be proven without opening the owner screens.
export async function venturesLocalTick(now=new Date(),request:typeof fetch=fetch):Promise<LocalRun>{
  const run=await localRound(now,request);
  if(run.status!=="not_local")console.log("Ventures local clock:",run.status,
    run.processed!==undefined?"processed="+run.processed+" reports="+run.reports+(run.installed?" installed":""):"",
    run.queue?Object.entries(run.queue).map(([k,v])=>k+"="+v).join(" "):"");
  return run;
}
async function localRound(now:Date,request:typeof fetch):Promise<LocalRun>{
  const schedule=localSchedule();
  if(!schedule.local)return {status:"not_local"};
  if(!schedule.enabled)return {status:"schedule_off"};
  try{
    const db=await database();
    let installed=false;
    // Local database only: the explicit migrate script stays the route for any shared or production database.
    if(!(await appliedVenturesVersions(db)).includes(latestVenturesVersion)){await install();installed=true;}
    // The dated 005 research package (sources consulted 16 Nov 2026) is registered once; it is not test data.
    if(!(await db.query("SELECT 1 FROM ventures.tasks WHERE id LIKE '005-%' LIMIT 1")).rows.length)await initialResearch("ventures-lokale-planning");
    const result=await tick({now,request,maxJobs:LOCAL_MAX_JOBS});
    const queue=(await db.query<Queue>(`SELECT
      (SELECT count(*)::int FROM ventures.ops_jobs WHERE status='done') done,
      (SELECT count(*)::int FROM ventures.ops_jobs WHERE status IN ('queued','running')) queued,
      (SELECT count(*)::int FROM ventures.ops_jobs WHERE status='failed') failed,
      (SELECT count(*)::int FROM ventures.ops_observations) observations,
      (SELECT count(*)::int FROM ventures.tasks WHERE result->'evidence'->0->>'url' IS NOT NULL) sourced`)).rows[0];
    return {status:result.halted?"halted":"ran",processed:result.processed,reports:result.reports,installed,queue};
  }catch(error){
    // Message only: never log request data or configuration.
    return {status:"error",detail:String((error as Error)?.message||error).slice(0,300)};
  }
}
