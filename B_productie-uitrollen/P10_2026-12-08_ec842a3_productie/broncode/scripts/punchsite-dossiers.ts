// Dossierregister en eerste batch voor de werving van PunchSite (masterprompt 30 nov 2026, chat C). Niets versturen.
// Eigen tijdelijke lokale database, nooit productie. Kijkt elke site echt na (openbare GET-verzoeken, robots.txt
// gerespecteerd), vraagt ondernemingsnummers op in de publieke KBO-zoekfunctie (3 s pauze, stopt bij CAPTCHA of
// weigering) en beoordeelt elk dossier met assessDossier. Er is geen verbonden mailbox en drainOutbox wordt niet geroepen.
// Gebruik: npx tsx scripts/punchsite-dossiers.ts <voorproef-lijst.md> <uitvoer.md> [batchgrootte]
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const strip = (html: string) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
const cell = (s: string) => (s || "").replace(/\|/g, "/").replace(/\n/g, " ");

async function main() {
  const [list, out, size] = process.argv.slice(2);
  if (!list || !out) throw new Error("Gebruik: tsx scripts/punchsite-dossiers.ts <lijst.md> <uitvoer.md> [batchgrootte]");
  const batchSize = Math.max(1, Math.min(25, Number(size) || 25)); // week 1 van de opbouw: hoogstens 25
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "punchsite-dossiers-")), "postgres");
  delete process.env.DATABASE_URL; delete process.env.OPENAI_API_KEY;
  const { ensureCommunications } = await import("../src/lib/communications");
  const { ensureVenturesCompany } = await import("../src/lib/ventures-company");
  const { applyCompanySplit } = await import("../src/lib/split-companies");
  const w = await import("../src/lib/punchsite-outreach");
  const r = await import("../src/lib/punchsite-outreach-rules");
  const dz = await import("../src/lib/punchsite-dossiers");
  const { query, one, closeDatabase } = await import("../src/lib/db");
  await ensureCommunications(); await ensureVenturesCompany("dossiers"); await applyCompanySplit("dossiers"); await ensureCommunications();

  const rows = w.parseProspectList(await readFile(list, "utf8"));
  const dupes = dz.duplicates(rows);
  await w.importProspects(rows.filter((_, i) => !dupes.has(i)), { country: "BE", foundAt: "2026-11-29", actor: "dossiercontrole" });

  // Zelfde openbare GET-verzoeken als de agency, met een kopie van elke opgehaalde pagina voor de bezwaarcontrole.
  const pages = new Map<string, string>();
  const fetcher: import("../src/lib/punchsite-outreach").Fetcher = async (url, init) => {
    const res = await fetch(url, { redirect: init.redirect, signal: AbortSignal.timeout(7000), headers: { "User-Agent": "PunchSite/1.0 (website check, limited public business research)", Accept: "text/html" } });
    const body = init.redirect === "manual" ? "" : (await res.text()).slice(0, 200000);
    if (body) { const host = new URL(url).hostname.replace(/^www\./, ""); pages.set(host, (pages.get(host) || "") + " " + strip(body)); }
    return { status: res.status, location: res.headers.get("location"), url: res.url, body };
  };
  for (let i = 0; i < 2; i++) await w.checkProspects({ limit: 20, fetcher });

  const kboPages = new Map<string, string>();
  const kbo = await w.lookupKboForms({ limit: 40, pauseMs: 3000, fetch: async url => {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { "User-Agent": "PunchSite/1.0 (rechtsvorm nakijken, beperkt aantal opvragingen)", Accept: "text/html" } });
    const body = (await res.text()).slice(0, 300000);
    kboPages.set(new URL(url).searchParams.get("ondernemingsnummer") || "", body);
    return { status: res.status, body };
  } });

  type Row = { name: string; canonical_domain: string; contact_email: string; email_kind: string; legal_form: string; issues: import("../src/lib/punchsite-outreach-rules").SiteIssue[]; check_note: string; enterprise_number: string; kbo_checked_at: string | null; kbo_note: string; sector: string; source_url: string; found_at: string; checked_at: string | null };
  const db = await query<Row>(`SELECT l.name,l.canonical_domain,l.contact_email,l.email_kind,l.legal_form,p.issues,p.check_note,p.enterprise_number,p.kbo_checked_at,p.kbo_note,p.sector,p.source_url,to_char(p.found_at,'YYYY-MM-DD') found_at,p.checked_at
    FROM punchsite_prospects p JOIN leads l ON l.id=p.lead_id`);
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Brussels" });
  const dossiers: ReturnType<typeof dz.assessDossier>[] = [];
  for (const [i, row] of rows.entries()) {
    if (dupes.has(i)) {
      dossiers.push(dz.assessDossier({ name: row.name, domain: row.domain, email: row.email, country: "BE", sector: row.sector, source: row.source, foundAt: "2026-11-29", siteChecked: false, siteReachable: false, emailPublished: false, issues: row.issues, enterpriseNumber: "", kbo: null, siteLegalForm: "", siteText: "", suppressed: false, duplicateOf: dupes.get(i)! }));
      continue;
    }
    const d = db.find(x => x.canonical_domain === row.domain)!;
    let kboInfo: import("../src/lib/punchsite-dossiers").DossierInput["kbo"] = null;
    if (d.kbo_checked_at) {
      const html = kboPages.get(d.enterprise_number);
      let page: ReturnType<typeof w.parseKboPage> = null;
      try { page = html ? w.parseKboPage(html) : null; } catch { page = null; }
      kboInfo = { checkedOn: today, entityType: (page?.entityType as "Rechtspersoon" | "Natuurlijk persoon") || "", form: page?.form || "", active: /^actief$/i.test(page?.status || ""), source: `KBO publieke zoekfunctie ${today}` };
    }
    const suppressed = Boolean(await one("SELECT address FROM suppression WHERE lower(address) IN (lower($1),lower($2))", [d.contact_email, d.canonical_domain]));
    dossiers.push(dz.assessDossier({
      name: d.name, domain: d.canonical_domain, email: d.contact_email, country: "BE", sector: d.sector, source: d.source_url, foundAt: d.found_at,
      siteChecked: Boolean(d.checked_at), siteReachable: /^(Nagekeken|Site lijkt|Geen algemeen adres)/.test(d.check_note),
      emailPublished: d.email_kind === "generic_entity_published", issues: d.issues,
      enterpriseNumber: d.enterprise_number, kbo: kboInfo, siteLegalForm: kboInfo?.form ? "" : d.legal_form,
      siteText: pages.get(d.canonical_domain) || "", suppressed, duplicateOf: "",
    }));
  }
  const { batch, later } = dz.selectBatch(dossiers, batchSize);
  const by = (s: string) => dossiers.filter(x => x.status === s).length;
  const fmtNr = (n: string) => n ? `${n.slice(0, 4)}.${n.slice(4, 7)}.${n.slice(7)}` : "";
  const missingCount = new Map<string, number>();
  dossiers.forEach(x => x.missing.forEach(m => missingCount.set(m, (missingCount.get(m) || 0) + 1)));

  const lines = [
    "# Dossierregister werving PunchSite (KBO-controle)", "",
    `Gemaakt op ${new Date().toLocaleString("nl-BE", { timeZone: "Europe/Brussels" })} met \`scripts/punchsite-dossiers.ts\` in een eigen tijdelijke database. **Er is niets verstuurd en niets gepubliceerd.**`, "",
    `* Dossiers: ${dossiers.length} (lijst ${rows.length}, waarvan ${dupes.size} dubbel)`,
    `* Voorlopig geschikt: **${by("voorlopig geschikt")}**, in beoordeling: ${by("in beoordeling")}, afgewezen: ${by("afgewezen")}`,
    `* KBO publieke zoekfunctie: ${kbo.looked} opgevraagd (rechtspersoon ${kbo.legalPerson}, geen rechtspersoon ${kbo.notAllowed}, onbekend of niet actief ${kbo.unknown})${kbo.stopped ? "; gestopt: " + kbo.stopped : ""}`,
    "* KBO Open Data (gratis bestand, art. 7) is niet gebruikt: daarvoor moet Brecht zich inschrijven met als doel \"rechtsvorm en status van ondernemingen nakijken vóór B2B-contact\" (art. 2.3).",
    "", "## Regels die zijn toegepast", "",
    "1. **Harde nee:** afmeldlijst, dubbel adres of domein, bezwaar op de eigen site, natuurlijk persoon (eenmanszaak), niet actief in de KBO, persoonlijk adres, NL zonder BV of NV.",
    "2. **In beoordeling (twijfel):** site niet nagekeken of onbereikbaar, geen algemeen adres letterlijk op de site, geen vastgesteld probleem, geen ondernemingsnummer, nummer niet in de KBO nagekeken, rechtsvorm alleen van de eigen site.",
    "3. **Voorlopig geschikt:** alles hierboven in orde, rechtspersoon en actief volgens de KBO. Ook dan vertrekt niets zonder vrijgave van Brecht.",
    "4. Van een natuurlijk persoon nemen we uit de KBO niets over behalve dat het geen rechtspersoon is (Open Data art. 2.2). Het e-mailadres komt altijd van de eigen site, nooit uit de KBO.",
    "", "## Wat het vaakst ontbreekt", "",
    ...[...missingCount.entries()].sort((a, b) => b[1] - a[1]).map(([m, n]) => `* ${m}: ${n}`),
    "", "## Register", "",
    "| # | Zaak | Status | Ondernemingsnr. | Rechtsvorm (bron) | Contactcategorie | Toegelaten kanaal | Bezwaren | Reden of wat ontbreekt | Bron |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ...dossiers.map((x, i) => `| ${i + 1} | ${cell(x.name)} (${x.domain}) | ${x.status} | ${fmtNr(x.enterpriseNumber) || "onbekend"} | ${x.legalForm || "onbekend"}${x.legalFormSource ? " (" + cell(x.legalFormSource) + ")" : ""} | ${x.contactCategory} | ${x.channel} | ${x.objections.join(", ") || "geen gevonden"} | ${cell([...x.reasons, ...x.missing].join("; ")) || "in orde"} | ${cell(x.source)} |`),
    "", `## Eerste batch ter vrijgave (${batch.length}, hoogstens ${batchSize})`, "",
    "Afzender info@punchsite.be, ma tot vr tussen 08.30 en 17.30, één herinnering na 5 werkdagen zonder antwoord. Exacte tekst zoals de agency hem zou versturen:", "",
    ...(batch.length ? batch.flatMap(x => {
      const mail = r.composeOutreach({ name: x.name, domain: x.domain, country: x.country, issues: (db.find(d => d.canonical_domain === x.domain)?.issues) || [] });
      return [`### ${x.name} aan ${x.email}`, "", `Rechtsvorm ${x.legalForm} (${x.legalFormSource}), ondernemingsnummer ${fmtNr(x.enterpriseNumber)}.`, "", "```", "Onderwerp: " + mail.subject, "", mail.body, "```", ""];
    }) : ["Geen dossier is voorlopig geschikt.", ""]),
    ...(later.length ? ["Buiten deze batch: " + later.map(l => `${l.name} (${l.reason})`).join("; ") + ".", ""] : []),
  ];
  await writeFile(out, lines.join("\n") + "\n", "utf8");
  console.log(JSON.stringify({ dossiers: dossiers.length, geschikt: by("voorlopig geschikt"), beoordeling: by("in beoordeling"), afgewezen: by("afgewezen"), batch: batch.length, kbo }));
  await closeDatabase();
}
main().catch(error => { console.error(error); process.exit(1); });
