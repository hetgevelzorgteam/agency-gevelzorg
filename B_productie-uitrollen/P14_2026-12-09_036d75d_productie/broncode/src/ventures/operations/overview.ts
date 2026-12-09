import {database} from "@/lib/db";
import {recordedCash} from "../ledger";
import type {ReportLine} from "./report";
import {control,heartbeatSeconds} from "./control";
import {localSchedule} from "./local";
import type {Result} from "../store";
export type Latest={id:string;department:string;title:string;status:string;updated:string;result:Result};
export async function overview(){
  const db=await database();
  if(!(await db.query<{ready:boolean}>("SELECT to_regclass('ventures.ops_commercial') IS NOT NULL AND to_regclass('ventures.ops_control') IS NOT NULL AS ready")).rows[0].ready)return null;
  const stop=await control(db);
  const clock=(await db.query<{last_tick:string|null;healthy:boolean;next_scan:string}>(`SELECT last_tick::text,
    last_tick>now()-make_interval(secs=>$1) healthy,to_timestamp((floor(extract(epoch FROM now())/21600)+1)*21600)::text next_scan FROM ventures.ops_clock`,[heartbeatSeconds()])).rows[0];
  const rows=(await db.query<{id:string;manager:string;team:string[];running:number;queued:number;done:number;signals:number;review:number;faults:number;
    cost:string;reserve:string;next:string|null;cap:number}>(`SELECT d.id,p.name manager,
    ARRAY(SELECT name FROM ventures.people WHERE manager=p.id ORDER BY id) team,
    (SELECT count(*)::int FROM ventures.ops_jobs WHERE department=d.id AND status='running' AND expires>now()) running,
    (SELECT count(*)::int FROM ventures.ops_jobs WHERE department=d.id AND (status='queued' OR (status='running' AND expires<=now()))) queued,
    (SELECT count(*)::int FROM ventures.ops_jobs WHERE department=d.id AND status='done' AND result ? 'result') done,
    (SELECT count(DISTINCT opportunity)::int FROM ventures.tasks WHERE department=d.id) signals,
    (SELECT count(*)::int FROM ventures.tasks WHERE department=d.id AND status='review') review,
    (SELECT count(*)::int FROM ventures.ops_alerts a JOIN ventures.ops_jobs j ON j.id=a.id WHERE department=d.id AND resolved_at IS NULL) faults,
    (SELECT coalesce(sum(actual),0)::text FROM ventures.ops_usage WHERE department=d.id) cost,
    (SELECT coalesce(sum(reserved),0)::text FROM ventures.ops_usage WHERE department=d.id AND actual IS NULL) reserve,
    (SELECT min(CASE WHEN status='queued' THEN due ELSE expires END)::text FROM ventures.ops_jobs WHERE department=d.id AND status IN ('queued','running')) next,
    COALESCE(l.cents,0) cap FROM ventures.departments d JOIN ventures.people p ON p.id=d.id||'-manager'
    LEFT JOIN ventures.ops_limits l ON l.scope=d.id ORDER BY d.brand`)).rows;
  const commercial=(await db.query<{department:string;stage:string;n:number;amount:string|null}>(`SELECT department,stage,count(*)::int n,
    CASE WHEN count(*)=count(amount_cents) THEN sum(amount_cents)::text END amount FROM ventures.ops_commercial GROUP BY department,stage`)).rows;
  const company=(await db.query<{cents:number}>("SELECT cents FROM ventures.ops_limits WHERE scope='company'")).rows[0].cents;
  const alerts=(await db.query<{id:string;body:string;raised_at:string}>("SELECT id,body,raised_at::text FROM ventures.ops_alerts WHERE resolved_at IS NULL ORDER BY raised_at DESC LIMIT 100")).rows;
  const reports=(await db.query<{cutoff:string;body:ReportLine[]}>("SELECT cutoff::text,body FROM ventures.ops_reports ORDER BY ventures.ops_reports.cutoff DESC LIMIT 62")).rows;
  const work=(await db.query<{id:string;department:string;worker:string;status:string;detail:string|null;result:{task?:string;result?:{next:string}}|null}>(`SELECT id,department,worker,status,detail,result FROM ventures.ops_jobs
    ORDER BY COALESCE(done_at,due) DESC,id LIMIT 40`)).rows;
  const cash=await Promise.all(rows.map(async d=>[d.id,await recordedCash(d.id,db)] as const));
  // Per department: the three most recent stored results with their sources, and the open points that block a next step.
  const results=(await db.query<Latest>(`SELECT id,department,title,status,updated_at::text updated,result FROM (
    SELECT t.*,row_number() OVER (PARTITION BY department ORDER BY updated_at DESC,id) n FROM ventures.tasks t
    WHERE result IS NOT NULL AND status<>'cancelled') x WHERE n<=3 ORDER BY department,n`)).rows;
  const latest:Record<string,Latest[]>={};
  for(const r of results)(latest[r.department]??=[]).push(r);
  const blockers:Record<string,string[]>={};
  for(const [dept,list] of Object.entries(latest))blockers[dept]=[...new Set(list.flatMap(r=>r.result.gaps))].slice(0,6);
  return {control:stop,clock,rows,company,commercial,reports,alerts,work,cash:Object.fromEntries(cash),latest,blockers,schedule:localSchedule()};
}
