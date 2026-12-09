import {database} from "@/lib/db";
import {install} from "@/ventures/store";
import {importOffer} from "@/ventures/operations/offers";
import {tick} from "@/ventures/operations/worker";
import {reserve,setLimit,settle} from "@/ventures/operations/budget";
import {departments,people} from "@/ventures/catalogue";
import {specialists} from "@/ventures/operations/research";

const expectedProject="prj_4vQ3s8xJCDg9DhLTgtXbXXaPKtLk";
function configure(){
  const connection=process.env.ACCEPTANCE_DATABASE_URL;
  if(process.env.VERCEL_ENV!=="preview"||process.env.VERCEL_PROJECT_ID!==expectedProject||!connection||
     process.env.ACCEPTANCE_NEON_PROJECT_ID!=="restless-cloud-42134964"||new URL(connection).hostname!==process.env.ACCEPTANCE_PGHOST||
     (process.env.DATABASE_URL&&process.env.DATABASE_URL!==connection))throw Error("Acceptatie-isolatie niet bevestigd.");
  process.env.DATABASE_URL=connection;
}
export async function initialize(){
  configure();
  const db=await database();
  await db.transaction(async tx=>{
    await tx.query("SELECT pg_advisory_xact_lock(70117)");
    const exists=(await tx.query<{present:boolean}>("SELECT to_regclass('ventures_test.guard') IS NOT NULL present")).rows[0].present;
    if(exists){
      const g=(await tx.query<{project:string}>("SELECT project FROM ventures_test.guard")).rows[0];
      if(g?.project!==expectedProject)throw Error("Onbekende testomgeving.");
      return;
    }
    const old=await tx.query(`SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE
      n.nspname IN ('public','ventures','ventures_test') AND c.relkind IN ('r','p','v','m','f') LIMIT 1`);
    if(old.rows.length)throw Error("Testdatabase moet leeg zijn.");
    await tx.query("CREATE SCHEMA ventures_test");
    await tx.query(`CREATE TABLE ventures_test.guard(project text PRIMARY KEY,started_at timestamptz,workflow text,submitted_at timestamptz,
      final jsonb,verified_empty boolean NOT NULL,simulated_limit_block boolean NOT NULL DEFAULT false)`);
    await tx.query("INSERT INTO ventures_test.guard(project,verified_empty) VALUES($1,true)",[expectedProject]);
  });
  await db.query(`CREATE TABLE IF NOT EXISTS ventures_test.source_calls(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    observed_at timestamptz NOT NULL DEFAULT now(),http_status integer NOT NULL,source text NOT NULL)`);
  await install();
}
export async function submit(dispatch:()=>Promise<string>){
  await initialize();const db=await database();
  return db.transaction(async tx=>{
    const {rows:[g]}=await tx.query<{workflow:string|null}>("SELECT workflow FROM ventures_test.guard FOR UPDATE");
    if(g.workflow)return g.workflow;
    const run=await dispatch();
    await tx.query("UPDATE ventures_test.guard SET workflow=$1,submitted_at=now()",[run]);
    return run;
  });
}
const fixtureRequest:typeof fetch=async(_url,init)=>{
  const db=await database();
  const fail=await db.query(`SELECT id FROM ventures.ops_jobs WHERE id='TEST-incident' AND status='running' AND EXISTS
    (SELECT 1 FROM ventures_test.guard WHERE NOT EXISTS (SELECT 1 FROM ventures.ops_alerts WHERE id='TEST-incident'))`);
  if(fail.rows.length){
    await db.query("INSERT INTO ventures_test.source_calls(http_status,source) VALUES(503,'synthetic-tender')");
    return new Response(null,{status:503});
  }
  const query=JSON.parse(String(init?.body)).query as string;
  const stream=query.includes("34130000")?1:query.includes("45261900")?2:3;
  const now=new Date(),bucket=Math.floor(now.getTime()/21600000);
  await db.query("INSERT INTO ventures_test.source_calls(http_status,source) VALUES(200,'synthetic-tender')");
  return Response.json({notices:[0,1].map(i=>({"publication-number":String(bucket*10+stream*2+i)+"-"+now.getUTCFullYear(),
    "notice-type":i?"can-standard":"cn-standard","notice-title":{eng:"TEST · synthetische onderzoeksopdracht "+stream+"-"+i},
    "buyer-name":{eng:["TEST · interne koper"]},"buyer-country":["BEL"],"publication-date":now.toISOString().slice(0,10),
    "winner-name":i?{eng:["TEST · interne aanbieder"]}:null}))});
};
async function fixtures(day:string){
  const db=await database();
  const row=(await db.query<{started_at:Date|null}>("SELECT started_at FROM ventures_test.guard")).rows[0];
  if(!row.started_at){
    await setLimit("company",100,"test-eigenaar");await setLimit("market",50,"test-eigenaar");
    await reserve("TEST-reservering","market","simulatie",50);
    let blocked=false;
    try{await reserve("TEST-boven-limiet","market","simulatie",1);}catch(e){if(e instanceof Error&&e.message==="Budgetruimte ontbreekt.")blocked=true;else throw e;}
    if(!blocked)throw Error("Testlimiet liet overschrijding toe.");
    await db.transaction(async tx=>{
      await settle(tx,"TEST-reservering",30,"TEST-kostenbewijs");
      await tx.query(`INSERT INTO ventures.ops_jobs(id,kind,department,worker,input,due,status,attempts,lease,expires) VALUES
        ('TEST-verlopen-lease','discover','trading','trading-1','{"stream":"goods"}',now(),'running',1,'TEST-onderbreking',now()+interval '70 seconds'),
        ('TEST-incident','discover','connect','connect-3','{"stream":"building"}',now(),'queued',0,NULL,NULL) ON CONFLICT DO NOTHING`);
      await tx.query("UPDATE ventures_test.guard SET started_at=coalesce(started_at,clock_timestamp()),simulated_limit_block=true");
    });
  }
  const repaired=await db.query(`UPDATE ventures.ops_jobs SET status='queued',attempts=0,due=now() WHERE id='TEST-incident' AND status='failed'
    AND EXISTS(SELECT 1 FROM ventures.ops_alerts WHERE id='TEST-incident' AND resolved_at IS NULL) RETURNING id`);
  const present=await db.query("SELECT 1 FROM ventures.ops_offers WHERE body->>'verified'=$1 AND body->>'sku'='TEST-001' LIMIT 1",[day]);
  if(!present.rows.length)await importOffer({department:"market",source:"https://supplier.example.invalid/test",sku:"TEST-001",item:"TEST · tas",supplier:"TEST · leverancier",
    country:"BE",verified:day,promiseDate:day,stock:9,arrival:day,specification:"TEST-SPEC",safetyEvidence:"https://supplier.example.invalid/proef",
    euOperator:"TEST",taxTreatment:"TEST",returnAddress:"TEST",localDemandEvidence:"https://supplier.example.invalid/vraag",
    sellingPriceCents:1000,costs:{netSales:1000,wholesale:500,transport:50,payment:20,packaging:20,advertising:0,returns:0,other:0}},"test-harnas");
  return repaired.rows.length;
}
export async function status(){
  configure();const db=await database();
  const {rows:[g]}=await db.query<{started_at:Date|null;workflow:string;final:Record<string,unknown>|null;verified_empty:boolean;simulated_limit_block:boolean}>("SELECT * FROM ventures_test.guard");
  if(g.final)return g.final;
  const {rows:[stats]}=await db.query<{hours:number;minutes:number;gap:number;first:Date|null;last:Date|null}>(`WITH s AS (SELECT observed_at,lag(observed_at) OVER(ORDER BY observed_at) p FROM ventures.ops_samples)
    SELECT min(observed_at) first,max(observed_at) last,count(*)::int minutes,coalesce(extract(epoch FROM max(observed_at)-min(observed_at))/3600,0)::float hours,
    coalesce(max(extract(epoch FROM observed_at-p)),0)::float gap FROM s`);
  const staff=(await db.query<{id:string;manager:string;department:string|null;instructions:string;title:string;actions:number}>(`SELECT p.id,p.title,p.manager,p.department,p.instructions,
    (SELECT count(*)::int FROM ventures.events e WHERE e.actor=p.id) actions FROM ventures.people p ORDER BY p.id`)).rows.map(p=>{
      const reference=people.find(x=>x.id===p.id);
      return {id:p.id,role:p.title,manager:p.manager,department:p.department,recordedActions:p.actions,
        executable:p.department&&(p.id===p.department+"-"+specialists[p.department]||p.id===p.department+"-2"||
          (["market","stock","trading"].includes(p.department)&&p.id===p.department+"-4")),
        valid:!!reference&&reference.manager===p.manager&&p.instructions.length>0&&reference.title===p.title};
    });
  const work=(await db.query<{department:string;analyses:number;handovers:number}>(`SELECT d.id department,
    (SELECT count(*)::int FROM ventures.ops_jobs j WHERE j.department=d.id AND j.result ? 'result') analyses,
    (SELECT count(*)::int FROM ventures.tasks t WHERE t.department=d.id AND t.from_department IS NOT NULL) handovers
    FROM ventures.departments d ORDER BY d.id`)).rows;
  const {rows:[checks]}=await db.query<{scans:number;observations:number;reports:number;alerts:number;recovered:boolean;reclaimed:boolean;simulated_cost:number;payments:number}>(`SELECT
    (SELECT count(*)::int FROM ventures.ops_jobs WHERE kind='discover' AND status='done') scans,
    (SELECT count(*)::int FROM ventures.ops_observations) observations,
    (SELECT count(*)::int FROM ventures.ops_reports) reports,
    (SELECT count(*)::int FROM ventures.ops_alerts WHERE resolved_at IS NULL) alerts,
    EXISTS(SELECT 1 FROM ventures.ops_alerts WHERE id='TEST-incident' AND resolved_at IS NOT NULL) recovered,
    EXISTS(SELECT 1 FROM ventures.ops_jobs WHERE id='TEST-verlopen-lease' AND status='done' AND attempts>=2) reclaimed,
    (SELECT actual FROM ventures.ops_usage WHERE id='TEST-reservering') simulated_cost,
    (SELECT count(*)::int FROM ventures.attributions) payments`);
  const slots=(await db.query("SELECT cutoff,created_at,body FROM ventures.ops_reports ORDER BY cutoff")).rows;
  const sourceCalls=(await db.query("SELECT source,http_status,count(*)::int requests FROM ventures_test.source_calls GROUP BY source,http_status ORDER BY http_status")).rows;
  const incidents=(await db.query("SELECT id,body,raised_at,resolved_at FROM ventures.ops_alerts ORDER BY raised_at")).rows;
  const queue=(await db.query("SELECT status,count(*)::int jobs FROM ventures.ops_jobs GROUP BY status ORDER BY status")).rows;
  const handovers=(await db.query(`SELECT from_department,department,count(*)::int dossiers FROM ventures.tasks
    WHERE from_department IS NOT NULL GROUP BY from_department,department ORDER BY from_department,department`)).rows;
  const paid=(await db.query<{n:number}>("SELECT count(*)::int n FROM ventures.ops_usage WHERE category NOT IN ('public-search','internal','simulatie') AND actual>0")).rows[0].n;
  const criteria={duur:stats.hours>=24,metingen:stats.minutes>=1400,maximaleOnderbreking:stats.gap<=150,
    organisatie:staff.length===72&&staff.every(p=>p.valid)&&departments.every(d=>staff.filter(p=>p.manager===d.id+"-manager").length===6),
    managers:work.length===10&&work.every(d=>d.analyses>0),overdrachten:work.some(d=>d.handovers>0),bronnen:checks.scans>=6&&checks.observations>0,
    klokrapporten:checks.reports>=2,herstel:checks.recovered&&checks.reclaimed&&checks.alerts===0,
    kosten:g.simulated_limit_block&&checks.simulated_cost===30&&checks.payments===0};
  return {label:"Acceptatie met uitsluitend synthetische bedrijfsgegevens",workflow:g.workflow,verifiedEmpty:g.verified_empty,
    infrastructure:{project:expectedProject,neon:process.env.ACCEPTANCE_NEON_PROJECT_ID,region:process.env.VERCEL_REGION,deployment:process.env.VERCEL_DEPLOYMENT_ID},
    queue,incidents,handovers,
    started:g.started_at,measured:stats,checks,criteria,departments:work,profiles:staff,reports:slots,fixtureCalls:sourceCalls,registeredPaidUsageLines:paid,
    billing:"De 30 eurocent is een testboeking. Vercel-resourceverbruik wordt apart gemeten in de teamfacturatie.",verdict:stats.hours<24?"running":Object.values(criteria).every(Boolean)?"passed":"failed"};
}
export async function runMinute(){
  configure();const db=await database();
  const g=(await db.query<{final:unknown;started_at:Date|null}>("SELECT final,started_at FROM ventures_test.guard")).rows[0];
  if(g.final)return true;
  await fixtures(new Date().toISOString().slice(0,10));await tick({request:fixtureRequest,maxJobs:24});
  if(g.started_at&&Date.now()-new Date(g.started_at).getTime()>=86400000){
    const r=await status();
    if(r.verdict!=="running"){
      await db.query("UPDATE ventures_test.guard SET final=$1::jsonb WHERE final IS NULL",[JSON.stringify(r)]);
      return true;
    }
  }
  return false;
}
