// Punt 17 (masterprompt 30 nov): aanbestedingsradar met twee rollen en een dubbele publicatie. De publicaties hieronder
// hebben de vorm van de echte TED-steekproef van 30 nov (openbare overheidsopdrachten); er wordt niets ingediend.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { query, closeDatabase } from "../src/lib/db";
import { ensureSeed } from "../src/lib/seed";
import { fromTed, classify, dedupKey, storeNotices, decideTender, listTenders, verifyAtSource, regionOf } from "../src/lib/tenders";

before(async () => {
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "agency-tenders-")), "postgres");
  delete process.env.DATABASE_URL; delete process.env.VERCEL; delete process.env.OPENAI_API_KEY;
  await ensureSeed();
});
after(closeDatabase);

const ted = (nr: string, title: string, buyer: string, cpv: string[], place: string, deadline?: string) => ({ "publication-number": nr,
  "notice-title": { nld: "België – Bouwwerkzaamheden – " + title }, "buyer-name": { nld: [buyer] }, "classification-cpv": cpv, "place-of-performance": [place, "BEL"],
  "deadline-receipt-tender-date-lot": deadline ? [deadline + "+01:00"] : undefined, "publication-date": "2026-11-17+01:00" });
const vespaA = ted("725529-2026", "AG Vespa zoekt een aannemer voor herbestemming", "AG Vespa", ["45216121", "45443000"], "BE211", "2027-01-08");
const vespaB = ted("730901-2026", "AG Vespa zoekt een aannemer voor herbestemming", "AG Vespa", ["45216121", "45443000"], "BE211", "2027-01-15");
const ugent = ted("830949-2026", "Restauratie interieur Sint-Katharinakerk", "Hoogstraten", ["45454100"], "BE213");
const other = ted("774673-2026", "Vernieuwing van GC De Roosenberg", "Gemeente Oud-Heverlee", ["45210000"], "BE242", "2026-12-10");
const owner = { id: "eigenaar-test", role: "owner" }, viewer = { id: "kijker-test", role: "viewer" };

test("veldmapping, categorie, regio en matchreden", () => {
  const n = fromTed(vespaA);
  assert.equal(n.title, "AG Vespa zoekt een aannemer voor herbestemming");
  assert.equal(n.deadline, "2027-01-08"); assert.equal(regionOf(n.places), "Antwerpen");
  assert.deepEqual(classify(n).categories, ["gevelrenovatie"]); assert.match(classify(n).reason, /CPV 45443000/);
  assert.deepEqual(classify(fromTed(ugent)).categories, ["restauratie"]);
  assert.deepEqual(classify(fromTed(other)).categories, []);
  assert.deepEqual(classify({ title: "Réparation du béton et nettoyage des façades", cpv: [] }).categories, ["gevelreiniging", "betonherstel"]);
  assert.equal(dedupKey(fromTed(vespaA)), dedupKey(fromTed(vespaB)));
});

test("dubbele publicatie wordt één aanbesteding; herhaalde import voegt niets toe", async () => {
  const first = await storeNotices([vespaA, vespaB, ugent, other].map(fromTed), { testData: true });
  assert.deepEqual(first, { publicaties: 4, relevant: 3, nieuw: 2, dubbel: 1, al_bekend: 0, niet_relevant: 1 });
  const again = await storeNotices([vespaA, vespaB, ugent].map(fromTed), { testData: true });
  assert.equal(again.al_bekend, 3); assert.equal(again.nieuw, 0);
  const list = await listTenders({ testData: true });
  assert.equal(list.length, 2);
  const vespa = list.find(t => t.buyer === "AG Vespa")!;
  assert.equal(vespa.publications.length, 2); assert.equal(vespa.deadline, "2027-01-15", "jongste deadline telt");
});

test("twee rollen: kijker leest, eigenaar bewaart, wijst af met reden en wijst toe", async () => {
  const [a, b] = await listTenders({ testData: true });
  await assert.rejects(decideTender(a.id, viewer, { action: "bewaren" }), /Alleen de eigenaar/);
  await assert.rejects(decideTender(a.id, owner, { action: "afwijzen" }), /reden/);
  await assert.rejects(decideTender(a.id, owner, { action: "toewijzen", companyId: "bestaat-niet" }), /Onbekende onderneming/);
  assert.equal((await decideTender(a.id, owner, { action: "toewijzen", companyId: "gevelzorg" })).status, "toegewezen");
  assert.equal((await decideTender(b.id, owner, { action: "afwijzen", reason: "binnenrestauratie, geen gevelwerk" })).status, "afgewezen");
  assert.equal((await listTenders({ testData: true })).length, 1, "afgewezen staat standaard niet in de lijst");
  assert.equal((await listTenders({ testData: true, includeRejected: true })).length, 2);
  assert.equal((await query("SELECT id FROM tender_actions")).length, 2);
});

test("steekproef bij de primaire publicatie", async () => {
  const fake = (async () => new Response(JSON.stringify({ notices: [vespaB] }), { status: 200 })) as typeof fetch;
  assert.deepEqual(await verifyAtSource("730901-2026", fake), { ok: true, reason: "opdrachtgever en titel komen overeen met TED" });
  const changed = (async () => new Response(JSON.stringify({ notices: [{ ...vespaB, "buyer-name": { nld: ["Iemand anders"] } }] }), { status: 200 })) as typeof fetch;
  assert.equal((await verifyAtSource("730901-2026", changed)).ok, false);
});
