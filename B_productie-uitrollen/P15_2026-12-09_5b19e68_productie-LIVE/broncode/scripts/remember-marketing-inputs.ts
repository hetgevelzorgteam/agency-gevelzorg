import {one,closeDatabase} from '../src/lib/db';
import {rememberMarketingInputs} from '../src/lib/marketing-inputs';
const operationId=process.argv[2];if(!operationId)throw new Error('Geef de bestaande, gecontroleerde activeringsronde op.');
try{const task=await one<{id:string;company_id:string}>("SELECT id,company_id FROM assignments WHERE operation_id=$1 AND work_kind='commercial_department' AND department_id='marketing' AND status='completed'",[operationId]);if(!task)throw new Error('Het echte marketingrapport is nog niet afgerond.');await rememberMarketingInputs(task.company_id,operationId,task.id);console.log(JSON.stringify({marketingInputsRemembered:true,newModelCalls:false}));}finally{await closeDatabase();}
