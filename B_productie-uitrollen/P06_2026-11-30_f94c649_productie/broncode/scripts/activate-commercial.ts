import {one,query,closeDatabase} from '../src/lib/db';
import {activateCommercial} from '../src/lib/commercial';
import {processStage} from '../src/lib/agent-engine';
const prepare=process.argv.includes('--prepare-directors');
if(!prepare)throw new Error('Gebruik --prepare-directors voor de expliciet opgedragen interne activering. Geen externe acties.');
try{
 const owner=await one<{user_id:string}>("SELECT user_id FROM roles WHERE role='owner' LIMIT 1");if(!owner)throw new Error('Bestaande eigenaar ontbreekt.');
 const operation=await activateCommercial(owner.user_id);
 if(!operation.existing){
  for(let i=0;i<2;i++){
   await processStage(operation.id,0);
   const state=await one<{status:string;phase:string;error_message:string|null}>('SELECT status,phase,error_message FROM assignments WHERE id=$1',[operation.id]);
   console.log(JSON.stringify({id:operation.id,...state}));
   if(state?.status!=='running')break;
  }
  await query("UPDATE assignments SET status='queued' WHERE id=$1 AND phase='department_dispatch' AND status='running' AND run_id IS NULL",[operation.id]);
 }
 console.log(JSON.stringify({operationId:operation.id,existing:operation.existing,externalActions:false,readyForServerDispatch:true}));
}finally{await closeDatabase();}
