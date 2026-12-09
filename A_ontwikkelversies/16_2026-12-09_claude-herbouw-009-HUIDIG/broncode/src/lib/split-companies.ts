// PunchSite and IronDeal as companies of their own (owner 29 Nov 2026: "maak ze aparte ondernemingen in de agency,
// elk met een eigen aangestuurd team"). Until then both were teams inside De Lille Ventures.
// Owner 30 Nov 2026: "verwijder ventures dan maar en breng het youtube gedeelte en de aanbestedingsradar apart":
// YouTube becomes a company of its own; the tender radar and the shared controller become a shared service that every
// company can use (sidebar item); De Lille Ventures disappears from Ondernemingen. Its data and history stay.
// How, without losing anything:
//  * department and employee ids stay the same (ventures-online-*, ventures-trading-*, ventures-media-*, ...), so every
//    assignment, activity, handoff, mindset, initiative, studio build and invoice keeps pointing at the same people;
//  * only company_id moves: departments, employees, mailboxes and every history row that belongs to a team, found by
//    department, mailbox, agent, task or case;
//  * each step is applied once (settings key), inside one transaction.
// Nothing is deleted and no row is copied: a move, not a restore, so no old data lands on top of newer data.
import { one, database } from "./db";
import { event } from "./store";
import { VENTURES_COMPANY, PUNCHSITE_COMPANY, IRONDEAL_COMPANY, YOUTUBE_COMPANY, SHARED_COMPANY, RADAR_DEPARTMENT, VENTURES_TEAMS } from "./ventures-company";

export const SPLIT_KEY = "company_split_v1";
export const RETIRE_KEY = "ventures_retired_v1";

type Split = { company: string; name: string; website: string; description: string; department: string; mailboxes: string[]; eventKinds: string[] };
export const SPLITS: Split[] = [
  { company: PUNCHSITE_COMPANY, name: "PunchSite", website: "https://www.punchsite.be", department: "ventures-online",
    description: "Websites voor kleine ondernemingen in vaste pakketten: bestellen op punchsite.be, bouwen per sector, controle vóór oplevering.",
    mailboxes: ["mail-punchsite", "mail-punchsite-orders"], eventKinds: ["order_%", "studio_%", "invoice_%"] },
  { company: IRONDEAL_COMPANY, name: "IronDeal", website: "https://irondeal.eu", department: "ventures-trading",
    description: "B2B-bemiddeling tussen landen: vraag en aanbod koppelen, leverancier controleren, deal doorrekenen. Geen eigen voorraad.",
    mailboxes: ["mail-irondeal"], eventKinds: ["sourcing_%"] },
];

/** Tables with company_id and the column that tells which team a row belongs to. Order matters: tasks and cases first. */
const LINKS = ["department_id", "mailbox_id", "agent_id", "task_id", "case_id"] as const;
type Tx = { query: (text: string, params?: unknown[]) => Promise<{ rows: any[] }> };

/** Every public table with a company_id column and its link columns (also tables added later). */
async function companyTables(tx: Tx) {
  const columns = (await tx.query("SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public' AND table_name IN (SELECT table_name FROM information_schema.columns WHERE table_schema='public' AND column_name='company_id') AND table_name NOT IN ('companies','departments')")).rows as { table_name: string; column_name: string }[];
  const tables = new Map<string, Set<string>>();
  for (const c of columns) tables.set(c.table_name, (tables.get(c.table_name) || new Set()).add(c.column_name));
  // assignments and communication_cases first: other tables follow them through task_id and case_id.
  return { tables, order: [...tables.keys()].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b)) };
}

/** Moves one department, its people and everything that belongs to them from one company to another. */
async function moveTeam(tx: Tx, from: string, to: string, department: string, mailboxes: string[], eventKinds: string[], moved: Record<string, number>) {
  const { tables, order } = await companyTables(tx);
  await tx.query("UPDATE departments SET company_id=$2 WHERE id=$1 AND company_id=$3", [department, to, from]);
  // The employees of the team (incl. the studio builders) are found by department; ids stay.
  const people = ((await tx.query("SELECT id FROM employees WHERE department_id=$1", [department])).rows as { id: string }[]).map(r => r.id);
  for (const table of order) {
    const cols = tables.get(table)!;
    for (const link of LINKS) {
      if (!cols.has(link)) continue;
      // Each statement binds exactly the parameters it uses (node-postgres refuses extra ones).
      const [sql, value]: [string, unknown] = link === "department_id" ? ["department_id=$3", department]
        : link === "mailbox_id" ? ["mailbox_id=ANY($3::text[])", mailboxes]
        : link === "agent_id" ? ["agent_id=ANY($3::text[])", people]
        : link === "task_id" ? ["task_id IN (SELECT id FROM assignments WHERE company_id=$1 AND department_id=$3)", department]
        : ["case_id IN (SELECT id FROM communication_cases WHERE company_id=$1 AND department_id=$3)", department];
      const r = await tx.query("UPDATE " + quote(table) + " SET company_id=$1 WHERE company_id=$2 AND " + sql + " RETURNING 1", [to, from, value]);
      moved[to + "." + table] = (moved[to + "." + table] || 0) + r.rows.length;
    }
  }
  // Events written without agent or task (orders, studio, invoices, sourcing) follow their kind.
  for (const kind of eventKinds) {
    const r = await tx.query("UPDATE activities SET company_id=$1 WHERE company_id=$2 AND kind LIKE $3 RETURNING 1", [to, from, kind]);
    moved[to + ".activities"] = (moved[to + ".activities"] || 0) + r.rows.length;
  }
}

export async function applyCompanySplit(actor = "eigenaar") {
  if (await one("SELECT key FROM settings WHERE key=$1", [SPLIT_KEY])) return { applied: false, moved: {} as Record<string, number> };
  if (!await one("SELECT id FROM departments WHERE id='ventures-online' OR id='ventures-trading'")) return { applied: false, moved: {} as Record<string, number> };
  const moved: Record<string, number> = {};
  const applied = await (await database()).transaction(async tx => {
    if (!(await tx.query("INSERT INTO settings(key,value) VALUES($1,$2::jsonb) ON CONFLICT(key) DO NOTHING RETURNING key", [SPLIT_KEY, JSON.stringify({ at: new Date().toISOString(), actor })])).rows.length) return false;
    for (const s of SPLITS) {
      if (!(await tx.query("SELECT id FROM departments WHERE id=$1", [s.department])).rows.length) continue;
      await tx.query("INSERT INTO companies(id,name,slug,description,website) VALUES($1,$2,$1,$3,$4) ON CONFLICT(id) DO NOTHING", [s.company, s.name, s.description, s.website]);
      const team = VENTURES_TEAMS.find(t => "ventures-" + t.id === s.department)!;
      await tx.query("UPDATE departments SET name=$2 WHERE id=$1", [s.department, s.name + " · " + team.name]);
      await moveTeam(tx, VENTURES_COMPANY, s.company, s.department, s.mailboxes, s.eventKinds, moved);
      // The team manager leads the new company and reports to the head director.
      await tx.query("UPDATE employees SET manager_id='director',title=$2,prompt_version=prompt_version+1,instructions=instructions || $3 WHERE id=$1",
        [s.department + "-manager", "Bedrijfsleider " + s.name, "\nSinds 29 november 2026 is " + s.name + " een eigen onderneming in de agency. Jij leidt ze en rapporteert aan de hoofddirecteur. De regels blijven: niets naar buiten zonder de eigenaar."]);
    }
    await tx.query("UPDATE employees SET prompt_version=prompt_version+1,instructions=instructions || $1 WHERE id='ventures-director'",
      ["\nSinds 29 november 2026 zijn PunchSite en IronDeal eigen ondernemingen. Jouw teams: YouTube en de aanbestedingsradar. De controleur toetst daarnaast op vraag van PunchSite en IronDeal."]);
    return true;
  });
  if (applied) await event({ companyId: VENTURES_COMPANY, agentId: "director", actorId: actor, kind: "team_restructured",
    message: "PunchSite en IronDeal zijn eigen ondernemingen met hun eigen team, mailboxen en geschiedenis. Niets gewist of gekopieerd.",
    detail: { moved } });
  return { applied, moved };
}

/** Owner 30 Nov 2026: Ventures out. YouTube its own company; radar and controller a shared service; data kept. */
export async function applyVenturesRetirement(actor = "eigenaar") {
  const none = { applied: false, moved: {} as Record<string, number> };
  if (await one("SELECT key FROM settings WHERE key=$1", [RETIRE_KEY])) return none;
  if (!await one("SELECT key FROM settings WHERE key=$1", [SPLIT_KEY])) return none;
  if (!await one("SELECT id FROM companies WHERE id=$1", [VENTURES_COMPANY])) return none;
  const moved: Record<string, number> = {};
  const applied = await (await database()).transaction(async tx => {
    if (!(await tx.query("INSERT INTO settings(key,value) VALUES($1,$2::jsonb) ON CONFLICT(key) DO NOTHING RETURNING key", [RETIRE_KEY, JSON.stringify({ at: new Date().toISOString(), actor })])).rows.length) return false;
    await tx.query("INSERT INTO companies(id,name,slug,description,website) VALUES($1,'YouTube',$1,$2,'') ON CONFLICT(id) DO NOTHING",
      [YOUTUBE_COMPANY, "Eigen YouTube-kanaal: één niche, eigen video's met script, titel en thumbnail. Kanaal en videogeneratie koppelt de eigenaar."]);
    await tx.query("INSERT INTO companies(id,name,slug,description,website) VALUES($1,'Gedeelde diensten',$1,$2,'') ON CONFLICT(id) DO NOTHING",
      [SHARED_COMPANY, "Diensten voor elke onderneming: de aanbestedingsradar en de controle op marge en regels. Geen eigen onderneming."]);
    if ((await tx.query("SELECT id FROM departments WHERE id='ventures-media'")).rows.length)
      await moveTeam(tx, VENTURES_COMPANY, YOUTUBE_COMPANY, "ventures-media", [], [], moved);
    for (const department of [RADAR_DEPARTMENT, "ventures-directie"])
      if ((await tx.query("SELECT id FROM departments WHERE id=$1", [department])).rows.length) await moveTeam(tx, VENTURES_COMPANY, SHARED_COMPANY, department, [], [], moved);
    await tx.query("UPDATE departments SET name=$2 WHERE id=$1", ["ventures-media", "YouTube · Kanaal en video's"]);
    await tx.query("UPDATE departments SET name='Aanbestedingsradar',description=$2 WHERE id=$1", [RADAR_DEPARTMENT, "Belgische overheidsopdrachten (TED, e-Procurement) voor elke onderneming van de agency: wat, waar, waarde, deadline en vereisten."]);
    await tx.query("UPDATE departments SET name='Controle',description=$1 WHERE id='ventures-directie'", ["Marge, productregels, auteursrecht en douane voor PunchSite, IronDeal, YouTube en de radar."]);
    const note = (text: string) => "\nSinds 30 november 2026 bestaat De Lille Ventures niet meer als onderneming. " + text + " De regels blijven: niets naar buiten zonder de eigenaar.";
    await tx.query("UPDATE employees SET manager_id='director',title='Bedrijfsleider YouTube',prompt_version=prompt_version+1,instructions=instructions || $1 WHERE id='ventures-media-manager'",
      [note("YouTube is een eigen onderneming; jij leidt ze en rapporteert aan de hoofddirecteur.")]);
    await tx.query("UPDATE employees SET manager_id='director',title='Manager aanbestedingsradar',prompt_version=prompt_version+1,instructions=instructions || $1 WHERE id=$2",
      [note("De aanbestedingsradar is een gedeelde dienst voor elke onderneming van de agency (GevelZorg, de merken, PunchSite, IronDeal). Zoek opdrachten die voor één van hen passen en zeg per opdracht voor welke onderneming en waarom."), RADAR_DEPARTMENT + "-manager"]);
    await tx.query("UPDATE employees SET manager_id='director',prompt_version=prompt_version+1,instructions=instructions || $1 WHERE id='ventures-controller'",
      [note("Jij bent de gedeelde controleur voor PunchSite, IronDeal, YouTube en de aanbestedingsradar, en blijft supervisor in de PunchSite-studio.")]);
    // The Ventures director has no team left: paused (role reserve, reversible), history kept.
    await tx.query("UPDATE employees SET previous_role=COALESCE(previous_role,role),role='reserve' WHERE company_id=$1 AND role<>'reserve'", [VENTURES_COMPANY]);
    await tx.query("UPDATE companies SET description=$2 WHERE id=$1", [VENTURES_COMPANY, "Opgeheven op 30 november 2026. PunchSite, IronDeal en YouTube zijn eigen ondernemingen; de aanbestedingsradar is een gedeelde dienst. De geschiedenis blijft bewaard."]);
    return true;
  });
  if (applied) await event({ companyId: SHARED_COMPANY, agentId: "director", actorId: actor, kind: "team_restructured",
    message: "De Lille Ventures is opgeheven als onderneming. YouTube is een eigen onderneming; de aanbestedingsradar en de controleur zijn een gedeelde dienst voor elke onderneming. Niets gewist of gekopieerd.",
    detail: { moved } });
  return { applied, moved };
}

const rank = (table: string) => table === "assignments" ? 0 : table === "communication_cases" ? 1 : table === "employees" ? 2 : 3;
const quote = (table: string) => { if (!/^[a-z_][a-z0-9_]*$/.test(table)) throw new Error("Onverwachte tabelnaam: " + table); return '"' + table + '"'; };
