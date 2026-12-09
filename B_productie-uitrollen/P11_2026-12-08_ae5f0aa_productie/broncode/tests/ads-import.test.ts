// Punt 7 (masterprompt 30 nov): Google Ads-export inlezen in een afgeschermde testdatabase. Fictieve cijfers.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { closeDatabase } from "../src/lib/db";
import { parseAmount, parseAdsExport, importAdsExport, adsPeriodTotals, adsSyncLabel, recordAdsReadError, adsAccountStatus } from "../src/lib/ads-import";

before(async () => {
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "agency-ads-")), "postgres");
  delete process.env.DATABASE_URL; delete process.env.VERCEL; delete process.env.OPENAI_API_KEY;
});
after(closeDatabase);

const ACCOUNT = "111-222-3333";
// Zoals Google Ads in het Nederlands downloadt: titel, periode, kopregel, rijen, totaal.
const EXPORT = [
  "Campagnerapport",
  "1 december 2026 - 3 december 2026",
  "Dag;Campagne;Campagne-ID;Campagnestatus;Valutacode;Kosten;Klikken;Vert.;Conversies",
  "2026-12-01;Proef Zoeken;900001;Ingeschakeld;EUR;10,50;5;100;0,00",
  "2026-12-02;Proef Zoeken;900001;Ingeschakeld;EUR;1.004,25;7;140;1,00",
  "2026-12-03;Proef B2B;900002;Ingeschakeld;EUR;0,00;0;2;0,00",
  "Totaal: account;;;;;1.014,75;12;242;1,00",
].join("\n");

test("bedragen in Belgische en Engelse notatie", () => {
  assert.equal(parseAmount("1.004,25"), 1004.25);
  assert.equal(parseAmount("1,004.25"), 1004.25);
  assert.equal(parseAmount("19.3"), 19.3);
  assert.equal(parseAmount("--"), 0);
});

test("export zonder campagne-ID wordt geweigerd met de exacte herstelstap", () => {
  assert.throws(() => parseAdsExport("Campagne;Kosten\nX;1,00"), /Campagne-ID/);
});

test("import, dubbel bestand, periodevergelijking", async () => {
  const input = { accountId: ACCOUNT, expectedAccountId: "1112223333", exportAccountId: ACCOUNT, text: EXPORT, periodStart: "2026-12-01", periodEnd: "2026-12-03", actor: "test", testData: true };
  const first = await importAdsExport(input);
  assert.equal(first.rows, 3);
  const again = await importAdsExport(input);
  assert.equal(again.duplicate, true);
  const totals = await adsPeriodTotals(ACCOUNT, "2026-12-01", "2026-12-03");
  assert.deepEqual(totals.map(t => [t.campaign_id, t.cost, t.clicks, Number(t.conversions)]), [["900001", "1014.75", "12", 1], ["900002", "0.00", "0", 0]]);
  assert.equal(totals[0].currency, "EUR");
});

test("export van een ander account wordt geweigerd", async () => {
  await assert.rejects(importAdsExport({ accountId: ACCOUNT, expectedAccountId: ACCOUNT, exportAccountId: "999-999-9999", text: EXPORT, periodStart: "2026-12-01", periodEnd: "2026-12-03", actor: "test" }), /verwachte Google Ads-account/);
});

test("ingetrokken recht en verouderde synchronisatie worden benoemd", async () => {
  const now = new Date("2026-12-10T12:00:00Z");
  assert.equal(adsSyncLabel({ lastSuccessAt: null, lastError: null, lastErrorAt: null, now }), "koppeling nodig");
  assert.equal(adsSyncLabel({ lastSuccessAt: new Date("2026-12-05T00:00:00Z"), lastError: null, lastErrorAt: null, now }), "verouderd");
  assert.equal(adsAccountStatus.length >= 1, true);
  await recordAdsReadError(ACCOUNT, "403 USER_PERMISSION_DENIED");
  assert.equal(await adsAccountStatus(ACCOUNT, now), "toegang ingetrokken");
});
