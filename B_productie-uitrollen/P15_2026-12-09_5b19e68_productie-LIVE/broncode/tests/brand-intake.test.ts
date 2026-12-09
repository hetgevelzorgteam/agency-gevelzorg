// Punt 12 (masterprompt 30 nov): de vijf oorspronkelijke merken van formuliermail tot dossier, team en antwoordconcept,
// plus een onvolledig formulier, een dubbele inzending, een doorgestuurde kopie, een reactie in hetzelfde gesprek en
// een fout verderop met herstel. Afgeschermde testdatabase met verzonnen testaanvragen; er vertrekt niets.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { query, one, closeDatabase } from "../src/lib/db";
import { ensureCommunications, ingestMail, type Mailbox } from "../src/lib/communications";
import { ensureBrandCompanies, releaseBrands } from "../src/lib/brands";
import { intakeRequest, retryIntake, intakeOverview, parseRequest, replyConcept, INTAKE_BRANDS, type IntakeBox } from "../src/lib/brand-intake";
import type { InboundMail } from "../src/lib/mail-transport";

before(async () => {
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "agency-intake-")), "postgres");
  delete process.env.DATABASE_URL; delete process.env.VERCEL; delete process.env.OPENAI_API_KEY;
  process.env.AGENCY_COMMUNICATION_KEY = Buffer.alloc(32, 7).toString("base64");
  await ensureCommunications(); await ensureBrandCompanies("test-owner"); await releaseBrands("test-owner"); await ensureCommunications();
});
after(closeDatabase);

const MAILBOX: Record<string, string> = { gevelzorg: "mail-info", keukensvoordeel: "mail-keukensvoordeel", badkamervoordeel: "mail-badkamervoordeel", binnendeurenvoordeel: "mail-binnendeurenvoordeel", "ramen-en-deurenvoordeel": "mail-ramen-en-deurenvoordeel" };
const SITE: Record<string, string> = { gevelzorg: "gevelzorg.be", keukensvoordeel: "keukensvoordeel.be", badkamervoordeel: "badkamervoordeel.be", binnendeurenvoordeel: "binnendeurenvoordeel.be", "ramen-en-deurenvoordeel": "ramen-en-deurenvoordeel.be" };
const box = async (brand: string) => (await one<Mailbox & IntakeBox>("SELECT * FROM agency_mailboxes WHERE id=$1", [MAILBOX[brand]]))!;
/** Same shape as the brand sites' form mail (Zorg-merken template/server/_kern.js). */
const formMail = (brand: string, ref: string, fields: Record<string, string>, extra: Partial<InboundMail> = {}): InboundMail => ({
  externalId: "1:" + randomUUID(), sender: "info@" + SITE[brand], replyTo: fields.email, recipients: ["info@" + SITE[brand]],
  subject: "Offerteaanvraag " + INTAKE_BRANDS[brand].name + ": " + (fields.dienst || "Iets anders"),
  body: ["Merk: " + INTAKE_BRANDS[brand].name, "Referentie: " + ref, "", ...Object.entries(fields).map(([k, v]) => k + ": " + v)].join("\n"),
  messageId: "<offerte-" + ref.toLowerCase() + "@" + SITE[brand] + ">", inReplyTo: "", receivedAt: new Date().toISOString(), automatic: false, uid: 1, ...extra });
const tester = (n: string) => ({ naam: "Testklant " + n, email: "testklant-" + n + "@example.test", dienst: "renovatie", vraag: "TESTAANVRAAG stroom B, niet beantwoorden" });
const ingest = async (brand: string) => { const b = await box(brand); return (m: InboundMail) => ingestMail(b, m); };

test("formulierparser: merk, referentie, ontbrekende velden en twijfel", () => {
  const p = parseRequest(formMail("keukensvoordeel", "TESTK00001", tester("k")), "keukensvoordeel");
  assert.equal(p.brand, "keukensvoordeel"); assert.equal(p.reference, "TESTK00001"); assert.deepEqual(p.missing, []);
  assert.match(parseRequest(formMail("keukensvoordeel", "X1", tester("k")), "badkamervoordeel").doubt || "", /postvak van badkamervoordeel/);
  const reply = replyConcept("badkamervoordeel", tester("b"), "R1");
  assert.match(reply.body, /Antwoord gewoon op deze mail/); assert.doesNotMatch(reply.body, /^\s*[-–—•]/m); assert.doesNotMatch(reply.body, /\+32|€/);
});

test("vijf merken: van formuliermail tot dossier met juist team en antwoordconcept", async () => {
  for (const brand of Object.keys(MAILBOX)) {
    const b = await box(brand);
    assert.ok(b, "postvak " + MAILBOX[brand]);
    const r = await intakeRequest(b, formMail(brand, "TEST-" + brand.slice(0, 4).toUpperCase() + "-001", tester(brand)), await ingest(brand), { testData: true });
    assert.equal(r.status, "doorgestuurd", brand + ": " + r.reason);
    const d = (await one<{ department_id: string; reply_body: string; case_id: string }>("SELECT department_id,reply_body,case_id FROM intake_dossiers WHERE key=$1", [r.key]))!;
    const c = (await one<{ department_id: string; company_id: string }>("SELECT department_id,company_id FROM communication_cases WHERE id=$1", [d.case_id]))!;
    assert.equal(c.company_id, brand); assert.equal(c.department_id, b.department_id);
    assert.match(d.reply_body, new RegExp(INTAKE_BRANDS[brand].name.replace("&", "\\&")));
  }
  const all = await intakeOverview(true);
  assert.equal(all.filter(d => d.status === "doorgestuurd").length, 5);
  assert.ok(all.every(d => d.environment.startsWith("lokaal") && d.created_at));
  assert.equal((await query("SELECT id FROM communication_outbox")).length, 0, "er is niets in de verzendrij gezet");
});

test("dubbele inzending en doorgestuurde kopie geven geen tweede dossier; reactie hoort bij hetzelfde gesprek", async () => {
  const b = await box("badkamervoordeel"), run = await ingest("badkamervoordeel");
  const first = formMail("badkamervoordeel", "TEST-DUBBEL-1", tester("d"));
  const a = await intakeRequest(b, first, run, { testData: true });
  const again = await intakeRequest(b, { ...first, externalId: "1:" + randomUUID() }, run, { testData: true });
  const fwd = await intakeRequest(b, { ...first, externalId: "1:" + randomUUID(), subject: "Fwd: " + first.subject, body: "---------- Doorgestuurd bericht ----------\n" + first.body }, run, { testData: true });
  assert.equal(again.duplicate, true); assert.equal(fwd.duplicate, true); assert.equal(again.key, a.key); assert.equal(fwd.key, a.key);
  const reply = await intakeRequest(b, { ...first, externalId: "1:" + randomUUID(), subject: "Re: uw aanvraag", body: "Hier zijn de foto's.", inReplyTo: first.messageId, messageId: "<antwoord-1@example.test>" }, run, { testData: true });
  assert.equal(reply.key, a.key);
  assert.equal((await query("SELECT key FROM intake_dossiers WHERE reference='TEST-DUBBEL-1'")).length, 1);
  assert.deepEqual((await query<{ stage: string }>("SELECT stage FROM intake_stages WHERE dossier=$1 ORDER BY id", [a.key])).map(s => s.stage), ["geaccepteerd", "verwerkt", "doorgestuurd", "dubbel", "dubbel", "reactie"]);
});

test("onvolledig formulier gaat naar nakijken, zonder automatisch antwoordconcept", async () => {
  const r = await intakeRequest(await box("binnendeurenvoordeel"), formMail("binnendeurenvoordeel", "TEST-ONVOLLEDIG", { email: "testklant-o@example.test" }), await ingest("binnendeurenvoordeel"), { testData: true });
  assert.equal(r.status, "nakijken"); assert.match(r.reason, /naam, dienst of vraag ontbreekt/);
  assert.equal((await one<{ reply_body: string }>("SELECT reply_body FROM intake_dossiers WHERE key=$1", [r.key]))!.reply_body, "");
});

test("fout verderop is zichtbaar en herstelbaar zonder dubbel dossier", async () => {
  const b = await box("ramen-en-deurenvoordeel"), mail = formMail("ramen-en-deurenvoordeel", "TEST-FOUT-1", tester("f"));
  const failed = await intakeRequest(b, mail, async () => { throw new Error("database tijdelijk onbereikbaar (gesimuleerd)"); }, { testData: true });
  assert.equal(failed.status, "mislukt"); assert.match(failed.reason, /opnieuw verwerken/);
  const fixed = await retryIntake(failed.key, mail, await ingest("ramen-en-deurenvoordeel"));
  assert.equal(fixed?.status, "doorgestuurd");
  assert.equal((await one<{ attempts: number }>("SELECT attempts FROM intake_dossiers WHERE key=$1", [failed.key]))!.attempts, 2);
  assert.equal(await retryIntake(failed.key, mail, await ingest("ramen-en-deurenvoordeel")), null, "een geslaagd dossier wordt niet opnieuw verwerkt");
});
