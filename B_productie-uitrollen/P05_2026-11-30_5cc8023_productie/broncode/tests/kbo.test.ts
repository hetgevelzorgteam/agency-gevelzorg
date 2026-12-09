import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { query, one, closeDatabase } from "../src/lib/db";
import { ensureSeed } from "../src/lib/seed";
import { regionForZip, naceCategories, legalFormFromDescription, normalizeWebsite, parseCsvLine, importKbo, kboFinderRound, kboStatus, findKboExtract } from "../src/lib/kbo";
import { autoAuthorizeContacts } from "../src/lib/auto-outreach";
import type { SiteInspection } from "../src/lib/public-business-contact";

// Isolated database and a hand-made KBO extract with fictitious companies on example.test domains.
let extract = "";
const csv = (rows: string[][]) => rows.map(r => r.map(v => '"' + v.replace(/"/g, '""') + '"').join(",")).join("\n") + "\n";

before(async () => {
  const root = await mkdtemp(path.join(tmpdir(), "agency-kbo-"));
  process.env.AGENCY_DATA_DIR = path.join(root, "postgres");
  delete process.env.DATABASE_URL; delete process.env.VERCEL;
  await ensureSeed();
  extract = path.join(root, "kbo", "KboOpenData_0001_2026_11_Full");
  await mkdir(extract, { recursive: true });
  const files: Record<string, string[][]> = {
    "meta.csv": [["Variable", "Value"], ["SnapshotDate", "24-11-2026"], ["ExtractNumber", "0001"], ["ExtractType", "full"]],
    "code.csv": [["Category", "Code", "Language", "Description"],
      ["TypeOfEnterprise", "1", "NL", "Natuurlijk persoon"], ["TypeOfEnterprise", "2", "NL", "Rechtspersoon"],
      ["JuridicalSituation", "000", "NL", "Normale toestand"], ["JuridicalSituation", "012", "NL", "Faillissement"],
      ["Classification", "MAIN", "NL", "Hoofdactiviteit"], ["Classification", "SECO", "NL", "Nevenactiviteit"],
      ["TypeOfDenomination", "001", "NL", "Naam"], ["TypeOfDenomination", "003", "NL", "Commerciële naam"],
      ["TypeOfAddress", "REGO", "NL", "Adres van de zetel"], ["TypeOfAddress", "BAAD", "NL", "Adres van de vestigingseenheid"],
      ["ContactType", "EMAIL", "NL", "E-mail"], ["ContactType", "WEB", "NL", "Webadres"], ["ContactType", "TEL", "NL", "Telefoonnummer"],
      ["Language", "2", "NL", "Nederlands"], ["Language", "1", "NL", "Frans"],
      ["JuridicalForm", "610", "NL", "Besloten vennootschap"], ["JuridicalForm", "014", "NL", "Naamloze vennootschap"], ["JuridicalForm", "011", "NL", "Vennootschap onder firma"],
      ["Nace2008", "41201", "NL", "Algemene bouw van residentiële gebouwen"], ["Nace2008", "68321", "NL", "Beheer van residentieel onroerend goed"]],
    "enterprise.csv": [["EnterpriseNumber", "Status", "JuridicalSituation", "TypeOfEnterprise", "JuridicalForm", "JuridicalFormCAC", "StartDate"],
      ["0400.000.001", "AC", "000", "2", "610", "", "01-02-2010"],  // BV aannemer Gent, website
      ["0400.000.002", "AC", "000", "2", "014", "", "01-02-2011"],  // NV syndicus Antwerpen, activity on establishment
      ["0400.000.003", "AC", "000", "1", "", "", "01-02-2012"],     // eenmanszaak: never imported
      ["0400.000.004", "AC", "000", "2", "011", "", "01-02-2013"],  // VOF: not an allowed legal form
      ["0400.000.005", "AC", "012", "2", "610", "", "01-02-2014"],  // bankrupt
      ["0400.000.006", "AC", "000", "2", "610", "", "01-02-2015"],  // outside the work area (Leuven)
      ["0400.000.007", "AC", "000", "2", "610", "", "01-02-2016"]], // no website
    "establishment.csv": [["EstablishmentNumber", "StartDate", "EnterpriseNumber"], ["2.100.000.002", "01-02-2011", "0400.000.002"]],
    "activity.csv": [["EntityNumber", "ActivityGroup", "NaceVersion", "NaceCode", "Classification"],
      ["0400.000.001", "001", "2008", "41201", "MAIN"], ["2.100.000.002", "001", "2008", "68321", "MAIN"], ["0400.000.003", "001", "2008", "41201", "MAIN"],
      ["0400.000.004", "001", "2008", "41201", "MAIN"], ["0400.000.005", "001", "2008", "41201", "MAIN"], ["0400.000.006", "001", "2008", "41201", "MAIN"],
      ["0400.000.007", "001", "2008", "41201", "MAIN"], ["0400.000.001", "001", "2008", "56101", "SECO"]],
    "denomination.csv": [["EntityNumber", "Language", "TypeOfDenomination", "Denomination"],
      ["0400.000.001", "2", "001", "Voorbeeld Bouw"], ["0400.000.002", "1", "001", "Syndic Exemple"], ["0400.000.002", "2", "001", "Voorbeeld Syndicus"],
      ["0400.000.003", "2", "001", "Jan Voorbeeld"], ["0400.000.004", "2", "001", "Voorbeeld VOF"], ["0400.000.005", "2", "001", "Failliet Voorbeeld"],
      ["0400.000.006", "2", "001", "Leuven Voorbeeld"], ["0400.000.007", "2", "001", "Zonder Site"]],
    "address.csv": [["EntityNumber", "TypeOfAddress", "CountryNL", "CountryFR", "Zipcode", "MunicipalityNL", "MunicipalityFR", "StreetNL", "StreetFR", "HouseNumber", "Box", "ExtraAddressInfo", "DateStrikingOff"],
      ["0400.000.001", "REGO", "", "", "9000", "Gent", "Gand", "Voorbeeldstraat", "", "1", "", "", ""],
      ["0400.000.002", "REGO", "", "", "3000", "Leuven", "Louvain", "Elders", "", "2", "", "", ""],
      ["2.100.000.002", "BAAD", "", "", "2000", "Antwerpen", "Anvers", "Kaai", "", "3", "", "", ""],
      ["0400.000.004", "REGO", "", "", "9000", "Gent", "", "Firmastraat", "", "4", "", "", ""],
      ["0400.000.005", "REGO", "", "", "9000", "Gent", "", "Weg", "", "5", "", "", ""],
      ["0400.000.006", "REGO", "", "", "3000", "Leuven", "", "Straat", "", "6", "", "", ""],
      ["0400.000.007", "REGO", "", "", "8500", "Kortrijk", "", "Laan", "", "7", "", "", ""]],
    "contact.csv": [["EntityNumber", "EntityContact", "ContactType", "Value"],
      ["0400.000.001", "ENT", "EMAIL", "jan.persoonlijk@voorbeeld-bouw.example.test"], ["0400.000.001", "ENT", "WEB", "www.voorbeeld-bouw.example.test"],
      ["2.100.000.002", "EST", "WEB", "https://voorbeeld-syndicus.example.test/over-ons"], ["0400.000.007", "ENT", "WEB", "https://www.facebook.com/zondersite"]],
  };
  for (const [name, rows] of Object.entries(files)) await writeFile(path.join(extract, name), "﻿" + csv(rows), "utf8");
});
after(async () => { await closeDatabase(); });

test("pure helpers follow the cookbook and the work area", () => {
  assert.deepEqual(parseCsvLine('"a","b ""c""",,"d,e"'), ["a", 'b "c"', "", "d,e"]);
  assert.equal(regionForZip("9000"), "Oost-Vlaanderen"); assert.equal(regionForZip("8500"), "West-Vlaanderen"); assert.equal(regionForZip("1050"), "Brussel");
  assert.equal(regionForZip("7000"), "Henegouwen"); assert.equal(regionForZip("6600"), null); assert.equal(regionForZip("3000"), null); assert.equal(regionForZip(""), null);
  assert.deepEqual(naceCategories("2008", "41201"), ["Algemene aannemers"]); assert.deepEqual(naceCategories("2008", "68.321"), ["Syndici", "Vastgoedbeheerders"]);
  assert.deepEqual(naceCategories("2008", "56101"), []); assert.deepEqual(naceCategories("2003", "45211"), []);
  assert.equal(legalFormFromDescription("Besloten vennootschap"), "BV"); assert.equal(legalFormFromDescription("Vennootschap onder firma"), "");
  assert.equal(legalFormFromDescription("Coöperatieve vennootschap met beperkte aansprakelijkheid"), "CV");
  assert.deepEqual(normalizeWebsite("www.Firma.example.test/contact"), { website: "https://firma.example.test/", domain: "firma.example.test" });
  assert.equal(normalizeWebsite("https://www.facebook.com/firma"), null); assert.equal(normalizeWebsite("info@firma.be"), null);
});

test("import keeps only active legal persons in the work area and never stores KBO e-mail addresses", async () => {
  assert.equal(await findKboExtract(path.dirname(extract)), extract);
  const result = await importKbo(extract, "test-owner");
  assert.equal(result.companies, 3, "BV Gent, NV syndicus via establishment in Antwerpen, BV Kortrijk without website");
  assert.equal(result.naturalPersonsSkipped, 1); assert.equal(result.otherLegalFormsSkipped, 1); assert.equal(result.abnormalSituationSkipped, 1);
  const rows = await query<{ enterprise_number: string; name: string; region: string; legal_form: string; categories: string[]; website: string; status: string }>("SELECT * FROM kbo_companies ORDER BY enterprise_number");
  assert.deepEqual(rows.map(r => [r.enterprise_number, r.region, r.legal_form, r.status]), [
    ["0400.000.001", "Oost-Vlaanderen", "BV", "new"], ["0400.000.002", "Antwerpen", "NV", "new"], ["0400.000.007", "West-Vlaanderen", "BV", "no_website"]]);
  assert.equal(rows[1].name, "Voorbeeld Syndicus", "Dutch official name preferred");
  assert.deepEqual(rows[1].categories, ["Syndici", "Vastgoedbeheerders"]);
  assert.equal(rows[0].website, "https://voorbeeld-bouw.example.test/");
  const dump = JSON.stringify(await query("SELECT * FROM kbo_companies"));
  assert.ok(!dump.includes("jan.persoonlijk"), "personal KBO e-mail is never stored");
  // A re-import of the same snapshot keeps CRM progress.
  await query("UPDATE kbo_companies SET status='no_generic_email' WHERE enterprise_number='0400.000.007'");
  await importKbo(extract, "test-owner");
  assert.equal((await one<{ status: string }>("SELECT status FROM kbo_companies WHERE enterprise_number='0400.000.007'"))!.status, "no_generic_email");
  await query("UPDATE kbo_companies SET status='no_website' WHERE enterprise_number='0400.000.007'");
});

test("finder turns a published generic address into a qualified CRM lead; register legal form authorizes contact", async () => {
  // Existing CRM relation without address on the syndicus domain: keeps its own research, gets the address.
  await query("INSERT INTO leads(id,company_id,name,website,canonical_domain,status,verified_at,qualified,interest_reason) VALUES('lead-existing','gevelzorg','Voorbeeld Syndicus','https://voorbeeld-syndicus.example.test/','voorbeeld-syndicus.example.test','researched',now(),false,'eigen onderzoek')");
  const pages: Record<string, SiteInspection> = {
    "voorbeeld-bouw.example.test": { blocked: false, generalEmail: "info@voorbeeld-bouw.example.test", pages: [{ url: "https://voorbeeld-bouw.example.test/", text: "Voorbeeld Bouw — gevelrenovatie", hasEmail: false }, { url: "https://voorbeeld-bouw.example.test/contact", text: "Mail ons", hasEmail: true }] },
    "voorbeeld-syndicus.example.test": { blocked: false, generalEmail: "office@voorbeeld-syndicus.example.test", pages: [{ url: "https://voorbeeld-syndicus.example.test/", text: "Syndicus", hasEmail: true }] },
  };
  const seen: string[] = [];
  const result = await kboFinderRound({ inspect: async (_site, domain) => { seen.push(domain); return pages[domain]; } });
  assert.deepEqual(result, { checked: 2, leads: 2, noAddress: 0, unavailable: 0, existing: 0 });
  assert.equal(seen[0], "voorbeeld-bouw.example.test", "Oost-Vlaanderen first");
  const lead = await one<{ id: string; qualified: boolean; contact_email: string; legal_form: string; partner_type: string; regions: string[] }>("SELECT * FROM leads WHERE canonical_domain='voorbeeld-bouw.example.test'");
  assert.equal(lead!.qualified, true); assert.equal(lead!.contact_email, "info@voorbeeld-bouw.example.test"); assert.equal(lead!.legal_form, "BV");
  assert.equal(lead!.partner_type, "subcontract_partner"); assert.deepEqual(lead!.regions, ["Oost-Vlaanderen"]);
  const existing = await one<{ qualified: boolean; contact_email: string; interest_reason: string }>("SELECT * FROM leads WHERE id='lead-existing'");
  assert.equal(existing!.contact_email, "office@voorbeeld-syndicus.example.test"); assert.equal(existing!.qualified, false, "own qualification is kept"); assert.equal(existing!.interest_reason, "eigen onderzoek");
  // Evidence only on the page that showed the address.
  const evidence = await query<{ url: string; evidence: string }>("SELECT url,evidence FROM source_records WHERE url LIKE 'https://voorbeeld-bouw%' ORDER BY url");
  assert.ok(!evidence[0].evidence.includes("Letterlijk gepubliceerd")); assert.ok(evidence[1].evidence.includes("info@voorbeeld-bouw.example.test"));
  // Website text has no legal form; the KBO form counts.
  assert.equal(await autoAuthorizeContacts(10), 2);
  assert.equal((await one<{ contact_basis: string }>("SELECT contact_basis FROM leads WHERE id=$1", [lead!.id]))!.contact_basis, "legal_entity_generic");
  assert.match((await one<{ body: string }>("SELECT body FROM lead_events WHERE lead_id=$1 AND kind='contact_authorization'", [lead!.id]))!.body, /BV \(KBO\)/);
  // Nothing left: no website rows are never visited.
  assert.deepEqual(await kboFinderRound({ inspect: async () => { throw new Error("must not be called"); } }), { checked: 0, leads: 0, noAddress: 0, unavailable: 0, existing: 0 });
  const status = await kboStatus();
  assert.equal(status.total, 3); assert.equal(status.byStatus.lead, 2); assert.equal(status.byStatus.no_website, 1);
});

test("finder records missing addresses, unreachable sites and the opt-out list without creating leads", async () => {
  await query("INSERT INTO kbo_companies(enterprise_number,name,legal_form,region,categories,website,canonical_domain,snapshot_date,status) VALUES" +
    "('0400.100.001','Geen Adres BV','BV','Brussel','[\"Algemene aannemers\"]','https://geen-adres.example.test/','geen-adres.example.test','2026-11-24','new')," +
    "('0400.100.002','Kapot NV','NV','Henegouwen','[\"Algemene aannemers\"]','https://kapot.example.test/','kapot.example.test','2026-11-24','new')," +
    "('0400.100.003','Afgemeld BV','BV','Brussel','[\"Syndici\"]','https://afgemeld.example.test/','afgemeld.example.test','2026-11-24','new')");
  await query("INSERT INTO suppression(company_id,address,reason) VALUES('gevelzorg','afgemeld.example.test','afmelden')");
  const before = (await one<{ count: number }>("SELECT count(*)::int count FROM leads"))!.count;
  const result = await kboFinderRound({ inspect: async (_s, domain) => { if (domain === "kapot.example.test") throw new Error("Website-timeout."); return { blocked: false, generalEmail: "", pages: [] }; } });
  assert.deepEqual(result, { checked: 2, leads: 0, noAddress: 1, unavailable: 1, existing: 0 });
  assert.equal((await one<{ count: number }>("SELECT count(*)::int count FROM leads"))!.count, before);
  const statuses = Object.fromEntries((await query<{ enterprise_number: string; status: string }>("SELECT enterprise_number,status FROM kbo_companies WHERE enterprise_number LIKE '0400.100.%'")).map(r => [r.enterprise_number, r.status]));
  assert.deepEqual(statuses, { "0400.100.001": "no_generic_email", "0400.100.002": "site_unavailable", "0400.100.003": "excluded" });
});
