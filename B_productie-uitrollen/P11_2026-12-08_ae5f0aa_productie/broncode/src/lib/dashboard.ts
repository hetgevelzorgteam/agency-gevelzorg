// All-in dashboard (owner 29 Nov 2026): read-only figures straight from persisted records. Nothing is estimated;
// a source that does not exist yet is reported as missing instead of zero.
import { query, one } from "./db";
import { taskFlow, type TaskFlow } from "./task-flow";

export type MonthRow = { month: string; incomeCents: number; adsCents: number; aiMicroUsd: number };
export type CompanyPulse = { id: string; name: string; active: number; blocked: number; done7d: number; results7d: number; aiMonthMicroUsd: number; lastActivity: string | null };
export type DashboardData = {
  generatedAt: string;
  sources: { invoices: boolean; ads: boolean; ai: boolean };
  months: MonthRow[];
  income: { monthCents: number; totalCents: number; invoices: number };
  expenses: { aiMonthMicroUsd: number; adsMonthCents: number };
  companies: CompanyPulse[];
  /** Doorloop van aangestuurde opdrachten: wachtrij, stil, blokkades met de concrete eigenaarshandeling. */
  flow: TaskFlow;
};

const brussels = "Europe/Brussels";
const monthKey = (date = new Date()) => new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", timeZone: brussels }).format(date).slice(0, 7);

/** The last `count` month keys, oldest first, e.g. ["2026-06", …, "2026-11"]. */
export function lastMonths(count: number, now = new Date()): string[] {
  const [year, month] = monthKey(now).split("-").map(Number);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(year, month - 1 - (count - 1 - i), 1));
    return d.toISOString().slice(0, 7);
  });
}

async function tableExists(name: string) {
  return Boolean((await one<{ t: string | null }>("SELECT to_regclass($1)::text AS t", [name]))?.t);
}

export async function dashboardData(now = new Date()): Promise<DashboardData> {
  const months = lastMonths(6, now), first = months[0] + "-01", current = months[months.length - 1];
  const [hasInvoices, hasAds] = await Promise.all([tableExists("sales_invoices"), tableExists("finance_entries")]);
  const [flow, income, ads, ai, invoiceTotals, companies, pulse, aiByCompany, lastActivity] = await Promise.all([
    taskFlow(),
    hasInvoices ? query<{ ym: string; cents: string }>("SELECT substr(issue_date,1,7) AS ym, COALESCE(sum((data->>'totalCents')::bigint),0)::text AS cents FROM sales_invoices WHERE issue_date>=$1 GROUP BY 1", [first]) : Promise.resolve([]),
    hasAds ? query<{ ym: string; cents: string }>("SELECT to_char(occurred_at AT TIME ZONE $2,'YYYY-MM') AS ym, COALESCE(sum(amount_cents),0)::text AS cents FROM finance_entries WHERE kind IN ('payment','provider_spend') AND occurred_at>=($1::date AT TIME ZONE $2) GROUP BY 1", [first, brussels]) : Promise.resolve([]),
    query<{ ym: string; micro: string }>("SELECT to_char(created_at AT TIME ZONE $2,'YYYY-MM') AS ym, COALESCE(sum(cost_micro_usd),0)::text AS micro FROM usage_records WHERE created_at>=($1::date AT TIME ZONE $2) GROUP BY 1", [first, brussels]),
    hasInvoices ? one<{ cents: string; n: number }>("SELECT COALESCE(sum((data->>'totalCents')::bigint),0)::text AS cents, count(*)::int AS n FROM sales_invoices") : Promise.resolve(null),
    // Ventures (opgeheven 30 nov) and the shared services are no company card; their costs still count in the totals.
    query<{ id: string; name: string }>("SELECT id,name FROM companies WHERE id NOT IN ('de-lille-ventures','gedeelde-diensten') ORDER BY CASE WHEN id='gevelzorg' THEN 0 ELSE 1 END, created_at"),
    query<{ company_id: string; active: number; blocked: number; done7d: number }>(`SELECT company_id,
      count(*) FILTER (WHERE status IN ('queued','planning','running'))::int active,
      count(*) FILTER (WHERE status IN ('failed','waiting_configuration','waiting_budget','waiting_approval','paused'))::int blocked,
      count(*) FILTER (WHERE status='completed' AND completed_at>now()-interval '7 days')::int done7d
      FROM assignments WHERE parent_id IS NULL GROUP BY company_id`),
    query<{ company_id: string; micro: string }>("SELECT company_id, COALESCE(sum(cost_micro_usd),0)::text AS micro FROM usage_records WHERE to_char(created_at AT TIME ZONE $2,'YYYY-MM')=$1 GROUP BY company_id", [current, brussels]),
    query<{ company_id: string; at: string; results: number }>(`SELECT c.id company_id,
      (SELECT max(created_at) FROM activities a WHERE a.company_id=c.id)::text AS at,
      (SELECT count(*)::int FROM artifacts r WHERE r.company_id=c.id AND r.created_at>now()-interval '7 days') results
      FROM companies c`),
  ]);
  const pick = <T extends { ym: string }>(rows: T[], month: string) => rows.find(r => r.ym === month);
  const rows: MonthRow[] = months.map(month => ({
    month,
    incomeCents: Number(pick(income, month)?.cents || 0),
    adsCents: Number(pick(ads, month)?.cents || 0),
    aiMicroUsd: Number(pick(ai, month)?.micro || 0),
  }));
  const now_ = rows[rows.length - 1];
  return {
    generatedAt: now.toISOString(),
    sources: { invoices: hasInvoices, ads: hasAds, ai: true },
    months: rows,
    income: { monthCents: now_.incomeCents, totalCents: Number(invoiceTotals?.cents || 0), invoices: invoiceTotals?.n || 0 },
    expenses: { aiMonthMicroUsd: now_.aiMicroUsd, adsMonthCents: now_.adsCents },
    flow,
    companies: companies.map(c => {
      const p = pulse.find(x => x.company_id === c.id), l = lastActivity.find(x => x.company_id === c.id);
      return { id: c.id, name: c.name, active: p?.active || 0, blocked: p?.blocked || 0, done7d: p?.done7d || 0, results7d: l?.results || 0,
        aiMonthMicroUsd: Number(aiByCompany.find(x => x.company_id === c.id)?.micro || 0), lastActivity: l?.at || null };
    }),
  };
}
