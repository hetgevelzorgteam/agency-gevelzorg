import fs from 'node:fs/promises';
const origin='https://www.gevelzorg.be';
const queue=['/','/sitemap.xml','/robots.txt'];const seen=new Set(),rows=[];
while(queue.length&&seen.size<25){
 const path=queue.shift();if(seen.has(path))continue;seen.add(path);
 const response=await fetch(origin+path);const text=await response.text();
 const title=text.match(/<title>([^<]*)/i)?.[1]||'';
 rows.push({path,status:response.status,canonical:text.match(/<link[^>]+rel="canonical"[^>]+href="([^"]+)/i)?.[1]||'',title});
 if(response.headers.get('content-type')?.includes('text/html'))for(const match of text.matchAll(/href=["']([^"']+)["']/gi)){
   try{const url=new URL(match[1],origin);if(url.origin===origin&&!url.search&&!url.hash&&!/\.(?:png|jpe?g|webp|css|js|woff|ico|xml|pdf)$/i.test(url.pathname)&&!url.pathname.startsWith('/_')&&!seen.has(url.pathname)&&!queue.includes(url.pathname))queue.push(url.pathname);}catch{/* Ongeldige links negeren, nooit formulieren versturen. */}
 }
 if(path==='/sitemap.xml')for(const match of text.matchAll(/<loc>([^<]+)<\/loc>/g))try{const u=new URL(match[1]);if(u.origin===origin&&!seen.has(u.pathname)&&!queue.includes(u.pathname))queue.push(u.pathname);}catch{}
}
await fs.mkdir('artifacts/afwerking',{recursive:true});await fs.writeFile('artifacts/afwerking/live-urls.json',JSON.stringify({checkedAt:new Date().toISOString(),method:'Alleen GET, geen formulieren of wijzigingen',rows},null,2));console.log(JSON.stringify(rows));
