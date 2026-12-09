// Werkplek per onderneming (eigenaar 30 nov 2026): per bedrijf zien wie wat doet, wat op de eigenaar wacht,
// hoe de verkooptrechter staat, en met één knop het hele team aan het werk zetten. Alles komt uit opgeslagen
// gegevens; ingeplande of slapende medewerkers tellen nooit als "werkt nu".
import { query, one } from "./db";
import { AppError } from "./security";
import { event } from "./store";

export type BoardPerson = {
  id: string; name: string; title: string; role: string; color: string; initials: string; managerId: string | null;
  state: "working" | "queued" | "blocked" | "idle" | "paused";
  current: { id: string; title: string; status: string; phase: string } | null;
  doneToday: number; lastResult: { id: string; title: string; at: string } | null; blockedReason: string | null;
};
export type WaitingItem = { kind: "approval" | "mail" | "task"; id: string; title: string; detail: string; at: string; url: string };
export type Funnel = { found: number; qualified: number; contacted: number; replied: number; meeting: number; won: number; newThisWeek: number; contactedThisWeek: number };
export type CompanyWorkspace = {
  companyId: string; chiefId: string | null; managers: string[];
  board: BoardPerson[]; waiting: WaitingItem[]; funnel: Funnel;
  teamNotes: { at: string; from: string; message: string }[];
  ai: { todayMicroUsd: number; monthMicroUsd: number };
  lastRound: { at: string | null; managerId: string | null };
};

const ACTIVE = ["queued", "planning", "running"];
// The database driver returns timestamps as Date objects; the workplace always speaks ISO text.
const iso = (v: unknown) => v instanceof Date ? v.toISOString() : v ? String(v) : "";
const ATTENTION = ["waiting_configuration", "waiting_budget", "failed", "waiting_approval"];

export async function companyWorkspace(companyId: string): Promise<CompanyWorkspace> {
  const company = await one<{ id: string }>("SELECT id FROM companies WHERE id=$1", [companyId]);
  if (!company) throw new AppError(404, "Onderneming niet gevonden.");
  const [people, tasks, running, results, approvals, mails, funnel, notes, ai, round] = await Promise.all([
    query<{ id: string; name: string; title: string; role: string; color: string; initials: string; manager_id: string | null }>(
      "SELECT id,name,title,role,color,initials,manager_id FROM employees WHERE company_id=$1 AND role<>'reserve' ORDER BY CASE role WHEN 'company_director' THEN 0 WHEN 'manager' THEN 1 ELSE 2 END,name", [companyId]),
    query<{ id: string; agent_id: string | null; manager_id: string | null; title: string; status: string; phase: string; error_message: string | null; updated_at: string }>(
      "SELECT id,agent_id,manager_id,title,status,phase,error_message,updated_at FROM assignments WHERE company_id=$1 AND (status = ANY($2::text[]) OR status = ANY($3::text[]) OR updated_at>now()-interval '1 day') ORDER BY updated_at DESC LIMIT 400", [companyId, ACTIVE, ATTENTION]),
    query<{ agent_id: string; task_id: string }>("SELECT x.agent_id,x.task_id FROM agent_execution x JOIN assignments a ON a.id=x.task_id WHERE a.company_id=$1 AND x.lease_until>now()", [companyId]).catch(() => [] as { agent_id: string; task_id: string }[]),
    query<{ id: string; agent_id: string; title: string; created_at: string }>("SELECT DISTINCT ON (agent_id) id,agent_id,title,created_at FROM artifacts WHERE company_id=$1 ORDER BY agent_id,created_at DESC", [companyId]),
    query<{ id: string; title: string; description: string; created_at: string }>("SELECT id,title,description,created_at FROM approvals WHERE company_id=$1 AND status='pending' ORDER BY created_at DESC LIMIT 20", [companyId]),
    query<{ id: string; recipient: string; subject: string; purpose: string; created_at: string }>("SELECT id,recipient,subject,purpose,created_at FROM communication_outbox WHERE company_id=$1 AND status='draft' ORDER BY created_at DESC LIMIT 20", [companyId]).catch(() => [] as never[]),
    one<Funnel>(`SELECT count(*)::int found,count(*) FILTER (WHERE qualified)::int qualified,
      count(*) FILTER (WHERE status IN ('contacted','replied','interested','meeting','closed'))::int contacted,
      count(*) FILTER (WHERE status IN ('replied','interested','meeting','closed'))::int replied,
      count(*) FILTER (WHERE status='meeting')::int meeting,count(*) FILTER (WHERE won_at IS NOT NULL)::int won,
      count(*) FILTER (WHERE created_at>now()-interval '7 days')::int "newThisWeek",
      (SELECT count(*)::int FROM communication_outbox o WHERE o.company_id=$1 AND o.purpose IN ('outreach','follow_up') AND o.sent_at>now()-interval '7 days') "contactedThisWeek"
      FROM leads WHERE company_id=$1`, [companyId]).catch(() => null),
    query<{ created_at: string; agent_id: string | null; message: string }>("SELECT created_at,agent_id,message FROM activities WHERE company_id=$1 AND kind='team_message' ORDER BY created_at DESC LIMIT 8", [companyId]),
    one<{ today: string; spent_month: string }>("SELECT COALESCE(sum(cost_micro_usd) FILTER (WHERE created_at>=(date_trunc('day',now() AT TIME ZONE 'Europe/Brussels') AT TIME ZONE 'Europe/Brussels')),0)::text today,COALESCE(sum(cost_micro_usd) FILTER (WHERE created_at>=(date_trunc('month',now() AT TIME ZONE 'Europe/Brussels') AT TIME ZONE 'Europe/Brussels')),0)::text spent_month FROM usage_records WHERE company_id=$1", [companyId]),
    one<{ at: string; manager_id: string }>("SELECT a.created_at at,i.manager_id FROM manager_initiatives i JOIN assignments a ON a.id=i.task_id WHERE a.company_id=$1 ORDER BY a.created_at DESC LIMIT 1", [companyId]),
  ]);
  const names = new Map(people.map(p => [p.id, p.name]));
  const liveAgents = new Set(running.map(r => r.agent_id));
  const today = new Date(Date.now() - 864e5).toISOString();
  const board: BoardPerson[] = people.map(p => {
    const mine = tasks.filter(t => t.agent_id === p.id || (!t.agent_id && t.manager_id === p.id));
    const live = mine.find(t => ["planning", "running"].includes(t.status) && liveAgents.has(p.id)) || null;
    const queued = mine.find(t => ACTIVE.includes(t.status)) || null;
    const blocked = mine.find(t => ATTENTION.includes(t.status)) || null;
    const last = results.find(r => r.agent_id === p.id) || null;
    const state: BoardPerson["state"] = live ? "working" : blocked ? "blocked" : queued ? "queued" : "idle";
    const current = live || queued || blocked;
    return {
      id: p.id, name: p.name, title: p.title, role: p.role, color: p.color, initials: p.initials, managerId: p.manager_id, state,
      current: current ? { id: current.id, title: current.title, status: current.status, phase: current.phase } : null,
      doneToday: mine.filter(t => t.status === "completed" && iso(t.updated_at) >= today).length,
      lastResult: last ? { id: last.id, title: last.title, at: iso(last.created_at) } : null,
      blockedReason: blocked?.error_message || null,
    };
  });
  const waiting: WaitingItem[] = [
    ...approvals.map(a => ({ kind: "approval" as const, id: a.id, title: a.title, detail: a.description.slice(0, 240), at: iso(a.created_at), url: "/office/finances" })),
    ...mails.map(m => ({ kind: "mail" as const, id: m.id, title: (m.purpose === "outreach" ? "Eerste contact: " : m.purpose === "follow_up" ? "Opvolging: " : "Antwoord: ") + m.subject, detail: "Aan " + m.recipient, at: iso(m.created_at), url: "/office/communications" })),
    ...tasks.filter(t => ATTENTION.includes(t.status)).slice(0, 12).map(t => ({ kind: "task" as const, id: t.id, title: t.title, detail: t.error_message || "Vraagt uw aandacht.", at: iso(t.updated_at), url: "/office/task/" + t.id })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  return {
    companyId,
    chiefId: people.find(p => p.role === "company_director")?.id || people.find(p => p.role === "manager")?.id || null,
    managers: people.filter(p => p.role === "manager").map(p => p.id),
    board, waiting,
    funnel: funnel || { found: 0, qualified: 0, contacted: 0, replied: 0, meeting: 0, won: 0, newThisWeek: 0, contactedThisWeek: 0 },
    teamNotes: notes.map(n => ({ at: iso(n.created_at), from: n.agent_id ? names.get(n.agent_id) || n.agent_id : "Team", message: n.message })),
    ai: { todayMicroUsd: Number(ai?.today || 0), monthMicroUsd: Number(ai?.spent_month || 0) },
    lastRound: { at: round?.at ? iso(round.at) : null, managerId: round?.manager_id || null },
  };
}

/** "Zet iedereen aan het werk": one owner-started initiative round for every active manager of the company.
 *  A manager who is already in a round keeps it (no duplicate). Returns the started task ids. */
export async function kickOffCompany(companyId: string, actorId: string, focus = "", run?: (id: string) => Promise<unknown>) {
  const managers = await query<{ id: string; name: string }>("SELECT id,name FROM employees WHERE company_id=$1 AND role='manager' AND department_id IS NOT NULL ORDER BY id", [companyId]);
  if (!managers.length) throw new AppError(409, "Deze onderneming heeft nog geen actieve manager.");
  const { createInitiative } = await import("./team-growth");
  const start = run || (await import("./dispatch")).dispatch;
  const started: string[] = [], busy: string[] = [];
  for (const m of managers) {
    let id: string | null;
    try { id = await createInitiative(m.id, "eigenaar", actorId); }
    catch (error) { if (error instanceof AppError && error.status === 409) { busy.push(m.name); continue; } throw error; }
    if (!id) { busy.push(m.name); continue; }
    if (focus.trim()) await query("UPDATE assignments SET brief=brief||$2 WHERE id=$1", [id, "\nFocus van de eigenaar voor deze ronde: " + focus.trim().slice(0, 1500)]);
    started.push(id);
    // A failed start leaves the round queued; the office recovery starts it again (office-scheduler.ts), so the others still go.
    try { await start(id); } catch { /* recorded by dispatch itself */ }
  }
  await event({ companyId, actorId, kind: "company_kickoff", message: started.length ? "Eigenaar zette het team aan het werk: " + started.length + " managerronde(s) gestart." + (busy.length ? " Al bezig: " + busy.join(", ") + "." : "") : "Alle managers waren al aan het werk: " + busy.join(", ") + "." });
  return { started, busy };
}
