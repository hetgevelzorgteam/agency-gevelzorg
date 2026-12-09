// Masterprompt 30 nov 2026, punt 6: werkverdeling voor managers met een exclusieve taakclaim en vervaltijd.
//
// Oorzaak (broncode, 30 nov): pumpOfficeQueue (office-scheduler.ts) start voor de hele agency hoogstens 2 hoofdtaken
// tegelijk, en buiten de continue B2B-stand alleen GevelZorg B2B. Er is geen capaciteit per team. agent_execution is
// een weergave ("wie werkt nu"): executionStart overschrijft bij een tweede start de vorige medewerker (ON CONFLICT DO
// UPDATE), dus het is geen exclusieve claim. De uitgangsmeting 3 van 91 actief volgt daaruit: wie geen hoofdtaak in die
// twee plaatsen krijgt, staat zonder werk, ook als zijn eigen wachtrij gevuld is.
//
// Deze module: werkitems per team en wachtrij, een claim die maar één medewerker tegelijk kan houden (lease met
// vervaltijd en een fencing-token), instelbare teamcapaciteit binnen vaste plafonds, en per medewerker een leesbare
// reden waarom hij actief, reserve, geblokkeerd of zonder werk is. Geen AI-kosten; de bestaande budget- en
// werkurencontroles blijven gelden en worden hier alleen als reden doorgegeven.
import { query, database } from "./db";

/** Hard plafonds: een manager kan minder instellen, nooit meer. Budget en werkuren blijven elders bewaakt. */
export const CAPACITY_CEILING = { concurrent: 4, roundsPerDay: 6 };
export const DEFAULT_CAPACITY = { concurrent: 2, roundsPerDay: 2 };
export const DEFAULT_LEASE_SECONDS = 15 * 60;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS team_work_items(
 key text PRIMARY KEY, team text NOT NULL, queue text NOT NULL, title text NOT NULL, priority integer NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now(), claimed_by text, claimed_at timestamptz, lease_until timestamptz,
 token integer NOT NULL DEFAULT 0, attempts integer NOT NULL DEFAULT 0, done_at timestamptz, done_by text, result text,
 cost_micro_usd integer NOT NULL DEFAULT 0, test_data boolean NOT NULL DEFAULT false);
CREATE INDEX IF NOT EXISTS team_work_items_open ON team_work_items(team, priority DESC, created_at) WHERE done_at IS NULL;
CREATE TABLE IF NOT EXISTS team_work_log(
 id bigserial PRIMARY KEY, key text NOT NULL, team text NOT NULL, actor text NOT NULL, kind text NOT NULL, detail text NOT NULL, at timestamptz NOT NULL DEFAULT now());`;
export async function ensureWorkClaims() { await query("SELECT 1"); await (await database()).exec(SCHEMA); }

export type Capacity = { concurrent: number; roundsPerDay: number };
/** Clamps a manager's setting into [1, ceiling]; anything unreadable falls back to the default. */
export function boundedCapacity(input: Partial<Capacity> | undefined): Capacity {
  const clamp = (v: unknown, d: number, max: number) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n >= 1 ? Math.min(n, max) : d; };
  return { concurrent: clamp(input?.concurrent, DEFAULT_CAPACITY.concurrent, CAPACITY_CEILING.concurrent), roundsPerDay: clamp(input?.roundsPerDay, DEFAULT_CAPACITY.roundsPerDay, CAPACITY_CEILING.roundsPerDay) };
}
export async function teamCapacity(team: string): Promise<Capacity> {
  const row = (await query<{ value: Record<string, Partial<Capacity>> }>("SELECT value FROM settings WHERE key='team_capacity'"))[0];
  return boundedCapacity(row?.value?.[team]);
}
export async function setTeamCapacity(team: string, input: Partial<Capacity>, actor: string) {
  const value = boundedCapacity(input);
  await query("INSERT INTO settings(key,value) VALUES('team_capacity',jsonb_build_object($1::text,$2::jsonb)) ON CONFLICT(key) DO UPDATE SET value=settings.value||jsonb_build_object($1::text,$2::jsonb)", [team, JSON.stringify(value)]);
  await log("capaciteit", team, actor, "capacity", "Gelijktijdig " + value.concurrent + ", rondes per dag " + value.roundsPerDay + " (plafond " + CAPACITY_CEILING.concurrent + "/" + CAPACITY_CEILING.roundsPerDay + ").");
  return value;
}
const log = (key: string, team: string, actor: string, kind: string, detail: string) =>
  query("INSERT INTO team_work_log(key,team,actor,kind,detail) VALUES($1,$2,$3,$4,$5)", [key, team, actor, kind, detail]);

export async function addWork(item: { key: string; team: string; queue: string; title: string; priority?: number; testData?: boolean }) {
  await ensureWorkClaims();
  const added = await query("INSERT INTO team_work_items(key,team,queue,title,priority,test_data) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(key) DO NOTHING RETURNING key",
    [item.key, item.team, item.queue, item.title, item.priority || 0, Boolean(item.testData)]);
  return added.length > 0;
}

export type Claim = { key: string; token: number; leaseUntil: string } | { key: null; reason: string };
/**
 * Exclusive claim of the next open item of a team. One statement under a team lock: two workers can never hold the
 * same item, and the team never holds more live claims than its capacity. An expired lease is free again; the token
 * goes up, so the stalled worker can no longer finish it (fencing).
 */
export async function claimNext(team: string, worker: string, now = new Date(), leaseSeconds = DEFAULT_LEASE_SECONDS): Promise<Claim> {
  await ensureWorkClaims();
  const capacity = await teamCapacity(team);
  return (await database()).transaction(async tx => {
    await tx.query("SELECT pg_advisory_xact_lock(hashtext('team-claim:'||$1))", [team]);
    const live = (await tx.query<{ n: number; mine: number }>("SELECT count(*)::int n, count(*) FILTER (WHERE claimed_by=$2)::int mine FROM team_work_items WHERE team=$1 AND done_at IS NULL AND lease_until>$3", [team, worker, now])).rows[0];
    if (live.mine > 0) return { key: null, reason: "heeft al een lopende taak" };
    if (live.n >= capacity.concurrent) return { key: null, reason: "teamcapaciteit vol (" + live.n + " van " + capacity.concurrent + ")" };
    const row = (await tx.query<{ key: string; token: number; lease_until: string; was: string | null }>(
      `UPDATE team_work_items t SET claimed_by=$2, claimed_at=$3, lease_until=$3::timestamptz + make_interval(secs => $4), token=t.token+1, attempts=t.attempts+1
       FROM (SELECT key, claimed_by was FROM team_work_items WHERE team=$1 AND done_at IS NULL AND (lease_until IS NULL OR lease_until<=$3)
             ORDER BY priority DESC, created_at, key LIMIT 1) n
       WHERE t.key=n.key RETURNING t.key, t.token, t.lease_until::text, n.was`, [team, worker, now, leaseSeconds])).rows[0];
    if (!row) return { key: null, reason: "geen werk in de wachtrij" };
    await tx.query("INSERT INTO team_work_log(key,team,actor,kind,detail) VALUES($1,$2,$3,'claim',$4)", [row.key, team, worker,
      row.was ? "Overgenomen na verlopen claim van " + row.was + " (poging " + row.token + ")." : "Geclaimd tot " + row.lease_until + "."]);
    return { key: row.key, token: row.token, leaseUntil: row.lease_until };
  });
}

/** Finishing needs the current token: a worker whose lease expired and was taken over cannot finish or double-book. */
export async function finishWork(key: string, worker: string, token: number, result: string, costMicroUsd = 0, now = new Date()) {
  const done = await query<{ team: string }>("UPDATE team_work_items SET done_at=$5, done_by=$2, result=$4, cost_micro_usd=$6 WHERE key=$1 AND claimed_by=$2 AND token=$3 AND done_at IS NULL RETURNING team",
    [key, worker, token, result.slice(0, 2000), now, costMicroUsd]);
  if (!done.length) return { ok: false as const, reason: "claim verlopen of door iemand anders overgenomen" };
  await log(key, done[0].team, worker, "done", result.slice(0, 300));
  return { ok: true as const };
}
export async function extendLease(key: string, worker: string, token: number, now = new Date(), leaseSeconds = DEFAULT_LEASE_SECONDS) {
  return (await query("UPDATE team_work_items SET lease_until=$4::timestamptz + make_interval(secs => $5) WHERE key=$1 AND claimed_by=$2 AND token=$3 AND done_at IS NULL AND lease_until>$4 RETURNING key",
    [key, worker, token, now, leaseSeconds])).length > 0;
}

export type Member = { id: string; role: string; blocked?: string | null };
export type Placement = { id: string; state: "actief" | "reserve" | "geblokkeerd" | "zonder werk"; reason: string; key?: string; token?: number };
/**
 * A manager hands out work by stock and capacity. Per member one placement with a readable reason; members already
 * holding a live claim stay active. `blocked` carries the existing outside reason (budget, work hours, missing access).
 */
export async function managerRound(team: string, members: Member[], now = new Date()) {
  const capacity = await teamCapacity(team);
  const out: Placement[] = [];
  for (const m of members) {
    if (m.role === "reserve") { out.push({ id: m.id, state: "reserve", reason: "profiel staat op reserve (vorige rol bewaard); de manager wijst geen werk toe" }); continue; }
    if (m.blocked) { out.push({ id: m.id, state: "geblokkeerd", reason: m.blocked }); continue; }
    const holding = (await query<{ key: string; token: number }>("SELECT key,token FROM team_work_items WHERE team=$1 AND claimed_by=$2 AND done_at IS NULL AND lease_until>$3 LIMIT 1", [team, m.id, now]))[0];
    if (holding) { out.push({ id: m.id, state: "actief", reason: "werkt aan " + holding.key, key: holding.key, token: holding.token }); continue; }
    const claim = await claimNext(team, m.id, now);
    out.push("token" in claim ? { id: m.id, state: "actief", reason: "kreeg " + claim.key, key: claim.key, token: claim.token }
      : { id: m.id, state: "zonder werk", reason: claim.reason });
  }
  const next = nextRound(now, capacity.roundsPerDay);
  return { team, capacity, placements: out, nextRound: next.toISOString() };
}

/** Rounds are spread evenly over the B2B day 07.30–19.30 Brussels; the next one is always a visible moment. */
export function nextRound(now: Date, roundsPerDay: number) {
  const step = (12 * 60) / roundsPerDay;
  const local = new Date(now.toLocaleString("en-US", { timeZone: "Europe/Brussels" }));
  const offset = now.getTime() - local.getTime();
  const minutes = local.getHours() * 60 + local.getMinutes();
  for (let i = 0; i < roundsPerDay; i++) {
    const at = 450 + Math.round(i * step);
    if (at > minutes) { const d = new Date(local); d.setHours(0, at, 0, 0); return new Date(d.getTime() + offset); }
  }
  const d = new Date(local); d.setDate(d.getDate() + 1); d.setHours(0, 450, 0, 0); return new Date(d.getTime() + offset);
}

/** Wait time and finished work per queue: the effect on lead time, stock and cost. */
export async function queueMetrics(team?: string) {
  return query<{ team: string; queue: string; open: number; claimed: number; done: number; avg_wait_min: number | null; avg_run_min: number | null; cost_micro_usd: number }>(
    `SELECT team, queue, count(*) FILTER (WHERE done_at IS NULL AND (lease_until IS NULL OR lease_until<=now()))::int open,
      count(*) FILTER (WHERE done_at IS NULL AND lease_until>now())::int claimed, count(*) FILTER (WHERE done_at IS NOT NULL)::int done,
      round(avg(extract(epoch FROM claimed_at-created_at)/60) FILTER (WHERE claimed_at IS NOT NULL))::int avg_wait_min,
      round(avg(extract(epoch FROM done_at-claimed_at)/60) FILTER (WHERE done_at IS NOT NULL))::int avg_run_min,
      coalesce(sum(cost_micro_usd),0)::int cost_micro_usd
     FROM team_work_items WHERE ($1::text IS NULL OR team=$1) GROUP BY team, queue ORDER BY team, queue`, [team || null]);
}
