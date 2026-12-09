import {readFile,writeFile} from 'node:fs/promises';
import {randomBytes,scryptSync} from 'node:crypto';
const pin=process.env.AGENCY_SETUP_PIN;
if(!pin||!/^\d{4}$/.test(pin))throw new Error('Geef de expliciet gekozen viercijferige code op via AGENCY_SETUP_PIN.');
const salt=randomBytes(16).toString('hex');
const hash='v1:'+salt+':'+scryptSync(pin,salt,64).toString('hex');
const file='.env.local';const previous=await readFile(file,'utf8');
await writeFile(file,previous.replace(/^AGENCY_PIN_HASH=.*(?:\r?\n|$)/gm,'').trimEnd()+'\nAGENCY_PIN_HASH='+hash+'\n',{mode:0o600});
console.log('Pincode geconfigureerd als gesalte hash; de code wordt niet opgeslagen.');
