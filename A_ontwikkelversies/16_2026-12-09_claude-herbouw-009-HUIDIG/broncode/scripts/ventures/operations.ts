import { resolve } from "node:path";
import { mkdir,rename,writeFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { database,closeDatabase } from "../../src/lib/db";
import { install,initialResearch } from "../../src/ventures/store";
import { tick } from "../../src/ventures/operations/worker";

const mode=process.argv[2];
if(!["init-local","init-staging","tick","serve","soak","soak-staging","status"].includes(mode))throw Error("Onbekende uitvoeringsmodus.");
const staging=mode==="soak-staging" || mode==="init-staging";
if(staging && (!process.env.DATABASE_URL || process.env.VENTURES_ENVIRONMENT!=="isolated-staging" || process.env.VERCEL_ENV==="production"))
  throw Error("Een expliciet aangewezen, geïsoleerde stagingdatabase is vereist.");
const trial=process.env.VENTURES_TRIAL??"";
if(trial&&!/^[a-z0-9-]{1,48}$/.test(trial))throw Error("Ongeldige proefnaam.");
const local=resolve(".agency-data/ventures","operations-007"+(trial?"-"+trial:""));
if(mode==="soak"||mode==="init-local"){
  if(process.env.DATABASE_URL||process.env.VERCEL)throw Error("Deze test vereist een afzonderlijke lokale database.");
  process.env.AGENCY_DATA_DIR=local;
}else if(!process.env.DATABASE_URL && !process.env.AGENCY_DATA_DIR)process.env.AGENCY_DATA_DIR=local;
const db=await database();
const status=async()=>{
  const samples=(await db.query<{first:string;last:string;minutes:number;hours:number;gap:number}>(`WITH seq AS(
    SELECT observed_at,lag(observed_at) OVER(ORDER BY observed_at) prev FROM ventures.ops_samples)
    SELECT min(observed_at)::text AS first,max(observed_at)::text AS last,count(*)::int minutes,
    COALESCE(EXTRACT(EPOCH FROM max(observed_at)-min(observed_at))/3600,0)::float hours,
    COALESCE(max(EXTRACT(EPOCH FROM observed_at-prev)),0)::float gap FROM seq`)).rows[0];
  const counts=(await db.query<{jobs:number;scans:number;reports:number;alerts:number;obs:number}>(`SELECT
    (SELECT count(*)::int FROM ventures.ops_jobs WHERE status='done') jobs,
    (SELECT count(*)::int FROM ventures.ops_jobs WHERE kind='discover' AND status='done') scans,
    (SELECT count(*)::int FROM ventures.ops_reports) reports,(SELECT count(*)::int FROM ventures.ops_alerts WHERE resolved_at IS NULL) alerts,
    (SELECT count(*)::int FROM ventures.ops_observations) obs`)).rows[0];
  const elapsed=samples.hours>=24;
  const departments=(await db.query(`SELECT d.brand,d.id,(SELECT count(*)::int FROM ventures.ops_jobs j WHERE
    j.department=d.id AND j.status='done' AND j.result ? 'result') analyses,
    (SELECT count(*)::int FROM ventures.tasks t WHERE t.department=d.id AND t.status='review') open_decisions
    FROM ventures.departments d ORDER BY d.id`)).rows;
  const publications=(await db.query(`SELECT opportunity,body->>'url' source,body->>'buyer' buyer,body->>'title' title,body->>'kind' kind FROM ventures.ops_observations
    ORDER BY observed_at DESC,id LIMIT 5`)).rows;
  return {...samples,...counts,departments,publications,verdict:elapsed?(samples.gap<=150&&samples.minutes>=1400&&counts.scans>=6&&counts.reports>=2&&counts.obs>0&&counts.alerts===0?"passed":"failed"):"running"};
};
try{
  if(mode==="init-local"||mode==="soak"||staging){await install();await initialResearch("Ventures 007 acceptatietest");}
  if(mode==="status")console.log(JSON.stringify(await status()));
  else if(mode==="tick")console.log(JSON.stringify(await tick()));
  else if(mode==="serve"||mode==="soak"||mode==="soak-staging"){
    if(mode==="soak")await mkdir(local,{recursive:true});
    let stopping=false;process.on("SIGTERM",()=>{stopping=true;});process.on("SIGINT",()=>{stopping=true;});
    do{
      const start=Date.now();
      try{
        await tick();
        if(mode==="soak"||mode==="soak-staging"){
          const result=await status();
          if(mode==="soak"){
            await writeFile(resolve(local,"duurtest.tmp"),JSON.stringify(result,null,2),"utf8");
            await rename(resolve(local,"duurtest.tmp"),resolve(local,"duurtest.json"));
          }else console.log(JSON.stringify(result));
          if(result.verdict!=="running"){console.log(JSON.stringify(result));if(result.verdict==="failed")process.exitCode=1;break;}
        }
      }catch{console.error(new Date().toISOString(),"Verwerkingsronde onderbroken. Nieuwe poging volgt.");}
      if(!stopping)await sleep(Math.max(1000,60000-(Date.now()-start)));
    }while(!stopping);
  }
}finally{await closeDatabase();}
