import {chromium,request} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
const baseURL=process.env.AGENCY_VERIFY_URL,pin=process.env.AGENCY_VERIFY_PIN;
if(baseURL!=='https://agency-de-lille.vercel.app'||!pin)throw new Error('Geef de bestaande Agency-publicatie en de geautoriseerde PIN expliciet op.');
const client=await request.newContext({baseURL});
try{
 if((await client.get('/api/agency/commercial')).status()!==401)throw new Error('Commerciële gegevens zijn zonder aanmelding bereikbaar.');
 const login=await client.post('/api/pin',{headers:{origin:baseURL},data:{pin}});if(!login.ok())throw new Error('PIN-aanmelding geweigerd: '+login.status());
 const snapshot=await(await client.get('/api/agency/snapshot')).json();
 const commercial=await(await client.get('/api/agency/commercial')).json();
 if(snapshot.employees.length!==23||commercial.credit?.grant_micro_usd!==98000000||commercial.finance?.cap_cents!==50000||commercial.finance?.stopped!==true)throw new Error('De bewaarde structuur of financiële configuratie is onvolledig.');
 let operationId=snapshot.tasks.find((t:any)=>t.work_kind==='commercial_hq')?.id;
 if(process.argv.includes('--activate')){
  const activated=await client.post('/api/agency/commercial/activate',{headers:{origin:baseURL},data:{}});
  if(!activated.ok())throw new Error('Serveractivering mislukt: '+activated.status());operationId=(await activated.json()).id;
 }
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const context=await browser.newContext({storageState:await client.storageState(),viewport:{width:1440,height:1050}});
  const page=await context.newPage(),errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(baseURL+'/office/commercial',{waitUntil:'networkidle'});
  await page.getByRole('heading',{name:'Beide teams aan het werk'}).waitFor();
  await mkdir('test-results/production-commercial',{recursive:true});
  await page.screenshot({path:'test-results/production-commercial/overview.png',fullPage:true});
  await page.setViewportSize({width:390,height:844});
  if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw new Error('Commercieel overzicht loopt buiten het telefoonscherm.');
  await page.goto(baseURL+'/office/finances',{waitUntil:'networkidle'});
  await page.getByRole('heading',{name:'Gratis OpenAI API-tegoed'}).waitFor();
  await page.screenshot({path:'test-results/production-commercial/finance-mobile.png',fullPage:true});
  if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw new Error('Financiën loopt buiten het telefoonscherm.');
  if(errors.length)throw new Error(errors[0]);
 }finally{await browser.close();}
 await client.delete('/api/pin',{headers:{origin:baseURL}});
 if((await client.get('/api/agency/commercial')).status()!==401)throw new Error('Afmelden beëindigt de sessie niet.');
 console.log(JSON.stringify({productionVerified:true,employees:snapshot.employees.length,grantUsd:98,marketingCapEur:500,operationId,existingReports:snapshot.artifacts.length,desktopAndMobile:true,externalActions:false}));
}finally{await client.dispose();}
