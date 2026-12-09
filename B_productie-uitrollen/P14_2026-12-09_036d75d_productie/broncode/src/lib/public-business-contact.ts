import {lookup} from 'node:dns/promises';
import {request as httpsRequest} from 'node:https';
import {isIP} from 'node:net';
import {randomUUID} from 'node:crypto';
import {query} from './db';
import {canonicalDomain} from './commercial';
import {event} from './store';

export function publicIp(address:string){
 if(isIP(address)===4){const [a,b,c]=address.split('.').map(Number);return !(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&(b===168||b===0||b===2)||a===100&&b>=64&&b<=127||a===198&&(b===18||b===19||b===51&&c===100)||a===203&&b===0&&c===113);}
 return isIP(address)===6&&/^[23]/i.test(address)&&!address.toLowerCase().startsWith('2001:db8:');
}
async function readPublic(url:string,domain:string,redirects=0):Promise<{url:string;html:string}>{
 const target=new URL(url);
 if(target.protocol!=='https:'||target.port&&target.port!=='443'||canonicalDomain(url)!==domain)throw new Error('Alleen de officiële HTTPS-website binnen hetzelfde domein is toegestaan.');
 const addresses=await lookup(target.hostname,{all:true});if(!addresses.length||addresses.some(a=>!publicIp(a.address)))throw new Error('Website heeft geen uitsluitend publiek netwerkadres.');
 const pinned=addresses[0];
 return new Promise((resolve,reject)=>{
  const req=httpsRequest(target,{agent:false,family:pinned.family,headers:{'User-Agent':'AgencyDeLille/1.0 (limited public business research)','Accept':'text/html,text/plain'},lookup:(_hostname,_options,callback)=>callback(null,pinned.address,pinned.family)},res=>{
   if([301,302,303,307,308].includes(res.statusCode||0)){
    res.resume();if(redirects>=2||!res.headers.location)return reject(new Error('Te veel redirects.'));
    readPublic(new URL(res.headers.location,target).href,domain,redirects+1).then(resolve,reject);return;
   }
   if(res.statusCode!==200){res.resume();return reject(new Error('Website HTTP '+res.statusCode));}
   const type=res.headers['content-type']||'';if(!/text\/html|text\/plain/i.test(type)){res.resume();return reject(new Error('Geen openbare tekstpagina.'));}
   const chunks:Buffer[]=[];let size=0;
   res.on('data',(part:Buffer)=>{size+=part.length;if(size>120000){req.destroy(new Error('Pagina te groot.'));return;}chunks.push(part);});
   res.on('end',()=>resolve({url:target.href,html:Buffer.concat(chunks).toString('utf8')}));res.on('error',reject);
  });req.setTimeout(5000,()=>req.destroy(new Error('Website-timeout.')));req.on('error',reject);req.end();
 });
}
function plain(html:string){return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').slice(0,10000);}
function robotsBlocks(text:string,path:string){let applicable=false;for(const line of text.split('\n')){const cleaned=line.split('#')[0].trim();if(/^user-agent:/i.test(cleaned))applicable=cleaned.split(':').slice(1).join(':').trim()==='*';if(applicable&&/^disallow:/i.test(cleaned)){const disallow=cleaned.split(':').slice(1).join(':').trim();if(disallow&&(disallow==='/'||path.startsWith(disallow)))return true;}}return false;}
export type SiteInspection={blocked:boolean;pages:{url:string;text:string;hasEmail:boolean}[];generalEmail:string};
/** Reads the home page and, if linked, the contact page of one official website. Same limits as below. */
export async function inspectBusinessSite(website:string,domain:string):Promise<SiteInspection>{
 const home='https://'+new URL(website).hostname+'/';
 let robots='';try{robots=(await readPublic(new URL('/robots.txt',home).href,domain)).html;}catch{/* No published rules. */}
 if(robotsBlocks(robots,'/'))return {blocked:true,pages:[],generalEmail:''};
 const pages=[await readPublic(home,domain)];
 const links=[...pages[0].html.matchAll(/href=["']([^"']+)["']/gi)].map(m=>m[1]);
 const contact=links.map(link=>{try{return new URL(link,home);}catch{return null;}}).find(url=>url&&canonicalDomain(url.href)===domain&&/\/(contact|contacteer|contacteer-ons|contact-us|nous-contacter)(\/|$)/i.test(url.pathname));
 if(contact&&!robotsBlocks(robots,contact.pathname))try{pages.push(await readPublic(contact.href,domain));}catch{}
 let generalEmail='';
 for(const page of pages){
  const emails=[...page.html.matchAll(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)].map(m=>m[0].toLowerCase());
  const generic=emails.find(email=>/^(info|contact|office|onthaal|algemeen|administratie|secretariaat|hello|bonjour|accueil)@/i.test(email)&&canonicalDomain('https://'+email.split('@')[1])===domain);
  if(generic&&!generalEmail)generalEmail=generic;
 }
 return {blocked:false,pages:pages.map(p=>({url:p.url,text:plain(p.html),hasEmail:Boolean(generalEmail)&&p.html.toLowerCase().includes(generalEmail)})),generalEmail};
}
export async function verifyBusinessContacts(taskId:string,companyId:string,budgetMs=50000){
 // Qualified prospects first: without a verified generic address no introduction can ever be sent.
 // The 50 s deadline below still bounds one round; unchecked leads simply wait for the next.
 const leads=await query<{id:string;name:string;website:string;canonical_domain:string}>("SELECT id,name,website,canonical_domain FROM leads WHERE company_id=$1 AND canonical_domain IS NOT NULL AND objection='' AND contact_email='' ORDER BY qualified DESC,updated_at,priority DESC LIMIT 8",[companyId]);
 // Oldest-checked first (updated_at), so a lead without a published address does not block the others forever.
 const deadline=Date.now()+budgetMs;
 let read=0,found=0;
 for(const lead of leads){
  if(Date.now()>=deadline)break;
  try{
   const home='https://'+new URL(lead.website).hostname+'/';
   let robots='';try{robots=(await readPublic(new URL('/robots.txt',home).href,lead.canonical_domain)).html;}catch{/* No published rules available; no authenticated or restricted resources are requested. */}
   if(robotsBlocks(robots,'/'))continue;
   const pages=[await readPublic(home,lead.canonical_domain)];
   const links=[...pages[0].html.matchAll(/href=["']([^"']+)["']/gi)].map(m=>m[1]);
   const contact=links.map(link=>{try{return new URL(link,home);}catch{return null;}}).find(url=>url&&canonicalDomain(url.href)===lead.canonical_domain&&/\/(contact|contacteer|nous-contacter)(\/|$)/i.test(url.pathname));
   if(contact&&!robotsBlocks(robots,contact.pathname))try{pages.push(await readPublic(contact.href,lead.canonical_domain));}catch{}
   const methods:string[]=[];let generalEmail='';
   for(const page of pages){
    const text=plain(page.html),emails=[...page.html.matchAll(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)].map(m=>m[0].toLowerCase());
    const generic=emails.find(email=>/^(info|contact|office|onthaal|algemeen|administratie|secretariaat|hello|bonjour|accueil)@/i.test(email)&&canonicalDomain('https://'+email.split('@')[1])===lead.canonical_domain);
    if(generic&&!generalEmail)generalEmail=generic;
    methods.push(page.url);
    await query('INSERT INTO source_records(id,task_id,url,title,evidence) VALUES($1,$2,$3,$4,$5) ON CONFLICT(task_id,url) DO UPDATE SET evidence=$5,retrieved_at=now()',[randomUUID(),taskId,page.url,lead.name+' — openbare contactbron','Werkelijk opgehaalde HTML-tekst: '+text+(generic?'\nLetterlijk gepubliceerd algemeen adres: '+generic:'')]);
    await event({companyId,taskId,agentId:'b2b-contact-research',kind:'source_read',message:'Openbare contactbron gelezen: '+lead.name,detail:{url:page.url,method:'HTTPS, vast publiek DNS-adres, beperkte openbare bedrijfscontrole',retrievedAt:new Date().toISOString()}});
   }
   await query("UPDATE leads SET contact_email=CASE WHEN contact_email='' THEN $2 ELSE contact_email END,email_kind=CASE WHEN $2<>'' THEN 'generic_entity_unverified' ELSE email_kind END,contact_methods=$3::jsonb,updated_at=now() WHERE id=$1",[lead.id,generalEmail,JSON.stringify(methods)]);
   read++;if(generalEmail)found++;
  }catch(error){await event({companyId,taskId,agentId:'b2b-contact-research',kind:'contact_source_unavailable',message:'Contactbron niet gecontroleerd voor '+lead.name+'. Geen gegevens aangevuld.',detail:{reason:error instanceof Error?error.message:'Bron onbeschikbaar'}});}
 }
 return {companiesChecked:read,genericAddressesFound:found,contactPermissionGranted:false};
}
