import {z} from 'zod';
import {randomUUID} from 'node:crypto';
import {query} from './db';
import type {Assignment,Employee} from './types';
export const opportunitySchema=z.object({opportunities:z.array(z.object({title:z.string().max(250),sourceUrl:z.string(),sourceDate:z.string().max(100),location:z.string().max(250),services:z.array(z.string().max(100)),contact:z.string().max(500),relevance:z.string().max(2000),deadline:z.string().nullable()})).max(8)});
export async function registerOpportunities(task:Assignment,person:Employee,input:z.infer<typeof opportunitySchema>){
 const sources=await query<{url:string}>('SELECT url FROM source_records WHERE task_id=$1',[task.id]);
 const canonical=(value:string)=>{try{const u=new URL(value);if(!['https:','http:'].includes(u.protocol))return '';u.hash='';return u.href;}catch{return '';}};
 const allowed=new Set(sources.map(s=>canonical(s.url)));
 for(const o of input.opportunities){const url=canonical(o.sourceUrl);if(!url||!allowed.has(url))continue;
  await query(`INSERT INTO commercial_opportunities(id,company_id,task_id,agent_id,title,source_url,source_date,location,services,contact,relevance,deadline) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12) ON CONFLICT(company_id,source_url) DO NOTHING`,[randomUUID(),task.company_id,task.id,person.id,o.title,url,o.sourceDate,o.location,JSON.stringify(o.services),o.contact,o.relevance,o.deadline]);
 }
}
