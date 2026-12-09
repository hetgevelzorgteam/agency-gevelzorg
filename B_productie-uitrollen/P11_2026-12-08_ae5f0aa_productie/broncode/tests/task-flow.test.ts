// Opdrachten die blijven hangen (meting 29 november 2026): elke herstelde oorzaak heeft hier een test.
// Eigen tijdelijke database, nep-AI, geen provider en geen kosten.
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {ensureSeed} from '../src/lib/seed';
import {query,one,closeDatabase} from '../src/lib/db';
import {createAssignment,getTask} from '../src/lib/store';
import {processStage,type AgentExecutor} from '../src/lib/agent-engine';
import {recoverOfficeTasks} from '../src/lib/office-scheduler';
import {usablePlan,ownerAction,taskFlow} from '../src/lib/task-flow';
import {dashboardData} from '../src/lib/dashboard';

before(async()=>{process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),'agency-taskflow-')),'postgres');delete process.env.DATABASE_URL;delete process.env.VERCEL;delete process.env.OPENAI_API_KEY;await ensureSeed();});
after(closeDatabase);

const newTask=(departmentId:string,title='Doorloopfixture')=>createAssignment({companyId:'gevelzorg',departmentId,requestId:randomUUID(),title,brief:'Geïsoleerde fixture zonder provider.'},'test-owner');
async function untilPhase(id:string,phase:string,run:AgentExecutor){
 for(let i=0;i<6;i++){const t=await getTask(id);if(t.phase===phase||['failed','completed'].includes(t.status))return t;await processStage(id,t.generation,run);}
 return getTask(id);
}

test('oorzaak 1: ongeldige of dubbele regels in een taakverdeling worden overgeslagen, niet de hele opdracht',()=>{
 const {kept,dropped}=usablePlan([{agentId:'a'},{agentId:'a'},{agentId:'x'},{agentId:'b'}],['a','b']);
 assert.deepEqual(kept.map(k=>k.agentId),['a','b']);assert.deepEqual(dropped,['a','x']);
});

test('oorzaak 1: een plan met een dubbele en een onbekende medewerker gaat gewoon door naar de specialisten',async()=>{
 const roster=(await query<{id:string}>("SELECT id FROM employees WHERE department_id='marketing' AND role='specialist' ORDER BY id")).map(r=>r.id);
 assert.ok(roster.length>=1);
 const fixture:AgentExecutor=async()=>({summary:'Plan',assignments:[{agentId:roster[0],title:'Eén',brief:'b'},{agentId:roster[0],title:'Dubbel',brief:'b'},{agentId:'bestaat-niet',title:'Onbekend',brief:'b'}]}) as never;
 const task=await newTask('marketing');
 const after=await untilPhase(task.id,'specialists',fixture);
 assert.equal(after.status,'running');assert.equal(after.phase,'specialists');
 const children=await query<{agent_id:string}>('SELECT agent_id FROM assignments WHERE parent_id=$1',[task.id]);
 assert.deepEqual(children.map(c=>c.agent_id),[roster[0]]);
 assert.ok(await one("SELECT id FROM activities WHERE task_id=$1 AND kind='plan_corrected'",[task.id]));
});

test('oorzaak 1: een plan zonder één bruikbare regel geeft het team de hoofdopdracht in plaats van te mislukken',async()=>{
 const fixture:AgentExecutor=async()=>({summary:'Plan',assignments:[{agentId:'bestaat-niet',title:'x',brief:'b'}]}) as never;
 const task=await newTask('marketing','Leeg plan');
 const after=await untilPhase(task.id,'specialists',fixture);
 assert.equal(after.phase,'specialists');
 assert.ok((await query('SELECT id FROM assignments WHERE parent_id=$1',[task.id])).length>=1);
});

test('oorzaak 1: een afdeling zonder actieve medewerker stopt met een duidelijke eigenaarshandeling, zonder AI-aanvraag',async()=>{
 let calls=0;const fixture:AgentExecutor=async()=>{calls++;return {} as never;};
 const active=(await query<{id:string}>("UPDATE employees SET role='reserve' WHERE department_id='b2b' AND role='specialist' RETURNING id")).map(r=>r.id);
 try{
  const task=await newTask('b2b','Zonder team');
  const after=await untilPhase(task.id,'specialists',fixture);
  assert.equal(after.status,'failed');assert.equal(after.error_code,'NO_SPECIALISTS');assert.equal(calls,0);
  const issue=await one<{body:string}>("SELECT body FROM office_issues WHERE task_id=$1 AND status='open'",[task.id]);
  assert.match(issue!.body,/Wat nu: .*actieve medewerker/);
 }finally{await query("UPDATE employees SET role='specialist' WHERE id = ANY($1)",[active]);}
});

test('oorzaak 2: een eigen opdracht waarvan de serverrun lokaal verdween, wordt hervat en opnieuw gestart',async()=>{
 const task=await newTask('marketing','Verdwenen run');
 await query("UPDATE assignments SET status='running',phase='plan',run_id='verdwenen-run',updated_at=now()-interval '1 hour' WHERE id=$1",[task.id]);
 const started:string[]=[];
 await recoverOfficeTasks(async()=>'not_found',async id=>{started.push(id);});
 const after=await getTask(task.id);
 assert.equal(after.status,'queued');assert.equal(after.generation,task.generation+1);assert.equal(after.run_id,null);
 assert.ok(started.includes(task.id),'handmatige opdracht wordt direct opnieuw gestart');
});

test('oorzaak 3: nooit opgepakt — een eigen opdracht in de wachtrij zonder run wordt opnieuw gestart',async()=>{
 const task=await newTask('marketing','Nooit opgepakt');
 await query("UPDATE assignments SET updated_at=now()-interval '1 hour',created_at=now()-interval '2 hours' WHERE id=$1",[task.id]);
 assert.ok((await taskFlow()).neverPicked>=1);
 const started:string[]=[];await recoverOfficeTasks(async()=>'running',async id=>{started.push(id);});
 assert.ok(started.includes(task.id));
});

test('oorzaak 4: oude definitief gestopte opdrachten houden het herstel niet bezet',async()=>{
 for(let i=0;i<9;i++){const t=await newTask('marketing','Oud gestopt '+i);await query("UPDATE assignments SET status='failed',error_code='PROVIDER_ERROR',run_id='oud-'||$2,updated_at=now()-interval '3 days' WHERE id=$1",[t.id,String(i)]);}
 const fresh=await newTask('marketing','Vers onderbroken');
 await query("UPDATE assignments SET status='running',phase='plan',run_id='vers',updated_at=now()-interval '20 minutes' WHERE id=$1",[fresh.id]);
 const read:string[]=[];
 await recoverOfficeTasks(async id=>{read.push(id);return id==='vers'?'not_found':'failed';},async()=>{});
 assert.ok(!read.some(id=>id.startsWith('oud-')),'definitief gestopte opdrachten worden niet steeds opnieuw bevraagd');
 assert.equal((await getTask(fresh.id)).status,'queued');
});

test('oorzaak 5: blokkades blijven zichtbaar met eigenaarshandeling, ook na zeven dagen',async()=>{
 const t=await newTask('marketing','Oude blokkade');
 await query("UPDATE assignments SET status='waiting_configuration',error_code='OPENAI_NOT_CONFIGURED',error_message='Sleutel ontbreekt',updated_at=now()-interval '20 days' WHERE id=$1",[t.id]);
 const data=await dashboardData();
 const blocker=data.flow.blockers.find(b=>b.taskId===t.id);
 assert.ok(blocker,'oude blokkade staat in de doorloop');assert.match(blocker!.action,/OpenAI-sleutel/);
 assert.ok(data.companies.find(c=>c.id==='gevelzorg')!.blocked>=1);
 for(const status of ['failed','waiting_budget','waiting_configuration','waiting_approval','paused'])assert.ok(ownerAction(status,null).length>20);
});
