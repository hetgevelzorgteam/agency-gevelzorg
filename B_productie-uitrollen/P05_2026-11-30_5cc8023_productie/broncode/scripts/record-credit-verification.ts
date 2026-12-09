import {query,closeDatabase} from '../src/lib/db';
import {ensureSeed} from '../src/lib/seed';
// Observed in the signed-in official Platform, 16 Nov 2026. Not a live billing sync.
await ensureSeed();
await query(`INSERT INTO credit_snapshots(id,organization_id,project_id,grant_micro_usd,nominal_benefit_micro_usd,valid_until,checked_at,source)
 VALUES('pro-benefit-2026-11','org-aUs6eDIrHcU1kmae2bpp24xq','proj_1PTv0JoqOCEXMkxlSrozSAvF',98000000,100000000,'2026-12-15T20:49:10Z','2026-11-16T08:20:00Z',
 'Officiële OpenAI Platform Billing + Credit Grants persoonlijk gecontroleerd. Grant USD98/98; grantgebruik USD0 op controlemoment; Pro-voordeel nominaal USD100/maand. Geen betaalmethode of auto-opwaardering toegevoegd. Analytics kan achterlopen.') ON CONFLICT DO NOTHING`);
await query("UPDATE settings SET value='98000000' WHERE key='monthly_limit_micro_usd'");
await query("INSERT INTO settings(key,value) VALUES('commercial_account_context',$1::jsonb) ON CONFLICT(key) DO UPDATE SET value=$1::jsonb",[JSON.stringify('De eigenaar bevestigt op 16 november 2026: er bestaat uitsluitend een Google Ads-account. Prioriteer dat bestaande account. Er is nog geen Meta Business-account. Meta blijft conceptvoorbereiding; geen account aanmaken of campagne starten. De verdeling Google300/Meta100/reserve100 blijft een voorstel, geen uitgaventoestemming.')]);
await query("INSERT INTO integration_checks(id,status,message) VALUES('google-ads','not_configured','Eigenaar bevestigt: bestaand Google Ads-account. Rechtstreekse app-toegang en betaalroute nog niet gecontroleerd.'),('meta-ads','not_configured','Eigenaar bevestigt: nog geen Meta-account. Alleen conceptvoorbereiding.') ON CONFLICT(id) DO NOTHING");
await query(`INSERT INTO usage_records(id,company_id,department_id,task_id,agent_id,model,input_tokens,output_tokens,cost_micro_usd,source,response_id)
 SELECT 'credit-smoke-2026-11-16','gevelzorg','marketing',id,'director','gpt-6-luna',11,5,4,
 'Werkelijke technische tegoedtest 16-11-2026 08:24 UTC, output OK. Gemeten tokens; conservatieve raming, geen factuur.',
 'resp_04474fa88e1a5b21016afabd995fe487d286255aadc43fcd97' FROM assignments WHERE id='6d03fa89-c244-44a2-adc9-9abe4951f653' ON CONFLICT DO NOTHING`);
console.log(JSON.stringify({recorded:true,currency:'USD',grant:98,expires:'2026-12-15',automaticTopup:false}));
await closeDatabase();
