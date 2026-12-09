import {query,one,closeDatabase} from '../src/lib/db';
import {controlAssignment,getTask} from '../src/lib/store';
import {processStage} from '../src/lib/agent-engine';
const id=process.argv[2];
if(!id||!process.argv.includes('--bounded-live-check'))throw new Error('Geef de bestaande hoofdopdracht en --bounded-live-check op. Maximaal acht interne stappen; geen advertenties of berichten.');
let claimed=false;
try{
 const owner=await one<{user_id:string}>("SELECT user_id FROM roles WHERE role='owner' LIMIT 1");if(!owner)throw new Error('Eigenaar ontbreekt.');
 let task=await getTask(id);if(task.work_kind!=='commercial_hq')throw new Error('Geen commerciële hoofdopdracht.');
 const held=await one<{count:number}>("SELECT count(*)::int count FROM reservations WHERE status='reserved'");if(held?.count)throw new Error('Er loopt nog een providerstap of kostencontrole. Geen parallelle uitvoerder gestart.');
 if(['failed','waiting_budget','waiting_configuration'].includes(task.status))task=await controlAssignment(id,'retry',owner.user_id);
 const rows=await query("UPDATE assignments SET run_id='bounded-live-check' WHERE id=$1 AND status='queued' AND run_id IS NULL RETURNING id",[id]);
 if(!rows.length)throw new Error('Deze opdracht wordt al beheerd door de server.');claimed=true;
 for(let i=0;i<8;i++){
  const result=await processStage(id,task.generation);
  const leads=await one<{count:number}>("SELECT count(*)::int count FROM leads WHERE company_id='gevelzorg'");
  console.log(JSON.stringify({step:i+1,result:result.status,registeredProspects:leads?.count||0}));
  if(result.status!=='continue')break;
 }
}finally{
 if(claimed)await query("UPDATE assignments SET run_id=NULL,status=CASE WHEN status='running' THEN 'queued' ELSE status END WHERE id=$1 AND run_id='bounded-live-check'",[id]);
 await closeDatabase();
}
