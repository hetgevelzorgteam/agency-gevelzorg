// Punt 8 (masterprompt 30 nov): concept, revisie, goedkeuring, preview per kanaal en een time-out na verzending.
// Nep-platform, geen echte publicatie.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { closeDatabase } from "../src/lib/db";
import { createDraft, reviseDraft, submitForReview, approveDraft, publishDraft, preview, trackingLink, recordManualPublication, type Publisher } from "../src/lib/social-drafts";

before(async () => {
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "agency-social-")), "postgres");
  delete process.env.DATABASE_URL; delete process.env.VERCEL; delete process.env.OPENAI_API_KEY;
});
after(closeDatabase);
const release = { authorized: true, actor: "eigenaar-test" };

test("meetlink en preview per kanaal", () => {
  assert.equal(trackingLink("https://punchsite.be/?a=1", "instagram", "Proef December"), "https://punchsite.be/?a=1&utm_source=instagram&utm_medium=social&utm_campaign=proef-december");
  const ig = preview({ channel: "instagram", text: "Nieuwe site", image_url: null, link_url: "https://punchsite.be/", campaign: "x" });
  assert.equal(ig.ok, false); assert.match(ig.problems.join(), /beeld/); assert.match(ig.notes.join(), /bio/);
  const fb = preview({ channel: "facebook", text: "Nieuwe site", image_url: null, link_url: "https://punchsite.be/", campaign: "x" });
  assert.equal(fb.ok, true); assert.match(fb.body, /utm_source=facebook/);
  assert.equal(preview({ channel: "facebook", text: "- punt", image_url: null, link_url: null, campaign: "x" }).ok, false);
});

test("goedkeuring geldt alleen voor de geziene revisie", async () => {
  const d = await createDraft({ companyId: "punchsite", channel: "instagram", text: "Proefbericht", imageUrl: "https://punchsite.be/proef.jpg", campaign: "proef", actor: "noor", testData: true });
  await submitForReview(d.id, "noor");
  const r2 = await reviseDraft(d.id, { text: "Proefbericht, versie 2" }, "noor");
  assert.equal(r2.revision, 2);
  await submitForReview(d.id, "noor");
  await assert.rejects(approveDraft(d.id, 1, "eigenaar-test"), /huidige revisie/);
  const ok = await approveDraft(d.id, 2, "eigenaar-test");
  assert.equal(ok.status, "goedgekeurd");
  await assert.rejects(publishDraft(d.id, { publish: async () => ({ ref: "x" }), lookup: async () => null }, { authorized: false, actor: "x" }), /niet vrijgegeven/);
});

test("time-out na verzending: eerst platformstatus, geen dubbel bericht", async () => {
  const platform = new Map<string, string>(); let sent = 0;
  const flaky: Publisher = {
    async publish(p) { sent++; platform.set(p.idempotencyKey, "fb-post-1"); throw new Error("time-out"); }, // accepted, answer lost
    async lookup(key) { return platform.get(key) ?? null; },
  };
  const d = await createDraft({ companyId: "punchsite", channel: "facebook", text: "Proef", linkUrl: "https://punchsite.be/", campaign: "proef", actor: "noor", testData: true });
  await submitForReview(d.id, "noor"); await approveDraft(d.id, 1, "eigenaar-test");
  await assert.rejects(publishDraft(d.id, flaky, release), /onzeker/);
  const retry = await publishDraft(d.id, flaky, release);
  assert.deepEqual([retry.ref, retry.alreadyPublished, sent], ["fb-post-1", true, 1]);
  const again = await publishDraft(d.id, flaky, release);
  assert.equal(again.alreadyPublished, true); assert.equal(sent, 1);
  await assert.rejects(reviseDraft(d.id, { text: "nieuw" }, "noor"), /niet meer wijzigen/);
});

test("handmatige plaatsing zonder Meta-koppeling", async () => {
  const d = await createDraft({ companyId: "punchsite", channel: "facebook", text: "Handmatig", campaign: "proef", actor: "noor", testData: true });
  await assert.rejects(recordManualPublication(d.id, "123", "eigenaar-test"), /goedgekeurd/);
  await submitForReview(d.id, "noor"); await approveDraft(d.id, 1, "eigenaar-test");
  const done = await recordManualPublication(d.id, "https://facebook.com/punchsite/posts/123", "eigenaar-test");
  assert.equal(done.status, "gepubliceerd");
});
