export const officeTimeZone='Europe/Brussels';
export function localOfficeTime(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:officeTimeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now);
 const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return {day:`${p.year}-${p.month}-${p.day}`,minute:Number(p.hour)*60+Number(p.minute)};
}
export function addOfficeDay(day:string,days=1){return new Date(Date.parse(day+'T12:00:00Z')+days*86400000).toISOString().slice(0,10);}
// Resolve each local date separately: never assume that a Belgian day is 24 hours.
export function officeInstant(day:string,minute:number){
 let timestamp=Date.parse(day+'T00:00:00Z')+minute*60000;
 for(let i=0;i<3;i++){const local=localOfficeTime(new Date(timestamp));timestamp+=Date.parse(day+'T00:00:00Z')-Date.parse(local.day+'T00:00:00Z')+(minute-local.minute)*60000;}
 return new Date(timestamp);
}
// Owner 29 Nov 2026: the AI team works 24/7. Only messages to customers keep daytime hours (customerHoursOpen).
export function officeOpen(_now=new Date()){return true;}
export function customerHoursOpen(now=new Date()){const {minute}=localOfficeTime(now);return minute>=450&&minute<1170;}
export function nextOfficeOpening(now=new Date()){const {day,minute}=localOfficeTime(now);return officeInstant(minute<450?day:addOfficeDay(day),450);}
export function officeSlots(day:string){return Array.from({length:25},(_,i)=>({minute:450+i*30,at:officeInstant(day,450+i*30).toISOString()}));}
export function continuousSlots(day:string){
 const start=officeInstant(day,0).getTime(),end=officeInstant(addOfficeDay(day),0).getTime();
 return Array.from({length:(end-start)/1800000},(_,i)=>({at:new Date(start+i*1800000).toISOString()}));
}
export const reportSlots=[{minute:450,key:'planning',label:'Dagplanning · 07.30'},{minute:720,key:'midday',label:'Voortgang · 12.00'},{minute:1020,key:'review',label:'Commerciële en operationele controle · 17.00'},{minute:1170,key:'closing',label:'Dagrapport · 19.30'}] as const;
