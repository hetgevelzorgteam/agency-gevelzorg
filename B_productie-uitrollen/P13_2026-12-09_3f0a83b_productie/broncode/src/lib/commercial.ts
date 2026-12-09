import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {database,query,one,withDatabaseLock} from './db';
import {ensureSeed} from './seed';
import {event,getSettings} from './store';
import {AppError} from './security';

export const regions=['Oost-Vlaanderen','West-Vlaanderen','Antwerpen','Vlaams-Brabant','Brussel','Henegouwen'];
// Existing names stay unchanged (stored CRM records use them); the segments below were added on 23 November 2026
// after mapping every service on www.gevelzorg.be to the professional clients that buy or refer it.
export const categories=['Algemene aannemers','Hoofdaannemers','Renovatieaannemers','Totaalrenovaties','Bouwbedrijven met onderaanneming','Syndici','Vastgoedbeheerders','Verenigingen van mede-eigenaars','Vastgoedinvesteerders','Projectontwikkelaars','Appartementsbeheerders','Gebouwonderhoud','Patrimoniumbeheerders','Architecten en studiebureaus','Andere professionele opdrachtgevers',
 'Woonmaatschappijen en sociale huisvesting','Openbare besturen en gemeenten','Bedrijfsgebouwen, KMO-zones en logistiek','Facility management','Zorginstellingen','Onderwijs en scholengroepen','Schrijnwerkers, ramen en schilders (doorverwijzers)','Dakwerkers en schoonmaakbedrijven (doorverwijzers)','Energiedeskundigen en makelaars (doorverwijzers)','Schade-experts en verzekeraars','Erfgoed en religieuze gebouwen','Retail, horeca, hotels en autodealers'];
// Ranked by expected value × reachability: follow-up of syndici first, then public housing/tenders, subcontracting, business sites.
const coverageRank=['Syndici','Vastgoedbeheerders','Woonmaatschappijen en sociale huisvesting','Openbare besturen en gemeenten','Algemene aannemers','Renovatieaannemers','Bouwbedrijven met onderaanneming','Bedrijfsgebouwen, KMO-zones en logistiek','Facility management','Zorginstellingen','Onderwijs en scholengroepen','Schrijnwerkers, ramen en schilders (doorverwijzers)','Energiedeskundigen en makelaars (doorverwijzers)','Dakwerkers en schoonmaakbedrijven (doorverwijzers)','Schade-experts en verzekeraars','Erfgoed en religieuze gebouwen','Retail, horeca, hotels en autodealers'];
const coverageOrder=[...coverageRank,...categories.filter(c=>!coverageRank.includes(c))];
/** Which GevelZorg services (as offered on www.gevelzorg.be) fit each added segment. Guidance for research, not a claim. */
export const segmentServices:Record<string,string>={
 'Woonmaatschappijen en sociale huisvesting':'betonherstel en balkons, hervoegen, gevelreiniging, steenstrips op isolatie (vaak via openbare aanbesteding)',
 'Openbare besturen en gemeenten':'gevelreiniging en graffiti, reiniging van openbare gebouwen, betonherstel (via aanbesteding)',
 'Bedrijfsgebouwen, KMO-zones en logistiek':'industriële reiniging van gevels, daken en terreinen, elastisch voegwerk, betoncoatings; terugkerend onderhoud',
 'Facility management':'periodieke gevel- en terreinreiniging, elastisch voegwerk, onderhoudscontracten',
 'Zorginstellingen':'gevelreiniging en impregnatie, elastisch voegwerk, betonherstel, met fasering rond bewoners',
 'Onderwijs en scholengroepen':'gevelreiniging, hervoegen, betonherstel in vakantieperiodes',
 'Schrijnwerkers, ramen en schilders (doorverwijzers)':'elastisch voegwerk na raamvervanging, decaperen vóór schilderwerk, gevelcoatings',
 'Dakwerkers en schoonmaakbedrijven (doorverwijzers)':'gevelwerk dat zij zelf niet uitvoeren: hervoegen, gevelreiniging, dakreiniging',
 'Energiedeskundigen en makelaars (doorverwijzers)':'steenstrips op gevelisolatie bij renovatieplicht, gevelreiniging om een pand verkoopklaar te maken',
 'Schade-experts en verzekeraars':'betonherstel, herstel van geveldelen, reiniging na schade',
 'Erfgoed en religieuze gebouwen':'restauratie, erkers, minerale wassing, luchtgommen, kalei',
 'Retail, horeca, hotels en autodealers':'gevelreiniging en uitstraling, coatings, terras- en terreinreiniging',
};
export const operatingRegions=['Oost-Vlaanderen','West-Vlaanderen','Henegouwen','Antwerpen','Brussel'];
// OpenAI's strict output schema rejects JSON Schema format "uri". URLs are checked
// against parsed public domains and the actual provider-source allowlist below.
export const prospectSchema=z.object({prospects:z.array(z.object({name:z.string().min(2).max(200),website:z.string().describe('Absolute officiële HTTPS-website; de server verifieert URL en bron.'),regions:z.array(z.enum(regions as [string,...string[]])),categories:z.array(z.enum(categories as [string,...string[]])),partnerType:z.enum(['direct_customer','subcontract_partner','referral_partner']),services:z.array(z.string().max(100)),reason:z.string().max(2000),sources:z.array(z.string()).min(1),priority:z.number().int().min(1).max(5)})).max(25)});
export function canonicalDomain(value:string){try{const u=new URL(value);if(!['https:','http:'].includes(u.protocol)||u.username||u.password)return null;const host=u.hostname.toLowerCase().replace(/^www\./,'').replace(/\.$/,'');if(!host.includes('.')||host==='localhost'||/^\d+[.:]/.test(host)||host.includes(':'))return null;return host;}catch{return null;}}
export async function registerProspects(taskId:string,agentId:string,input:z.infer<typeof prospectSchema>){
 const task=await one<{company_id:string}>('SELECT company_id FROM assignments WHERE id=$1',[taskId]);if(!task)throw new AppError(404,'Opdracht ontbreekt.');
 const consulted=await query<{url:string}>('SELECT url FROM source_records WHERE task_id=$1',[taskId]);
 const normalizedSource=(value:string)=>{try{const u=new URL(value);u.hash='';return u.href;}catch{return '';}};
 const allowed=new Map(consulted.map(s=>[normalizedSource(s.url),s.url]));let saved=0;
 for(const prospect of input.prospects){
  const domain=canonicalDomain(prospect.website),sources=prospect.sources.map(s=>allowed.get(normalizedSource(s))).filter((s):s is string=>Boolean(s));
  // A search-generated company name alone is insufficient. Require an actually cited official domain.
  if(!domain||!sources.some(url=>canonicalDomain(url)===domain))continue;
  const id=randomUUID();
  await query(`INSERT INTO leads(id,company_id,name,website,canonical_domain,status,regions,categories,partner_type,relevant_services,interest_reason,sources,verified_at,priority,assigned_agent)
   VALUES($1,$2,$3,$4,$5,'researched',$6::jsonb,$7::jsonb,$8,$9::jsonb,$10,$11::jsonb,now(),$12,$13)
   ON CONFLICT(company_id,canonical_domain) WHERE canonical_domain IS NOT NULL DO UPDATE SET
   sources=(SELECT jsonb_agg(DISTINCT x) FROM jsonb_array_elements(leads.sources || EXCLUDED.sources) x),
   verified_at=now(),updated_at=now(),interest_reason=EXCLUDED.interest_reason,
   regions=(SELECT jsonb_agg(DISTINCT x) FROM jsonb_array_elements(leads.regions || EXCLUDED.regions) x),
   categories=(SELECT jsonb_agg(DISTINCT x) FROM jsonb_array_elements(leads.categories || EXCLUDED.categories) x)`,
  [id,task.company_id,prospect.name,prospect.website,domain,JSON.stringify(prospect.regions),JSON.stringify(prospect.categories),prospect.partnerType,JSON.stringify(prospect.services),prospect.reason,JSON.stringify(sources),prospect.priority,agentId]);
  saved++;
 }
 await event({companyId:task.company_id,taskId,agentId,kind:'prospects_registered',message:saved+' brononderbouwde prospectregistraties verwerkt; doublures samengevoegd. Contacttoestemming nog niet vastgesteld.'});
 return saved;
}
export async function ensureFinance(){
 await ensureSeed();
 await query(`INSERT INTO finance_periods(id,company_id,starts_at,ends_at,cap_cents,stopped,allocations)
 VALUES('gevelzorg-first-month','gevelzorg','2026-11-16','2026-12-16',50000,true,'{"google-ads":30000,"meta-ads":10000,"reserve":10000}') ON CONFLICT DO NOTHING`);
}
export async function activateCommercial(userId:string,dailyKey?:string){
 await ensureFinance();
 return withDatabaseLock('commercial-activation',async()=>{
  if(dailyKey){const previous=await one<{id:string}>('SELECT id FROM commercial_operations WHERE daily_key=$1',[dailyKey]);if(previous)return {id:previous.id,existing:true};}
  const existing=await one<{id:string}>("SELECT id FROM assignments WHERE company_id='gevelzorg' AND work_kind='commercial_hq' AND status NOT IN ('completed','cancelled') ORDER BY created_at DESC LIMIT 1");
  if(existing)return {id:existing.id,existing:true};
  const id=randomUUID();
  const coverage=await query<{region:string;category:string}>(`SELECT r.region,c.category FROM unnest($1::text[]) WITH ORDINALITY r(region,n),unnest($2::text[]) WITH ORDINALITY c(category,n)
   WHERE NOT EXISTS(SELECT 1 FROM research_coverage v JOIN assignments a ON a.id=v.task_id WHERE v.company_id='gevelzorg' AND v.region=r.region AND v.category=c.category AND (v.completed_at IS NOT NULL OR a.status<>'cancelled')) ORDER BY r.n,c.n LIMIT 3`,[operatingRegions,coverageOrder]);
  const scope=coverage.length?coverage:[{region:regions[0],category:'Opvolging bestaande prospecten'}];
  const brief='Activeer de commerciële werking van GevelZorg. Coördineer beide volledige afdelingen en bewaar iedere bijdrage. Oost-Vlaanderen eerst. Werkelijke diensten uitsluitend controleren op www.gevelzorg.be: gevelreiniging, gevelrenovatie, voeg- en kaleiwerken, coatings, betonherstel, steenstrips/gevelisolatie, erkerherstel waar aangeboden. Geen verzonnen vestiging, referenties, zoekvolumes of conversies. Marketing: onderzoek, zoekwoorden, Google/Meta-campagneconcepten, SEO, teksten, creatieve briefings en meetplan. Extern budget eerste maand maximaal EUR500, voorlopige verdeling Google300/Meta100/reserve100; geen uitgaventoestemming. B2B: systematische inventarisatie van de professionele categorieën binnen Oost-Vlaanderen, West-Vlaanderen, Henegouwen, Antwerpen en Brussel; deze onderzoeksronde focus '+JSON.stringify(scope)+'. Passende diensten per focusdoelgroep: '+JSON.stringify(Object.fromEntries(scope.filter(s=>segmentServices[s.category]).map(s=>[s.category,segmentServices[s.category]])))+'. Onderscheid opdrachtgever, onderaannemingspartner, doorverwijzer. Keten-denken: GevelZorg wil er bij elke opdracht tussen geraken, rechtstreeks of in onderaanneming. Breng per kans alle partijen in kaart (eigenaar/VME, syndicus/beheerder, architect/studiebureau, concurrenten en hoofdaannemers die waarschijnlijk inschrijven, facility-bedrijven) en registreer concurrenten en hoofdaannemers als onderaannemingspartner, zodat GevelZorg ook via de winnaar kan binnenkomen. Doel van de eigenaar: een systematisch opgebouwd CRM van 1.500 potentiële B2B-klanten; registreer per ronde zoveel mogelijk brononderbouwde organisaties zonder doublures. Onderzoek officiële websites, sla controleerbare prospecten op, beoordeel aansluiting en bereid passende introducties voor. Geen verzending, campagnepublicatie, betalingen of nieuwe diensten. Geen PayPal-saldo als enige limiet. Algemene adressen van bewezen rechtspersonen apart van personen/eenmanszaken; opt-out en centrale bezwaarlijst verplicht. Vraag één concreet campagnebesluit en één concreet contactpilotbesluit zodra exacte accounts/afzender/limieten/doelgroep bekend zijn. Hergebruik bestaande resultaten. Bewaar lessen en verbeteringsvoorstellen; wijzig bevoegdheden nooit zelf.';
  const accountContext=await one<{value:string}>("SELECT value FROM settings WHERE key='commercial_account_context'");
  await (await database()).transaction(async tx=>{
   await tx.query("INSERT INTO assignments(id,company_id,department_id,manager_id,agent_id,created_by,title,brief,status,phase,work_kind,operation_id,run_limit_micro_usd) VALUES($1,'gevelzorg','marketing','marketing-manager','director',$2,$3,$4,'queued','hq_directive','commercial_hq',$1,10000000)",[id,userId,dailyKey?'Dagelijkse commerciële coördinatie '+dailyKey:'Volledige commerciële activering GevelZorg',brief+'\nAccountinformatie van de eigenaar: '+(accountContext?.value||'Nog niet bevestigd.')]);
   await tx.query("INSERT INTO commercial_operations(id,company_id,daily_key,regions,categories) VALUES($1,'gevelzorg',$2,$3::jsonb,$4::jsonb)",[id,dailyKey||null,JSON.stringify([...new Set(scope.map(s=>s.region))]),JSON.stringify(scope.map(s=>s.category))]);
   for(const cell of coverage)await tx.query("INSERT INTO research_coverage(company_id,region,category,task_id) VALUES('gevelzorg',$1,$2,$3) ON CONFLICT(company_id,region,category) DO UPDATE SET task_id=$3 WHERE research_coverage.completed_at IS NULL",[cell.region,cell.category,id]);
  });
  await event({companyId:'gevelzorg',taskId:id,agentId:'director',actorId:userId,kind:'commercial_activation',message:'Centrale commerciële opdracht geregistreerd voor beide volledige teams. Onderzoek en voorbereiding zijn vrijgegeven; uitgaande acties blijven geblokkeerd.'});
  return {id,existing:false};
 });
}
export async function addLeadEvent(leadId:string,input:{kind:string;body:string;followUpAt?:string},userId:string){
 const lead=await one<{company_id:string;contact_email:string;canonical_domain:string}>('SELECT company_id,contact_email,canonical_domain FROM leads WHERE id=$1',[leadId]);if(!lead)throw new AppError(404,'Prospect ontbreekt.');
 await (await database()).transaction(async tx=>{
  await tx.query('INSERT INTO lead_events(id,company_id,lead_id,kind,body,actor_id) VALUES($1,$2,$3,$4,$5,$6)',[randomUUID(),lead.company_id,leadId,input.kind,input.body,userId]);
  const statuses:Record<string,string>={reply:'replied',interested:'interested',meeting:'meeting',won:'closed'};
  if(statuses[input.kind])await tx.query('UPDATE leads SET status=$2,updated_at=now(),won_at=CASE WHEN $3 THEN now() ELSE won_at END WHERE id=$1',[leadId,statuses[input.kind],input.kind==='won']);
  if(input.followUpAt)await tx.query('UPDATE leads SET follow_up_at=$2,updated_at=now() WHERE id=$1',[leadId,input.followUpAt]);
  if(input.kind==='objection'){
   await tx.query('UPDATE leads SET objection=$2,updated_at=now() WHERE id=$1',[leadId,input.body]);
   for(const address of [lead.contact_email,lead.canonical_domain].filter(Boolean))await tx.query('INSERT INTO suppression(company_id,address,reason) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[lead.company_id,address.toLowerCase(),input.body]);
  }
 });
 await event({companyId:lead.company_id,actorId:userId,kind:'crm_event',message:'CRM-gebeurtenis geregistreerd: '+input.kind,detail:{leadId}});
}
export async function commercialSnapshot(){
 await ensureFinance();
 const [credit,usage,holds,finance,entries,metrics,coverage,drafts,memories,connections,leadEvents,suppressed,daily]=await Promise.all([
  one('SELECT * FROM credit_snapshots ORDER BY checked_at DESC LIMIT 1'),
  one("SELECT COALESCE(sum(cost_micro_usd),0)::bigint::text cost,COALESCE(sum(input_tokens+output_tokens),0)::bigint::text tokens FROM usage_records"),
  one("SELECT COALESCE(sum(amount_micro_usd),0)::bigint::text amount,count(*)::int count FROM reservations WHERE status='reserved'"),
  one("SELECT * FROM finance_periods WHERE id='gevelzorg-first-month'"),query('SELECT * FROM finance_entries ORDER BY occurred_at DESC LIMIT 200'),
  one(`SELECT (SELECT count(*)::int FROM leads WHERE company_id='gevelzorg' AND verified_at IS NOT NULL) researched,
   (SELECT count(*)::int FROM leads WHERE company_id='gevelzorg' AND qualified) qualified,
   (SELECT count(*)::int FROM lead_events WHERE company_id='gevelzorg' AND kind='sent') sent,
   (SELECT count(*)::int FROM lead_events WHERE company_id='gevelzorg' AND kind='reply') replies,
   (SELECT count(*)::int FROM leads WHERE company_id='gevelzorg' AND status='interested') interested,
   (SELECT count(*)::int FROM lead_events WHERE company_id='gevelzorg' AND kind='meeting') meetings,
   (SELECT count(*)::int FROM lead_events WHERE company_id='gevelzorg' AND kind='quote_request') quote_requests,
   (SELECT count(*)::int FROM leads WHERE company_id='gevelzorg' AND won_at IS NOT NULL) won,
   (SELECT count(DISTINCT x.agent_id)::int FROM agent_execution x JOIN employees e ON e.id=x.agent_id WHERE e.company_id='gevelzorg' AND x.lease_until>now()) active_agents,
   (SELECT count(*)::int FROM assignments WHERE company_id='gevelzorg' AND status='completed') completed_tasks`),
  query("SELECT * FROM research_coverage WHERE company_id='gevelzorg' ORDER BY completed_at NULLS FIRST"),
  query("SELECT * FROM outreach_drafts WHERE company_id='gevelzorg' ORDER BY created_at DESC LIMIT 100"),
  query("SELECT * FROM agent_memories WHERE company_id='gevelzorg' ORDER BY created_at DESC LIMIT 30"),
  query('SELECT * FROM provider_snapshots'),query('SELECT * FROM lead_events ORDER BY occurred_at DESC LIMIT 100'),
  query('SELECT * FROM suppression'),query('SELECT * FROM daily_runs ORDER BY day DESC LIMIT 10'),
 ]);
 const settings=await getSettings();
 const dailyEnabled=await one<{value:boolean}>("SELECT value FROM settings WHERE key='commercial_daily_enabled'");
 const verifiedAds=(connections as {provider:string;data:{currency?:string;costMicros?:number;spend?:string};checked_at:string}[]).filter(c=>['google-ads','meta-ads'].includes(c.provider)&&c.data.currency==='EUR'&&Date.now()-new Date(c.checked_at).getTime()<86400000);
 const knownAdSpend=verifiedAds.reduce((sum,c)=>sum+(c.provider==='google-ads'?Number(c.data.costMicros||0)/1000000:Number(c.data.spend||0)),0);
 return {credit,usage,holds,finance,entries,metrics,coverage,drafts,memories,connections,leadEvents,suppressed,daily,dailyEnabled:dailyEnabled?.value===true,paused:settings.paused,regions,categories,
  externalMetrics:{adSpendEur:verifiedAds.length===2?knownAdSpend:null,knownPartialAdSpendEur:verifiedAds.length?knownAdSpend:null,costPerQualifiedRequest:null,websiteRequests:null},
  paymentGuidance:{googlePayPal:'Nieuwe Belgische Google Ads-accounts ondersteunen doorgaans geen PayPal/postpay. Controleer bestaande facturering; prepaid is voor nieuwe Belgische accounts niet beschikbaar. Geen betaalroute ingesteld.',metaPayPal:'Ondersteuning en betaalmachtigingen moeten in het echte advertentieaccount worden gecontroleerd.',warning:'PayPal kan ook bank of kaart aanspreken. Controleer automatische machtigingen en alternatieve middelen persoonlijk. Een saldo is geen bestedingslimiet.'}};
}
export async function recordFinanceEntry(input:{provider:string;campaignId?:string;kind:'payment'|'refund'|'forecast';amountCents:number;source:string;reference:string},userId:string){
 await ensureFinance();
 await query('INSERT INTO finance_entries(id,period_id,provider,campaign_id,kind,amount_cents,source,external_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(external_id) DO NOTHING',[randomUUID(),'gevelzorg-first-month',input.provider,input.campaignId||null,input.kind,input.amountCents,'Handmatige registratie door eigenaar; geen uitgevoerde betaling. '+input.source,'owner:'+input.reference]);
 const total=await one<{amount:number}>("SELECT COALESCE(sum(CASE WHEN kind='payment' THEN amount_cents WHEN kind='refund' THEN -amount_cents ELSE 0 END),0)::int amount FROM finance_entries WHERE period_id='gevelzorg-first-month'");
 if((total?.amount||0)>=50000)await query("UPDATE finance_periods SET stopped=true WHERE id='gevelzorg-first-month'");
 await event({companyId:'gevelzorg',actorId:userId,kind:'finance_recorded',message:'Financiële boeking opgeslagen; er is geen betaling uitgevoerd.',detail:{provider:input.provider,kind:input.kind,amountCents:input.amountCents}});
 return {ok:true};
}
export async function stopCommercial(userId:string){
 await query("UPDATE finance_periods SET stopped=true WHERE company_id='gevelzorg'");
 await query("UPDATE settings SET value='true' WHERE key='paused'");
 await event({companyId:'gevelzorg',actorId:userId,kind:'emergency_stop',message:'Noodstop: nieuwe agency-stappen geblokkeerd. Er zijn geen door deze app gestarte advertentiecampagnes. Eventuele elders gestarte campagnes moeten ook bij de aanbieder worden gepauzeerd.'});
 return {stopped:true};
}
