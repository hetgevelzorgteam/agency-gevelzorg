import OpenAI from "openai";
import {redact} from "../src/lib/security";
if(!process.env.OPENAI_API_KEY)throw new Error("OPENAI_API_KEY ontbreekt.");
const client=new OpenAI({apiKey:process.env.OPENAI_API_KEY,maxRetries:0,timeout:20000});
try{
 const models=await client.models.list();
 const textModel=process.env.OPENAI_MODEL||"gpt-6-sol",voiceModel=process.env.OPENAI_REALTIME_MODEL||"gpt-realtime-2.1-mini";
 console.log(JSON.stringify({authenticated:true,textModel,textModelAvailable:models.data.some(m=>m.id===textModel),voiceModel,voiceModelAvailable:models.data.some(m=>m.id===voiceModel),note:"Alleen authenticatie en modeltoegang gecontroleerd. Geen generatie of tegoedbevestiging."}));
}catch(error){console.error(redact(error instanceof Error?error.message:"OpenAI-verbindingsfout"));process.exitCode=1;}
