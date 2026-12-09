import {sleep} from 'workflow';
import {continuousSlots,officeInstant,addOfficeDay} from '@/lib/office-clock';
async function slots(day:string){'use step';return {future:continuousSlots(day).filter(slot=>new Date(slot.at).getTime()>Date.now()),end:officeInstant(addOfficeDay(day),0).toISOString()};}
async function tick(day:string,generation:number){
 'use step';
 console.log('Agency office tick',day,generation);
 const {officeTick}=await import('@/lib/office-operations');
 const {pumpOfficeQueue}=await import('@/lib/office-scheduler');
 const result=await officeTick(day,generation);
 if(result.status==='open'){
  const {communicationCycle}=await import('@/lib/communication-cycle');
  await communicationCycle();
  await pumpOfficeQueue();
 }
 return result;
}
tick.maxRetries=3;
export async function officeDayWorkflow(day:string,generation:number){
 'use workflow';
 // Durable sleeps release the server; an open browser or local PC is unnecessary.
 const timeline=await slots(day);
 const initial=await tick(day,generation);
 if(initial.status==='superseded'||initial.status==='closed')return initial;
 for(const slot of timeline.future){
  while(new Date(slot.at).getTime()>Date.now())await sleep(new Date(slot.at));
  const result=await tick(day,generation);
  if(result.status==='superseded'||result.status==='closed')return result;
 }
 while(new Date(timeline.end).getTime()>Date.now())await sleep(new Date(timeline.end));
 return tick(day,generation);
}
