// Masterprompt 30 nov 2026, punt 7: Google Ads alleen lezen, met een importroute uit een geautoriseerde export.
//
// Oorzaak (30 nov, stroom C): de agency heeft geen Google Ads-gegevens. provider-readers.ts verwacht een developer-token
// en OAuth-gegevens die er niet zijn (geen beheerdersaccount, geen API-aanvraag). Het echte account 454-222-2174 is wel
// leesbaar via Supermetrics (aanmelding info@gevelzorg.be), maar dat is geen koppeling van de agency zelf.
//
// Deze module: een CSV-export uit Google Ads (Rapporten of Campagnes > Downloaden) inlezen per account, campagne, dag,
// valuta, kosten, klikken, vertoningen en conversies. Zelfde bestand twee keer = één import. Een export van een ander
// account wordt geweigerd. Status per account: koppeling nodig, verouderd, toegang ingetrokken of actueel.
// Niets in deze module kan een campagne of budget wijzigen: er bestaat geen schrijfpad.
import { createHash } from "node:crypto";
import { query, one, database } from "./db";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS ads_imports(
 id text PRIMARY KEY, account_id text NOT NULL, file_hash text NOT NULL UNIQUE, source text NOT NULL,
 period_start date NOT NULL, period_end date NOT NULL, rows integer NOT NULL, imported_by text NOT NULL,
 imported_at timestamptz NOT NULL DEFAULT now(), test_data boolean NOT NULL DEFAULT false);
CREATE TABLE IF NOT EXISTS ads_campaign_days(
 account_id text NOT NULL, campaign_id text NOT NULL, period text NOT NULL, campaign_name text NOT NULL, status text NOT NULL,
 currency text NOT NULL, cost_micros bigint NOT NULL, clicks integer NOT NULL, impressions integer NOT NULL,
 conversions numeric NOT NULL, import_id text NOT NULL, PRIMARY KEY(account_id, campaign_id, period));
CREATE TABLE IF NOT EXISTS ads_sync_state(
 account_id text PRIMARY KEY, last_success_at timestamptz, last_error text, last_error_at timestamptz);`;
export async function ensureAdsImport() { await query("SELECT 1"); await (await database()).exec(SCHEMA); }

/** 454-222-2174 → 4542222174. Accounts are compared without dashes or spaces. */
export const normalizeAccount = (id: string) => String(id || "").replace(/\D/g, "");

export type AdsRow = { campaignId: string; campaign: string; status: string; currency: string; day: string | null; costMicros: number; clicks: number; impressions: number; conversions: number };

/** Google Ads uses both English and Dutch column names, depending on the interface language of whoever downloads. */
const COLUMNS: Record<keyof Omit<AdsRow, "costMicros"> | "cost", RegExp> = {
  campaignId: /^(campaign id|campagne-id|campagne id)$/i,
  campaign: /^(campaign|campagne)$/i,
  status: /^(campaign (state|status)|campagnestatus|status)$/i,
  currency: /^(currency( code)?|valutacode|valuta)$/i,
  day: /^(day|dag|datum|date)$/i,
  cost: /^(cost|kosten)$/i,
  clicks: /^(clicks|klikken)$/i,
  impressions: /^(impr\.?|impressions|vertoningen|vert\.)$/i,
  conversions: /^(conversions|conversies|conv\.)$/i,
};

function splitLine(line: string, sep: string): string[] {
  const out: string[] = []; let cur = "", quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { if (quoted && line[i + 1] === '"') { cur += '"'; i++; } else quoted = !quoted; }
    else if (ch === sep && !quoted) { out.push(cur.trim()); cur = ""; }
    else cur += ch;
  }
  out.push(cur.trim()); return out;
}
/** "1.234,56" (nl) and "1,234.56" (en) and "19.3" all become numbers; "--" or empty is 0. */
export function parseAmount(raw: string): number {
  let s = String(raw || "").replace(/[€$\s]/g, "").replace(/^--$/, "");
  if (!s) return 0;
  if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else if (s.includes(",")) s = /,\d{3}$/.test(s) && !/,\d{1,2}$/.test(s) ? s.replace(/,/g, "") : s.replace(",", ".");
  const n = Number(s); if (!Number.isFinite(n)) throw new Error(`Onleesbaar bedrag "${raw}".`); return n;
}

/** Skips the report title and date lines above the header; stops at the "Total" lines Google Ads adds below. */
export function parseAdsExport(text: string): { rows: AdsRow[]; currency: string | null } {
  const lines = String(text || "").replace(/^﻿/, "").split(/\r?\n/).filter(l => l.trim());
  for (let h = 0; h < Math.min(lines.length, 10); h++) {
    const sep = [",", ";", "\t"].sort((a, b) => lines[h].split(b).length - lines[h].split(a).length)[0];
    const header = splitLine(lines[h], sep);
    const index = Object.fromEntries(Object.entries(COLUMNS).map(([k, re]) => [k, header.findIndex(c => re.test(c))])) as Record<keyof typeof COLUMNS, number>;
    if (index.campaign < 0 || index.cost < 0) continue;
    if (index.campaignId < 0) throw new Error("De export mist de kolom Campagne-ID. Voeg die kolom toe in Google Ads en download opnieuw.");
    const rows: AdsRow[] = [];
    for (const line of lines.slice(h + 1)) {
      const c = splitLine(line, sep);
      if (/^(total|totaal)/i.test(c[0] || "") || !c[index.campaignId] || /^(total|totaal)/i.test(c[index.campaign] || "")) continue;
      const day = index.day >= 0 ? c[index.day] : null;
      if (day !== null && !/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error(`Onbekend datumformaat "${day}". Gebruik JJJJ-MM-DD.`);
      rows.push({
        campaignId: c[index.campaignId].replace(/\D/g, ""), campaign: c[index.campaign], status: index.status >= 0 ? c[index.status].toLowerCase() : "onbekend",
        currency: index.currency >= 0 ? c[index.currency].toUpperCase() : "", day,
        costMicros: Math.round(parseAmount(c[index.cost]) * 1e6), clicks: Math.round(parseAmount(index.clicks >= 0 ? c[index.clicks] : "0")),
        impressions: Math.round(parseAmount(index.impressions >= 0 ? c[index.impressions] : "0")), conversions: parseAmount(index.conversions >= 0 ? c[index.conversions] : "0"),
      });
    }
    const currencies = [...new Set(rows.map(r => r.currency).filter(Boolean))];
    if (currencies.length > 1) throw new Error("De export bevat meerdere valuta's; download per account.");
    return { rows, currency: currencies[0] || null };
  }
  throw new Error("Geen kopregel met Campagne en Kosten gevonden. Is dit een campagnerapport uit Google Ads?");
}

export type ImportInput = { accountId: string; expectedAccountId: string; exportAccountId: string; text: string; periodStart: string; periodEnd: string; actor: string; testData?: boolean };
/**
 * The account in the export header (Google Ads prints it above the table) must be the account we expect.
 * The same file twice changes nothing; a later export of the same days replaces those days (Google corrects late conversions).
 */
export async function importAdsExport(input: ImportInput) {
  await ensureAdsImport();
  const account = normalizeAccount(input.accountId);
  if (account !== normalizeAccount(input.expectedAccountId) || normalizeAccount(input.exportAccountId) !== account)
    throw new Error("Deze export hoort niet bij het verwachte Google Ads-account. Niets ingelezen.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.periodStart) || !/^\d{4}-\d{2}-\d{2}$/.test(input.periodEnd) || input.periodStart > input.periodEnd)
    throw new Error("Ongeldige periode.");
  const hash = createHash("sha256").update(account + "\n" + input.text).digest("hex");
  const existing = await one<{ id: string }>("SELECT id FROM ads_imports WHERE file_hash=$1", [hash]);
  if (existing) return { importId: existing.id, duplicate: true, rows: 0 };
  const { rows, currency } = parseAdsExport(input.text);
  if (rows.some(r => r.day && (r.day < input.periodStart || r.day > input.periodEnd))) throw new Error("De export bevat dagen buiten de opgegeven periode.");
  const id = "ads-" + hash.slice(0, 16);
  await (await database()).transaction(async tx => {
    await tx.query("INSERT INTO ads_imports(id,account_id,file_hash,source,period_start,period_end,rows,imported_by,test_data) VALUES($1,$2,$3,'export',$4,$5,$6,$7,$8)",
      [id, account, hash, input.periodStart, input.periodEnd, rows.length, input.actor, !!input.testData]);
    for (const r of rows) await tx.query(
      `INSERT INTO ads_campaign_days(account_id,campaign_id,period,campaign_name,status,currency,cost_micros,clicks,impressions,conversions,import_id)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT(account_id,campaign_id,period) DO UPDATE SET campaign_name=excluded.campaign_name,status=excluded.status,currency=excluded.currency,
       cost_micros=excluded.cost_micros,clicks=excluded.clicks,impressions=excluded.impressions,conversions=excluded.conversions,import_id=excluded.import_id`,
      [account, r.campaignId, r.day || `${input.periodStart}..${input.periodEnd}`, r.campaign, r.status, r.currency || currency || "", r.costMicros, r.clicks, r.impressions, r.conversions, id]);
    await tx.query("INSERT INTO ads_sync_state(account_id,last_success_at) VALUES($1,now()) ON CONFLICT(account_id) DO UPDATE SET last_success_at=now()", [account]);
  });
  return { importId: id, duplicate: false, rows: rows.length };
}

/** A failed read (export refused, API 403) is remembered so the screen can say so instead of showing old numbers as current. */
export async function recordAdsReadError(accountId: string, message: string) {
  await ensureAdsImport();
  await query("INSERT INTO ads_sync_state(account_id,last_error,last_error_at) VALUES($1,$2,now()) ON CONFLICT(account_id) DO UPDATE SET last_error=$2,last_error_at=now()",
    [normalizeAccount(accountId), message.slice(0, 300)]);
}

export type AdsLabel = "koppeling nodig" | "toegang ingetrokken" | "verouderd" | "actueel";
/** Pure rule. Older than 48 hours is stale: Google Ads itself still corrects conversions for days afterwards. */
export function adsSyncLabel(s: { lastSuccessAt: Date | null; lastError: string | null; lastErrorAt: Date | null; now: Date }): AdsLabel {
  if (s.lastErrorAt && (!s.lastSuccessAt || s.lastErrorAt > s.lastSuccessAt) && /permission|403|ingetrokken|toegang|denied|authoriz/i.test(s.lastError || "")) return "toegang ingetrokken";
  if (!s.lastSuccessAt) return "koppeling nodig";
  return s.now.getTime() - s.lastSuccessAt.getTime() > 48 * 3600_000 ? "verouderd" : "actueel";
}
export async function adsAccountStatus(accountId: string, now = new Date()) {
  await ensureAdsImport();
  const r = await one<{ last_success_at: Date | null; last_error: string | null; last_error_at: Date | null }>("SELECT last_success_at,last_error,last_error_at FROM ads_sync_state WHERE account_id=$1", [normalizeAccount(accountId)]);
  return adsSyncLabel({ lastSuccessAt: r?.last_success_at ? new Date(r.last_success_at) : null, lastError: r?.last_error ?? null, lastErrorAt: r?.last_error_at ? new Date(r.last_error_at) : null, now });
}

/** Per-campaign totals over a closed period, to compare line by line with the same period in Google Ads. */
export async function adsPeriodTotals(accountId: string, start: string, end: string) {
  await ensureAdsImport();
  return query<{ campaign_id: string; campaign_name: string; currency: string; cost: string; clicks: string; impressions: string; conversions: string }>(
    `SELECT campaign_id, max(campaign_name) campaign_name, max(currency) currency, (sum(cost_micros)/1e6)::numeric(12,2)::text cost,
            sum(clicks)::text clicks, sum(impressions)::text impressions, sum(conversions)::text conversions
     FROM ads_campaign_days WHERE account_id=$1 AND ((period ~ '^\\d{4}-\\d{2}-\\d{2}$' AND period BETWEEN $2 AND $3) OR period=$2||'..'||$3)
     GROUP BY campaign_id ORDER BY campaign_id`, [normalizeAccount(accountId), start, end]);
}
