// Masterprompt punt 3 (30 nov 2026): elke blokkade een bruikbare reden.
// Oorzaak: controlAssignment('retry') wiste error_code/error_message zonder iets te bewaren, en de kantoortik
// probeert werk op 'wacht op budget' elke tik opnieuw. Na één ronde stond er dus een blokkade zonder reden op het
// scherm. Nu: (1) elke poging wordt vóór retry/stop bewaard in assignment_attempts; (2) de reden van een blokkade
// wordt afgeleid uit dezelfde opgeslagen status, met terugval op beslislog, deeltaken en activiteiten, en anders
// staat er uitdrukkelijk dat het bewijs ontbreekt.
import { query, one, database, type SqlClient } from "./db";
import { redact } from "./security";
import { ownerAction } from "./task-flow";

export const blockReasonSchema = `
CREATE TABLE IF NOT EXISTS assignment_attempts(id text PRIMARY KEY,task_id text NOT NULL REFERENCES assignments(id),status text NOT NULL,error_code text,error_message text,ended_at timestamptz NOT NULL,recorded_by text NOT NULL,recorded_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS assignment_attempts_task ON assignment_attempts(task_id,recorded_at);
`;
export type BlockCategory = "budget" | "koppeling" | "tijdelijk" | "definitief" | "wacht_op_besluit" | "gepauzeerd";
export type BlockReason = { category: BlockCategory; label: string; message: string; at: string; owner: string | null; nextStep: string; retryAllowed: boolean; evidence: "opdrachtstatus" | "beslislog" | "deeltaak" | "activiteit" | "ontbreekt" };
const BLOCKED = ["failed", "waiting_configuration", "waiting_budget", "waiting_approval", "paused"];
const TEMPORARY = /^(RATE_LIMIT|PROVIDER_TIMEOUT|PROVIDER_ERROR|WORKFLOW_INTERRUPTED|WORKFLOW_START_FAILED|WORKFLOW_START_UNCERTAIN|ETIMEDOUT|ECONNRESET|DATABASE_UNAVAILABLE)$/;
const labels: Record<BlockCategory, string> = { budget: "Budgetstop", koppeling: "Koppeling ontbreekt", tijdelijk: "Tijdelijke fout", definitief: "Definitieve fout", wacht_op_besluit: "Wacht op besluit", gepauzeerd: "Gepauzeerd" };

export function categorize(status: string, code: string | null): BlockCategory {
  if (status === "waiting_budget" || code === "BUDGET_EXCEEDED") return "budget";
  if (status === "waiting_configuration") return "koppeling";
  if (status === "waiting_approval") return "wacht_op_besluit";
  if (status === "paused") return "gepauzeerd";
  return code && TEMPORARY.test(code) ? "tijdelijk" : "definitief";
}

/** Saves the current attempt of a task tree before a retry or stop clears it. Old attempts stay readable. */
export async function recordAttempts(rootId: string, actor: string, tx?: { query: SqlClient["query"] }) {
  const db = tx || await database();
  await db.query(`WITH RECURSIVE tree AS(SELECT id FROM assignments WHERE id=$1 UNION ALL SELECT a.id FROM assignments a JOIN tree t ON a.parent_id=t.id)
    INSERT INTO assignment_attempts(id,task_id,status,error_code,error_message,ended_at,recorded_by)
    SELECT md5(random()::text||a.id||clock_timestamp()::text),a.id,a.status,a.error_code,a.error_message,a.updated_at,$2 FROM assignments a
    WHERE a.id IN(SELECT id FROM tree) AND (a.error_message IS NOT NULL OR a.status = ANY($3::text[]))`, [rootId, actor, BLOCKED]);
}

type TaskRow = { id: string; status: string; error_code: string | null; error_message: string | null; updated_at: string; agent_id: string | null; manager_id: string | null };
/** The last known reason of one blocked task, from the same stored status the task screen uses. */
export async function blockReason(task: TaskRow): Promise<BlockReason | null> {
  if (!BLOCKED.includes(task.status)) return null;
  const category = categorize(task.status, task.error_code);
  const base = { category, label: labels[category], at: task.updated_at, owner: task.agent_id || task.manager_id, nextStep: ownerAction(task.status, task.error_code), retryAllowed: ["failed", "waiting_configuration", "waiting_budget"].includes(task.status) };
  if (category === "budget") {
    const d = await one<{ reason: string; created_at: string }>(`WITH RECURSIVE tree AS(SELECT id FROM assignments WHERE id=$1 UNION ALL SELECT a.id FROM assignments a JOIN tree t ON a.parent_id=t.id)
      SELECT reason,created_at FROM budget_decisions WHERE task_id IN(SELECT id FROM tree) AND outcome='refused' ORDER BY created_at DESC LIMIT 1`, [task.id]);
    if (d) return { ...base, message: d.reason, at: d.created_at, evidence: "beslislog" };
  }
  if (task.error_message) return { ...base, message: redact(task.error_message), evidence: "opdrachtstatus" };
  const child = await one<{ error_message: string; updated_at: string }>(`WITH RECURSIVE tree AS(SELECT id FROM assignments WHERE parent_id=$1 UNION ALL SELECT a.id FROM assignments a JOIN tree t ON a.parent_id=t.id)
    SELECT error_message,updated_at FROM assignments WHERE id IN(SELECT id FROM tree) AND error_message IS NOT NULL ORDER BY updated_at DESC LIMIT 1`, [task.id]);
  if (child) return { ...base, message: redact(child.error_message), at: child.updated_at, evidence: "deeltaak" };
  const act = await one<{ message: string; created_at: string }>("SELECT message,created_at FROM activities WHERE task_id=$1 AND kind IN ('task_blocked','auto_outreach_blocked','retry_scheduled') ORDER BY id DESC LIMIT 1", [task.id]);
  if (act) return { ...base, message: redact(act.message), at: act.created_at, evidence: "activiteit" };
  if (category === "gepauzeerd" || category === "wacht_op_besluit") return { ...base, message: base.nextStep, evidence: "opdrachtstatus" };
  return { ...base, message: "Reden niet vastgelegd: de opdrachtstatus, het budgetbeslislog en de activiteiten bevatten geen foutmelding voor deze blokkade (log ontbreekt).", evidence: "ontbreekt" };
}

/** Fills error_message of blocked tasks in a snapshot with their derived reason, so every screen shows one. */
export async function withBlockReasons<T extends TaskRow>(tasks: T[]): Promise<(T & { block?: BlockReason })[]> {
  return Promise.all(tasks.map(async t => {
    if (t.error_message || !BLOCKED.includes(t.status) || (t as unknown as { parent_id?: string | null }).parent_id) return t;
    const block = await blockReason(t);
    return block ? { ...t, error_message: block.label + ": " + block.message, block } : t;
  }));
}

/** Overview of every blocked root task for the status screen. */
export async function blockOverview() {
  const rows = await query<TaskRow & { title: string; company_id: string }>("SELECT id,title,company_id,status,error_code,error_message,updated_at,agent_id,manager_id FROM assignments WHERE parent_id IS NULL AND status = ANY($1::text[]) ORDER BY updated_at DESC LIMIT 100", [BLOCKED]);
  const out = [];
  for (const r of rows) {
    const reason = await blockReason(r);
    const attempts = (await one<{ n: number }>("SELECT count(*)::int n FROM assignment_attempts WHERE task_id=$1", [r.id]))?.n || 0;
    out.push({ id: r.id, title: r.title, companyId: r.company_id, status: r.status, attempts, ...reason });
  }
  return out;
}
