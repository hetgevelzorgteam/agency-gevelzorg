// Per company: does mail really come in and go out, do website requests and orders reach the agency (owner brief 8 Dec 2026).
// Read-only aggregates for the status token: counts and timestamps only, never names, addresses, subjects or texts.
// Test mail (purpose 'test') is counted apart, so a connection test never looks like business traffic.
import { one, query } from "./db";

export type CompanyPulse = {
  id: string; name: string;
  mailboxes: { total: number; connected: number; withError: number; lastCheckedAt: string | null };
  received: { total: number; lastWeek: number; lastAt: string | null; lastWeekByKind: Record<string, number> };
  websiteRequests: { total: number; lastWeek: number; lastAt: string | null };
  sent: { total: number; lastWeek: number; lastAt: string | null; tests: number; lastWeekByPurpose: Record<string, number> };
  waiting: { draft: number; approved: number; failed: number };
  leads: { total: number; contactVerified: number; byStatus: Record<string, number> };
  introductions: "aan" | "uit";
  verdict: "mail werkt" | "alleen ontvangen" | "alleen verzonden" | "stil" | "geen postvak";
};

type Row = { company_id: string };
const group = <T extends Row>(rows: T[]) => {
  const map = new Map<string, T[]>();
  for (const r of rows) map.set(r.company_id, [...(map.get(r.company_id) || []), r]);
  return map;
};
const sum = (rows: { count: number }[] | undefined) => (rows || []).reduce((n, r) => n + r.count, 0);
const latest = (rows: { last_at: string | null }[] | undefined) => (rows || []).map(r => r.last_at).filter(Boolean).sort().at(-1) || null;

/** Real traffic in the last week decides; a test mail alone is not "werkt". */
export function pulseVerdict(p: Pick<CompanyPulse, "mailboxes" | "received" | "sent">): CompanyPulse["verdict"] {
  if (!p.mailboxes.connected) return "geen postvak";
  const inbound = p.received.lastWeek > 0, outbound = p.sent.lastWeek > 0;
  return inbound && outbound ? "mail werkt" : inbound ? "alleen ontvangen" : outbound ? "alleen verzonden" : "stil";
}

export async function companyPulse(now = new Date()): Promise<CompanyPulse[]> {
  const since = new Date(now.getTime() - 7 * 864e5).toISOString();
  const [companies, boxes, cases, sent, waiting, leads, policies] = await Promise.all([
    query<{ id: string; name: string }>("SELECT id,name FROM companies ORDER BY id"),
    query<{ company_id: string; total: number; connected: number; with_error: number; last_checked: string | null }>(
      "SELECT company_id,count(*)::int total,count(*) FILTER (WHERE status='connected')::int connected,count(*) FILTER (WHERE status='connected' AND coalesce(last_error,'')<>'')::int with_error,max(last_checked_at)::text last_checked FROM agency_mailboxes GROUP BY company_id"),
    query<{ company_id: string; classification: string; form: boolean; count: number; week: number; last_at: string | null }>(
      "SELECT company_id,classification,(subject ~* '^\\s*offerteaanvraag\\s') form,count(*)::int count,count(*) FILTER (WHERE received_at>=$1)::int week,max(received_at)::text last_at FROM communication_cases WHERE channel='email' GROUP BY 1,2,3", [since]),
    query<{ company_id: string; purpose: string; count: number; week: number; last_at: string | null }>(
      "SELECT company_id,purpose,count(*)::int count,count(*) FILTER (WHERE sent_at>=$1)::int week,max(sent_at)::text last_at FROM communication_outbox WHERE status='sent' AND channel='email' GROUP BY 1,2", [since]),
    query<{ company_id: string; status: string; count: number }>(
      "SELECT company_id,status,count(*)::int count FROM communication_outbox WHERE status IN ('draft','approved','failed') GROUP BY 1,2"),
    query<{ company_id: string; status: string; verified: number; count: number }>(
      "SELECT company_id,status,count(*) FILTER (WHERE contact_basis IS NOT NULL AND contact_basis<>'not_verified')::int verified,count(*)::int count FROM leads GROUP BY 1,2"),
    query<{ key: string; enabled: boolean }>("SELECT key,(value->>'enabled')='true' enabled FROM settings WHERE key='auto_outreach_policy' OR key LIKE 'auto_outreach_policy:%'"),
  ]);
  const boxBy = new Map(boxes.map(b => [b.company_id, b])), caseBy = group(cases), sentBy = group(sent), waitBy = group(waiting), leadBy = group(leads);
  const intro = new Map(policies.map(p => [p.key === "auto_outreach_policy" ? "gevelzorg" : p.key.slice("auto_outreach_policy:".length), p.enabled]));
  return companies.map(c => {
    const b = boxBy.get(c.id), cs = caseBy.get(c.id) || [], st = sentBy.get(c.id) || [], real = st.filter(r => r.purpose !== "test");
    const forms = cs.filter(r => r.form), ls = leadBy.get(c.id) || [], w = waitBy.get(c.id) || [];
    const pulse = {
      id: c.id, name: c.name,
      mailboxes: { total: b?.total || 0, connected: b?.connected || 0, withError: b?.with_error || 0, lastCheckedAt: b?.last_checked || null },
      received: { total: sum(cs), lastWeek: cs.reduce((n, r) => n + r.week, 0), lastAt: latest(cs), lastWeekByKind: Object.fromEntries(cs.filter(r => r.week).map(r => [r.classification, r.week])) },
      websiteRequests: { total: sum(forms), lastWeek: forms.reduce((n, r) => n + r.week, 0), lastAt: latest(forms) },
      sent: { total: sum(real), lastWeek: real.reduce((n, r) => n + r.week, 0), lastAt: latest(real), tests: sum(st.filter(r => r.purpose === "test")), lastWeekByPurpose: Object.fromEntries(real.filter(r => r.week).map(r => [r.purpose, r.week])) },
      waiting: { draft: w.find(r => r.status === "draft")?.count || 0, approved: w.find(r => r.status === "approved")?.count || 0, failed: w.find(r => r.status === "failed")?.count || 0 },
      leads: { total: sum(ls), contactVerified: ls.reduce((n, r) => n + r.verified, 0), byStatus: Object.fromEntries(ls.map(r => [r.status, r.count])) },
      introductions: intro.get(c.id) ? "aan" as const : "uit" as const,
    };
    return { ...pulse, verdict: pulseVerdict(pulse) };
  });
}

/** PunchSite payments as Mollie reported them; the table exists only once the webhook has run. */
export async function punchsitePayments(): Promise<{ paid: number; paidEur: number; open: number; lastPaidAt: string | null } | null> {
  const exists = await one<{ t: string | null }>("SELECT to_regclass('punchsite_payment_notices')::text t");
  if (!exists?.t) return null;
  const row = await one<{ paid: number; cents: number; open: number; last_paid: string | null }>(
    "SELECT count(DISTINCT payment_id) FILTER (WHERE status='paid' AND coalesce(mode,'live')='live')::int paid,coalesce(sum(amount_cents) FILTER (WHERE status='paid' AND coalesce(mode,'live')='live'),0)::int cents,count(DISTINCT payment_id) FILTER (WHERE status='open')::int open,max(first_at) FILTER (WHERE status='paid' AND coalesce(mode,'live')='live')::text last_paid FROM punchsite_payment_notices");
  return { paid: row?.paid || 0, paidEur: (row?.cents || 0) / 100, open: row?.open || 0, lastPaidAt: row?.last_paid || null };
}
