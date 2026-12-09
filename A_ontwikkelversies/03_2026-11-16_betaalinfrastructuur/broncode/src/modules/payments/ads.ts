import type { SqlClient } from "../../lib/db";
import { minor } from "./journal";
import { json, setting } from "./http";

export const periodId = "gevelzorg-first-month";
const start = "2026-11-16", end = "2026-12-16";
export const channels = ["google-ads","meta-ads"] as const;
export type Channel = typeof channels[number];
type Db = SqlClient & {transaction<T>(fn:(tx:SqlClient)=>Promise<T>):Promise<T>};
function today(now: Date) {
  return new Intl.DateTimeFormat("sv-SE",{ timeZone:"Europe/Brussels",year:"numeric",month:"2-digit",day:"2-digit" }).format(now);
}
function account(channel: Channel) {
  const value = setting(channel === "google-ads" ? "GOOGLE_ADS_CUSTOMER_ID" : "META_AD_ACCOUNT_ID").replace(/^act_/,"");
  if (value !== setting(channel === "google-ads" ? "GEVELZORG_MARKETING_GOOGLE_ID" : "GEVELZORG_MARKETING_META_ID") || !/^\d+$/.test(value)) throw Error("Invalid ad account");
  return value;
}
async function googleHeaders() {
  const oauth = await json("https://oauth2.googleapis.com/token",{method:"POST",body:new URLSearchParams({
    client_id:setting("GOOGLE_CLIENT_ID"),client_secret:setting("GOOGLE_CLIENT_SECRET"),
    refresh_token:setting("GOOGLE_REFRESH_TOKEN"),grant_type:"refresh_token" })});
  if (typeof oauth.access_token !== "string" || !oauth.access_token) throw Error("No Google access");
  const headers:Record<string,string> = { Authorization:"Bearer " + oauth.access_token,
    "developer-token":setting("GOOGLE_ADS_DEVELOPER_TOKEN"),"Content-Type":"application/json" };
  if (process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID) headers["login-customer-id"] = process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID;
  return headers;
}
async function googleSpend(id: string, until: string) {
  const headers = await googleHeaders();
  const search = (query:string) => json("https://googleads.googleapis.com/v26/customers/" + id + "/googleAds:search",
    {method:"POST",headers,body:JSON.stringify({query})});
  const identity = await search("SELECT customer.id, customer.currency_code, customer.time_zone FROM customer");
  const customer = identity.results?.[0]?.customer;
  if (identity.results?.length !== 1 || customer?.id !== id || customer.currencyCode !== "EUR" || customer.timeZone !== "Europe/Brussels") throw Error("Wrong Google account, currency or timezone");
  const res = await search("SELECT customer.id, metrics.cost_micros FROM customer WHERE segments.date BETWEEN '" + start + "' AND '" + until + "'");
  const row = res.results?.[0], micros = row?.metrics?.costMicros;
  if (res.nextPageToken || res.results?.length !== 1 || row?.customer?.id !== id || typeof micros !== "string" || !/^\d+$/.test(micros)) throw Error("Incomplete Google spend");
  return (BigInt(micros) + 9999n) / 10000n;
}
async function metaSpend(id: string, until: string) {
  const base = "https://graph.facebook.com/v27.0/act_" + id;
  const headers = { Authorization:"Bearer " + setting("META_ACCESS_TOKEN") };
  const customer = await json(base + "?fields=id,currency,timezone_name",{headers});
  if (customer.id !== "act_" + id || customer.currency !== "EUR" || customer.timezone_name !== "Europe/Brussels") throw Error("Wrong Meta account, currency or timezone");
  const p = new URLSearchParams({fields:"account_id,account_currency,spend,date_start,date_stop",level:"account",
    time_range:JSON.stringify({since:start,until})});
  const res = await json(base + "/insights?" + p,{headers}), row = res.data?.[0];
  if (res.paging?.next || res.data?.length !== 1 || row?.account_id !== id || row.account_currency !== "EUR"
    || row.date_start !== start || row.date_stop !== until) throw Error("Incomplete Meta spend");
  const cents = minor(row.spend,"EUR");
  if (cents < 0n) throw Error("Negative Meta spend");
  return cents;
}
export async function refreshChannel(db:Db, channel:Channel) {
  if (!channels.includes(channel)) throw Error("Unknown provider");
  const observed = new Date(), day = today(observed);
  if (day < start || day >= end) throw Error("Outside first month");
  const entity = setting("GEVELZORG_AD_LEGAL_ENTITY_ID");
  let id = "unconfigured", spend: bigint | null = null;
  try {
    id = account(channel);
    spend = channel === "google-ads" ? await googleSpend(id,day) : await metaSpend(id,day);
  } finally {
    await db.transaction(async tx => {
      await tx.query("SELECT id FROM finance_periods WHERE id=$1 FOR UPDATE",[periodId]);
      await tx.query(`INSERT INTO pay_ad_readings(period_id,provider,account,observed_at,since_day,until_day,spend_cents,entity)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,[periodId,channel,id,observed.toISOString(),start,day,spend?.toString() ?? null,entity]);
    });
  }
}
async function state(tx:SqlClient) {
  const p = (await tx.query<{stopped:boolean;cap_cents:number;allocations:Record<string,number>;now:Date}>(
    "SELECT stopped,cap_cents,allocations,clock_timestamp() AS now FROM finance_periods WHERE id=$1 AND company_id='gevelzorg' FOR UPDATE",[periodId])).rows[0];
  if (!p) throw Error("Missing first-month period");
  const now = new Date(p.now), day = today(now);
  const report = [];
  for (const channel of channels) {
    const configured = process.env[channel === "google-ads" ? "GOOGLE_ADS_CUSTOMER_ID" : "META_AD_ACCOUNT_ID"];
    const id = configured?.replace(/^act_/,"");
    const pin = process.env[channel === "google-ads" ? "GEVELZORG_MARKETING_GOOGLE_ID" : "GEVELZORG_MARKETING_META_ID"];
    const r = (await tx.query<{binding_conflict:boolean;entity:string;account:string;spend_cents:string|null;age:number;since:string;until:string;peak:string|null}>(`SELECT entity,account,spend_cents,
      EXTRACT(epoch FROM ($3::timestamptz - observed_at))::float AS age,since_day::text AS since,until_day::text AS until,
      bool_or(spend_cents IS NOT NULL AND (account <> $4 OR entity <> $5)) OVER () AS binding_conflict,
      max(spend_cents) OVER () AS peak FROM pay_ad_readings WHERE period_id=$1 AND provider=$2 ORDER BY observed_at DESC,seq DESC LIMIT 1`,[periodId,channel,now.toISOString(),id ?? '',process.env.GEVELZORG_AD_LEGAL_ENTITY_ID ?? ''])).rows[0];
    const known = !!r && !r.binding_conflict && !!id && id === pin && r.entity === process.env.GEVELZORG_AD_LEGAL_ENTITY_ID && r.account === id && r.spend_cents !== null && r.age >= 0 && r.age <= 900
      && r.since === start && r.until === day && Number(r.spend_cents) >= Number(r.peak);
    const held = (await tx.query<{value:number}>("SELECT coalesce(sum(amount_cents),0)::float AS value FROM pay_ad_holds WHERE period_id=$1 AND provider=$2",[periodId,channel])).rows[0].value;
    report.push({channel,spend:known ? Number(r.spend_cents) : null,held,allocation:p.allocations[channel]});
  }
  // Manual entries have no canonical campaign-to-provider settlement link yet. Block until reconciled.
  const manual = await tx.query("SELECT 1 FROM finance_entries WHERE period_id=$1 AND kind <> 'forecast' LIMIT 1",[periodId]);
  const exposure = report.reduce((sum,v)=>sum + (v.spend ?? 0) + v.held,0);
  const cap = Math.min(50000,p.cap_cents);
  const unknown = report.some(v=>v.spend === null || !Number.isSafeInteger(v.spend) || !Number.isSafeInteger(v.allocation) || v.allocation < 0);
  const blocked = unknown || p.stopped || manual.rows.length > 0 || day < start || day >= end || exposure >= cap;
  return { period:periodId,currency:"EUR",cap,b2bCap:0,channels:report,remaining:unknown ? null : Math.max(0,cap-exposure),blocked,
    providerDelivery:"unverified",spendingAuthorized:false as const };
}
export function advertisingReport(db:Db) { return db.transaction(state); }
export async function reservePlan(db:Db, department:string, channel:Channel, cents:number, id:string) {
  if (department !== "gevelzorg-marketing" || !channels.includes(channel) || !Number.isSafeInteger(cents) || cents < 1 || cents > 50000
    || !/^[\w-]{1,100}$/.test(id)) throw Error("Invalid marketing reservation");
  return db.transaction(async tx => {
    const s = await state(tx);
    const previous = (await tx.query<{provider:string;amount_cents:number}>("SELECT provider,amount_cents FROM pay_ad_holds WHERE id=$1 AND period_id=$2",[id,periodId])).rows[0];
    if (previous) {
      if (previous.provider !== channel || previous.amount_cents !== cents) throw Error("Reservation id conflict");
      return "duplicate";
    }
    const c = s.channels.find(v=>v.channel === channel)!;
    if (s.blocked || s.remaining === null || cents > s.remaining || c.spend === null || cents + c.spend + c.held > c.allocation) throw Error("Budget unavailable");
    await tx.query("INSERT INTO pay_ad_holds(id,period_id,provider,amount_cents) VALUES($1,$2,$3,$4)",[id,periodId,channel,cents]);
    return "reserved";
  });
}
/** Ask the providers to validate a proposed split; neither request creates a budget or campaign. */
export async function validateBudgetDraft(db:Db, channel:Channel) {
  if (!channels.includes(channel)) throw Error("Unknown provider");
  const report = await advertisingReport(db);
  const allocation = report.channels.find(c=>c.channel === channel)?.allocation;
  const allocations = report.channels.map(c=>c.allocation);
  if (!allocation || allocations.some(n=>!Number.isSafeInteger(n) || n < 0) ||
      allocations.reduce((sum,n)=>sum+n,0) > report.cap) throw Error("Invalid draft allocations");
  const id = account(channel);
  if (channel === "google-ads") {
    const headers = await googleHeaders();
    const base = "https://googleads.googleapis.com/v26/customers/" + id;
    const identity = await json(base + "/googleAds:search",{method:"POST",headers,body:JSON.stringify({
      query:"SELECT customer.id, customer.test_account, customer.currency_code, customer.time_zone FROM customer" })});
    const c = identity.results?.[0]?.customer;
    if (c?.id !== id || c.testAccount !== true || c.currencyCode !== "EUR" || c.timeZone !== "Europe/Brussels") throw Error("Expected Belgian Google test account");
    await json(base + "/campaignBudgets:mutate",{method:"POST",headers,body:JSON.stringify({
      validateOnly:true,operations:[{create:{name:"GevelZorg eerste maand",period:"CUSTOM_PERIOD",explicitlyShared:false,totalAmountMicros:String(allocation*10000)}}] })});
  } else {
    const headers = {Authorization:"Bearer " + setting("META_ACCESS_TOKEN")};
    const base = "https://graph.facebook.com/v27.0/act_" + id;
    const c = await json(base + "?fields=id,currency,timezone_name",{headers});
    if (c.id !== "act_" + id || c.currency !== "EUR" || c.timezone_name !== "Europe/Brussels") throw Error("Wrong Meta draft account");
    const res = await json(base + "/campaigns",{method:"POST",headers,body:new URLSearchParams({
      name:"GevelZorg eerste maand",objective:"OUTCOME_TRAFFIC",status:"PAUSED",buying_type:"AUCTION",special_ad_categories:"[]",
      lifetime_budget:String(allocation),bid_strategy:"LOWEST_COST_WITHOUT_CAP",execution_options:'["validate_only"]' })});
    if (res.success !== true || res.id) throw Error("Meta validation was not confirmed");
  }
  return {channel,validated:true,allocatedCents:allocation,spendingAuthorized:false};
}
