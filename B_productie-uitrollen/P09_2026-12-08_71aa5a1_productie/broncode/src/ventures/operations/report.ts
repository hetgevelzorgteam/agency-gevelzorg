import type { SqlClient } from "@/lib/db";
export type ReportLine = {department:string; results:number; open_decisions:number; incidents:number; research_cost_cents:string; pending_cost_cents:string;
  new_dossiers?:number; commercial?:Record<string,number>};
export async function publishReports(tx:SqlClient,now:Date){
  const clock=(await tx.query<{report_cursor:Date}>("SELECT report_cursor FROM ventures.ops_clock WHERE singleton FOR UPDATE")).rows[0];
  // Local 08:00 and 20:00 are unambiguous, including DST transition days.
  const due=(await tx.query<{cutoff:Date}>(`SELECT cutoff FROM (
    SELECT (d::date+h) AT TIME ZONE 'Europe/Brussels' AS cutoff FROM
    generate_series(($1::timestamptz AT TIME ZONE 'Europe/Brussels')::date,($2::timestamptz AT TIME ZONE 'Europe/Brussels')::date,interval '1 day') d
    CROSS JOIN (VALUES(time '08:00'),(time '20:00')) AS hours(h)) slots
    WHERE cutoff>$1 AND cutoff<=$2 ORDER BY cutoff LIMIT 8`,[clock.report_cursor,now])).rows;
  for(const {cutoff} of due){
    const lines=(await tx.query<ReportLine>(`SELECT d.id department,
      (SELECT count(*)::int FROM ventures.ops_jobs j WHERE j.department=d.id AND kind='analyse' AND result ? 'result' AND done_at>$1::timestamptz-interval '24 hours' AND done_at<=$1 AND status='done') results,
      (SELECT count(*)::int FROM ventures.tasks t WHERE t.department=d.id AND t.created_at<=$1 AND t.status='review') open_decisions,
      (SELECT count(*)::int FROM ventures.tasks t WHERE t.department=d.id AND t.created_at>$1::timestamptz-interval '24 hours' AND t.created_at<=$1) new_dossiers,
      (SELECT COALESCE(jsonb_object_agg(stage,n),'{}'::jsonb) FROM (SELECT stage,count(*) n FROM ventures.ops_commercial c
        WHERE c.department=d.id AND c.recorded_at>$1::timestamptz-interval '24 hours' AND c.recorded_at<=$1 GROUP BY stage) c) commercial,
      (SELECT count(*)::int FROM ventures.ops_alerts a JOIN ventures.ops_jobs j ON j.id=a.id WHERE j.department=d.id AND a.raised_at>$1::timestamptz-interval '24 hours' AND a.raised_at<=$1) incidents,
      (SELECT COALESCE(sum(actual),0)::text FROM ventures.ops_usage u WHERE u.department=d.id AND u.created_at>$1::timestamptz-interval '24 hours' AND u.created_at<=$1) research_cost_cents,
      (SELECT COALESCE(sum(reserved),0)::text FROM ventures.ops_usage u WHERE u.department=d.id AND u.actual IS NULL AND u.created_at<=$1) pending_cost_cents
      FROM ventures.departments d ORDER BY d.id`,[cutoff])).rows;
    await tx.query("INSERT INTO ventures.ops_reports(cutoff,body) VALUES($1,$2::jsonb) ON CONFLICT DO NOTHING",[cutoff,JSON.stringify(lines)]);
  }
  const last=due.at(-1)?.cutoff;
  if(last)await tx.query("UPDATE ventures.ops_clock SET report_cursor=$1 WHERE singleton",[last]);
  return due.length;
}
