import {randomUUID} from "node:crypto";
import {database,type SqlClient} from "@/lib/db";
import {departments,retired} from "../catalogue";
import {advance,type Result} from "../store";
import {brief,discover,internalReview,routes,sha,specialists,streams,type Observation} from "./research";
import {publishReports} from "./report";
import {offerResult} from "./offers";
import {halted} from "./control";
type Job={id:string;kind:"discover"|"analyse";department:string;worker:string;lease:string;attempts:number;
  input:{stream?:keyof typeof streams;observation?:string;sourceTask?:string;digest?:string;offer?:string}};
async function enqueue(tx:SqlClient,id:string,kind:Job["kind"],dept:string,input:Job["input"],now:Date){
  await tx.query(`INSERT INTO ventures.ops_jobs(id,kind,department,worker,input,due) VALUES($1,$2,$3,$4,$5::jsonb,$6)
    ON CONFLICT DO NOTHING`,[id,kind,dept,dept+"-"+specialists[dept],JSON.stringify(input),now]);
}
async function plan(tx:SqlClient,now:Date){
  const bucket=Math.floor(now.getTime()/(6*3600000));
  for(const [stream,group] of Object.entries(streams))await enqueue(tx,"scan:"+stream+":"+bucket,"discover",group.dept,{stream:stream as keyof typeof streams},now);
  const baselines=(await tx.query<{id:string;department:string;result:Result}>(`SELECT id,department,result FROM ventures.tasks
    WHERE id LIKE '005-%' AND status IN ('review','completed') AND result IS NOT NULL`)).rows;
  for(const task of baselines){
    if(retired[task.department])continue;
    const digest=sha(JSON.stringify([task.result,internalReview(task.department,now.toISOString().slice(0,10))]));
    await enqueue(tx,"dossier:"+task.id+":"+digest,"analyse",task.department,{sourceTask:task.id,digest},now);
  }
  // Work still waiting for a stopped department is closed without running; finished work stays as it was.
  await tx.query(`UPDATE ventures.ops_jobs SET status='done',done_at=$2,detail='Afdeling gestopt door de eigenaar',result='{"skipped":true}'::jsonb,lease=NULL,expires=NULL
    WHERE department=ANY($1::text[]) AND status IN ('queued','running')`,[Object.keys(retired),now]);
  const expired=(await tx.query<{id:string}>(`UPDATE ventures.ops_jobs SET status='failed',detail='Uitvoering herhaaldelijk onderbroken',lease=NULL,expires=NULL
    WHERE status='running' AND expires<=$1 AND attempts>=3 RETURNING id`,[now])).rows;
  for(const row of expired)await alert(tx,row.id,"Drie verlopen taakleases. Controleer de bron en de worker.");
  return publishReports(tx,now);
}
async function alert(tx:SqlClient,id:string,body:string){
  await tx.query("INSERT INTO ventures.ops_alerts(id,body) VALUES($1,$2) ON CONFLICT DO NOTHING",[id,body]);
}
async function claim(now:Date){
  return (await database()).transaction(async tx=>(await tx.query<Job>(`WITH candidate AS (
    SELECT id FROM ventures.ops_jobs WHERE ((status='queued' AND due<=$1) OR (status='running' AND expires<=$1))
    AND attempts<3 ORDER BY due,id LIMIT 1 FOR UPDATE SKIP LOCKED)
    UPDATE ventures.ops_jobs j SET status='running',attempts=attempts+1,lease=$2,expires=$1::timestamptz+interval '90 seconds'
    FROM candidate WHERE j.id=candidate.id RETURNING j.*`,[now,randomUUID()])).rows[0]);
}
async function recordObservation(tx:SqlClient,n:Observation,now:Date){
  const key=n.reference==="774824-2026"?"de-paderborn-6254":"ted-"+n.reference;
  const id=key+":"+sha(JSON.stringify(n));
  await tx.query(`INSERT INTO ventures.opportunities(id,title,source,facts,checked) VALUES($1,$2,$3,$4,$5)
    ON CONFLICT(id) DO UPDATE SET checked=excluded.checked,title=excluded.title,facts=excluded.facts
      WHERE ventures.opportunities.checked<=excluded.checked`,
    [key,n.title,n.url,n.buyer+" · "+n.kind,now.toISOString().slice(0,10)]);
  const created=await tx.query("INSERT INTO ventures.ops_observations(id,opportunity,body,observed_at) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id",
    [id,key,JSON.stringify(n),now]);
  if(!created.rows.length)return 0;
  for(const dept of routes(n))await enqueue(tx,"onderzoek:"+dept+":"+id,"analyse",dept,{observation:id},now);
  return 1;
}
async function analyse(tx:SqlClient,j:Job,now:Date){
  let task=j.input.sourceTask;
  let result:Result;
  if(j.input.offer){
    const offer=await offerResult(tx,j.input.offer,j.department,now);
    task=offer.task;
    result=offer.result;
  }else if(j.input.observation){
    const row=(await tx.query<{opportunity:string;body:Observation;observed_at:Date}>("SELECT opportunity,body,observed_at FROM ventures.ops_observations WHERE id=$1",[j.input.observation])).rows[0];
    result=brief(j.department,row.body);
    result.evidence[0].observed=new Date(row.observed_at).toISOString().slice(0,10);
    task="007-"+sha(row.opportunity+"|"+j.department).slice(0,32);
    const lead=streams[row.body.stream].dept;
    const owner=j.department===lead?null:lead;
    await tx.query(`INSERT INTO ventures.tasks(id,department,title,created_by,from_department,reason,due,opportunity,status,next_step,result)
      VALUES($1,$2,$3,$4,$5,$6,$7::timestamptz+interval '2 days',$8,'review',4,$9::jsonb) ON CONFLICT(opportunity,department) DO NOTHING`,
      [task,j.department,row.body.title,lead+"-manager",owner,result.next,now,row.opportunity,JSON.stringify(result)]);
    task=(await tx.query<{id:string}>("SELECT id FROM ventures.tasks WHERE opportunity=$1 AND department=$2",[row.opportunity,j.department])).rows[0].id;
  }else{
    if(!task)throw Error("Opdracht ontbreekt.");
    result=internalReview(j.department,now.toISOString().slice(0,10));
  }
  const state=(await tx.query<{status:string}>("SELECT status FROM ventures.tasks WHERE id=$1 FOR UPDATE",[task])).rows[0];
  if(!state||["paused","cancelled"].includes(state.status))return {task,skipped:true};
  const manager=j.department+"-manager";
  if(state.status==="review" && !j.input.sourceTask)
    await tx.query("UPDATE ventures.tasks SET result=$2::jsonb,updated_at=now() WHERE id=$1",[task,JSON.stringify(result)]);
  await tx.query(`INSERT INTO ventures.events(task,actor,kind,detail) VALUES
    ($1,$2,'007_assignment',$3),($1,$4,'007_result',$5),($1,$2,'007_review',$6)`,
    [task,manager,"Interne brontoets voor "+j.worker,j.worker,result.next,
      result.evidence.length+" bronverwijzingen gecontroleerd; "+result.gaps.length+" open controlepunten."]);
  const division=departments.find(d=>d.id===j.department)!.division;
  await tx.query("INSERT INTO ventures.events(task,actor,kind,detail) VALUES($1,$2,'007_division_review',$3)",
    [task,division,result.gaps.length?"Open punten doorgezet voor beoordeling.":"Dossier beschikbaar voor besluitvorming."]);
  return {task,manager,division,result};
}
async function execute(j:Job,now:Date,request:typeof fetch){
  try{
    const notices=j.kind==="discover"?await discover(j.input.stream!,now,request):null;
    await (await database()).transaction(async tx=>{
      const lock=await tx.query("SELECT id FROM ventures.ops_jobs WHERE id=$1 AND lease=$2 AND status='running' FOR UPDATE",[j.id,j.lease]);
      if(!lock.rows.length)return;
      let result:unknown;
      if(notices){
        let added=0;
        for(const n of notices)added+=await recordObservation(tx,n,now);
        result={observed:notices.length,newRevisions:added,stream:j.input.stream,source:"TED"};
      }else result=await analyse(tx,j,now);
      await tx.query("UPDATE ventures.ops_jobs SET status='done',done_at=$2,result=$3::jsonb,detail=NULL,lease=NULL,expires=NULL WHERE id=$1",
        [j.id,now,JSON.stringify(result)]);
      await tx.query("UPDATE ventures.ops_alerts SET resolved_at=$2 WHERE id=$1 AND resolved_at IS NULL",[j.id,now]);
      await tx.query(`INSERT INTO ventures.ops_usage(id,department,category,period,reserved,actual,evidence)
        VALUES($1,$2,$3,date_trunc('month',$4::timestamptz AT TIME ZONE 'Europe/Brussels')::date,0,0,$1) ON CONFLICT DO NOTHING`,
        [j.id,j.department,notices?"public-search":"internal",now]);
    });
  }catch(error){
    const message=error instanceof Error && /^TED HTTP \d{3}$/.test(error.message)?error.message:"Onderzoek onderbroken; bron of gegevensverwerking controleren.";
    await (await database()).transaction(async tx=>{
      const final=j.attempts>=3;
      const changed=await tx.query(`UPDATE ventures.ops_jobs SET status=$3,detail=$4,lease=NULL,expires=NULL,due=$5
        WHERE id=$1 AND lease=$2 RETURNING id`,[j.id,j.lease,final?"failed":"queued",message,new Date(now.getTime()+60000*j.attempts**2)]);
      if(final && changed.rows.length)await alert(tx,j.id,message);
    });
  }
}
export async function tick(options:{now?:Date;request?:typeof fetch;maxJobs?:number}={}){
  const time=()=>options.now??new Date();
  const db=await database();
  const now=time();
  if(await halted(db)){
    // The process stays observable while stopped, but plans, claims and advances nothing.
    await db.query("UPDATE ventures.ops_clock SET last_tick=GREATEST(last_tick,$1) WHERE singleton",[now]);
    return {processed:0,reports:0,halted:true};
  }
  const reports=await db.transaction(tx=>plan(tx,now));
  let processed=0;
  const max=Math.min(40,Math.max(0,options.maxJobs??16));
  for(let i=0;i<max;i++){
    if(await halted(db))break;
    const job=await claim(time());
    if(!job)break;
    await execute(job,time(),options.request??fetch);processed++;
  }
  // Resume existing internal 005 tasks through their normal persisted state machine.
  for(let i=0;i<4;i++)if(!await advance())break;
  const end=time();
  await db.transaction(async tx=>{
    await tx.query("UPDATE ventures.ops_clock SET last_tick=GREATEST(last_tick,$1) WHERE singleton",[end]);
    await tx.query(`INSERT INTO ventures.ops_samples(minute,observed_at,processed) VALUES(date_trunc('minute',$1::timestamptz),$1,$2)
      ON CONFLICT(minute) DO UPDATE SET processed=ventures.ops_samples.processed+excluded.processed,observed_at=GREATEST(ventures.ops_samples.observed_at,excluded.observed_at)`,[end,processed]);
  });
  return {processed,reports,halted:false};
}
