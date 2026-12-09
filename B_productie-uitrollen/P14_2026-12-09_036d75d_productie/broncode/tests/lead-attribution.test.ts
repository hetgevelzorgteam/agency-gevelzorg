// Punt 9 (masterprompt 30 nov): terugladen, dubbel formulier, geweigerde meetcookies en een betaalde testorder.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { closeDatabase } from "../src/lib/db";
import { classifyOrigin, newReference, recordOrigin, claimConversion, setPaymentStatus, originOverview } from "../src/lib/lead-attribution";

before(async () => {
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "agency-origin-")), "postgres");
  delete process.env.DATABASE_URL; delete process.env.VERCEL; delete process.env.OPENAI_API_KEY;
});
after(closeDatabase);

test("herkomstregels, onbekend blijft onbekend", () => {
  assert.deepEqual(classifyOrigin({ landingUrl: "https://gevelzorg.be/?utm_source=Google&utm_medium=cpc&utm_campaign=Zoeken Particulier", consent: true }).campaign, "zoeken particulier");
  const ads = classifyOrigin({ landingUrl: "https://gevelzorg.be/?gclid=abc", consent: false });
  assert.deepEqual([ads.source, ads.medium, ads.clickIdType], ["google", "cpc", null]);
  assert.equal(classifyOrigin({ landingUrl: "https://gevelzorg.be/?gclid=abc", consent: true }).clickIdType, "gclid");
  assert.equal(classifyOrigin({ landingUrl: "https://gevelzorg.be/", referrer: "https://www.google.be/", consent: false }).medium, "organic");
  assert.equal(classifyOrigin({ landingUrl: "https://gevelzorg.be/", referrer: "https://l.facebook.com/x", consent: false }).source, "facebook");
  assert.equal(classifyOrigin({ landingUrl: "https://gevelzorg.be/", referrer: "https://gevelzorg.be/contact", consent: false }).source, "onbekend");
  assert.equal(classifyOrigin({ landingUrl: "kapot", consent: false }).source, "onbekend");
  assert.match(newReference("PS"), /^PS-[0-9A-F]{12}$/);
});

test("terugladen en dubbel formulier geven één aanvraag en één conversie; zonder toestemming werkt het ook", async () => {
  const ref = newReference("AV");
  const origin = { landingUrl: "https://keukensvoordeel.be/?gclid=xyz", consent: false };
  const a = await recordOrigin({ reference: ref, companyId: "keukensvoordeel", kind: "aanvraag", origin, testData: true });
  const b = await recordOrigin({ reference: ref, companyId: "keukensvoordeel", kind: "aanvraag", origin, testData: true });
  assert.deepEqual([a.duplicate, b.duplicate], [false, true]);
  const [c1, c2] = await Promise.all([claimConversion(ref), claimConversion(ref)]);
  const sent = [c1, c2].filter(Boolean);
  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.event, "generate_lead");
  assert.equal(sent[0]!.consent, false);
  assert.equal(JSON.stringify(sent[0]).match(/@|\+32|naam/i), null);
});

test("PunchSite-bestelling telt pas na bevestigde betaling", async () => {
  const ref = newReference("PS");
  await recordOrigin({ reference: ref, companyId: "punchsite", kind: "bestelling", origin: { landingUrl: "https://punchsite.be/bestel?utm_source=facebook&utm_medium=social&utm_campaign=proef", consent: true }, testData: true });
  assert.equal(await claimConversion(ref), null);
  await setPaymentStatus(ref, "open");
  assert.equal(await claimConversion(ref), null);
  await setPaymentStatus(ref, "paid");
  const c = await claimConversion(ref);
  assert.deepEqual([c?.event, c?.transaction_id, c?.source], ["purchase", ref, "facebook"]);
  assert.equal(await claimConversion(ref), null);
  const overview = await originOverview(true);
  assert.equal(overview.find(r => r.company_id === "punchsite")?.paid, "1");
  assert.equal((await originOverview(false)).length, 0);
});
