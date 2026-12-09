import type {Config} from "./policy";
export async function carrier(c:Config,path:string,body?:URLSearchParams) {
  const url="https://api.twilio.com/2010-04-01/Accounts/"+c.sid+"/Calls"+path+".json";
  const response=await fetch(url,{method:body?"POST":"GET",headers:{Authorization:"Basic "+Buffer.from(c.sid+":"+c.token).toString("base64")},body,signal:AbortSignal.timeout(5500),redirect:"error",cache:"no-store"});
  if(!response.ok) throw new Error("De telefoonprovider kon de actie niet bevestigen.");
  return await response.json() as {sid:string;price?:string|null;price_unit?:string};
}
export const hook="/api/manager-telefonie/voice";
