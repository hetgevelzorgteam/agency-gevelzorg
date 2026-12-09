// Droge proef van de PunchSite-werving (30 nov 2026). Eigen tijdelijke lokale database, nooit productie.
// Neemt de voorproef-lijst op, kijkt elke site echt na (openbare GET-verzoeken, robots.txt gerespecteerd) en toont welke
// mails op de volgende werkdag zouden vertrekken. Er wordt niets verstuurd: er is geen verbonden mailbox en drainOutbox
// wordt niet aangeroepen.
// Gebruik: npx tsx scripts/punchsite-werving-proef.ts <voorproef-lijst.md> <uitvoer.md>
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

async function main() {
  const [list, out] = process.argv.slice(2);
  if (!list || !out) throw new Error("Gebruik: tsx scripts/punchsite-werving-proef.ts <lijst.md> <uitvoer.md>");
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "punchsite-proef-")), "postgres");
  delete process.env.DATABASE_URL; delete process.env.OPENAI_API_KEY;
  const { ensureCommunications } = await import("../src/lib/communications");
  const { ensureVenturesCompany } = await import("../src/lib/ventures-company");
  const { applyCompanySplit } = await import("../src/lib/split-companies");
  const w = await import("../src/lib/punchsite-outreach");
  const { issueLabel } = await import("../src/lib/punchsite-outreach-rules");
  const { query, closeDatabase } = await import("../src/lib/db");
  await ensureCommunications(); await ensureVenturesCompany("proef"); await applyCompanySplit("proef"); await ensureCommunications();
  const rows = w.parseProspectList(await readFile(list, "utf8"));
  const imported = await w.importProspects(rows, { country: "BE", foundAt: "2026-11-30", actor: "droge-proef" });
  let checked = { checked: 0, outdated: 0, failed: 0 };
  for (let i = 0; i < 2; i++) { const r = await w.checkProspects({ limit: 20 }); checked = { checked: checked.checked + r.checked, outdated: checked.outdated + r.outdated, failed: checked.failed + r.failed }; }
  const kbo = await w.lookupKboForms({ limit: 100, pauseMs: 3000 });
  await w.authorizePunchsiteContacts();
  const run = await w.punchsiteDryRun(new Date());
  const detail = await query<{ name: string; canonical_domain: string; contact_email: string; legal_form: string; issues: { kind: string; year?: number }[]; check_note: string; legal_decision: string }>(
    "SELECT l.name,l.canonical_domain,l.contact_email,l.legal_form,p.issues,p.check_note,p.legal_decision FROM punchsite_prospects p JOIN leads l ON l.id=p.lead_id ORDER BY p.sector,l.name");
  const lines = [
    `# Droge proef werving PunchSite`, "",
    `Gemaakt op ${new Date().toLocaleString("nl-BE", { timeZone: "Europe/Brussels" })} in een eigen tijdelijke database. **Er is niets verstuurd.**`, "",
    `* Volgende werkdag: ${run.day} (venster ${run.window})`,
    `* Dagmaximum die dag: ${run.limit} (opbouw week 1; werving staat ${run.policyOn ? "aan" : "nog uit"})`,
    `* Afzender: ${run.sender ? run.sender.email + " (" + (run.sender.status === "connected" ? "verbonden" : "Koppeling nodig") + ")" : "Koppeling nodig"}`,
    `* Opgenomen: ${imported.added} van ${rows.length}; sites nagekeken: ${checked.checked}, verouderd met algemeen adres: ${checked.outdated}, onbereikbaar of geweigerd: ${checked.failed}`,
    `* KBO publieke zoekfunctie: ${kbo.looked} opgevraagd, ${kbo.legalPerson} rechtspersoon, ${kbo.notAllowed} geen rechtspersoon, ${kbo.unknown} onbekend of niet actief${kbo.stopped ? "; gestopt: " + kbo.stopped : ""}`,
    `* Zouden vertrekken: **${run.mails.length}**; tegengehouden: ${run.held.length}`, "",
    "## Mails die zouden vertrekken", "",
    ...(run.mails.length ? run.mails.flatMap(m => [`### ${m.name} aan ${m.to}`, "", m.legal, "", "```", "Onderwerp: " + m.subject, "", m.body, "```", ""]) : ["Geen.", ""]),
    "## Per zaak", "",
    "| Zaak | Site | Nagekeken | Rechtsvorm | Beslissing |", "| --- | --- | --- | --- | --- |",
    ...detail.map(d => `| ${d.name} | ${d.canonical_domain} | ${d.check_note || "niet nagekeken"} | ${d.legal_form || "onbekend"} | ${d.legal_decision || run.held.find(h => h.name === d.name)?.reason || "vrijgegeven"} |`),
  ];
  await writeFile(out, lines.join("\n") + "\n", "utf8");
  console.log(JSON.stringify({ day: run.day, limit: run.limit, mails: run.mails.length, held: run.held.length, checked, kbo }));
  await closeDatabase();
}
main().catch(error => { console.error(error); process.exit(1); });
