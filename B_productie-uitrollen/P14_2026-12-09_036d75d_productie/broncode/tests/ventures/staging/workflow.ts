import {sleep} from "workflow";
async function sample(){
  "use step";
  const {runMinute}=await import("./acceptance");
  const stop=await runMinute();
  return {stop,next:Math.floor(Date.now()/60000)*60000+62000};
}
sample.maxRetries=2;
export async function acceptanceWorkflow(){
  "use workflow";
  for(let i=0;i<1500;i++){
    const r=await sample();
    if(r.stop)return;
    await sleep(new Date(r.next));
  }
  throw Error("Maximaal aantal acceptatierondes bereikt.");
}
