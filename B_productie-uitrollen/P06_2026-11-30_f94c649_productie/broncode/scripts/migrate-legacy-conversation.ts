import {query,closeDatabase} from '../src/lib/db';
try{
 const rows=await query(`UPDATE assignments SET phase='conversation',work_kind='conversation',agent_id=COALESCE((SELECT agent_id FROM messages WHERE task_id=assignments.id AND role='user' ORDER BY created_at LIMIT 1),'director')
 WHERE id='9c0b721a-ff98-45e5-b120-f0990b621395' AND status='waiting_configuration' AND NOT EXISTS(SELECT 1 FROM artifacts WHERE task_id=assignments.id) RETURNING id`);
 console.log(JSON.stringify({legacyGreetingReclassified:rows.length,newModelCalls:false}));
}finally{await closeDatabase();}
