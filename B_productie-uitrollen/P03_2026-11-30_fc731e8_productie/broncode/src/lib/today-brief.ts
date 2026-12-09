// The owner's morning screen: what waits on the owner today, and one honest line per department.
// Every number is counted from stored records for the current Belgian day; nothing is estimated.
import { query } from "./db";
import { localOfficeTime, officeInstant, addOfficeDay } from "./office-clock";

/** One thing only the owner can settle. `kind` decides which buttons the screen offers. */
export type Decision =
  | { kind: "approval"; id: string; title: string; detail: string; createdAt: string }
  | { kind: "outbox"; id: string; title: string; detail: string; createdAt: string; recipient: string; purpose: string }
  | { kind: "interest"; id: string; title: string; detail: string; createdAt: string };

export type DepartmentDay = {
  id: string; companyId: string; name: string; kind: string;
  completed: number; active: number; waiting: number; results: number;
  newLeads: number; mailsSent: number; costMicroUsd: number;
};

export type TodayBrief = { day: string; decisions: Decision[]; departments: DepartmentDay[] };

const clip = (text: string, max = 180) => { const flat = text.replace(/\s+/g, " ").trim(); return flat.length > max ? flat.slice(0, max - 1) + "…" : flat; };

export async function todayBrief(now = new Date()): Promise<TodayBrief> {
  const { day } = localOfficeTime(now);
  const start = officeInstant(day, 0).toISOString(), end = officeInstant(addOfficeDay(day), 0).toISOString();
  const [approvals, outbox, interest, departments] = await Promise.all([
    query<{ id: string; title: string; description: string; created_at: string }>("SELECT id,title,description,created_at FROM approvals WHERE status='pending' ORDER BY created_at LIMIT 20"),
    // The case note travels along so an IronDeal regulation warning is visible where the owner approves.
    query<{ id: string; recipient: string; subject: string; body: string; purpose: string; created_at: string; note: string | null }>("SELECT o.id,o.recipient,o.subject,o.body,o.purpose,o.created_at,c.classification_reason AS note FROM communication_outbox o LEFT JOIN communication_cases c ON c.id=o.case_id WHERE o.status='draft' AND o.purpose<>'test' ORDER BY o.created_at LIMIT 20"),
    query<{ id: string; sender: string; subject: string; classification_reason: string | null; received_at: string }>("SELECT id,sender,subject,classification_reason,received_at FROM communication_cases WHERE department_id='b2b' AND classification='interested' AND human_owned=false ORDER BY received_at LIMIT 20"),
    // Work is attributed to the department of the task; CRM leads to the department of the agent that found them;
    // outbound B2B mail (introductions, follow-ups and replies) to the B2B department.
    query<DepartmentDay>(`SELECT d.id,d.company_id AS "companyId",d.name,d.kind,
      (SELECT count(*)::int FROM assignments a WHERE a.department_id=d.id AND a.status='completed' AND a.completed_at>=$1 AND a.completed_at<$2) completed,
      (SELECT count(*)::int FROM assignments a WHERE a.department_id=d.id AND a.status IN ('queued','planning','running')) active,
      (SELECT count(*)::int FROM assignments a WHERE a.department_id=d.id AND a.parent_id IS NULL AND a.status IN ('paused','waiting_configuration','waiting_budget','waiting_approval','failed')) waiting,
      (SELECT count(*)::int FROM artifacts r JOIN assignments a ON a.id=r.task_id WHERE a.department_id=d.id AND r.created_at>=$1 AND r.created_at<$2) results,
      (SELECT count(*)::int FROM leads l JOIN employees e ON e.id=l.assigned_agent WHERE e.department_id=d.id AND l.created_at>=$1 AND l.created_at<$2) "newLeads",
      CASE WHEN d.kind='b2b' THEN (SELECT count(*)::int FROM communication_outbox o WHERE o.company_id=d.company_id AND o.status='sent' AND o.purpose IN ('outreach','follow_up','reply') AND o.sent_at>=$1 AND o.sent_at<$2) ELSE 0 END "mailsSent",
      (SELECT COALESCE(sum(u.cost_micro_usd),0)::int FROM usage_records u WHERE u.department_id=d.id AND u.created_at>=$1 AND u.created_at<$2) "costMicroUsd"
      FROM departments d ORDER BY d.company_id,d.kind DESC,d.name`, [start, end]),
  ]);
  const decisions: Decision[] = [
    ...approvals.map(row => ({ kind: "approval" as const, id: row.id, title: row.title, detail: clip(row.description), createdAt: row.created_at })),
    ...outbox.map(row => ({ kind: "outbox" as const, id: row.id, title: row.subject || "Bericht zonder onderwerp", detail: (row.note?.startsWith("controle vereist: regelgeving") ? "Let op, " + row.note.split("\n")[0] + ". " : "") + clip(row.body, 140), createdAt: row.created_at, recipient: row.recipient, purpose: row.purpose })),
    ...interest.map(row => ({ kind: "interest" as const, id: row.id, title: "Interesse van " + row.sender, detail: clip(row.classification_reason || row.subject), createdAt: row.received_at })),
  ];
  return { day, decisions, departments };
}
