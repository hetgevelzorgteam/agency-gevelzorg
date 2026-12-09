import {query,one,closeDatabase} from '../src/lib/db';
try{
 const jobs=await query("SELECT a.id,a.title,a.work_kind,a.status,a.run_id,(SELECT count(*)::int FROM source_records s WHERE s.task_id=a.id) sources,(SELECT count(*)::int FROM usage_records u WHERE u.task_id=a.id) provider_calls,(SELECT COALESCE(sum(cost_micro_usd),0)::text FROM usage_records u WHERE u.task_id=a.id) estimated_micro_usd FROM assignments a WHERE operational_day IS NOT NULL AND work_kind LIKE 'office_%' ORDER BY created_at");
 const held=await one("SELECT count(*)::int count,COALESCE(sum(amount_micro_usd),0)::text amount_micro_usd FROM reservations WHERE status='reserved'");
 console.log(JSON.stringify({jobs,held}));
}finally{await closeDatabase();}
