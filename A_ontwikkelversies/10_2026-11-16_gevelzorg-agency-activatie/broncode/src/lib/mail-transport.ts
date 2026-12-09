import nodemailer from 'nodemailer';
import {ImapFlow} from 'imapflow';
import {simpleParser} from 'mailparser';
import {AppError} from './security';
import {emailAddress,isAutomaticMail} from './communication-security';

export type MailCredentials={email:string;password:string;reader?:string};
export type InboundMail={externalId:string;sender:string;subject:string;body:string;messageId:string;inReplyTo:string;receivedAt:string;automatic:boolean;uid:number};
export type MailScan={uidValidity:string;lastUid:number;messages:InboundMail[]};
export type MailDelivery={id:string;response:string};
export type MailSend={id:string;email:string;name:string;recipient:string;subject:string;body:string;inReplyTo?:string};
export interface MailTransport{
 verify(credentials:MailCredentials):Promise<void>;
 scan(credentials:MailCredentials,cursor:{uidValidity:string|null;lastUid:number}):Promise<MailScan>;
 send(credentials:MailCredentials,input:MailSend):Promise<MailDelivery>;
}
const host='mail.jouwweb.nl';
function smtp(credentials:MailCredentials){
 return nodemailer.createTransport({host,port:587,secure:false,requireTLS:true,auth:{user:credentials.email,pass:credentials.password},tls:{minVersion:'TLSv1.2',rejectUnauthorized:true},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000,disableFileAccess:true,disableUrlAccess:true,logger:false,debug:false});
}
function imap(credentials:MailCredentials){
 if(credentials.email==='info@gevelzorg.be'&&(!credentials.reader||credentials.reader.toLowerCase()===credentials.email))
  throw new AppError(409,'De gedelegeerde leesverbinding ontbreekt.');
 return new ImapFlow({host,port:993,secure:true,auth:{user:credentials.reader||credentials.email,pass:credentials.password},tls:{minVersion:'TLSv1.2',rejectUnauthorized:true},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000,logger:false,disableAutoIdle:true});
}
export const agencyFolder = 'Agency De Lille';
export function checkAgencyFolders(folders:{path:string;flags:Set<string>}[]) {
 const selectable = folders.filter(folder => !folder.flags.has('\\Noselect') && !folder.flags.has('\\NonExistent'));
 if (selectable.length !== 1 || selectable[0].path !== agencyFolder)
  throw new AppError(409,'De provider moet uitsluitend de map Agency De Lille beschikbaar stellen.');
}
async function openFolder(client:ImapFlow, credentials:MailCredentials) {
 if (credentials.email !== 'info@gevelzorg.be') return client.mailboxOpen('INBOX',{readOnly:true});
 if (!credentials.reader || credentials.reader.toLowerCase()===credentials.email)
  throw new AppError(409,'Gebruik de gedelegeerde maptoegang van JouwWeb.');
 checkAgencyFolders(await client.list());
 return client.mailboxOpen(agencyFolder,{readOnly:true});
}
export const jouwWebMail:MailTransport={
 async verify(credentials){
  const sender=smtp(credentials),client=imap(credentials);
  try{if(credentials.email!=='info@gevelzorg.be')await sender.verify();await client.connect();await openFolder(client,credentials);}
  finally{sender.close();if(client.usable)await client.logout().catch(()=>client.close());else client.close();}
 },
 async scan(credentials,cursor){
  const client=imap(credentials);
  try{
   await client.connect();const box=await openFolder(client,credentials);
   const validity=(credentials.email==='info@gevelzorg.be'?'agency/':'')+String(box.uidValidity),latest=Math.max(0,Number(box.uidNext)-1);
   // Establish a baseline on first connection or UIDVALIDITY change. Never answer historic mail.
   if(cursor.uidValidity!==validity)return {uidValidity:validity,lastUid:latest,messages:[]};
   if(latest<=cursor.lastUid)return {uidValidity:validity,lastUid:cursor.lastUid,messages:[]};
   const ids=await client.search({uid:String(cursor.lastUid+1)+':'+String(latest)},{uid:true});
   const uids=(ids||[]).filter(uid=>uid>cursor.lastUid).sort((a,b)=>a-b).slice(0,10);
   if(!uids.length)return {uidValidity:validity,lastUid:latest,messages:[]};
   const messages:InboundMail[]=[];let lastUid=cursor.lastUid;
   for(const uid of uids){
    const meta=await client.fetchOne(uid,{uid:true,size:true,envelope:true},{uid:true});
    if(!meta)continue;
    if(credentials.email==='info@gevelzorg.be'){
     const envelope=meta.envelope;
     let address:string;
     try{address=emailAddress(envelope?.from?.[0]?.address||'');}catch{lastUid=uid;continue;}
     const date=new Date(envelope?.date||Date.now());
     messages.push({uid,externalId:validity+':'+uid,sender:address,subject:(envelope?.subject||'(Geen onderwerp)').slice(0,300),body:'',messageId:'',inReplyTo:'',receivedAt:(Number.isFinite(date.getTime())?date:new Date()).toISOString(),automatic:false});
     lastUid=uid;continue;
    }
    if((meta.size||0)>256000){
     let sender:string;try{sender=emailAddress(meta.envelope?.from?.[0]?.address||'');}catch{lastUid=uid;continue;}
     messages.push({uid,externalId:validity+':'+uid,sender,subject:meta.envelope?.subject||'Groot bericht',body:'[Bericht groter dan de automatische leeslimiet; open het in de eigen mailbox.]',messageId:meta.envelope?.messageId||'',inReplyTo:meta.envelope?.inReplyTo||'',receivedAt:new Date().toISOString(),automatic:true});lastUid=uid;continue;
    }
    const data=await client.fetchOne(uid,{uid:true,source:true},{uid:true});if(!data||!data.source)break;
    const parsed=await simpleParser(data.source,{skipHtmlToText:true,skipTextToHtml:true,skipImageLinks:true});
    const sender=parsed.from?.value?.[0]?.address||'',subject=(parsed.subject||'(Geen onderwerp)').slice(0,300);
    let safeSender:string;try{safeSender=emailAddress(sender);}catch{lastUid=uid;continue;}
    const body=typeof parsed.text==='string'?parsed.text.slice(0,16000):'[HTML-bericht; open de inhoud in de eigen mailbox.]';
    const automatic=isAutomaticMail(safeSender,subject,String(parsed.headers.get('auto-submitted')||''),String(parsed.headers.get('precedence')||''));
    const received=parsed.date&&Number.isFinite(parsed.date.getTime())?parsed.date:new Date();
    messages.push({uid,externalId:validity+':'+uid,sender:safeSender,subject,body,messageId:(parsed.messageId||'').slice(0,400),inReplyTo:(parsed.inReplyTo||'').slice(0,400),receivedAt:received.toISOString(),automatic});
    lastUid=uid;
   }
   return {uidValidity:validity,lastUid,messages};
  }finally{if(client.usable)await client.logout().catch(()=>client.close());else client.close();}
 },
 async send(credentials,input){
  if(credentials.email==='info@gevelzorg.be')throw new AppError(409,'De Agency-map is alleen-lezen.');
  if(emailAddress(credentials.email)!==emailAddress(input.email))throw new AppError(409,'De afzender hoort niet bij deze mailbox.');
  const client=smtp(credentials);
  try{
   const result=await client.sendMail({from:{name:input.name,address:input.email},to:emailAddress(input.recipient),replyTo:input.email,subject:input.subject.replace(/[\r\n]/g,' '),text:input.body,messageId:'<agency-'+input.id+'@gevelzorg.be>',inReplyTo:input.inReplyTo||undefined,headers:{'X-Agency-Message':input.id,'Auto-Submitted':'auto-generated'},disableFileAccess:true,disableUrlAccess:true});
   if(!result.accepted?.length)throw new Error('De mailserver accepteerde de ontvanger niet.');
   return {id:result.messageId,response:String(result.response||'SMTP accepted').slice(0,1000)};
  }finally{client.close();}
 }
};
