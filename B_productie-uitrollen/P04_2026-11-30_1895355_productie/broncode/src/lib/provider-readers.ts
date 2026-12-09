import {query} from './db';
import {AppError} from './security';

export const commercialProviders:Record<string,{required:string[];help:string;url:string;name:string}>={
 'google-ads':{name:'Google Ads',required:['GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','GOOGLE_REFRESH_TOKEN','GOOGLE_ADS_DEVELOPER_TOKEN','GOOGLE_ADS_CUSTOMER_ID'],help:'Rechtstreekse leescontrole via Ads v26. OAuth adwords heeft geen aparte readonly-scope: gebruik een account met leesrechten. Campagnes en facturering worden niet gewijzigd.',url:'https://ads.google.com'},
 'meta-ads':{name:'Meta Ads',required:['META_ACCESS_TOKEN','META_AD_ACCOUNT_ID'],help:'Graph v27, ads_read en toegang tot het juiste advertentieaccount. Controle leest valuta, bestedingslimiet en werkelijke periodekosten. Er wordt geen campagne gestart.',url:'https://business.facebook.com'},
 'ga4':{name:'Google Analytics 4',required:['GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','GOOGLE_REFRESH_TOKEN','GA4_PROPERTY_ID'],help:'OAuth analytics.readonly en toegang tot de gekozen property. Bezoekers zijn geen bewezen offerteaanvragen.',url:'https://analytics.google.com'},
 'search-console':{name:'Google Search Console',required:['GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','GOOGLE_REFRESH_TOKEN','SEARCH_CONSOLE_SITE_URL'],help:'OAuth webmasters.readonly. Gebruik exact de URL-property of sc-domain-waarde uit het eigen account.',url:'https://search.google.com/search-console'},
 'apollo':{name:'Apollo',required:['APOLLO_API_KEY'],help:'Alleen gratis authenticatiecontrole /auth/health; geen enrichment, aankopen of creditverbruikende zoekacties.',url:'https://app.apollo.io'},
 'hubspot':{name:'HubSpot',required:['HUBSPOT_ACCESS_TOKEN'],help:'Leest bedrijven met crm.objects.companies.read via het gecontroleerde legacy v3-contract. Nieuwe date-based versie moet apart worden gevalideerd. Intern CRM blijft de bron; geen automatische writes.',url:'https://app.hubspot.com'},
 'business-email':{name:'Zakelijke e-mail',required:['GMAIL_ACCESS_TOKEN'],help:'Leest uitsluitend mailboxprofiel met gmail.metadata. Gebruik een afgescheiden prospectie-afzender. SMTP/verzending en domeinreputatie vereisen een afzonderlijk contactpilotbesluit; bestaande zakelijke mail wordt niet gewijzigd.',url:'https://mail.google.com'},
 'paypal':{name:'PayPal',required:['PAYPAL_CLIENT_ID','PAYPAL_CLIENT_SECRET','PAYPAL_ENV'],help:'Officiële reporting-API: balances/read en search/read. Eigenaar meldt zich persoonlijk aan en controleert automatische machtigingen/alternatieve middelen. Geen betaling, rekeningaanmaak of kaartgegevens in de app.',url:'https://www.paypal.com/myaccount/autopay'},
};
async function readJson(url:string,init:RequestInit={}){
 const response=await fetch(url,{...init,cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw new AppError(409,'De provider weigerde de leescontrole (HTTP '+response.status+'). Controleer account, scopes en serverconfiguratie.','PROVIDER_READ_FAILED');
 return response.json() as Promise<any>;
}
async function googleToken(){
 const data=await readJson('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:process.env.GOOGLE_CLIENT_ID!,client_secret:process.env.GOOGLE_CLIENT_SECRET!,refresh_token:process.env.GOOGLE_REFRESH_TOKEN!,grant_type:'refresh_token'})});
 if(typeof data.access_token!=='string')throw new AppError(409,'Google gaf geen geldig toegangstoken.');return data.access_token as string;
}
const numericId=(value:string|undefined)=>{if(!value||!/^\d+$/.test(value))throw new AppError(400,'Stel een numeriek provider-account-ID in.');return value;};
export async function readCommercialProvider(id:string){
 const definition=commercialProviders[id];if(!definition)throw new AppError(400,'Onbekende rechtstreekse koppeling.');
 const missing=definition.required.filter(k=>!process.env[k]);if(missing.length)throw new AppError(409,'Aanmelding/serverconfiguratie ontbreekt: '+missing.join(', '),'INTEGRATION_NOT_CONFIGURED');
 const since='2026-11-16',until=new Date().toISOString().slice(0,10);let accountId='',data:Record<string,unknown>={};
 if(['google-ads','ga4','search-console'].includes(id)){
  const token=await googleToken(),headers:Record<string,string>={Authorization:'Bearer '+token,'Content-Type':'application/json'};
  if(id==='google-ads'){
   accountId=numericId(process.env.GOOGLE_ADS_CUSTOMER_ID);headers['developer-token']=process.env.GOOGLE_ADS_DEVELOPER_TOKEN!;
   if(process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID)headers['login-customer-id']=numericId(process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID);
   const report=await readJson('https://googleads.googleapis.com/v26/customers/'+accountId+'/googleAds:search',{method:'POST',headers,body:JSON.stringify({query:`SELECT customer.id, customer.descriptive_name, customer.currency_code, metrics.cost_micros FROM customer WHERE segments.date BETWEEN '${since}' AND '${until}'`})});
   const rows=report.results||[];const currency=rows[0]?.customer?.currencyCode||null;
   data={currency,costMicros:rows.reduce((n:number,r:any)=>n+Number(r.metrics?.costMicros||0),0),since,until,accountName:rows[0]?.customer?.descriptiveName||null,campaignsNotChanged:true};
  }
  if(id==='ga4'){
   accountId=numericId(process.env.GA4_PROPERTY_ID);
   const report=await readJson('https://analyticsdata.googleapis.com/v1beta/properties/'+accountId+':runReport',{method:'POST',headers,body:JSON.stringify({dateRanges:[{startDate:since,endDate:until}],metrics:[{name:'activeUsers'},{name:'sessions'}],limit:'1'})});
   data={since,until,activeUsers:Number(report.rows?.[0]?.metricValues?.[0]?.value||0),sessions:Number(report.rows?.[0]?.metricValues?.[1]?.value||0),quoteRequests:null};
  }
  if(id==='search-console'){
   accountId=process.env.SEARCH_CONSOLE_SITE_URL!;
   const sites=await readJson('https://www.googleapis.com/webmasters/v3/sites',{headers});
   if(!sites.siteEntry?.some((s:any)=>s.siteUrl===accountId))throw new AppError(409,'De gekozen Search Console-property is niet toegankelijk.');
   const report=await readJson('https://www.googleapis.com/webmasters/v3/sites/'+encodeURIComponent(accountId)+'/searchAnalytics/query',{method:'POST',headers,body:JSON.stringify({startDate:since,endDate:until,rowLimit:10,dimensions:['query']})});data={since,until,rows:report.rows||[],dataMayLag:true};
  }
 }
 if(id==='meta-ads'){
  accountId=numericId(process.env.META_AD_ACCOUNT_ID?.replace(/^act_/,''));const headers={Authorization:'Bearer '+process.env.META_ACCESS_TOKEN};
  const account=await readJson('https://graph.facebook.com/v27.0/act_'+accountId+'?fields=id,name,currency,spend_cap,amount_spent,account_status',{headers});
  const report=await readJson('https://graph.facebook.com/v27.0/act_'+accountId+'/insights?fields=spend,date_start,date_stop&level=account&time_range='+encodeURIComponent(JSON.stringify({since,until})),{headers});
  data={currency:account.currency,spend:report.data?.[0]?.spend??'0',since,until,providerSpendCap:account.spend_cap??null,capZeroMeansUnlimited:true,accountStatus:account.account_status,accountName:account.name};
 }
 if(id==='apollo'){
  const health=await readJson('https://api.apollo.io/api/v1/auth/health',{headers:{'x-api-key':process.env.APOLLO_API_KEY!}});
  if(health.healthy!==true||health.is_logged_in!==true)throw new AppError(409,'Apollo bevestigt geen geldige aanmelding.');accountId='configured-key';data={authenticated:true,credits:null,enrichmentExecuted:false};
 }
 if(id==='hubspot'){
  const report=await readJson('https://api.hubapi.com/crm/v3/objects/companies?limit=1&properties=name,domain',{headers:{Authorization:'Bearer '+process.env.HUBSPOT_ACCESS_TOKEN}});
  accountId='configured-private-app';data={readable:true,sampleCount:report.results?.length||0,contract:'legacy-v3',synchronizationWrites:false};
 }
 if(id==='business-email'){
  const profile=await readJson('https://gmail.googleapis.com/gmail/v1/users/me/profile',{headers:{Authorization:'Bearer '+process.env.GMAIL_ACCESS_TOKEN}});
  accountId=profile.emailAddress;data={mailbox:profile.emailAddress,metadataReadable:true,sendingEnabled:false,senderReputationVerified:false};
 }
 if(id==='paypal'){
  const base=process.env.PAYPAL_ENV==='live'?'https://api-m.paypal.com':process.env.PAYPAL_ENV==='sandbox'?'https://api-m.sandbox.paypal.com':null;
  if(!base)throw new AppError(400,'PayPal omgeving moet live of sandbox zijn.');
  const token=await readJson(base+'/v1/oauth2/token',{method:'POST',headers:{Authorization:'Basic '+Buffer.from(process.env.PAYPAL_CLIENT_ID+':'+process.env.PAYPAL_CLIENT_SECRET).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials'});
  const headers={Authorization:'Bearer '+token.access_token};
  const balances=await readJson(base+'/v1/reporting/balances?currency_code=EUR',{headers});
  const end=new Date(),start=new Date(end.getTime()-7*86400000);
  const transactions=await readJson(base+'/v1/reporting/transactions?start_date='+encodeURIComponent(start.toISOString())+'&end_date='+encodeURIComponent(end.toISOString())+'&fields=transaction_info&page_size=100&page=1',{headers});
  accountId=balances.account_id;data={environment:process.env.PAYPAL_ENV,balances:balances.balances?.map((b:any)=>({currency:b.currency,total:b.total_balance?.value,available:b.available_balance?.value})),reportingAsOf:balances.as_of_time,transactions:transactions.transaction_details?.map((t:any)=>({id:t.transaction_info?.transaction_id,status:t.transaction_info?.transaction_status,amount:t.transaction_info?.transaction_amount,date:t.transaction_info?.transaction_initiation_date})),totalPages:transactions.total_pages,automaticMandatesVerified:false,alternativeFundingVerified:false,paymentsEnabled:false};
 }
 await query('INSERT INTO provider_snapshots(provider,account_id,data) VALUES($1,$2,$3::jsonb) ON CONFLICT(provider) DO UPDATE SET account_id=$2,data=$3::jsonb,checked_at=now()',[id,accountId,JSON.stringify(data)]);
 return {status:'connected' as const,message:'Rechtstreekse datalezing gecontroleerd. Account: '+accountId+'. Geen externe wijzigingen uitgevoerd.',data};
}
