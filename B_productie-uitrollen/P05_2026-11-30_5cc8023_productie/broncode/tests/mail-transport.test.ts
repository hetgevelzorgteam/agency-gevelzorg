import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createImapSmtpTransport,textPart,sendFailure,scanFailure,MailNotSentError,type ImapClient,type ImapMeta,type ImapPart,type SmtpClient,type MailConnectors,type Servers} from '../src/lib/mail-transport';
import {htmlToPlainText,mailTextForAi} from '../src/lib/communication-security';

// In-memory fake IMAP and SMTP server: the real scan and send code of mail-transport.ts runs against it. No network.
type Stored={uid:number;source?:string;meta?:Omit<ImapMeta,'uid'>;parts?:Record<string,string>};
function fakeServer(messages:Stored[],options:{uidValidity?:number;smtpError?:Record<string,unknown>;accepted?:string[]}={}){
 const log={searches:[] as unknown[],sourceFetches:[] as number[],downloads:[] as string[],sent:[] as Record<string,unknown>[],logins:0,closed:0};
 const uidNext=()=>Math.max(0,...messages.map(m=>m.uid))+1;
 const imap=():ImapClient=>({usable:true,
  async connect(){log.logins++;},
  async mailboxOpen(){return {uidValidity:BigInt(options.uidValidity??7),uidNext:uidNext()};},
  async search(q){log.searches.push(q);const [from,to]=String((q as {uid:string}).uid).split(':').map(Number);const alias=(q as {gmraw?:string}).gmraw?.match(/deliveredto:(\S+)/)?.[1];
   return messages.filter(m=>m.uid>=from&&m.uid<=to&&(!alias||String(m.source||JSON.stringify(m.meta)).includes(alias))).map(m=>m.uid);},
  async fetchAll(uids){return messages.filter(m=>uids.includes(m.uid)).map(m=>({uid:m.uid,size:m.meta?.size??Buffer.byteLength(m.source||''),envelope:m.meta?.envelope,bodyStructure:m.meta?.bodyStructure,headers:m.meta?.headers}));},
  async fetchOne(uid){log.sourceFetches.push(uid);const m=messages.find(x=>x.uid===uid);return m?.source?{source:Buffer.from(m.source)}:false;},
  async download(uid,part){log.downloads.push(uid+':'+part);const text=messages.find(m=>m.uid===Number(uid))?.parts?.[part]||'';return {content:(async function*(){yield Buffer.from(text);})()};},
  async logout(){log.closed++;},close(){log.closed++;}});
 const smtp=():SmtpClient=>({async verify(){log.logins++;},close(){},
  async sendMail(message){if(options.smtpError)throw Object.assign(new Error('fixture'),options.smtpError);log.sent.push(message);return {messageId:String(message.messageId),accepted:options.accepted??[String(message.to)],response:'250 fixture'};}});
 return {log,connectors:{smtp,imap} as MailConnectors};
}
const servers=():Servers=>({imap:'imap.fixture.test',smtp:'smtp.fixture.test',smtpPort:465});
const shared={email:'info@keukensvoordeel.be',password:'Isolated-Test-Password',login:'info@gevelzorg.be'};
const raw=(to:string,from:string,body:string,extra='')=>`From: Klant <${from}>\r\nTo: ${to}\r\nSubject: Vraag\r\nMessage-ID: <m${Math.random()}@fixture.example>\r\n${extra}Content-Type: text/plain; charset=utf-8\r\n\r\n${body}\r\n`;

test('eerste verbinding zet alleen een beginpunt: oude mail wordt nooit gelezen of beantwoord',async()=>{
 const {log,connectors}=fakeServer([{uid:1,source:raw('info@keukensvoordeel.be','oud@fixture.example','Oude mail')},{uid:2,source:raw('info@keukensvoordeel.be','oud@fixture.example','Oude mail')}]);
 const mail=createImapSmtpTransport(servers,{gmail:true,connectors});
 assert.deepEqual(await mail.scan(shared,{uidValidity:null,lastUid:0}),{uidValidity:'7',lastUid:2,messages:[]});
 assert.equal(log.sourceFetches.length,0);
 // UIDVALIDITY changed on the server: again only a new baseline.
 assert.deepEqual((await mail.scan(shared,{uidValidity:'6',lastUid:1})).messages,[]);
});

test('gedeelde Google-inbox: alleen mail aan het eigen merkadres, cursor springt daarna naar het einde',async()=>{
 const {log,connectors}=fakeServer([
  {uid:3,source:raw('info@badkamervoordeel.be','a@fixture.example','Voor een ander merk')},
  {uid:4,source:raw('info@keukensvoordeel.be','klant@fixture.example','Graag een offerte voor 12 keukens.')},
  {uid:5,source:raw('info@gevelzorg.be','b@fixture.example','Voor GevelZorg zelf')}]);
 const mail=createImapSmtpTransport(servers,{gmail:true,connectors});
 const scan=await mail.scan(shared,{uidValidity:'7',lastUid:2});
 assert.equal(scan.messages.length,1);assert.equal(scan.messages[0].sender,'klant@fixture.example');
 assert.match(scan.messages[0].body,/12 keukens/);assert.deepEqual(scan.messages[0].recipients,['info@keukensvoordeel.be']);
 assert.equal(scan.lastUid,5,'mail van andere aliassen wordt niet opnieuw doorzocht');
 assert.deepEqual(log.sourceFetches,[4],'alleen het eigen bericht wordt gedownload');
 assert.match(JSON.stringify(log.searches[0]),/deliveredto:info@keukensvoordeel.be/);
});

test('grote klantmail met foto: alleen het tekstdeel wordt gelezen, bijlage blijft dicht, geen "automatisch bericht"',async()=>{
 const structure:ImapPart={type:'multipart/mixed',childNodes:[{part:'1',type:'text/plain'},{part:'2',type:'image/jpeg',disposition:'attachment',size:3000000}]};
 const {log,connectors}=fakeServer([{uid:9,meta:{size:3100000,bodyStructure:structure,headers:Buffer.from('Reply-To: x@fixture.example\r\n'),envelope:{from:[{address:'Klant@Fixture.example'}],to:[{address:'info@keukensvoordeel.be'}],subject:'Foto van mijn gevel',messageId:'<big@fixture.example>',date:new Date('2026-11-29T09:00:00Z')}},parts:{'1':'Zie foto in bijlage, kan u een prijs geven? https://evil.example/x'}}]);
 const scan=await createImapSmtpTransport(servers,{gmail:true,connectors}).scan(shared,{uidValidity:'7',lastUid:8});
 const m=scan.messages[0];
 assert.equal(m.automatic,false);assert.equal(m.sender,'klant@fixture.example');assert.equal(m.subject,'Foto van mijn gevel');
 assert.match(m.body,/kan u een prijs geven/);assert.match(m.body,/1 bijlage\(n\) niet geopend/);
 assert.deepEqual(log.downloads,['9:1'],'alleen deel 1 (tekst), nooit de bijlage');assert.equal(log.sourceFetches.length,0);
 assert.equal(m.receivedAt,'2026-11-29T09:00:00.000Z');
});

test('HTML-only websiteformulier wordt platte tekst zonder links of scripts',async()=>{
 const html='<html><head><style>p{}</style></head><body><p>Naam: Jan</p><p>Vraag: renovatie&nbsp;van <a href="https://evil.example">gevel</a></p><script>alert(1)</script><img src="https://tracker.example/p.gif"></body></html>';
 const source=`From: site <formulier@keukensvoordeel.be>\r\nTo: info@keukensvoordeel.be\r\nReply-To: jan@fixture.example\r\nSubject: Offerteaanvraag keuken\r\nContent-Type: text/html; charset=utf-8\r\n\r\n${html}\r\n`;
 const {connectors}=fakeServer([{uid:3,source}]);
 const m=(await createImapSmtpTransport(servers,{gmail:true,connectors}).scan(shared,{uidValidity:'7',lastUid:2})).messages[0];
 assert.match(m.body,/Naam: Jan/);assert.match(m.body,/renovatie van gevel/);
 assert.doesNotMatch(m.body,/evil|tracker|alert|HTML-bericht/);assert.equal(m.replyTo,'jan@fixture.example');
 assert.equal(htmlToPlainText('a &amp; b &#233; &#x41;'),'a & b é A');
 assert.equal(mailTextForAi('Bekijk www.evil.example/a en https://x.test\n> oud citaat'),'Bekijk [link niet geopend] en [link niet geopend]');
});

test('drukke inbox: hoogstens 25 per ronde, cursor op het laatst gelezen bericht, de rest volgt',async()=>{
 const list=Array.from({length:30},(_,i)=>({uid:i+11,source:raw('info@keukensvoordeel.be','k'+i+'@fixture.example','Bericht '+i)}));
 const {connectors}=fakeServer(list);
 const mail=createImapSmtpTransport(servers,{gmail:true,connectors});
 const first=await mail.scan(shared,{uidValidity:'7',lastUid:10});
 assert.equal(first.messages.length,25);assert.equal(first.lastUid,35);
 const second=await mail.scan(shared,{uidValidity:'7',lastUid:first.lastUid});
 assert.equal(second.messages.length,5);assert.equal(second.lastUid,40);
});

test('verzenden: alleen als het eigen adres; zeker-niet-verstuurd en onzeker worden onderscheiden',async()=>{
 const ok=fakeServer([]);const mail=createImapSmtpTransport(servers,{connectors:ok.connectors});
 const sent=await mail.send(shared,{id:'t1',email:'info@keukensvoordeel.be',name:'KeukensVoordeel',recipient:'Klant@fixture.example',subject:'Re:\r\nBcc: x@y.z',body:'Hallo'});
 assert.equal(sent.id,'<agency-t1@keukensvoordeel.be>');assert.equal(ok.log.sent[0].to,'klant@fixture.example');assert.equal(ok.log.sent[0].subject,'Re:  Bcc: x@y.z');
 assert.deepEqual(ok.log.sent[0].from,{name:'KeukensVoordeel',address:'info@keukensvoordeel.be'});
 await assert.rejects(mail.send(shared,{id:'t2',email:'info@badkamervoordeel.be',name:'x',recipient:'a@fixture.example',subject:'s',body:'b'}),/afzender hoort niet/);
 for(const [error,reason] of [[{code:'EAUTH',command:'AUTH PLAIN'},'login'],[{code:'EENVELOPE',command:'RCPT TO'},'recipient'],[{code:'ECONNECTION',command:'CONN'},'connection'],[{code:'EENVELOPE',command:'MAIL FROM'},'sender']] as const){
  const failing=createImapSmtpTransport(servers,{connectors:fakeServer([],{smtpError:error}).connectors});
  await assert.rejects(failing.send(shared,{id:'t3',email:'info@keukensvoordeel.be',name:'x',recipient:'a@fixture.example',subject:'s',body:'b'}),(e:unknown)=>e instanceof MailNotSentError&&e.reason===reason);
 }
 // A failure after the message text was handed over stays uncertain: never resent automatically.
 assert.equal(sendFailure(Object.assign(new Error('closed'),{code:'ECONNECTION',command:'DATA'})),null);
 assert.equal(sendFailure(Object.assign(new Error('timeout'),{code:'ETIMEDOUT'})),null);
 const refused=createImapSmtpTransport(servers,{connectors:fakeServer([],{accepted:[]}).connectors});
 await assert.rejects(refused.send(shared,{id:'t4',email:'info@keukensvoordeel.be',name:'x',recipient:'a@fixture.example',subject:'s',body:'b'}),MailNotSentError);
});

test('foutmeldingen bij de inboxcontrole noemen de oorzaak zonder geheimen',()=>{
 assert.match(scanFailure(Object.assign(new Error('Command failed'),{authenticationFailed:true})),/app-wachtwoord/);
 assert.match(scanFailure(new Error('Unsupported state or unable to authenticate data')),/sleutel van deze server/);
 assert.match(scanFailure(Object.assign(new Error('x'),{code:'ETIMEDOUT'})),/niet bereikbaar/);
 assert.deepEqual(textPart({type:'multipart/alternative',childNodes:[{part:'1',type:'text/html'},{part:'2',type:'text/plain'}]}),{part:'2',html:false});
 assert.deepEqual(textPart({type:'multipart/mixed',childNodes:[{part:'1',type:'text/plain',disposition:'attachment'},{part:'2',type:'text/html'}]}),{part:'2',html:true});
});

test('Gmail met merkaliassen leest "Alle e-mail" (special-use All), zodat een filter buiten het postvak de agency niet blind maakt',async()=>{
 const {connectors}=fakeServer([{uid:5,source:raw('info@keukensvoordeel.be','klant@fixture.example','Vraag')}]);
 const opened:string[]=[];
 const base=connectors.imap;
 const withList:MailConnectors={...connectors,imap:(s,c)=>{const client=base(s,c),open=client.mailboxOpen.bind(client);
  return {...client,async list(){return [{path:'INBOX',specialUse:'\\Inbox'},{path:'[Gmail]/Alle berichten',specialUse:'\\All'}];},
   async mailboxOpen(path:string,o:{readOnly:boolean}){opened.push(path);return open(path,o);}};}};
 const mail=createImapSmtpTransport(servers,{gmail:true,connectors:withList});
 assert.equal((await mail.scan(shared,{uidValidity:'7',lastUid:4})).messages.length,1);
 // An own mailbox (no alias) keeps reading INBOX.
 await mail.scan({email:'info@gevelzorg.be',password:'Isolated-Test-Password'},{uidValidity:'7',lastUid:4});
 assert.deepEqual(opened,['[Gmail]/Alle berichten','INBOX']);
});
