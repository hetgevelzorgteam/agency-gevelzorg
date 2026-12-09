import {createCipheriv,createDecipheriv,randomBytes,timingSafeEqual,createHmac} from 'node:crypto';
import {AppError} from './security';

export function communicationKey(){
 const key=Buffer.from(process.env.AGENCY_COMMUNICATION_KEY||'','base64');
 if(key.length!==32)throw new AppError(409,'De beveiligde opslag voor mailboxverbindingen is nog niet ingesteld.','COMMUNICATION_KEY_MISSING');
 return key;
}
export function sealCommunicationSecret(value:unknown){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',communicationKey(),iv);
 const data=Buffer.concat([cipher.update(JSON.stringify(value),'utf8'),cipher.final()]);
 return ['v1',iv.toString('base64'),cipher.getAuthTag().toString('base64'),data.toString('base64')].join('.');
}
export function openCommunicationSecret<T>(value:string):T{
 const [version,iv,tag,data]=value.split('.');
 if(version!=='v1'||!iv||!tag||!data)throw new AppError(409,'De opgeslagen verbinding kan niet worden geopend.');
 const decipher=createDecipheriv('aes-256-gcm',communicationKey(),Buffer.from(iv,'base64'));
 decipher.setAuthTag(Buffer.from(tag,'base64'));
 return JSON.parse(Buffer.concat([decipher.update(Buffer.from(data,'base64')),decipher.final()]).toString('utf8')) as T;
}
export function equalSecret(actual:string,expected:string){
 return Boolean(expected)&&Buffer.byteLength(actual)===Buffer.byteLength(expected)&&timingSafeEqual(Buffer.from(actual),Buffer.from(expected));
}
export function verifyWhatsAppSignature(raw:Buffer,signature:string,secret:string){
 return equalSecret(signature,'sha256='+createHmac('sha256',secret).update(raw).digest('hex'));
}
export function emailAddress(value:string){
 const email=value.trim().toLowerCase();
 if(email.length>254||!(/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/i.test(email))||/[\r\n]/.test(email))throw new AppError(400,'Vul een geldig e-mailadres in.');
 return email;
}
export function freshReply(body:string){
 const lines=body.replace(/\r/g,'').split('\n'),kept:string[]=[];
 for(const line of lines){
  if(/^\s*(?:>|On .+wrote:|Op .+schreef|Le .+écrit|From:|Van:|De :|-----Original|-----Oorspronkelijk|--\s*$)/i.test(line))break;
  kept.push(line);
 }
 return kept.join('\n').trim().slice(0,16000);
}
const ENTITIES:Record<string,string>={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',euro:'€',eacute:'é',egrave:'è',euml:'ë',iuml:'ï',ouml:'ö',uuml:'ü',agrave:'à',ccedil:'ç'};
/** Plain text from an HTML-only mail part: no scripts, styles, images or link targets; only the visible words. */
export function htmlToPlainText(html:string){
 return html.slice(0,400000)
  .replace(/<(script|style|head|title)\b[\s\S]*?<\/\1\s*>/gi,' ')
  .replace(/<!--[\s\S]*?-->/g,' ')
  .replace(/<br\s*\/?>/gi,'\n').replace(/<\/(p|div|tr|li|h[1-6]|table|blockquote)\s*>/gi,'\n').replace(/<li\b[^>]*>/gi,'\n')
  .replace(/<[^>]+>/g,' ')
  .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(all,code:string)=>{
   if(code[0]==='#'){const n=code[1]==='x'||code[1]==='X'?parseInt(code.slice(2),16):Number(code.slice(1));return Number.isFinite(n)&&n>31&&n<0x110000?String.fromCodePoint(n):' ';}
   return ENTITIES[code.toLowerCase()]??all;
  })
  .replace(/[ \t\f\v ]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();
}
/** Mail text as input for an AI employee: only the new reply, links and addresses of web pages replaced, bounded. */
export function mailTextForAi(body:string,max=2500){
 return freshReply(body).replace(/\b(?:https?:\/\/|www\.)\S+/gi,'[link niet geopend]').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').slice(0,max);
}
export function isOptOut(body:string){
 const reply=freshReply(body);
 return /^(?:stop|afmelden|uitschrijven)[.!\s]*$/i.test(reply)||/\b(?:unsubscribe|afmelden|uitschrijven|schrijf (?:mij|me|ons) uit|stop emailing|niet meer (?:mailen|contacteren|benaderen)|geen (?:verdere )?(?:mails|e-mails|berichten|contact)|neem geen contact|désinscri(?:re|ption)|ne me contactez plus)\b/i.test(reply);
}
export function isAutomaticMail(from:string,subject:string,autoSubmitted:string,precedence:string){
 return !/^(?:|no)$/i.test(autoSubmitted)||/^(?:bulk|list|junk)$/i.test(precedence)||/mailer-daemon|postmaster|no-?reply/i.test(from)||/out of office|automatisch antwoord|afwezigheidsbericht|delivery (?:status|failure)|undeliverable/i.test(subject);
}
export function normalizePhone(value:string){
 const phone=value.replace(/[\s()-]/g,'').replace(/^00/,'+');
 if(!/^\+[1-9]\d{7,14}$/.test(phone))throw new AppError(400,'Gebruik een internationaal telefoonnummer.');
 return phone;
}
