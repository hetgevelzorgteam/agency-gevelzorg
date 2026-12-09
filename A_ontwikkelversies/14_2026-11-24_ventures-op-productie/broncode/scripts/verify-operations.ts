import {chromium,request} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
const baseURL=process.env.AGENCY_VERIFY_URL,pin=process.env.AGENCY_VERIFY_PIN;
if(baseURL!=='https://agency-de-lille.vercel.app'||!pin)throw new Error('Bestaande productie-URL en geautoriseerde PIN vereist.');
const client=await request.newContext({baseURL});
let authenticated=false;
try{
 if((await client.get('/api/agency/operations')).status()!==401)throw new Error('Operationele gegevens zijn niet afgeschermd.');
 const login=await client.post('/api/pin',{headers:{origin:baseURL},data:{pin}});if(!login.ok())throw new Error('Aanmelding mislukt: '+login.status());authenticated=true;
 if(process.argv.includes('--start-day')){
  if(!process.env.CRON_SECRET)throw new Error('De bestaande schedulercredential ontbreekt.');
  const boot=await client.get('/api/cron/commercial',{headers:{authorization:'Bearer '+process.env.CRON_SECRET}});if(!boot.ok())throw new Error('Serverdagstart mislukt: '+boot.status());
  const value=await boot.json();console.log(JSON.stringify({dayStart:value}));
 }
 let data=await(await client.get('/api/agency/operations')).json();
 if(data.people.length!==23||data.people.filter((p:any)=>p.role==='specialist').length!==19||!data.policy.enabled||!data.policy.infrastructureApproved||data.policy.dailyAiLimitMicroUsd!==2000000)throw new Error('De bestaande profielen of goedgekeurde begrenzing ontbreken.');
 if(process.argv.includes('--await-work')){
  for(let i=0;i<36;i++){
   const s=await(await client.get('/api/agency/snapshot')).json();const jobs=s.tasks.filter((t:any)=>t.operational_day===data.day&&t.work_kind.startsWith('office_'));
   const states=jobs.map((t:any)=>({id:t.id,kind:t.work_kind,status:t.status}));console.log(JSON.stringify({work:states}));
   if(jobs.length>=4&&jobs.every((t:any)=>['completed','waiting_configuration','waiting_budget','failed'].includes(t.status)))break;
   await new Promise(resolve=>setTimeout(resolve,15000));
  }
  data=await(await client.get('/api/agency/operations')).json();
 }
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const context=await browser.newContext({storageState:await client.storageState(),viewport:{width:1440,height:1050}}),page=await context.newPage();const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(baseURL+'/office/operations',{waitUntil:'networkidle'});await page.getByRole('heading',{name:'Serverplanning en kosten'}).waitFor();await mkdir('test-results/production-operations',{recursive:true});await page.screenshot({path:'test-results/production-operations/directiekamer.png',fullPage:true});
  await page.setViewportSize({width:390,height:844});if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw new Error('Directiekamer past niet op telefoon.');
  for(const tab of ['Medewerkers & overdrachten','Dagrapporten','Projectkansen','Bedrijfsdocumenten']){await page.getByRole('button',{name:tab,exact:true}).click();if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw new Error(tab+' past niet op telefoon.');}
  await page.screenshot({path:'test-results/production-operations/documenten-mobile.png',fullPage:true});if(errors.length)throw new Error(errors[0]);
 }finally{await browser.close();}
 console.log(JSON.stringify({productionVerified:true,day:data.day,people:data.people.length,specialists:19,officeDays:data.days.map((d:any)=>({day:d.day,status:d.status,runId:d.run_id,heartbeat:d.heartbeat_at})),reports:data.reports.map((r:any)=>({slot:r.slot,createdAt:r.created_at})),counts:data.facts.counts,estimatedDayMicroUsd:data.facts.cost.estimated_micro_usd,openIssues:data.issues.map((i:any)=>({kind:i.kind,taskId:i.task_id})),projectOpportunities:data.opportunities.length,desktopAndMobile:true,externalActions:false}));
}finally{if(authenticated)await client.delete('/api/pin',{headers:{origin:baseURL}});await client.dispose();}
