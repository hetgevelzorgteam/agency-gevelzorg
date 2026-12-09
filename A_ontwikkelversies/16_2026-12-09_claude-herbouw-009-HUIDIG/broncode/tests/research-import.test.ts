// Punt 5 (masterprompt 30 nov): proefbatch met een nieuwe rij, een dubbel, een conflict en een fout; herhaalde run en
// herstel. Afgeschermde testdatabase als "online"; alle bedrijven zijn verzonnen testgegevens (.test is een gewone
// testlead hier, maar de testdossierregel wordt apart getoetst).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { query, one, closeDatabase } from "../src/lib/db";
import { planImport, planSummary, applyImport, restoreImport, inventory, isTestDossier, type LeadRow } from "../src/lib/research-import";
import { ensureSeed } from "../src/lib/seed";

before(async () => {
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "agency-import-")), "postgres");
  delete process.env.DATABASE_URL; delete process.env.VERCEL; delete process.env.OPENAI_API_KEY;
  await ensureSeed();
  // "Online" before the import: one known lead, partly filled, verified on 20 Nov.
  await query("INSERT INTO leads(id,company_id,name,canonical_domain,website,partner_type,interest_reason,verified_at,updated_at) VALUES('online-1','gevelzorg','Bekend Beheer BV','bekend-beheer.be','https://bekend-beheer.be','Syndici','',  '2026-11-20T10:00:00Z','2026-11-20T10:00:00Z')");
  await query("INSERT INTO leads(id,company_id,name,canonical_domain,website,partner_type,verified_at,updated_at) VALUES('online-2','gevelzorg','Botsing Bouw BV','botsing-bouw.be','https://botsing-bouw.be','Algemene aannemers',NULL,'2026-11-18T10:00:00Z')");
});
after(closeDatabase);

const local: LeadRow[] = [
  { id: "l-new", company_id: "gevelzorg", name: "Nieuw Vastgoed BV", canonical_domain: "nieuw-vastgoed.be", website: "https://nieuw-vastgoed.be", partner_type: "Vastgoedbeheerders", updated_at: "2026-11-27T09:00:00Z" },
  { id: "l-dup", company_id: "gevelzorg", name: "Bekend Beheer BV", canonical_domain: "bekend-beheer.be", website: "https://bekend-beheer.be", partner_type: "Syndici", interest_reason: "beheert 12 gebouwen", updated_at: "2026-11-26T09:00:00Z" },
  { id: "l-conf", company_id: "gevelzorg", name: "Botsing Bouw BV", canonical_domain: "botsing-bouw.be", website: "https://botsing-bouw.be", partner_type: "Renovatieaannemers", updated_at: "2026-11-25T09:00:00Z" },
  { id: "l-err", company_id: "gevelzorg", name: "Zonder Domein BV", canonical_domain: null, updated_at: "2026-11-25T09:00:00Z" },
  { id: "l-test", company_id: "keukensvoordeel", name: "Testklant keuken", canonical_domain: "voorbeeld.test", updated_at: "2026-11-25T09:00:00Z" },
];
const online = async () => query<LeadRow>("SELECT * FROM leads");

test("proefplan: toevoegen, samenvoegen, conflict, fout en testdossier buiten de import", async () => {
  const plan = planImport(local, await online());
  assert.deepEqual(plan.map(p => p.action), ["toevoegen", "samenvoegen", "conflict", "fout", "overslaan"]);
  assert.match(plan[1].reason, /interest_reason/);
  assert.match(plan[2].reason, /partner_type/);
  assert.match(plan[3].reason, /stabiele bron-ID/);
  assert.equal(isTestDossier(local[4]), true);
  assert.deepEqual(planSummary(plan).gevelzorg, { toevoegen: 1, samenvoegen: 1, overslaan: 0, conflict: 1, fout: 1 });
  const inv = inventory(local);
  assert.equal(inv.gevelzorg.zonder_bron_id, 1); assert.equal(inv.keukensvoordeel.test, 1);
});

test("nieuwere bevestigde online waarde blijft staan zonder keuze", () => {
  const plan = planImport([{ ...local[2], updated_at: "2026-11-10T00:00:00Z" }], [{ id: "o", company_id: "gevelzorg", name: "Botsing Bouw BV", canonical_domain: "botsing-bouw.be", website: "https://botsing-bouw.be", partner_type: "Algemene aannemers", verified_at: "2026-11-20T00:00:00Z" }]);
  assert.equal(plan[0].action, "overslaan"); assert.match(plan[0].reason, /online nieuwer en bevestigd/);
});

test("geen import zonder akkoord; conflict zonder keuze wordt afgewezen met reden", async () => {
  await assert.rejects(applyImport(planImport(local, await online()), { approvedBy: "test", approval: "ja" }), /akkoord/);
  const r = await applyImport(planImport(local, await online()), { approvedBy: "test-eigenaar", approval: "akkoord proefbatch", batchSize: 2 });
  assert.deepEqual(r.counts, { toegevoegd: 1, samengevoegd: 1, conflict_gekozen: 0, al_geimporteerd: 0, overgeslagen: 1, afgewezen: 2 });
  assert.deepEqual(r.rejected.map(x => x.reason).sort(), ["conflict zonder keuze: partner_type", "geen eigen domein: geen stabiele bron-ID, niet veilig te koppelen"]);
  assert.equal((await one<{ partner_type: string }>("SELECT partner_type FROM leads WHERE id='online-2'"))!.partner_type, "Algemene aannemers", "online waarde niet overschreven");
});

test("herhaalde batch voegt niets dubbel toe; conflict met keuze; herstel zet alles terug", async () => {
  const count = async () => (await one<{ n: number }>("SELECT count(*)::int n FROM leads"))!.n;
  const beforeRepeat = await count();
  const repeat = await applyImport(planImport(local, await online()), { approvedBy: "test-eigenaar", approval: "akkoord herhaling" });
  assert.equal(await count(), beforeRepeat, "geen dubbele rijen");
  assert.equal(repeat.counts.toegevoegd + repeat.counts.samengevoegd, 0);
  const chosen = await applyImport(planImport(local, await online()), { approvedBy: "test-eigenaar", approval: "akkoord conflictkeuze", choices: [{ sourceId: "gevelzorg/domein:botsing-bouw.be", field: "partner_type", take: "local" }] });
  assert.equal(chosen.counts.conflict_gekozen, 1);
  assert.equal((await one<{ partner_type: string }>("SELECT partner_type FROM leads WHERE id='online-2'"))!.partner_type, "Renovatieaannemers");
  await restoreImport(chosen.importId);
  assert.equal((await one<{ partner_type: string }>("SELECT partner_type FROM leads WHERE id='online-2'"))!.partner_type, "Algemene aannemers", "herstel zet de online waarde terug");
  const first = (await query<{ id: string }>("SELECT id FROM research_imports WHERE approval='akkoord proefbatch'"))[0].id;
  const undone = await restoreImport(first);
  assert.deepEqual(undone, { removed: 1, reset: 1 });
  assert.equal(await count(), 2, "terug naar de twee online rijen van vóór de import");
  assert.equal((await one<{ interest_reason: string }>("SELECT interest_reason FROM leads WHERE id='online-1'"))!.interest_reason, "");
});
