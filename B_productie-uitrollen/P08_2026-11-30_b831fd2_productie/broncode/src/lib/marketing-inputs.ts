import {createHash} from 'node:crypto';
import {query,one} from './db';
export async function marketingFingerprint(companyId:string,operationId:string){
 const [source,providers,context,quotes]=await Promise.all([
  one<{output:{content?:string;available?:boolean}}>("SELECT output FROM task_checkpoints WHERE task_id=$1 AND phase='company_source'",[operationId]),
  query<{provider:string;account_id:string;data:Record<string,unknown>}>("SELECT provider,account_id,data FROM provider_snapshots WHERE provider IN ('google-ads','meta-ads','ga4','search-console') ORDER BY provider"),
  one("SELECT value FROM settings WHERE key='commercial_account_context'"),
  one("SELECT count(*)::int count,max(occurred_at) latest FROM lead_events WHERE company_id=$1 AND kind='quote_request'",[companyId]),
 ]);
 const metrics=providers.map(p=>{const data={...p.data};delete data.since;delete data.until;return {provider:p.provider,accountId:p.account_id,data};});
 return createHash('sha256').update(JSON.stringify({website:source?.output.content||null,websiteAvailable:source?.output.available||false,metrics,context,quotes})).digest('hex');
}
export async function rememberMarketingInputs(companyId:string,operationId:string,departmentTaskId:string){
 const artifact=await one<{id:string}>("SELECT id FROM artifacts WHERE task_id=$1 AND kind='manager'",[departmentTaskId]);
 if(!artifact)return;
 const start=await one<{output:{fingerprint:string}}>("SELECT output FROM task_checkpoints WHERE task_id=$1 AND phase='marketing_inputs'",[operationId]);
 const fingerprint=start?.output.fingerprint||await marketingFingerprint(companyId,operationId);
 await query('INSERT INTO settings(key,value) VALUES($1,$2::jsonb) ON CONFLICT(key) DO UPDATE SET value=$2::jsonb',['marketing_inputs:'+companyId,JSON.stringify({fingerprint,artifactId:artifact.id,taskId:departmentTaskId,recordedAt:new Date().toISOString()})]);
}
