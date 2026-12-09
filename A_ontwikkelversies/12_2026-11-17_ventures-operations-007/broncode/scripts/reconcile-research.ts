import {query,one,closeDatabase} from '../src/lib/db';
import {researchDossier} from '../src/lib/web-research';
import type {Assignment,Employee} from '../src/lib/types';
try{
 const pending=await query<{task_id:string}>("SELECT task_id FROM research_runs WHERE status='uncertain' AND raw_response IS NOT NULL");
 for(const row of pending){const task=await one<Assignment>('SELECT * FROM assignments WHERE id=$1',[row.task_id]);if(!task?.agent_id)continue;const person=await one<Employee>('SELECT * FROM employees WHERE id=$1',[task.agent_id]);if(!person)continue;await researchDossier(task,person);console.log(JSON.stringify({taskId:task.id,reconciledFromSavedResponse:true,newSearchRequest:false}));}
}finally{await closeDatabase();}
