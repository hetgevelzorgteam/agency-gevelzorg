import {chromium,request} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
const baseURL=process.env.AGENCY_VERIFY_URL,pin=process.env.AGENCY_VERIFY_PIN;
if(!baseURL?.startsWith('https://')||!pin)throw new Error('Geef de bedoelde HTTPS-publicatie en de bestaande PIN expliciet op.');
const client=await request.newContext({baseURL});
try{
 const privateCheck=await client.get('/api/agency/snapshot');if(privateCheck.status()!==401)throw new Error('De privé-API is zonder aanmelding bereikbaar of onbeschikbaar: '+privateCheck.status());
 const login=await client.post('/api/pin',{headers:{origin:baseURL},data:{pin}});if(login.status()!==200){const body=await login.json();throw new Error('PIN-aanmelding mislukte: '+login.status()+' '+body.error);}
 const response=await client.get('/api/agency/snapshot');if(!response.ok())throw new Error('Het kantoor kon niet worden geladen: '+response.status());
 const snapshot=await response.json();if(snapshot.employees.length<19||snapshot.user.role!=='owner')throw new Error('De bewaarde kantoorstructuur is onvolledig.');
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const context=await browser.newContext({storageState:await client.storageState(),viewport:{width:1440,height:1050}});
  const page=await context.newPage();const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(baseURL+'/office',{waitUntil:'networkidle'});await page.getByRole('heading',{name:'Van ambitie naar beweging.'}).waitFor();
  await mkdir('test-results/production',{recursive:true});await page.screenshot({path:'test-results/production/agency-office.png',fullPage:true});
  await page.setViewportSize({width:390,height:844});await page.screenshot({path:'test-results/production/agency-mobile.png',fullPage:true});
  if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw new Error('Mobiele pagina loopt buiten beeld.');
  if(errors.length)throw new Error('Clientfout: '+errors[0]);
 }finally{await browser.close();}
 await client.delete('/api/pin',{headers:{origin:baseURL}});
 if((await client.get('/api/agency/snapshot')).status()!==401)throw new Error('Afmelden heeft de sessie niet beëindigd.');
 console.log(JSON.stringify({productionVerified:true,ownerRestored:true,companies:snapshot.companies.length,employees:snapshot.employees.length,tasks:snapshot.tasks.length,firstTaskStatus:snapshot.tasks[0]?.status,desktopAndMobile:true,logoutVerified:true}));
}finally{await client.dispose();}
