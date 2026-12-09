import {spawnSync} from 'node:child_process';
for(const key of ['BETTER_AUTH_SECRET','ADMIN_SETUP_TOKEN','OWNER_EMAIL','AGENCY_PIN_HASH','OPENAI_API_KEY']){
 const value=process.env[key];if(!value)throw new Error('Ontbrekende lokale servervariabele: '+key);
 const result=spawnSync(process.platform==='win32'?'pnpm.cmd':'pnpm',['dlx','vercel@latest','env','add',key,'--environment','production','--sensitive','--force','--scope','het-gevelzorg-team','--yes'],{input:value+'\n',encoding:'utf8',shell:process.platform==='win32',stdio:['pipe','pipe','pipe']});
 if(result.status!==0)throw new Error('Opslaan van '+key+' op het afzonderlijke Vercel-project mislukt. Controleer de CLI-toegang.');
 console.log(key+': beveiligd opgeslagen op het Agency-project.');
}
