import {randomBytes} from 'node:crypto';
import {appendFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const expected={OPENAI_ORG_ID:'org-aUs6eDIrHcU1kmae2bpp24xq',OPENAI_PROJECT_ID:'proj_1PTv0JoqOCEXMkxlSrozSAvF',CRON_SECRET:process.env.CRON_SECRET||randomBytes(48).toString('base64url')};
for(const [key,value] of Object.entries(expected)){
 if(process.env[key]&&process.env[key]!==value)throw new Error('Onverwachte bestaande configuratie: '+key);
 if(!process.env[key])appendFileSync('.env.local','\n'+key+'='+value+'\n',{mode:0o600});
 const result=spawnSync(process.platform==='win32'?'pnpm.cmd':'pnpm',['dlx','vercel@latest','env','add',key,'--environment','production','--sensitive','--force','--scope','het-gevelzorg-team','--yes'],{input:value+'\n',encoding:'utf8',shell:process.platform==='win32',stdio:['pipe','pipe','pipe'],windowsHide:true});
 if(result.status!==0)throw new Error('Beveiligd instellen mislukt: '+key);
 console.log(key+': veilig ingesteld voor het afzonderlijke agency-project.');
}
