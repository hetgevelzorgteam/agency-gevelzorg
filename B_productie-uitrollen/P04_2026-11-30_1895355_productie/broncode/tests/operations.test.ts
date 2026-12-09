import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {ensureSeed} from '../src/lib/seed';
import {query,one,closeDatabase} from '../src/lib/db';
import {officeInstant,officeOpen,customerHoursOpen,nextOfficeOpening,officeSlots} from '../src/lib/office-clock';
import {officeTick,officeDashboard,ensureEmployeeProtocols} from '../src/lib/office-operations';
import {officePolicy,officeTaskGate,executionStart,executionFinish} from '../src/lib/office-controls';
import {saveBusinessDocument,approvedDocuments} from '../src/lib/business-documents';
import {createAssignment,getTask} from '../src/lib/store';
import {reserveBudget,releaseBudget,settleBudget} from '../src/lib/budget';
import {processStage,type AgentExecutor} from '../src/lib/agent-engine';
import {registerOpportunities} from '../src/lib/opportunities';
import {recoverOfficeTasks} from '../src/lib/office-scheduler';
before(async()=>{process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),'agency-office-006-')),'postgres');delete process.env.DATABASE_URL;delete process.env.VERCEL;delete process.env.OPENAI_API_KEY;await ensureSeed();});
after(closeDatabase);
const day='2026-11-16';
async function policy(input:Record<string,unknown>){await query("UPDATE settings SET value=$1::jsonb WHERE key='office_policy'",[JSON.stringify({...await officePolicy(),...input})]);}
test('Belgische openingsuren volgen beide uurwisselingen en hervatten de volgende lokale dag',()=>{
 assert.equal(officeInstant('2026-11-16',450).toISOString(),'2026-11-16T06:30:00.000Z');
 assert.equal(officeInstant('2027-07-01',450).toISOString(),'2027-07-01T05:30:00.000Z');
 assert.equal(officeInstant('2027-03-28',450).toISOString(),'2027-03-28T05:30:00.000Z');
 assert.equal(officeInstant('2027-10-31',450).toISOString(),'2027-10-31T06:30:00.000Z');
 // 24/7 sinds 29 nov: het AI-team werkt altijd, berichten aan klanten alleen overdag.
 assert.equal(officeOpen(new Date('2026-11-16T02:00:00Z')),true);
 assert.equal(customerHoursOpen(new Date('2026-11-16T06:29:59Z')),false);
 assert.equal(customerHoursOpen(new Date('2026-11-16T06:30:00Z')),true);
 assert.equal(customerHoursOpen(new Date('2026-11-16T18:30:00Z')),false);
 assert.equal(nextOfficeOpening(new Date('2027-03-27T20:00Z')).toISOString(),'2027-03-28T05:30:00.000Z');
 assert.equal(officeSlots(day).length,25);
});
test('een volledige dag registreert planning, twee controles en sluiting precies eenmaal na herstart',async()=>{
 await policy({enabled:true,infrastructureApproved:true});
 await query('INSERT INTO office_days(day) VALUES($1)',[day]);
 assert.equal((await officeTick(day,0,new Date('2026-11-16T06:00Z'))).status,'before_open');
 assert.equal((await query('SELECT * FROM office_reports')).length,0);
 for(const instant of ['06:30','11:00','16:00','18:30'])await officeTick(day,0,new Date(day+'T'+instant+'Z'));
 const reports=await query<{slot:string;body:string}>('SELECT slot,body FROM office_reports ORDER BY scheduled_at');
 assert.deepEqual(reports.map(r=>r.slot),['planning','midday','review','closing']);
 const jobs=await query("SELECT id FROM assignments WHERE operational_day=$1",[day]);assert.ok(jobs.length>=4);
 await officeTick(day,0,new Date(day+'T18:40Z'));assert.equal((await query('SELECT * FROM office_reports')).length,4);
 assert.equal((await query('SELECT id FROM assignments WHERE operational_day=$1',[day])).length,jobs.length);
 assert.equal((await officeTick(day,9,new Date(day+'T11:00Z'))).status,'superseded');
 assert.equal((await one<{status:string}>('SELECT status FROM office_days WHERE day=$1',[day]))?.status,'closed');
});
test('alle bestaande profielen krijgen een manager, beperkte context en productiviteit zonder nepactiviteit',async()=>{
 await ensureEmployeeProtocols();const dashboard=await officeDashboard();assert.equal(dashboard.people.length,23);assert.equal(dashboard.people.filter(p=>p.role==='specialist').length,8);assert.equal(dashboard.people.filter(p=>p.role==='reserve').length,9);
 assert.ok(dashboard.people.every(p=>p.quality_criteria&&p.information_scope));assert.equal(dashboard.people.some(p=>p.executing),false);
 const task=await createAssignment({companyId:'gevelzorg',departmentId:'marketing',agentId:'marketing-seo',requestId:randomUUID(),title:'Uitvoeringsfixture',brief:'Geïsoleerde test zonder provider.'},'test-owner');
 await executionStart(task.id,'marketing-seo','Geïsoleerde test');assert.equal((await officeDashboard()).people.find(p=>p.id==='marketing-seo')?.executing,true);
 await executionFinish(task.id);assert.equal((await officeDashboard()).people.some(p=>p.executing),false);
});
test('werkuren en activering worden ook op de onderliggende betaalbare stap afgedwongen',async()=>{
 const task=await one<{id:string}>("SELECT id FROM assignments WHERE work_kind='office_admin' LIMIT 1");assert.ok(task);
 assert.equal(await officeTaskGate(task.id,new Date(day+'T18:31Z')),null); // 24/7: geen pauze meer na 19.30
 await policy({enabled:false});assert.equal((await officeTaskGate(task.id,new Date(day+'T10:00Z')))?.status,'pause');await policy({enabled:true});
 await query("INSERT INTO credit_snapshots(id,organization_id,project_id,grant_micro_usd,valid_until,checked_at,source) VALUES('fixture','fixture','fixture',98000000,'2099-01-01',now(),'Geïsoleerde test')");
 await policy({dailyAiLimitMicroUsd:500000});
 assert.ok(await reserveBudget(task.id,'b2b-crm',10000,new Date(day+'T19:00Z'))); // 24/7: ook 's avonds toegestaan, zonder dagplafond
 const hold=await reserveBudget(task.id,'b2b-crm',300000,new Date(day+'T10:00Z'));
 assert.ok(await reserveBudget(task.id,'b2b-crm',300000,new Date(day+'T10:00Z'))); // geen dagplafond meer: alleen de maandlimiet (USD 200) en de noodrem tellen
 await assert.rejects(reserveBudget(task.id,'b2b-crm',200_000_001,new Date(day+'T10:00Z')),/maandlimiet/); // boven USD 200 per maand: geweigerd
 await settleBudget(hold,{taskId:task.id,agentId:'b2b-crm',model:'gpt-6-luna',inputTokens:100,outputTokens:100,responseId:'fixture-006'});
 assert.equal((await one<{office_day:string}>("SELECT office_day FROM usage_records WHERE response_id='fixture-006'"))?.office_day,day);
 await policy({dailyAiLimitMicroUsd:2000000});
});
test('bedrijfsdocumenten bewaren goedkeuring en herstellen oude inhoud als een nieuwe versie',async()=>{
 const first=await saveBusinessDocument({kind:'Prijslijst',title:'Geïsoleerde testprijzen',body:'Testgegevens, nooit productieprijzen.',source:'Testfixture v1',approved:false},'test-owner');
 assert.equal((await approvedDocuments()).length,0);
 await saveBusinessDocument({id:first.id,kind:'Prijslijst',title:'Geïsoleerde testprijzen',body:'Goedgekeurde geïsoleerde testtekst.',source:'Testfixture v2',approved:true},'test-owner');assert.equal((await approvedDocuments()).length,1);
 await saveBusinessDocument({id:first.id,kind:'Prijslijst',title:'Geïsoleerde testprijzen',body:'Tijdelijke testtekst.',source:'Hersteltest',approved:true,restoreRevision:1},'test-owner');
 assert.equal((await approvedDocuments()).length,0);assert.equal((await query('SELECT revision FROM document_revisions WHERE document_id=$1',[first.id])).length,3);
});
test('bewaarde medewerkerresultaten hervatten zonder een tweede AI-aanvraag en sluiten de overdracht',async()=>{
 const task=await createAssignment({companyId:'gevelzorg',departmentId:'b2b',agentId:'b2b-crm',requestId:randomUUID(),title:'Herstelfixture',brief:'Geïsoleerde administratieve fixture zonder provider.'},'test-owner');
 await query("UPDATE assignments SET phase='office_work',work_kind='office_admin' WHERE id=$1",[task.id]);
 await query("INSERT INTO work_handoffs(id,task_id,from_agent,to_agent,objective) VALUES($1,$2,'b2b-manager','b2b-crm','Geïsoleerde controle')",[randomUUID(),task.id]);
 let calls=0;const fake:AgentExecutor=async(_t,_p,_prompt,schema)=>{calls++;return schema.parse({title:'Geïsoleerd testresultaat',report:'Uitsluitend testgegevens.',sources:[],limitations:['Fixture'],nextSteps:[]}) as never;};
 await processStage(task.id,0,fake);assert.equal((await getTask(task.id)).status,'completed');
 await query("UPDATE assignments SET status='queued',phase='office_work' WHERE id=$1",[task.id]);await processStage(task.id,0,fake);assert.equal(calls,1);
 assert.equal((await one<{status:string}>('SELECT status FROM work_handoffs WHERE task_id=$1',[task.id]))?.status,'completed');
});
test('projectkansen zonder geraadpleegde bron worden geweigerd en dezelfde bron wordt niet dubbel opgeslagen',async()=>{
 const task=await getTask((await one<{id:string}>("SELECT id FROM assignments WHERE work_kind='office_opportunity' LIMIT 1"))!.id);
 const person=(await officeDashboard()).people.find(p=>p.id==='b2b-market-explorer') as any;
 const opportunity={title:'Geïsoleerde testkans',sourceUrl:'https://fixture.example/project/1',sourceDate:'onbekend',location:'Gent',services:['Test'],contact:'Onbekend',relevance:'Geïsoleerde fixture',deadline:null};
 await registerOpportunities(task,person,{opportunities:[opportunity]});assert.equal((await query('SELECT id FROM commercial_opportunities')).length,0);
 await query("INSERT INTO source_records(id,task_id,url,evidence) VALUES($1,$2,$3,'Testfixture')",[randomUUID(),task.id,opportunity.sourceUrl]);
 await registerOpportunities(task,person,{opportunities:[opportunity,opportunity]});assert.equal((await query('SELECT id FROM commercial_opportunities')).length,1);
});
test('serverherstel bewaart checkpoints, maar herhaalt nooit werk met onzekere kosten of definitieve stop',async()=>{
 const task=await createAssignment({companyId:'gevelzorg',departmentId:'marketing',requestId:randomUUID(),title:'Serverherstelfixture',brief:'Geïsoleerde herstelfixture zonder provider.'},'test-owner');
 await query("UPDATE assignments SET operational_day=$2,status='failed',error_code='WORKFLOW_INTERRUPTED',run_id='fixture-failed',updated_at=now()-interval '1 hour' WHERE id=$1",[task.id,day]);
 await query("INSERT INTO task_checkpoints(task_id,phase,output) VALUES($1,'saved-result',$2::jsonb)",[task.id,JSON.stringify({fixture:true})]);
 await recoverOfficeTasks(async()=> 'failed');assert.equal((await getTask(task.id)).generation,1);assert.equal((await getTask(task.id)).status,'queued');assert.ok(await one('SELECT output FROM task_checkpoints WHERE task_id=$1',[task.id]));
 await query("UPDATE assignments SET status='failed',error_code='WORKFLOW_INTERRUPTED',run_id='fixture-failed',updated_at=now()-interval '1 hour' WHERE id=$1",[task.id]);
 await query("INSERT INTO reservations(id,company_id,task_id,agent_id,amount_micro_usd,status) VALUES('uncertain-fixture','gevelzorg',$1,'marketing-seo',100,'reserved')",[task.id]);
 await recoverOfficeTasks(async()=> 'failed');assert.equal((await getTask(task.id)).generation,1);assert.equal((await getTask(task.id)).status,'failed');
 await releaseBudget('uncertain-fixture');await query("UPDATE assignments SET status='cancelled' WHERE id=$1",[task.id]);await recoverOfficeTasks(async()=> 'failed');assert.equal((await getTask(task.id)).status,'cancelled');
});
