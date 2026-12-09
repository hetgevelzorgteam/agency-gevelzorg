import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {query,one,closeDatabase} from '../src/lib/db';
import {ensureSeed} from '../src/lib/seed';
import {reserveBudget,reconcileUncertainReservations} from '../src/lib/budget';
import {createAssignment} from '../src/lib/store';

before(async()=>{process.env.AGENCY_DATA_DIR=path.join(await mkdtemp(path.join(tmpdir(),'agency-reconcile-')),'postgres');delete process.env.DATABASE_URL;await ensureSeed();
 await query("INSERT INTO credit_snapshots(id,organization_id,project_id,grant_micro_usd,valid_until,checked_at,source) VALUES('fx','fx','fx',98000000,'2099-01-01',now(),'Geïsoleerde test')");});
after(closeDatabase);

test('een onzekere reservering blokkeert niets meer (30 nov); afstemmen boekt ze volledig en niet dubbel',async()=>{
 const task=await createAssignment({companyId:'gevelzorg',departmentId:'b2b',title:'Fixture',brief:'Geïsoleerde test van budgetafstemming',requestId:crypto.randomUUID()},'fixture-owner');
 const reservation=await reserveBudget(task.id,'b2b-qualification',12345);
 await query("INSERT INTO activities(company_id,task_id,agent_id,kind,message,detail) VALUES('gevelzorg',$1,'b2b-qualification','usage_uncertain','fixture',$2::jsonb)",[task.id,JSON.stringify({reservationId:reservation})]);
 await assert.doesNotReject(reserveBudget(task.id,'b2b-qualification',100),'onzeker verbruik stopt de agency niet meer');
 assert.equal(await reconcileUncertainReservations('fixture-owner'),1);
 const usage=await one<{cost_micro_usd:number}>("SELECT cost_micro_usd FROM usage_records WHERE response_id=$1",['reservation:'+reservation]);
 assert.equal(usage?.cost_micro_usd,12345,'voorzichtig: volledige reservering geboekt');
 await assert.doesNotReject(reserveBudget(task.id,'b2b-qualification',100),'daarna weer vrij');
 assert.equal(await reconcileUncertainReservations('fixture-owner'),0,'niet dubbel');
});
