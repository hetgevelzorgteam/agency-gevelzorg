import {sleep} from 'workflow';
import {officeSlots} from '@/lib/office-clock';
async function slots(day:string){'use step';return officeSlots(day);}
async function tick(day:string,generation:number){
 'use step';
 console.log('Agency office tick',day,generation);
 const {officeTick}=await import('@/lib/office-operations');
 const {pumpOfficeQueue}=await import('@/lib/office-scheduler');
 const result=await officeTick(day,generation);
 if(result.status==='open')await pumpOfficeQueue();
 return result;
}
tick.maxRetries=3;
export async function officeDayWorkflow(day:string,generation:number){
 'use workflow';
 // Durable sleeps release the server; an open browser or local PC is unnecessary.
 for(const slot of await slots(day)){
  while(new Date(slot.at).getTime()>Date.now())await sleep(new Date(slot.at));
  const result=await tick(day,generation);
  if(result.status==='superseded'||result.status==='closed')return result;
 }
 return {status:'finished'};
}
