// PunchSite and IronDeal as companies of their own (owner 29 Nov 2026: "maak ze aparte ondernemingen in de agency,
// elk met een eigen aangestuurd team"). Until now both were teams inside De Lille Ventures.
// How, without losing anything:
//  * the department and employee ids stay the same (ventures-online-*, ventures-trading-*), so every assignment,
//    activity, handoff, mindset, initiative, studio build and invoice keeps pointing at the same people;
//  * only company_id moves: departments, employees, mailboxes (info@punchsite.be, bestellingen@punchsite.be,
//    info@irondeal.eu) and every history row that belongs to those teams, found by department, mailbox, agent,
//    task or case. Rows of the remaining Ventures teams (YouTube, aanbestedingsradar) are not touched;
//  * the team manager becomes the lead of the new company and reports to the head director;
//  * applied once (settings key), inside one transaction; De Lille Ventures keeps existing exactly once.
// Nothing is deleted and no row is copied: a move, not a restore, so no old data lands on top of newer data.
import { one, database } from "./db";
import { event } from "./store";
import { VENTURES_COMPANY, PUNCHSITE_COMPANY, IRONDEAL_COMPANY, VENTURES_TEAMS, TEAM_COMPANY } from "./ventures-company";

export const SPLIT_KEY = "company_split_v1";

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

export async function applyCompanySplit(actor = "eigenaar") {
  if (await one("SELECT key FROM settings WHERE key=$1", [SPLIT_KEY])) return { applied: false, moved: {} as Record<string, number> };
  if (!await one("SELECT id FROM departments WHERE id='ventures-online' OR id='ventures-trading'")) return { applied: false, moved: {} as Record<string, number> };
  const moved: Record<string, number> = {};
  const applied = await (await database()).transaction(async tx => {
    if (!(await tx.query("INSERT INTO settings(key,value) VALUES($1,$2::jsonb) ON CONFLICT(key) DO NOTHING RETURNING key", [SPLIT_KEY, JSON.stringify({ at: new Date().toISOString(), actor })])).rows.length) return false;
    // Every public table with a company_id column, and which link columns it has (also tables added later).
    const columns = (await tx.query<{ table_name: string; column_name: string }>("SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public' AND table_name IN (SELECT table_name FROM information_schema.columns WHERE table_schema='public' AND column_name='company_id') AND table_name NOT IN ('companies','departments')")).rows;
    const tables = new Map<string, Set<string>>();
    for (const c of columns) tables.set(c.table_name, (tables.get(c.table_name) || new Set()).add(c.column_name));
    // assignments and communication_cases first: other tables follow them through task_id and case_id.
    const order = [...tables.keys()].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
    for (const s of SPLITS) {
      if (!(await tx.query("SELECT id FROM departments WHERE id=$1", [s.department])).rows.length) continue;
      await tx.query("INSERT INTO companies(id,name,slug,description,website) VALUES($1,$2,$1,$3,$4) ON CONFLICT(id) DO NOTHING", [s.company, s.name, s.description, s.website]);
      const team = VENTURES_TEAMS.find(t => "ventures-" + t.id === s.department)!;
      await tx.query("UPDATE departments SET company_id=$2,name=$3 WHERE id=$1 AND company_id=$4", [s.department, s.company, s.name + " · " + team.name, VENTURES_COMPANY]);
      // The employees of the team (incl. the studio builders) are found by department; ids stay.
      const people = (await tx.query<{ id: string }>("SELECT id FROM employees WHERE department_id=$1", [s.department])).rows.map(r => r.id);
      for (const table of order) {
        const cols = tables.get(table)!;
        for (const link of LINKS) {
          if (!cols.has(link)) continue;
          // Each statement binds exactly the parameters it uses (node-postgres refuses extra ones).
          const [sql, value]: [string, unknown] = link === "department_id" ? ["department_id=$3", s.department]
            : link === "mailbox_id" ? ["mailbox_id=ANY($3::text[])", s.mailboxes]
            : link === "agent_id" ? ["agent_id=ANY($3::text[])", people]
            : link === "task_id" ? ["task_id IN (SELECT id FROM assignments WHERE company_id=$1 AND department_id=$3)", s.department]
            : ["case_id IN (SELECT id FROM communication_cases WHERE company_id=$1 AND department_id=$3)", s.department];
          const r = await tx.query("UPDATE " + quote(table) + " SET company_id=$1 WHERE company_id=$2 AND " + sql + " RETURNING 1", [s.company, VENTURES_COMPANY, value]);
          moved[s.company + "." + table] = (moved[s.company + "." + table] || 0) + r.rows.length;
        }
      }
      // Events written without agent or task (orders, studio, invoices, sourcing) follow their kind.
      for (const kind of s.eventKinds) {
        const r = await tx.query("UPDATE activities SET company_id=$1 WHERE company_id=$2 AND kind LIKE $3 RETURNING 1", [s.company, VENTURES_COMPANY, kind]);
        moved[s.company + ".activities"] = (moved[s.company + ".activities"] || 0) + r.rows.length;
      }
      // The team manager leads the new company and reports to the head director.
      await tx.query("UPDATE employees SET manager_id='director',title=$2,prompt_version=prompt_version+1,instructions=instructions || $3 WHERE id=$1",
        [s.department + "-manager", "Bedrijfsleider " + s.name, "\nSinds 29 november 2026 is " + s.name + " een eigen onderneming in de agency. Jij leidt ze en rapporteert aan de hoofddirecteur. De rondes blijven om beurten met De Lille Ventures (één per dag samen), en de regels blijven: niets naar buiten zonder de eigenaar."]);
    }
    // Ventures keeps its director, controller, YouTube and the tender radar. The director's text now names only those.
    const rest = VENTURES_TEAMS.filter(t => TEAM_COMPANY[t.id] === VENTURES_COMPANY).map(t => t.brand + " (" + t.name + ")").join(", ");
    await tx.query("UPDATE employees SET prompt_version=prompt_version+1,instructions=instructions || $1 WHERE id='ventures-director'",
      ["\nSinds 29 november 2026 zijn PunchSite en IronDeal eigen ondernemingen. Jouw teams: " + rest + ". De controleur toetst daarnaast op vraag van PunchSite en IronDeal."]);
    await tx.query("UPDATE companies SET description=$2 WHERE id=$1", [VENTURES_COMPANY, "YouTube en een aanbestedingsradar, plus controle voor PunchSite en IronDeal. Elk spoor start met een test en schaalt pas na een eerste echte betaling."]);
    return true;
  });
  if (applied) await event({ companyId: VENTURES_COMPANY, agentId: "director", actorId: actor, kind: "team_restructured",
    message: "PunchSite en IronDeal zijn eigen ondernemingen met hun eigen team, mailboxen en geschiedenis. De Lille Ventures houdt YouTube, de aanbestedingsradar en de controleur. Niets gewist of gekopieerd.",
    detail: { moved } });
  return { applied, moved };
}

const rank = (table: string) => table === "assignments" ? 0 : table === "communication_cases" ? 1 : table === "employees" ? 2 : 3;
const quote = (table: string) => { if (!/^[a-z_][a-z0-9_]*$/.test(table)) throw new Error("Onverwachte tabelnaam: " + table); return '"' + table + '"'; };
