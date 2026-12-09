// Punt 4 (masterprompt 30 nov): praktijktest per merk in een afgeschermde testdatabase. Alle bedrijven zijn verzonnen
// testgegevens met .test-domeinen; er wordt niets verstuurd en geen AI aangeroepen.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { query, closeDatabase } from "../src/lib/db";
import { SEARCH_PROFILES, qualify, contactBrand, runBrandRound, brandCounts, profileOf, type Candidate } from "../src/lib/brand-prospecting";

before(async () => {
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "agency-prospect-")), "postgres");
  delete process.env.DATABASE_URL; delete process.env.VERCEL; delete process.env.OPENAI_API_KEY;
});
after(closeDatabase);

const base = (key: string, extra: Partial<Candidate>): Candidate => ({ orgKey: key, name: "Test " + key + " BV", domain: key + ".test", legalForm: "BV", region: "Antwerpen", country: "BE",
  nace: [], categories: [], description: "", source: "test", sourceRef: key, ...extra });
// One fitting company per brand, one rejection per brand, and one company that fits two brands.
const fitting: Record<string, Candidate> = {
  gevelzorg: base("syndicus-a", { nace: ["68321"], description: "syndicus voor appartementsgebouwen" }),
  keukensvoordeel: base("projectbouw-k", { nace: ["41101"], description: "projectontwikkelaar van appartementen" }),
  badkamervoordeel: base("sanitair-b", { nace: ["4322"], description: "installateur sanitair" }),
  binnendeurenvoordeel: base("interieur-d", { description: "interieuraannemer" }),
  "ramen-en-deurenvoordeel": base("schrijnwerk-r", { description: "renovatie van woningen" }),
  steigerdirect: base("dakwerk-s", { nace: ["4391"], description: "dakwerken" }),
  punchsite: base("kapper-p", { nace: ["9602"], description: "kapsalon", outdatedSite: true, region: null, country: "NL" }),
  irondeal: base("stock-i", { nace: ["4690"], description: "groothandel met restpartijen", region: null }),
};
const rejection = (brand: string) => base("afwijzing-" + brand, { legalForm: "eenmanszaak", domain: null, description: "onbekend" });
const both = base("schrijnwerk-dubbel", { nace: ["4332"], description: "schrijnwerkerij voor ramen en binnendeuren" });

test("elk merk heeft een zoekprofiel, doelgroep, verzendadres en een introconcept zonder streepjes of telefoonnummer", () => {
  assert.deepEqual(SEARCH_PROFILES.map(p => p.brand).sort(), ["badkamervoordeel", "binnendeurenvoordeel", "gevelzorg", "irondeal", "keukensvoordeel", "punchsite", "ramen-en-deurenvoordeel", "steigerdirect"]);
  for (const p of SEARCH_PROFILES) {
    assert.ok(p.audience.length && p.sender.includes("@") && p.offer, p.brand);
    const intro = p.intro("Test BV");
    assert.ok(intro.subject && /afmelden/.test(intro.body) && /antwoord gewoon op deze mail/i.test(intro.body), p.brand);
    assert.doesNotMatch(intro.body, /^\s*[-–—•]/m, p.brand + ": streepje als opsomming");
    assert.doesNotMatch(intro.body, /\+32|\b04\d{2}\b|0470/, p.brand + ": telefoonnummer");
  }
});

test("kwalificatie geeft redenen, ook bij een afwijzing", () => {
  for (const p of SEARCH_PROFILES) {
    const ok = qualify(p, fitting[p.brand]);
    assert.equal(ok.decision, "qualified", p.brand + ": " + ok.reasons.join("; "));
    const no = qualify(p, rejection(p.brand));
    assert.equal(no.decision, "rejected");
    assert.ok(no.reasons.some(r => /rechtsvorm/.test(r)) && no.reasons.some(r => /website/.test(r)), p.brand);
  }
  // KeukensVoordeel benadert geen keukenwinkels (concurrent).
  assert.equal(qualify(profileOf("keukensvoordeel")!, base("keukenzaak", { description: "keukenwinkel met showroom" })).decision, "rejected");
  // PunchSite: zonder vastgestelde verouderde site geen lead.
  assert.match(qualify(profileOf("punchsite")!, { ...fitting.punchsite, outdatedSite: false }).reasons.join(), /verouderd/);
});

test("voorrang bij meerdere merken: bestaand contact eerst, anders de vaste volgorde", () => {
  assert.equal(contactBrand(["binnendeurenvoordeel", "ramen-en-deurenvoordeel"], null), "binnendeurenvoordeel");
  assert.equal(contactBrand(["binnendeurenvoordeel", "ramen-en-deurenvoordeel"], "gevelzorg"), "gevelzorg");
});

test("proefronde per merk: passende lead, afwijzing en een bedrijf dat bij twee merken past", async () => {
  for (const p of SEARCH_PROFILES) {
    const list = [fitting[p.brand], rejection(p.brand)];
    if (p.brand === "binnendeurenvoordeel" || p.brand === "ramen-en-deurenvoordeel") list.push(both);
    const r = await runBrandRound(p.brand, list, { source: "testgegevens", testData: true });
    assert.equal(r.found, list.length, p.brand);
    assert.equal(r.rejected, 1, p.brand);
  }
  const counts = await brandCounts(true);
  for (const c of counts) assert.ok(c.qualified >= 1 && c.toVerify >= 1, c.brand + " heeft een gekwalificeerd contact voor stap 2");
  // Het dubbele bedrijf staat bij beide merken in de wachtrij, maar slechts één merk benadert het.
  const dubbel = await query<{ brand: string; verification: string; draft_body: string }>("SELECT brand,verification,draft_body FROM brand_prospect_queue WHERE org_key='schrijnwerk-dubbel' ORDER BY brand");
  assert.deepEqual(dubbel.map(d => d.verification), ["te_controleren", "andere_merk"]);
  assert.equal(dubbel.filter(d => d.draft_body).length, 1);
  // Een tweede ronde voegt niets dubbel toe.
  const again = await runBrandRound("binnendeurenvoordeel", [both, fitting.binnendeurenvoordeel], { source: "testgegevens", testData: true });
  assert.equal(again.toVerify, 0);
  assert.equal((await query<{ n: number }>("SELECT count(*)::int n FROM brand_prospect_queue WHERE brand='binnendeurenvoordeel'"))[0].n, 3);
  // Testrijen blijven gescheiden van echte aantallen.
  assert.ok((await brandCounts(false)).every(c => c.found === 0 && /Nog geen zoekronde/.test(c.explanation)));
});

test("een nulresultaat krijgt een verklaring", async () => {
  const empty = await runBrandRound("steigerdirect", [], { source: "KBO-register", testData: true });
  assert.match(empty.explanation, /Nul kandidaten/);
  const none = await runBrandRound("badkamervoordeel", [rejection("x1"), rejection("x2")], { source: "testgegevens", testData: true });
  assert.match(none.explanation, /Nul gekwalificeerd: meest voorkomende reden/);
});
