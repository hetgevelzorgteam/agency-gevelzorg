import {test,before,after} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {randomUUID} from "node:crypto";
import {query,one,closeDatabase} from "../src/lib/db";
import {ensureSeed} from "../src/lib/seed";
import {createAssignment,getTask,snapshot} from "../src/lib/store";
import {processStage,type AgentExecutor} from "../src/lib/agent-engine";
import {ensureGrowth,saveMindset,createInitiative,planManagerInitiatives,setAutonomy,initiativeSchema,addGoal} from "../src/lib/team-growth";

before(async()=>{process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),"agency-growth-")),"postgres");process.env.DATABASE_URL="";await ensureSeed();await ensureGrowth();});
after(async()=>{await closeDatabase();});
const report={title:"Testbijdrage",report:"Geïsoleerde testinhoud",sources:[],limitations:[],nextSteps:["Controle"]};

test("iedere medewerker heeft een eigen, verschillende mindset en de managers een startdoel",async()=>{
 const rows=await query<{agent_id:string;mindset:string}>("SELECT agent_id,mindset FROM agent_mindsets");
 assert.equal(rows.length,23,"alle 23 profielen");
 assert.equal(new Set(rows.map(r=>r.mindset)).size,23,"geen gedeelde standaardtekst");
 const goals=await query<{manager_id:string;source:string}>("SELECT manager_id,source FROM manager_goals");
 assert.deepEqual(goals.map(g=>g.manager_id).sort(),["b2b-manager","marketing-manager"]);
 assert.ok(goals.every(g=>g.source==="startvoorstel"),"startdoelen zijn als voorstel gelabeld");
 await ensureGrowth();assert.equal((await query("SELECT agent_id FROM agent_mindsets")).length,23,"idempotent");
});

test("mindsetrevisies: eigenaar mag alles, zelfontwikkeling raakt nooit budget of bevoegdheid",async()=>{
 const saved=await saveMindset("marketing-seo",{mindset:"Geduldig bouwer met oog voor lokale zoekvragen.",drive:"Blijvende vindbaarheid.",growthFocus:"Lokale dienstpagina's."},"eigenaar","test-owner");
 assert.equal(saved.revision,2);
 await assert.rejects(saveMindset("marketing-seo",{mindset:"Ik verhoog zelf het budget wanneer nodig.",drive:"Meer.",growthFocus:"Sneller."},"zelfontwikkeling","marketing-seo"),/budget/);
 assert.equal((await one<{revision:number}>("SELECT revision FROM agent_mindsets WHERE agent_id='marketing-seo'"))?.revision,2,"geweigerde versie niet bewaard");
 assert.equal((await query("SELECT revision FROM agent_mindset_revisions WHERE agent_id='marketing-seo'")).length,2);
});

test("manager voert zelf een initiatiefronde uit: kiest acties, geeft opdrachten aan het eigen team en ontwikkelt zich",async()=>{
 const draftsBefore=(await query("SELECT id FROM outreach_drafts")).length;
 const id=await createInitiative("marketing-manager","eigenaar","test-owner");assert.ok(id);
 await assert.rejects(createInitiative("marketing-manager","eigenaar","test-owner"),/werkt al/,"geen tweede gelijktijdige ronde");
 let calls=0;const prompts:string[]=[];
 const fixture:AgentExecutor=async(_task,_person,prompt,schema)=>{calls++;prompts.push(prompt);
  const plan={analysis:"Cijfers: nog geen gemeten aanvragen.",actions:[
   {goalId:null,agentId:"marketing-google-ads",title:"Dienstpagina gevelreiniging Gent",brief:"Voorstel voor betere pagina.",expectedValue:"Meer organische aanvragen",valueScore:4},
   {goalId:null,agentId:"b2b-crm",title:"Buiten het team",brief:"Mag niet.",expectedValue:"-",valueScore:5},
   {goalId:null,agentId:"marketing-analyst",title:"Bezwaren op offertepagina",brief:"Tekstvoorstel.",expectedValue:"Hogere conversie",valueScore:3}],
   selfReflection:{mindset:"Groeigericht en meetbaar, met focus op dienstpagina's die converteren.",drive:"Rendabele particuliere aanvragen.",growthFocus:"Sneller testen welke dienstpagina converteert.",note:"Eerste ronde."},
   coaching:[{agentId:"marketing-google-ads",growthFocus:"Lokale zoekintentie per gemeente."},{agentId:"marketing-analyst",growthFocus:"Zelf het budget verhogen."}]};
  const parsed=initiativeSchema.safeParse(plan);
  if(parsed.success&&schema.safeParse(plan).success)return schema.parse(plan) as never;
  return schema.parse(report) as never;};
 for(let i=0;i<20;i++){const result=await processStage(id!,0,fixture);if(result.status==="done")break;}
 const task=await getTask(id!);assert.equal(task.status,"completed",task.error_message||"");
 assert.match(prompts[0],/JOUW eigen initiatiefronde/);assert.match(prompts[0],/Rendabele particuliere offerteaanvragen/,"doel van de eigenaar in context");
 const children=await query<{agent_id:string;work_kind:string}>("SELECT agent_id,work_kind FROM assignments WHERE parent_id=$1 ORDER BY agent_id",[id]);
 assert.deepEqual(children.map(c=>c.agent_id),["marketing-analyst","marketing-google-ads"],"actie buiten het team geweigerd");
 assert.ok(children.every(c=>c.work_kind==="office_initiative"));
 assert.equal(calls,5,"plan + 2 bijdragen + kwaliteitscontrole + managerrapport, geen directierapport");
 const kinds=(await query<{kind:string}>("SELECT kind FROM artifacts WHERE task_id=$1",[id])).map(r=>r.kind).sort();
 assert.deepEqual(kinds,["initiative_plan","manager","review"]);
 assert.equal((await one<{updated_by:string}>("SELECT updated_by FROM agent_mindsets WHERE agent_id='marketing-manager'"))?.updated_by,"zelfontwikkeling");
 assert.equal((await one<{growth_focus:string}>("SELECT growth_focus FROM agent_mindsets WHERE agent_id='marketing-google-ads'"))?.growth_focus,"Lokale zoekintentie per gemeente.");
 assert.notEqual((await one<{growth_focus:string}>("SELECT growth_focus FROM agent_mindsets WHERE agent_id='marketing-analyst'"))?.growth_focus,"Zelf het budget verhogen.","coaching met budget geweigerd");
 assert.equal((await query("SELECT id FROM outreach_drafts")).length,draftsBefore,"niets uitgaands voorbereid of verzonden");
 const replay=calls;await processStage(id!,0,fixture);assert.equal(calls,replay,"afgeronde ronde vraagt niets opnieuw");
 const data=await snapshot({id:"test-owner",name:"Test",email:"owner@example.test",role:"owner"});
 assert.equal(data.growth.initiatives[0].actions,2);assert.equal(data.growth.mindsets.length,23+14,"23 GevelZorg-profielen plus 14 Ventures-medewerkers (13 op 28 november, Noor Peeters voor PunchSite-social op 29 november)");
});

test("automatische rondes: na afloop meteen de volgende (eigenaar 9 dec: geen dagbegrenzing), alleen met werkdag en autonomie aan",async()=>{
 const now=new Date("2026-11-24T09:00:00Z");// dinsdag 10.00 in Brussel
 await query("UPDATE settings SET value=jsonb_set(jsonb_set(value,'{enabled}','false'),'{infrastructureApproved}','true') WHERE key='office_policy'");
 assert.deepEqual(await planManagerInitiatives(now),[],"werkdag uit: niets");
 await query("UPDATE settings SET value=jsonb_set(value,'{enabled}','true') WHERE key='office_policy'");
 const first=await planManagerInitiatives(now);assert.equal(first.length,2);
 const rows=await query<{operational_day:string;run_limit_micro_usd:number}>("SELECT operational_day,run_limit_micro_usd FROM assignments WHERE id=ANY($1)",[first]);
 assert.ok(rows.every(r=>r.operational_day==="2026-11-24"&&r.run_limit_micro_usd<=400000),"onder het dagplafond en een rondelimiet");
 await query("UPDATE assignments SET status='completed' WHERE id=ANY($1)",[first]);
 const second=await planManagerInitiatives(now);assert.equal(second.length,2,'na afloop meteen een tweede ronde dezelfde dag');
 assert.deepEqual(await planManagerInitiatives(now),[],'nooit twee open rondes tegelijk per manager');
 await query("UPDATE assignments SET status='completed' WHERE id=ANY($1)",[second]);
 await setAutonomy(false,"test-owner");
 assert.deepEqual(await planManagerInitiatives(new Date("2026-11-25T09:00:00Z")),[],"autonomie uit: niets");
 await setAutonomy(true,"test-owner");
 // Since 29 Nov a round starts only with new input (team-roles.ts): a new relation is new input for both GevelZorg managers.
 await query("INSERT INTO leads(id,company_id,name,website,canonical_domain,status,priority) VALUES($1,'gevelzorg','fixture-nieuwe-invoer','https://fixture-nieuwe-invoer.example/','fixture-nieuwe-invoer.example','researched',1)",[randomUUID()]);
 assert.equal((await planManagerInitiatives(new Date("2026-11-25T20:00:00Z"))).length,2,"24/7: ook na 19.30 beide managers");
});

test("in het gesprek stuurt de eigenaar doelen en ontwikkelfocus van een manager bij",async()=>{
 const task=await createAssignment({companyId:"gevelzorg",departmentId:"b2b",agentId:"b2b-manager",title:"Bijsturen",brief:"Focus deze maand op syndici in Gent, ik wil 3 samenwerkingen. En wees minder breed.",requestId:randomUUID()},"test-owner");
 await query("UPDATE assignments SET phase='conversation',work_kind='conversation' WHERE id=$1",[task.id]);
 let prompt="";
 const fixture:AgentExecutor=async(_task,_person,text,schema)=>{prompt=text;return schema.parse({reply:"Afgesproken.",intent:"goal",department:"b2b",title:"",brief:"",goal:{title:"Syndici in Gent",target:"Drie samenwerkingen met syndici in Gent.",metric:"b2b_samenwerkingen",targetValue:3,priority:1},growthFocus:"Smaller focussen op syndici met grote gebouwen."}) as never;};
 assert.equal((await processStage(task.id,0,fixture)).status,"done");
 assert.match(prompt,/eigenaar stuurt je via dit gesprek/);
 const goal=await one<{source:string;target_value:number;manager_id:string}>("SELECT source,target_value,manager_id FROM manager_goals WHERE title='Syndici in Gent'");
 assert.deepEqual(goal,{source:"gesprek",target_value:3,manager_id:"b2b-manager"});
 assert.equal((await one<{growth_focus:string}>("SELECT growth_focus FROM agent_mindsets WHERE agent_id='b2b-manager'"))?.growth_focus,"Smaller focussen op syndici met grote gebouwen.");
 const reply=await one<{body:string}>("SELECT body FROM messages WHERE task_id=$1 AND role='assistant'",[task.id]);
 assert.match(reply!.body,/Doel vastgelegd/);
});

test("Victor schrijft één concept per contacteerbare relatie, niet voor relaties zonder adres of met concept",async()=>{
 const lead=async(name:string,email:string,qualified:boolean)=>{const id=randomUUID();await query("INSERT INTO leads(id,company_id,name,website,canonical_domain,status,verified_at,qualified,contact_email,priority) VALUES($1,'gevelzorg',$2,$3,$4,'researched',now(),$5,$6,3)",[id,name,'https://'+name+'.example/',name+'.example',qualified,email]);return id;};
 const a=await lead('fixture-adres-a','info@fixture-adres-a.example',true),b=await lead('fixture-adres-b','info@fixture-adres-b.example',true);
 const noMail=await lead('fixture-zonder-adres','',true),unqualified=await lead('fixture-niet-gekwalificeerd','info@fixture-nq.example',false),hasDraft=await lead('fixture-met-concept','info@fixture-mc.example',true);
 const parent=randomUUID();
 await query("INSERT INTO assignments(id,company_id,department_id,manager_id,created_by,title,brief,status,phase,work_kind,operation_id,run_limit_micro_usd) VALUES($1,'gevelzorg','b2b','b2b-manager','test-owner','Fixture B2B','Uitsluitend testfixture','running','specialists','commercial_department',$1,10000000)",[parent]);
 await query("INSERT INTO outreach_drafts(id,company_id,lead_id,task_id,subject,body) VALUES($1,'gevelzorg',$2,$3,'Bestaand','Bestaand concept')",[randomUUID(),hasDraft,parent]);
 await query("INSERT INTO assignments(id,company_id,department_id,agent_id,manager_id,parent_id,created_by,title,brief,status,phase,work_kind,operation_id,run_limit_micro_usd) VALUES($1,'gevelzorg','b2b','b2b-sales-writer','b2b-manager',$2,'test-owner','Introducties','Fixture','queued','specialist','commercial_specialist',$2,10000000)",[parent+'-b2b-sales-writer',parent]);
 let draftPrompt="";
 const fixture:AgentExecutor=async(_t,_p,prompt,schema)=>{
  if(prompt.startsWith("Schrijf voor IEDERE")){draftPrompt=prompt;return schema.parse({drafts:[a,b,b,noMail,"verzonnen-id"].map(leadId=>({leadId,subject:"Kennismaking",body:"Fixture. Afmelden kan altijd."}))}) as never;}
  return schema.parse(report) as never;};
 for(let i=0;i<6;i++){const r=await processStage(parent,0,fixture);if((await getTask(parent+'-b2b-sales-writer')).status==='completed'||r.status==='done')break;}
 const targetList=draftPrompt.split("Organisaties (gebruik uitsluitend deze IDs): ")[1]?.split("\n")[0]||"";
 assert.ok(targetList.includes(a)&&targetList.includes(b));
 assert.ok(!targetList.includes(noMail)&&!targetList.includes(unqualified)&&!targetList.includes(hasDraft),"alleen contacteerbare relaties zonder concept");
 const drafts=await query<{lead_id:string}>("SELECT lead_id FROM outreach_drafts WHERE task_id=$1",[parent+'-b2b-sales-writer']);
 assert.deepEqual(drafts.map(d=>d.lead_id).sort(),[a,b].sort(),"één concept per geldige relatie; dubbel, zonder adres en verzonnen genegeerd");
});

test("doel '1.500 potentiële klanten' meet het echte aantal CRM-relaties",async()=>{
 const id=await addGoal({managerId:"b2b-manager",title:"1.500 potentiële B2B-klanten in het CRM",target:"Systematisch opbouwen.",metric:"b2b_crm_relaties",targetValue:1500,priority:1},"test-owner","eigenaar");
 const total=(await query("SELECT id FROM leads WHERE company_id='gevelzorg'")).length;
 const data=await snapshot({id:"test-owner",name:"Test",email:"owner@example.test",role:"owner"});
 assert.equal(data.growth.goals.find(g=>g.id===id)?.metric,"b2b_crm_relaties");
 assert.equal(data.growth.measures.b2b_crm_relaties.value,total);
 await assert.rejects(query("UPDATE manager_goals SET metric='verzonnen' WHERE id=$1",[id]),/check|violat/i,"onbekende meting geweigerd");
});
