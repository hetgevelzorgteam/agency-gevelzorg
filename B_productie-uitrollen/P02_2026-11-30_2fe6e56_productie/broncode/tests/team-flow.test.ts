import {test,before,after} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {query,closeDatabase} from "../src/lib/db";
import {ensureSeed} from "../src/lib/seed";
import {getTask} from "../src/lib/store";
import {processStage,type AgentExecutor} from "../src/lib/agent-engine";
import {ensureGrowth,createInitiative,initiativeSchema,growthSnapshot} from "../src/lib/team-growth";
import {chainRank,orderChain,teamLine,handoffPrompt,cleanNote,type Colleague} from "../src/lib/team-flow";

before(async()=>{process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),"agency-teamflow-")),"postgres");process.env.DATABASE_URL="";await ensureSeed();await ensureGrowth();});
after(async()=>{await closeDatabase();});

test("werkketen: eerst zoeken, dan uitzoeken, controleren, schrijven en als laatste toetsen, voor elke onderneming",()=>{
 const ids=["ventures-controller","ventures-trading-deals","ventures-trading-supplier-check","ventures-trading-executor"];
 assert.deepEqual(orderChain(ids.map((agent_id,i)=>({agent_id,id:String(i),created_at:"2026-11-29"}))).map(t=>t.agent_id),["ventures-trading-executor","ventures-trading-supplier-check","ventures-trading-deals","ventures-controller"]);
 assert.ok(chainRank("keukensvoordeel-b2b-prospector")<chainRank("keukensvoordeel-b2b-closer"));
 assert.ok(chainRank("b2b-prospector")<chainRank("b2b-company-research")&&chainRank("b2b-company-research")<chainRank("b2b-sales-writer"));
 assert.ok(chainRank("marketing-analyst")<chainRank("marketing-google-ads"),"websitecijfers vóór Ads");
 assert.equal(chainRank("b2b-quality"),9);
});

test("iedereen kent zijn team bij naam; hoofddirecteur krijgt geen teamregel",()=>{
 const team:Colleague[]=[
  {id:"k-dir",name:"Bart Lemmens",title:"Bedrijfsleider",role:"company_director",department_id:null,manager_id:"director"},
  {id:"k-b2b-manager",name:"Kim Baert",title:"B2B-manager",role:"manager",department_id:"k-b2b",manager_id:"k-dir"},
  {id:"k-b2b-prospector",name:"Matthias Cools",title:"Opspoorder",role:"specialist",department_id:"k-b2b",manager_id:"k-b2b-manager"},
  {id:"k-b2b-closer",name:"Sofie Lambrecht",title:"Closer",role:"specialist",department_id:"k-b2b",manager_id:"k-b2b-manager"}];
 const line=teamLine(team[2],team,"KeukensVoordeel");
 assert.match(line,/bij KeukensVoordeel/);assert.match(line,/leidinggevende is Kim Baert/);assert.match(line,/Sofie Lambrecht \(Closer\)/);
 assert.doesNotMatch(line,/Matthias Cools/,"niet zichzelf als collega");
 assert.match(teamLine(team[1],team),/Jij stuurt Matthias Cools \(Opspoorder\), Sofie Lambrecht \(Closer\)/);
 assert.equal(teamLine({...team[0],id:"director"},team),"");
});

test("overdracht: vorig werk, berichten en wie na jou komt staan in de opdracht",()=>{
 const text=handoffPrompt({previous:[{name:"Matthias Cools",title:"Opspoorder",taskTitle:"Doellijst Gent",body:"12 aannemers met website.\n## Geraadpleegde bronnen\n- https://x"}],messages:[{from:"Matthias Cools",to:"Sofie Lambrecht",message:"De eerste vijf hebben lopende projecten."}],next:null,manager:{name:"Kim Baert"},includeBodies:true});
 assert.match(text,/12 aannemers met website/);assert.doesNotMatch(text,/https:\/\/x/,"bronnenlijst niet dubbel");
 assert.match(text,/Matthias Cools: De eerste vijf/);assert.match(text,/aan Kim wat het belangrijkste resultaat is/);
 assert.equal(cleanNote("  ok "),null);assert.equal(cleanNote("a".repeat(500))!.length,400);
});

test("initiatiefronde: collega's bouwen op elkaar verder en laten een zichtbaar overdrachtsbericht na",async()=>{
 const id=await createInitiative("b2b-manager","eigenaar","test-owner");assert.ok(id);
 const prompts:{agent:string;prompt:string}[]=[];
 const fixture:AgentExecutor=async(_task,person,prompt,schema)=>{prompts.push({agent:person.id,prompt});
  const plan={analysis:"Doellijst en mails voor syndici.",actions:[
   {goalId:null,agentId:"b2b-sales-writer",title:"Mails voor syndici Gent",brief:"Concepten op basis van de lijst van Sofie.",expectedValue:"Antwoorden",valueScore:4},
   {goalId:null,agentId:"b2b-prospector",title:"Syndici Gent opsporen",brief:"Lijst voor Victor.",expectedValue:"Doellijst",valueScore:4}],selfReflection:null,coaching:[]};
  if(initiativeSchema.safeParse(plan).success&&schema.safeParse(plan).success)return schema.parse(plan) as never;
  return schema.parse({title:"Bijdrage "+person.name,report:"Resultaat van "+person.name+": 8 syndici in Gent met website.",sources:[],limitations:[],nextSteps:["Victor schrijft de mails"],lesson:null,teamNote:"Hier is mijn werk, "+person.name+" geeft het door."}) as never;};
 for(let i=0;i<30;i++){const r=await processStage(id!,0,fixture);if(r.status==="done")break;}
 assert.equal((await getTask(id!)).status,"completed");
 const order=prompts.map(p=>p.agent);
 assert.ok(order.indexOf("b2b-prospector")<order.indexOf("b2b-sales-writer"),"opspoorder vóór closer, ook als de manager andersom plande");
 const closer=prompts.find(p=>p.agent==="b2b-sales-writer")!.prompt;
 assert.match(closer,/Resultaat van Sofie Martens/,"closer ziet het werk van de opspoorder");
 assert.match(closer,/Sofie Martens: Hier is mijn werk/,"en haar bericht aan hem");
 assert.match(prompts.find(p=>p.agent==="b2b-prospector")!.prompt,/Na jou gaat Victor Laurent/);
 const talk=(await growthSnapshot()).teamTalk;
 assert.ok(talk.some(t=>t.from_name==="Sofie Martens"&&t.to_name==="Victor Laurent"&&t.company==="GevelZorg"),"overdracht zichtbaar per onderneming");
 const manager=await query<{body:string}>("SELECT body FROM artifacts WHERE task_id=$1 AND kind='manager'",[id]);
 assert.match(manager[0].body,/## Overdracht aan Alexander De Wit/,"manager meldt aan de bedrijfsdirecteur");
});
