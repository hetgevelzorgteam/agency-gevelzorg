import {query,one} from './db';
import type {Snapshot} from './types';
export const taskFamilyCte=`WITH RECURSIVE lineage AS(
 SELECT id,parent_id FROM assignments WHERE id=$1 UNION ALL
 SELECT a.id,a.parent_id FROM assignments a JOIN lineage l ON a.id=l.parent_id
), family AS(SELECT id FROM lineage UNION SELECT a.id FROM assignments a JOIN family f ON a.parent_id=f.id)`;
export async function listArchive(kind:'tasks'|'results',url:URL){
 const table=kind==='tasks'?'assignments':'artifacts';
 const values:unknown[]=[],conditions:string[]=[];
 const bind=(value:unknown)=>{values.push(value);return '$'+values.length;};
 if(kind==='tasks')conditions.push("parent_id IS NULL AND work_kind<>'conversation'");
 const text=url.searchParams.get('q')?.slice(0,200),filter=url.searchParams.get('filter');
 if(text)conditions.push('title ILIKE '+bind('%'+text+'%'));
 if(kind==='tasks'&&filter==='active')conditions.push("status IN ('queued','planning','running')");
 if(kind==='tasks'&&filter==='completed')conditions.push("status='completed'");
 if(kind==='tasks'&&filter==='attention')conditions.push("status IN ('failed','waiting_configuration','waiting_budget','waiting_approval')");
 const where=conditions.length?' WHERE '+conditions.join(' AND '):'';
 const total=await one<{count:number}>('SELECT count(*)::int count FROM '+table+where,values);
 const offset=Math.floor(Math.max(0,Math.min(100000,Number(url.searchParams.get('offset')||0)||0)));
 // Result bodies are fetched separately when a result is opened.
 const columns=kind==='results'?'id,company_id,task_id,agent_id,title,kind,approved,created_at,length(body)::int AS body_length':'*';
 const rows=await query('SELECT '+columns+' FROM '+table+where+' ORDER BY created_at DESC,id LIMIT 50 OFFSET '+bind(offset),values);
 return {rows,total:total?.count||0,offset,pageSize:50};
}
export async function fullOperationalExport(snapshot:Snapshot){
 const names=['companies','departments','employees','assignments','activities','artifacts','usage_records','messages','browser_sessions','approvals','leads','development_proposals','voice_sessions','credit_snapshots','research_runs','source_records','lead_events','suppression','outreach_drafts','finance_periods','finance_entries','provider_snapshots','commercial_operations','research_coverage','agent_memories','daily_runs','office_days','office_reports','employee_protocols','agent_execution','work_handoffs','office_issues','business_documents','document_revisions','commercial_opportunities','communication_cases','communication_outbox'];
 const rows=await Promise.all(names.map(async name=>[name,await query('SELECT * FROM '+name)] as const));
 const archive=Object.fromEntries(rows);
 archive.agency_mailboxes=await query('SELECT id,company_id,agent_id,email,department_id,display_name,status,uid_validity,last_uid,connected_at,last_checked_at,last_error,created_at FROM agency_mailboxes');
 return {...snapshot,companies:archive.companies,departments:archive.departments,employees:archive.employees,tasks:archive.assignments,activities:archive.activities,artifacts:archive.artifacts,usage:archive.usage_records,messages:archive.messages,browsers:archive.browser_sessions,approvals:archive.approvals,leads:archive.leads,proposals:archive.development_proposals,archive,exportedAt:new Date().toISOString(),notice:'Volledig operationeel archief. Geen API-sleutels, wachtwoordhashes of aanmeldcookies.'};
}
