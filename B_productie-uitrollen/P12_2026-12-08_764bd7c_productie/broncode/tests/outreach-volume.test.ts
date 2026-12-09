// Owner 8 Dec 2026: no fixed daily cap and no owner approvals; the volume grows by itself and only the domain's
// reputation brakes it. Fixture data only (.test domains); nothing is sent.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { query, closeDatabase } from "../src/lib/db";
import { rampLevel, volumeFor, learningBrief, deliveryOf, recordBounces, autonomousDailyLimit, outreachLearning, SAFE_LEVEL } from "../src/lib/outreach-volume";

before(async () => {
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "agency-volume-")), "postgres");
  delete process.env.DATABASE_URL; delete process.env.VERCEL; delete process.env.OPENAI_API_KEY;
  const { snapshot } = await import("../src/lib/store");
  await snapshot({ id: "u", name: "t", email: "t@example.test", role: "owner" });
  const { ensureCommunications } = await import("../src/lib/communications");
  await ensureCommunications();
});
after(closeDatabase);

test("opbouw per week: 10 tot 100, PunchSite 25/50/100", () => {
  assert.equal(rampLevel("gevelzorg", "2026-12-08", "2026-12-08"), 10);
  assert.equal(rampLevel("gevelzorg", "2026-12-08", "2026-12-15"), 20);
  assert.equal(rampLevel("gevelzorg", "2026-12-08", "2027-03-01"), 100, "nooit boven 100");
  assert.equal(rampLevel("gevelzorg", "2026-12-08", "2026-12-15", true), 10, "vorige week");
  assert.equal(rampLevel("punchsite", "2026-12-08", "2026-12-22"), 100);
});

test("alleen klachten en bounces remmen, en nooit voor er genoeg gemeten is", () => {
  assert.deepEqual(volumeFor({ sent: 0, bounced: 0, complaints: 0, replies: 0 }, 35, 20).limit, 35);
  assert.equal(volumeFor({ sent: 5, bounced: 3, complaints: 0, replies: 0 }, 35, 20).limit, 35, "te weinig verstuurd om te remmen");
  assert.equal(volumeFor({ sent: 100, bounced: 3, complaints: 0, replies: 2 }, 35, 20).limit, 20, "3% bounce: vasthouden");
  assert.equal(volumeFor({ sent: 100, bounced: 6, complaints: 0, replies: 2 }, 35, 20).limit, SAFE_LEVEL);
  assert.equal(volumeFor({ sent: 3, bounced: 0, complaints: 1, replies: 0 }, 35, 20).step, "veilige stand");
});

test("bijleren: beste doelgroepen eerst, doelgroepen zonder antwoord apart, te kleine metingen niet", () => {
  assert.equal(learningBrief([{ segment: "syndic", contacted: 4, replied: 4 }]), "");
  const brief = learningBrief([
    { segment: "syndic", contacted: 20, replied: 4 }, { segment: "aannemer", contacted: 10, replied: 1 },
    { segment: "investeerder", contacted: 12, replied: 0 }]);
  assert.match(brief, /^Antwoorden het meest: syndic \(4\/20/);
  assert.ok(brief.indexOf("syndic") < brief.indexOf("aannemer"));
  assert.match(brief, /Nog geen enkel antwoord van: investeerder/);
});

test("harde bounce gaat op de afmeldlijst en telt mee in de meting; limiet wordt bewaard", async () => {
  const now = new Date();
  await query("INSERT INTO communication_cases(id,company_id,department_id,channel,external_id,sender,subject,body,received_at,classification) VALUES($1,'gevelzorg','b2b','email',$2,'MAILER-DAEMON@mail.test','Delivery Status Notification (Failure)',$3,$4,'automatic')",
    [randomUUID(), randomUUID(), "Final-Recipient: rfc822; info@weg.test\nStatus: 5.1.1 user unknown", now.toISOString()]);
  assert.equal(await recordBounces("gevelzorg"), 1);
  assert.equal(await recordBounces("gevelzorg"), 0, "geen dubbel");
  assert.equal((await query("SELECT address FROM suppression WHERE company_id='gevelzorg' AND address='info@weg.test'")).length, 1);
  assert.equal((await deliveryOf("gevelzorg")).bounced, 1);
  const v = await autonomousDailyLimit("gevelzorg", "2026-12-08", new Date("2026-12-16T10:00:00Z"));
  assert.equal(v.limit, 20, "1 bounce op 0 verstuurd remt niet");
  assert.equal((await query("SELECT value FROM settings WHERE key='outreach_volume:gevelzorg'")).length, 1);
  assert.equal(await outreachLearning("gevelzorg"), "", "nog niets verstuurd: niets geleerd, en de query werkt");
});
