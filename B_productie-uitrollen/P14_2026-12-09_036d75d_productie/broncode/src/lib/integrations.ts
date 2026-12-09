import { query } from "./db";
import type { Integration } from "./types";
import {commercialProviders,readCommercialProvider} from './provider-readers';
const definitions:Omit<Integration,"status">[]=[
{id:"openai",name:"OpenAI",description:"AI-medewerkers, taakverdeling en gesprekken.",required:["OPENAI_API_KEY"],help:"De zelfstandige agency gebruikt een eigen API-sleutel. Een ChatGPT-abonnement of Codex-plugin is geen API-tegoed.",url:"https://platform.openai.com/api-keys"},
{id:"database",name:"PostgreSQL",description:"Blijvende opslag van het volledige agentschap.",required:[],help:"Lokaal wordt echte PostgreSQL via PGlite gebruikt. Voor Vercel is een afzonderlijke DATABASE_URL vereist.",url:"https://vercel.com/marketplace/neon"},
{id:"browserbase",name:"Browserbase",description:"Echte geïsoleerde browsersessies met live weergave.",required:["BROWSERBASE_API_KEY","BROWSERBASE_PROJECT_ID","BROWSERBASE_SESSION_RESERVATION_MICRO_USD"],help:"Stel de providergegevens en een gecontroleerde kostenreservering per minuut in. Sessies worden pas gestart bij een toegestane browseropdracht.",url:"https://www.browserbase.com/settings"},
{id:"github",name:"GitHub",description:"Goedgekeurde ontwikkelvoorstellen als issues.",required:["GITHUB_TOKEN","GITHUB_REPOSITORY"],help:"Gebruik een fijnmazig token voor uitsluitend de privé agency-repository. De Codex-plugin wordt niet automatisch aan deze app doorgegeven.",url:"https://github.com/settings/personal-access-tokens"},
{id:"vercel",name:"Vercel",description:"Hosting in het afzonderlijke agency-project.",required:[],help:"Deze app gebruikt de hostingomgeving; wijzigingen aan productie verlopen via een gecontroleerde ontwikkelbranch.",url:"https://vercel.com/dashboard"},
{id:"linear",name:"Linear",description:"Ontwikkeltaken en opvolging.",required:["LINEAR_API_KEY"],help:"Rechtstreekse koppeling nog niet geïmplementeerd. Gebruik voorlopig de interne ontwikkelmodule.",url:"https://linear.app/settings/api"},
{id:"posthog",name:"PostHog",description:"Productanalyse met expliciete gegevenskeuzes.",required:["NEXT_PUBLIC_POSTHOG_KEY","NEXT_PUBLIC_POSTHOG_HOST"],help:"Telemetrie is standaard uitgeschakeld. Rechtstreekse koppeling volgt na configuratie en privacykeuzes.",url:"https://app.posthog.com"},
{id:"chatgpt-ads",name:"ChatGPT Ads Manager",description:"Voorbereiding van advertenties in ChatGPT.",required:["CHATGPT_ADS_CONFIGURED"],help:"Geen rechtstreekse advertentie-API verbonden. De agency kan concepten voorbereiden, geen campagnes publiceren.",url:"https://ads.openai.com"},
{id:"google-ads",name:"Google Ads",description:"Zoekcampagnes en betrouwbare kostengegevens.",required:["GOOGLE_ADS_DEVELOPER_TOKEN","GOOGLE_ADS_REFRESH_TOKEN"],help:"OAuth en advertentieaccounts zijn nog niet gekoppeld. Betaalde campagnes blijven geblokkeerd.",url:"https://ads.google.com"},
{id:"meta-pagina",name:"Facebookpagina PunchSite",description:"Automatisch 2 berichten per dag plannen (10.00 en 19.30) en advertenties binnen de budgetregel.",required:["META_PAGE_ID","META_ACCESS_TOKEN"],help:"Sleutel van een systeemgebruiker in portfolio DeliBo met de pagina PunchSite en het advertentieaccount als bedrijfsmiddel (pages_manage_posts, pages_read_engagement, ads_management). Zet met scripts/zet-meta-sleutel.ps1; de automaten zet de eigenaar aan met scripts/punchsite-facebook.ts.",url:"https://business.facebook.com/latest/settings/system_users"},
{id:"meta-ads",name:"Meta Ads",description:"Facebook- en Instagramcampagnes.",required:["META_ACCESS_TOKEN","META_AD_ACCOUNT_ID"],help:"OAuth en advertentieaccounts zijn nog niet gekoppeld. Betaalde campagnes blijven geblokkeerd.",url:"https://business.facebook.com"},
{id:"apollo",name:"Apollo",description:"Zakelijk onderzoek via toegestane gegevensbronnen.",required:["APOLLO_API_KEY"],help:"Rechtstreekse providerkoppeling nog niet geïmplementeerd. Handmatige prospectregistratie is beschikbaar.",url:"https://app.apollo.io"},
{id:"hubspot",name:"HubSpot",description:"Synchronisatie van prospecten en verkoopstatussen.",required:["HUBSPOT_ACCESS_TOKEN"],help:"Rechtstreekse synchronisatie nog niet geïmplementeerd. Gebruik het interne CRM; er worden geen berichten verstuurd.",url:"https://app.hubspot.com"},
{id:"n8n",name:"n8n",description:"Aanvullende externe bedrijfsautomatiseringen.",required:["N8N_WEBHOOK_URL","N8N_WEBHOOK_SECRET"],help:"Externe webhooks zijn nog niet geactiveerd. De interne taakverwerking gebruikt Vercel Workflow.",url:"https://n8n.io"}
];
export async function integrations():Promise<Integration[]> {
 const checks=await query<{id:string;status:string;message:string;checked_at:string}>("SELECT * FROM integration_checks");
 const combined=[...definitions.filter(d=>!commercialProviders[d.id]),...Object.entries(commercialProviders).map(([id,d])=>({id,...d,description:'Rechtstreekse officiële API, uitsluitend datalezing.'}))];
 const priority=['openai','google-ads','meta-ads','ga4','search-console','business-email','paypal','apollo','hubspot'];
 return combined.sort((a,b)=>(priority.includes(a.id)?priority.indexOf(a.id):99)-(priority.includes(b.id)?priority.indexOf(b.id):99)).map(d=>{
  const check=checks.find(c=>c.id===d.id);
  let status:Integration["status"]="not_configured";
  if(d.id==="database") status=process.env.DATABASE_URL||!process.env.VERCEL?"connected":"not_configured";
  else if(d.id==="vercel") status=process.env.VERCEL?"connected":"not_configured";
  else if(d.required.length&&d.required.every(k=>Boolean(process.env[k]))) status="configured";
  if(check&&status==='configured') status=check.status==="connected"?"connected":"error";
  return {...d,status,checked_at:check?.checked_at,message:check?.message};
 });
}
export async function checkIntegration(id:string) {
 if(commercialProviders[id]){
  try{const result=await readCommercialProvider(id);await query("INSERT INTO integration_checks(id,status,message) VALUES($1,$2,$3) ON CONFLICT(id) DO UPDATE SET status=$2,message=$3,checked_at=now()",[id,result.status,result.message]);return result;}
  catch(error){const message=error instanceof Error?error.message:'Datalezing mislukt.';await query("INSERT INTO integration_checks(id,status,message) VALUES($1,'error',$2) ON CONFLICT(id) DO UPDATE SET status='error',message=$2,checked_at=now()",[id,message]);throw error;}
 }
 if(!["openai","browserbase","github"].includes(id)) throw new Error("Deze koppeling is nog niet rechtstreeks geïmplementeerd.");
 let url="",headers:Record<string,string>={};
 if(id==="openai"){url="https://api.openai.com/v1/models";headers={Authorization:"Bearer "+(process.env.OPENAI_API_KEY||"")};}
 if(id==="github"){url="https://api.github.com/repos/"+(process.env.GITHUB_REPOSITORY||"");headers={Authorization:"Bearer "+(process.env.GITHUB_TOKEN||""),Accept:"application/vnd.github+json"};}
 if(id==="browserbase"){url="https://api.browserbase.com/v1/projects";headers={"x-bb-api-key":process.env.BROWSERBASE_API_KEY||""};}
 const result=await fetch(url,{headers,signal:AbortSignal.timeout(10000)});
 const status=result.ok?"connected":"error";
 const message=result.ok?"Authenticatie gecontroleerd. Dit bevestigt geen beschikbaar tegoed of actieve campagnes.":"De provider weigerde de controle (HTTP "+result.status+"). Controleer de serverconfiguratie.";
 await query("INSERT INTO integration_checks(id,status,message) VALUES($1,$2,$3) ON CONFLICT(id) DO UPDATE SET status=$2,message=$3,checked_at=now()",[id,status,message]);
 return {status,message};
}
