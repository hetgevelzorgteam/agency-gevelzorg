import {z} from 'zod';
import {AppError} from './security';
import {equalSecret,normalizePhone,verifyWhatsAppSignature} from './communication-security';
import {ingestWhatsApp,type Outbound} from './communications';

const messageSchema=z.object({id:z.string().min(1).max(300),from:z.string().regex(/^\+?\d{8,15}$/),timestamp:z.string().regex(/^\d{1,12}$/),type:z.string(),text:z.object({body:z.string().max(16000)}).optional()});
const valueSchema=z.object({metadata:z.object({display_phone_number:z.string(),phone_number_id:z.string()}),messages:z.array(messageSchema).max(100).optional()});
const payloadSchema=z.object({object:z.literal('whatsapp_business_account'),entry:z.array(z.object({changes:z.array(z.object({field:z.string(),value:z.unknown()})).max(100)})).max(100)});
export function verifyWhatsAppChallenge(url:URL){
 const token=process.env.WHATSAPP_VERIFY_TOKEN||'';
 if(url.searchParams.get('hub.mode')!=='subscribe'||!equalSecret(url.searchParams.get('hub.verify_token')||'',token))throw new AppError(403,'Onjuiste verificatie.');
 const challenge=url.searchParams.get('hub.challenge')||'';
 if(!/^\d{1,100}$/.test(challenge))throw new AppError(400,'Ongeldige controle.');
 return challenge;
}
export async function receiveWhatsApp(raw:Buffer,signature:string,now=new Date()){
 const secret=process.env.WHATSAPP_APP_SECRET;
 if(!secret)throw new AppError(503,'WhatsApp is nog niet verbonden.');
 if(raw.byteLength>262144)throw new AppError(413,'Bericht te groot.');
 if(!verifyWhatsAppSignature(raw,signature,secret))throw new AppError(403,'Ongeldige ondertekening.');
 let json:unknown;try{json=JSON.parse(raw.toString('utf8'));}catch{throw new AppError(400,'Ongeldig bericht.');}
 const parsed=payloadSchema.safeParse(json);if(!parsed.success)throw new AppError(400,'Onbekend berichtformaat.');
 let received=0;
 for(const entry of parsed.data.entry)for(const change of entry.changes){
  if(change.field!=='messages')continue;
  const parsedValue=valueSchema.safeParse(change.value);if(!parsedValue.success)throw new AppError(400,'Onbekend berichtenformaat.');
  const value=parsedValue.data;
  if(value.metadata.phone_number_id!==process.env.WHATSAPP_PHONE_NUMBER_ID||normalizePhone('+'+value.metadata.display_phone_number.replace(/\D/g,''))!=='+32470987076')throw new AppError(403,'Het zakelijke nummer komt niet overeen.');
  for(const message of value.messages||[]){
   // No media downloads, historical sync, calling or external links are executed.
   if(message.type!=='text'||!message.text)continue;
   await ingestWhatsApp({id:message.id,from:message.from,text:message.text.body,timestamp:Number(message.timestamp)},value.metadata.phone_number_id,now);received++;
  }
 }
 return {received};
}
export async function sendWhatsApp(row:Outbound,fetcher:typeof fetch=fetch){
 const version=process.env.WHATSAPP_GRAPH_VERSION||'',phone=process.env.WHATSAPP_PHONE_NUMBER_ID||'',token=process.env.WHATSAPP_ACCESS_TOKEN||'';
 // Outbound stays closed until the owner has approved the actual account/rate.
 if(process.env.WHATSAPP_SERVICE_REPLIES_AUTHORIZED!=='true'||!/^v\d+\.0$/.test(version)||!/^\d+$/.test(phone)||!token)throw new AppError(409,'WhatsApp-antwoorden zijn nog niet vrijgegeven.');
 if(row.purpose!=='handoff_notice'&&row.purpose!=='reply')throw new AppError(409,'Alleen antwoorden op ontvangen berichten zijn toegestaan.');
 if(row.body.length>4096)throw new AppError(400,'Het WhatsApp-antwoord is te lang.');
 const response=await fetcher('https://graph.facebook.com/'+version+'/'+phone+'/messages',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',recipient_type:'individual',to:normalizePhone(row.recipient).slice(1),type:'text',text:{preview_url:false,body:row.body},biz_opaque_callback_data:row.id}),signal:AbortSignal.timeout(15000),redirect:'error'});
 const data=await response.json().catch(()=>null) as {messages?:{id?:string}[]}|null;
 if(!response.ok||!data?.messages?.[0]?.id)throw new AppError(409,'WhatsApp heeft de verzending niet bevestigd.');
 return {id:data.messages[0].id,response:'WhatsApp API accepteerde het servicebericht; geen aflever- of leesbewijs.'};
}
