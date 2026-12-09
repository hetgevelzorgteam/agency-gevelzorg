import {query,one} from './db';
export async function searchProspects(url:URL){
 const values:unknown[]=['gevelzorg'];const filters=['company_id=$1'];
 const bind=(value:unknown)=>{values.push(value);return '$'+values.length;};
 const region=url.searchParams.get('region'),category=url.searchParams.get('category'),status=url.searchParams.get('status'),search=url.searchParams.get('q'),priority=Number(url.searchParams.get('priority')||0);
 if(region)filters.push('regions @> '+bind(JSON.stringify([region]))+'::jsonb');
 if(category)filters.push('categories @> '+bind(JSON.stringify([category]))+'::jsonb');
 if(status)filters.push('status='+bind(status));
 if(priority>=1&&priority<=5)filters.push('priority>='+bind(priority));
 if(search)filters.push("(name ILIKE "+bind('%'+search.slice(0,200)+'%')+" OR interest_reason ILIKE $"+values.length+")");
 const where=filters.join(' AND '),offset=Math.max(0,Math.min(100000,Number(url.searchParams.get('offset')||0)||0));
 const count=await one<{total:number}>('SELECT count(*)::int total FROM leads WHERE '+where,values);
 const rows=await query('SELECT * FROM leads WHERE '+where+' ORDER BY priority DESC,name,id LIMIT 50 OFFSET '+bind(Math.floor(offset)),values);
 return {rows,total:count?.total||0,offset,pageSize:50};
}
