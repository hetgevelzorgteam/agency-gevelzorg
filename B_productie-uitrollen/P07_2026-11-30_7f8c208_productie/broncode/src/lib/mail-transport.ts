import nodemailer from 'nodemailer';
import {ImapFlow,type SearchObject} from 'imapflow';
import {simpleParser} from 'mailparser';
import {AppError} from './security';
import {emailAddress,isAutomaticMail,htmlToPlainText} from './communication-security';

/** email: the address this mailbox sends as (for Zoho: the brand alias). login: the provider account that authenticates,
 *  when it differs (one Zoho user with an alias per brand domain). host: the allow-listed provider region. */
export type MailCredentials={email:string;password:string;login?:string;host?:ZohoRegion};
/** recipients: every address the message was delivered to (To, Cc, Delivered-To, X-Original-To), lower case. */
export type InboundMail={externalId:string;sender:string;subject:string;body:string;messageId:string;inReplyTo:string;receivedAt:string;automatic:boolean;uid:number;recipients?:string[];replyTo?:string};
export type MailScan={uidValidity:string;lastUid:number;messages:InboundMail[]};
export type MailDelivery={id:string;response:string};
export type MailSend={id:string;email:string;name:string;recipient:string;subject:string;body:string;inReplyTo?:string;attachments?:{filename:string;content:Buffer;contentType:string}[];html?:string};
export interface MailTransport{
 verify(credentials:MailCredentials):Promise<void>;
 scan(credentials:MailCredentials,cursor:{uidValidity:string|null;lastUid:number}):Promise<MailScan>;
 send(credentials:MailCredentials,input:MailSend):Promise<MailDelivery>;
}
export type Servers={imap:string;smtp:string;smtpPort:465|587};

// Zoho Mail, organisation (custom domain, paid) accounts. Source, read 28 Nov 2026:
//  https://www.zoho.com/mail/help/imap-access.html  "Incoming Server Name: imappro.zoho.com", port 993, SSL
//  https://www.zoho.com/mail/help/zoho-smtp.html    "Outgoing Server Name: smtppro.zoho.com", port 465 SSL (or 587 TLS)
// Both pages say the exact server depends on the account's data center and refer to the account's own
// "Server Configurations Details" panel. They do not print the EU (zoho.eu) names; the .eu pair below is Zoho's EU
// data-center domain for the same servers and must match what that panel shows. No other host can be chosen, and a
// mailbox only counts as connected after a real IMAP and SMTP login against the chosen host succeeded.
export const ZOHO_HOSTS={
 eu:{imap:'imappro.zoho.eu',smtp:'smtppro.zoho.eu',smtpPort:465,documented:false},
 com:{imap:'imappro.zoho.com',smtp:'smtppro.zoho.com',smtpPort:465,documented:true},
} as const;
export type ZohoRegion=keyof typeof ZOHO_HOSTS;
export function zohoRegion(value:unknown):ZohoRegion{
 if(value!=='eu'&&value!=='com')throw new AppError(400,'Kies de Zoho-server uit de lijst.');
 return value;
}

/** The parts of an SMTP and IMAP client the agency uses. Production: nodemailer and ImapFlow; tests: an in-memory fake
 *  server, so the real scan and send logic below is exercised without any network. */
export type SmtpClient={verify():Promise<unknown>;sendMail(message:Record<string,unknown>):Promise<{messageId:string;accepted?:unknown[];response?:string}>;close():void};
export type ImapPart={part?:string;type:string;size?:number;disposition?:string;childNodes?:ImapPart[]};
export type ImapMeta={uid:number;size?:number;envelope?:{from?:{address?:string}[];to?:{address?:string}[];cc?:{address?:string}[];replyTo?:{address?:string}[];subject?:string;messageId?:string;inReplyTo?:string;date?:Date};bodyStructure?:ImapPart;headers?:Buffer};
export type ImapClient={usable:boolean;connect():Promise<void>;mailboxOpen(path:string,options:{readOnly:boolean}):Promise<{uidValidity:bigint|number|string;uidNext:number}>;
 search(query:SearchObject,options:{uid:true}):Promise<number[]|false>;fetchAll(range:number[],query:Record<string,unknown>,options:{uid:true}):Promise<ImapMeta[]>;
 fetchOne(uid:number,query:{uid:true;source:true},options:{uid:true}):Promise<{source?:Buffer}|false>;
 download(uid:string,part:string,options:{uid:true;maxBytes:number}):Promise<{meta?:{charset?:string};content:AsyncIterable<Buffer|string>}>;
 logout():Promise<void>;close():void;list?():Promise<{path:string;specialUse?:string}[]>};

/** Gmail with brand aliases: the owner filters brand mail out of his own inbox (no phone notifications, 29 Nov 2026),
 *  so the agency reads "All Mail" (special-use \All; the name differs per Gmail language). Otherwise INBOX. */
export async function scanFolder(client:ImapClient,gmailShared:boolean){
 if(!gmailShared||!client.list)return 'INBOX';
 return (await client.list()).find(f=>f.specialUse==='\\All')?.path||'INBOX';
}
export type MailConnectors={smtp:(servers:Servers,credentials:MailCredentials)=>SmtpClient;imap:(servers:Servers,credentials:MailCredentials)=>ImapClient};
/** Thrown when the message certainly did not leave: the failure happened before the server took the message text
 *  (connection, login, sender or recipient refused). The outbox may then offer it again; anything later stays uncertain. */
export class MailNotSentError extends Error{constructor(message:string,readonly reason:'login'|'connection'|'recipient'|'sender'){super(message);this.name='MailNotSentError';}}
export function sendFailure(error:unknown):MailNotSentError|null{
 if(error instanceof MailNotSentError)return error;
 const e=error as {code?:string;command?:string;responseCode?:number};
 const command=String(e?.command||'').toUpperCase();
 if(e?.code==='EAUTH'||e?.code==='ENOAUTH'||/^AUTH\b/.test(command))return new MailNotSentError('Aanmelden bij de uitgaande mailserver is geweigerd.','login');
 if(/^RCPT\b/.test(command)||e?.code==='EENVELOPE'&&!/^MAIL\b/.test(command))return new MailNotSentError('De mailserver weigerde de ontvanger.','recipient');
 if(/^MAIL\b/.test(command))return new MailNotSentError('De mailserver weigerde dit afzenderadres.','sender');
 if(/^(?:CONN|EHLO|HELO|STARTTLS|GREETING)\b/.test(command)||e?.code==='EDNS'||e?.code==='ETLS'&&!command)return new MailNotSentError('De uitgaande mailserver was niet bereikbaar.','connection');
 return null;
}
/** A short, secret-free reason for a failed inbox check, so the owner sees which step to take. */
export function scanFailure(error:unknown){
 const e=error as {authenticationFailed?:boolean;code?:string;responseText?:string;message?:string};
 if(error instanceof AppError&&error.code==='COMMUNICATION_KEY_MISSING')return 'De beveiligde opslag (AGENCY_COMMUNICATION_KEY) ontbreekt op deze server.';
 if(/unsupported state|unable to authenticate data|bad decrypt/i.test(String(e?.message)))return 'De opgeslagen aanmelding past niet bij de sleutel van deze server (bijvoorbeeld lokaal verbonden, online geopend). Verbind de mailbox hier opnieuw.';
 if(e?.authenticationFailed||/AUTHENTICATIONFAILED|Invalid credentials|Application-specific password/i.test(String(e?.responseText||e?.message)))return 'Aanmelden bij de inkomende mailserver is geweigerd. Het app-wachtwoord is fout, ingetrokken of IMAP staat uit; verbind opnieuw met een nieuw app-wachtwoord.';
 if(/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|ECONNRESET|timeout/i.test(String(e?.code||e?.message)))return 'De inkomende mailserver was niet bereikbaar. De agency probeert het bij de volgende controle opnieuw.';
 return 'De inboxcontrole is mislukt. De bestaande cursor is behouden; controleer de verbinding.';
}
/** Size above which only the text part is downloaded; attachments and inline images are never fetched or opened. */
export const FULL_FETCH_LIMIT=256000;
const SCAN_BATCH=25;
function smtp(servers:Servers,credentials:MailCredentials):SmtpClient{
 const secure=servers.smtpPort===465;
 return nodemailer.createTransport({host:servers.smtp,port:servers.smtpPort,secure,requireTLS:!secure,auth:{user:credentials.login||credentials.email,pass:credentials.password},tls:{minVersion:'TLSv1.2',rejectUnauthorized:true},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000,disableFileAccess:true,disableUrlAccess:true,logger:false,debug:false}) as unknown as SmtpClient;
}
function imap(servers:Servers,credentials:MailCredentials):ImapClient{
 return new ImapFlow({host:servers.imap,port:993,secure:true,auth:{user:credentials.login||credentials.email,pass:credentials.password},tls:{minVersion:'TLSv1.2',rejectUnauthorized:true},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000,logger:false,disableAutoIdle:true}) as unknown as ImapClient;
}
/** Lower-case delivery addresses of a parsed message; unparseable entries are skipped. */
export function deliveryAddresses(values:unknown[]):string[]{
 const found=new Set<string>();
 const visit=(value:unknown)=>{
  if(!value)return;
  if(Array.isArray(value)){value.forEach(visit);return;}
  if(typeof value==='string'){for(const part of value.match(/[^\s<>,;"']+@[^\s<>,;"']+/g)||[]){try{found.add(emailAddress(part));}catch{}}return;}
  if(typeof value==='object'){const v=value as {address?:unknown;value?:unknown;group?:unknown};visit(v.address);visit(v.value);visit(v.group);}
 };
 values.forEach(visit);
 return [...found];
}

/** A shared inbox (one login holding an alias per brand) is searched on the server for this alias only, so a brand
 *  never downloads, or waits behind, mail for another brand or for the login itself. Own mailbox: null (read all).
 *  Gmail: its own search syntax, deliveredto also covers Bcc. Other servers: standard IMAP To or Cc. */
export function sharedInboxSearch(credentials:MailCredentials,gmail:boolean):SearchObject|null{
 if(!credentials.login||emailAddress(credentials.login)===emailAddress(credentials.email))return null;
 const alias=emailAddress(credentials.email);
 return gmail?{gmraw:'deliveredto:'+alias+' OR to:'+alias+' OR cc:'+alias}:{or:[{to:alias},{cc:alias}]};
}

/** First readable text part of a message structure: text/plain wins over text/html; attachments are skipped. */
export function textPart(node:ImapPart|undefined):{part:string;html:boolean}|null{
 let html:{part:string;html:boolean}|null=null;
 const visit=(n:ImapPart|undefined):{part:string;html:boolean}|null=>{
  if(!n)return null;
  if(n.childNodes?.length){for(const child of n.childNodes){const found=visit(child);if(found)return found;}return null;}
  if(/^attachment$/i.test(n.disposition||''))return null;
  const type=n.type.toLowerCase(),part=n.part||'1';
  if(type==='text/plain')return {part,html:false};
  if(type==='text/html'&&!html)html={part,html:true};
  return null;
 };
 return visit(node)||html;
}
function attachmentCount(node:ImapPart|undefined):number{
 if(!node)return 0;
 if(node.childNodes?.length)return node.childNodes.reduce((sum,child)=>sum+attachmentCount(child),0);
 return /^attachment$/i.test(node.disposition||'')||!/^text\//i.test(node.type)&&!/^multipart\//i.test(node.type)?1:0;
}
async function readText(client:ImapClient,uid:number,part:{part:string;html:boolean}){
 const {content}=await client.download(String(uid),part.part,{uid:true,maxBytes:64000});
 const chunks:Buffer[]=[];for await(const chunk of content)chunks.push(Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk));
 const text=Buffer.concat(chunks).toString('utf8');
 return part.html?htmlToPlainText(text):text;
}
const header=(raw:Buffer|undefined,name:string)=>{const m=raw?.toString('utf8').match(new RegExp('^'+name+':[ \\t]*(.*(?:\\r?\\n[ \\t].*)*)','im'));return m?m[1].replace(/\r?\n[ \t]+/g,' ').trim():'';};

export function createImapSmtpTransport(servers:(credentials:MailCredentials)=>Servers,options:{gmail?:boolean;connectors?:MailConnectors}={}):MailTransport{
 const gmail=Boolean(options.gmail),connect=options.connectors||{smtp,imap};
 return {
 async verify(credentials){
  const s=servers(credentials),sender=connect.smtp(s,credentials),client=connect.imap(s,credentials);
  try{await sender.verify();await client.connect();await client.mailboxOpen('INBOX',{readOnly:true});}
  finally{sender.close();if(client.usable)await client.logout().catch(()=>client.close());else client.close();}
 },
 async scan(credentials,cursor){
  const client=connect.imap(servers(credentials),credentials);
  try{
   const only=sharedInboxSearch(credentials,gmail);
   await client.connect();const box=await client.mailboxOpen(await scanFolder(client,gmail&&Boolean(only)),{readOnly:true});
   const validity=String(box.uidValidity),latest=Math.max(0,Number(box.uidNext)-1);
   // Establish a baseline on first connection or UIDVALIDITY change. Never answer historic mail.
   if(cursor.uidValidity!==validity)return {uidValidity:validity,lastUid:latest,messages:[]};
   if(latest<=cursor.lastUid)return {uidValidity:validity,lastUid:cursor.lastUid,messages:[]};
   const range={uid:String(cursor.lastUid+1)+':'+String(latest)};
   const found=((await client.search(only?{...range,...only}:range,{uid:true}))||[]).filter(uid=>uid>cursor.lastUid).sort((a,b)=>a-b);
   const uids=found.slice(0,SCAN_BATCH);
   if(!uids.length)return {uidValidity:validity,lastUid:latest,messages:[]};
   // One round trip for size, envelope and structure of the whole batch; the full source only for normal-sized mail.
   const metas=new Map((await client.fetchAll(uids,{uid:true,size:true,envelope:true,bodyStructure:true,headers:['reply-to','auto-submitted','precedence','delivered-to','x-original-to']},{uid:true})).map(m=>[m.uid,m]));
   const messages:InboundMail[]=[];let lastUid=cursor.lastUid;
   for(const uid of uids){
    const meta=metas.get(uid);
    if(!meta){lastUid=uid;continue;}
    if((meta.size||0)>FULL_FETCH_LIMIT){
     // Large mail (photos, PDFs): only the text part is read. It is a normal message, not an automatic one.
     let sender:string;try{sender=emailAddress(meta.envelope?.from?.[0]?.address||'');}catch{lastUid=uid;continue;}
     const subject=(meta.envelope?.subject||'(Geen onderwerp)').slice(0,300),part=textPart(meta.bodyStructure),files=attachmentCount(meta.bodyStructure);
     let body=part?(await readText(client,uid,part).catch(()=>'')).slice(0,16000):'';
     if(!body.trim())body='[Geen leesbare tekst gevonden; open het bericht in de eigen mailbox.]';
     if(files)body+='\n\n['+files+' bijlage(n) niet geopend; bekijk ze in de eigen mailbox.]';
     const automatic=isAutomaticMail(sender,subject,header(meta.headers,'auto-submitted'),header(meta.headers,'precedence'));
     const date=meta.envelope?.date&&Number.isFinite(new Date(meta.envelope.date).getTime())?new Date(meta.envelope.date):new Date();
     messages.push({uid,externalId:validity+':'+uid,sender,subject,body,messageId:(meta.envelope?.messageId||'').slice(0,400),inReplyTo:(meta.envelope?.inReplyTo||'').slice(0,400),receivedAt:date.toISOString(),automatic,
      recipients:deliveryAddresses([meta.envelope?.to,meta.envelope?.cc,header(meta.headers,'delivered-to'),header(meta.headers,'x-original-to')]),replyTo:deliveryAddresses([meta.envelope?.replyTo])[0]});
     lastUid=uid;continue;
    }
    const data=await client.fetchOne(uid,{uid:true,source:true},{uid:true});if(!data||!data.source)break;
    const parsed=await simpleParser(data.source,{skipHtmlToText:true,skipTextToHtml:true,skipImageLinks:true});
    const sender=parsed.from?.value?.[0]?.address||'',subject=(parsed.subject||'(Geen onderwerp)').slice(0,300);
    let safeSender:string;try{safeSender=emailAddress(sender);}catch{lastUid=uid;continue;}
    // Plain text as sent; an HTML-only message (many website forms) becomes plain text here, without links or images.
    const text=typeof parsed.text==='string'&&parsed.text.trim()?parsed.text:typeof parsed.html==='string'?htmlToPlainText(parsed.html):'';
    const files=(parsed.attachments||[]).length;
    const body=(text.trim()?text.slice(0,16000):'[Geen leesbare tekst gevonden; open het bericht in de eigen mailbox.]')+(files?'\n\n['+files+' bijlage(n) niet geopend; bekijk ze in de eigen mailbox.]':'');
    const automatic=isAutomaticMail(safeSender,subject,String(parsed.headers.get('auto-submitted')||''),String(parsed.headers.get('precedence')||''));
    const received=parsed.date&&Number.isFinite(parsed.date.getTime())?parsed.date:new Date();
    const recipients=deliveryAddresses([parsed.to,parsed.cc,parsed.headers.get('delivered-to'),parsed.headers.get('x-original-to'),parsed.headers.get('envelope-to')]);
    // Website forms send from their own address with the customer in Reply-To; kept as data, checked by the caller.
    const replyTo=deliveryAddresses([parsed.replyTo])[0];
    messages.push({uid,externalId:validity+':'+uid,sender:safeSender,subject,body,messageId:(parsed.messageId||'').slice(0,400),inReplyTo:(parsed.inReplyTo||'').slice(0,400),receivedAt:received.toISOString(),automatic,recipients,replyTo});
    lastUid=uid;
   }
   // Every match up to the end of the inbox was read: skip the non-matching tail (other aliases) next time.
   if(found.length<=SCAN_BATCH&&lastUid===uids[uids.length-1])lastUid=latest;
   return {uidValidity:validity,lastUid,messages};
  }finally{if(client.usable)await client.logout().catch(()=>client.close());else client.close();}
 },
 async send(credentials,input){
  // The sender is always the mailbox's own address (for Zoho: its own alias), never another brand's.
  const from=emailAddress(input.email);
  if(emailAddress(credentials.email)!==from)throw new AppError(409,'De afzender hoort niet bij deze mailbox.');
  const client=connect.smtp(servers(credentials),credentials);
  try{
   const result=await client.sendMail({from:{name:input.name,address:from},to:emailAddress(input.recipient),replyTo:from,subject:input.subject.replace(/[\r\n]/g,' '),text:input.body,html:input.html||undefined,messageId:'<agency-'+input.id+'@'+from.split('@')[1]+'>',inReplyTo:input.inReplyTo||undefined,headers:{'X-Agency-Message':input.id,'Auto-Submitted':'auto-generated'},attachments:input.attachments?.map(a=>({filename:a.filename,content:a.content,contentType:a.contentType})),disableFileAccess:true,disableUrlAccess:true});
   if(!result.accepted?.length)throw new MailNotSentError('De mailserver accepteerde de ontvanger niet.','recipient');
   return {id:result.messageId,response:String(result.response||'SMTP accepted').slice(0,1000)};
  }catch(error){throw sendFailure(error)||error;}
  finally{client.close();}
 }
 };
}
const imapSmtp=(servers:(credentials:MailCredentials)=>Servers,gmail=false)=>createImapSmtpTransport(servers,{gmail});
/** Current provider of gevelzorg.be. Unchanged: mail.jouwweb.nl, IMAP 993 and SMTP 587 with STARTTLS. */
export const jouwWebMail:MailTransport=imapSmtp(()=>({imap:'mail.jouwweb.nl',smtp:'mail.jouwweb.nl',smtpPort:587}));
/** Zoho Mail for the brand domains; only the allow-listed hosts above. */
export const zohoMail:MailTransport=imapSmtp(credentials=>{
 const host=ZOHO_HOSTS[zohoRegion(credentials.host)];
 if(!credentials.login)throw new AppError(409,'De Zoho-gebruikersnaam ontbreekt.');
 return {imap:host.imap,smtp:host.smtp,smtpPort:host.smtpPort};
});
// Google Workspace (owner 29 Nov 2026): one existing user (info@gevelzorg.be) holds info@ and algemeen@ of every brand
// domain as aliases; MX of the brand domains is smtp.google.com. Login with that user's app password, send only as the
// brand alias. Fixed Google hosts (support.google.com/mail/answer/7126229): imap.gmail.com 993 SSL, smtp.gmail.com 465 SSL.
// Gmail only keeps the alias as From when it is listed under "Send mail as" for that user; otherwise Gmail rewrites it.
export const GOOGLE_HOSTS={imap:'imap.gmail.com',smtp:'smtp.gmail.com',smtpPort:465} as const;
export const googleWorkspaceMail:MailTransport=imapSmtp(credentials=>{
 if(!credentials.login)throw new AppError(409,'De Google-gebruiker ontbreekt.');
 return {...GOOGLE_HOSTS};
},true);
export const MAIL_PROVIDERS={jouwweb:jouwWebMail,zoho:zohoMail,google:googleWorkspaceMail} as const;
export type MailProvider=keyof typeof MAIL_PROVIDERS;
