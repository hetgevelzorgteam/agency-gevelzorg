// Punt 10 (masterprompt 30 nov): hetzelfde bericht twee keer, een gesprek zonder klantkoppeling, een onbekend nummer
// en de poort voor uitgaand verkeer. Fictieve testnummers, niets verzonden.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { closeDatabase } from "../src/lib/db";
import { receiveIntoQueue, teamQueue, mayReply, numberRoutes, senderLabel } from "../src/lib/whatsapp-inbox";

before(async () => {
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "agency-wa-")), "postgres");
  delete process.env.DATABASE_URL; delete process.env.VERCEL; delete process.env.OPENAI_API_KEY;
});
after(closeDatabase);
const routes = { "100000000000001": { companyId: "gevelzorg", team: "b2b", label: "GevelZorg" }, "100000000000002": { companyId: "punchsite", team: "ventures-online", label: "PunchSite" } };
const now = new Date("2026-12-01T10:00:00Z"), ts = Math.floor(now.getTime() / 1000);

test("routes uit de omgeving; kapotte JSON geeft geen merk", () => {
  assert.deepEqual(numberRoutes({ WHATSAPP_NUMBER_ROUTES: "{kapot" } as unknown as NodeJS.ProcessEnv), {});
  assert.match(senderLabel("+32400000001"), /^wa-[0-9a-f]{8}$/);
});

test("zelfde bericht twee keer: één keer in de wachtrij, bij het juiste team", async () => {
  const m = { messageId: "wamid.TEST1", phoneNumberId: "100000000000002", from: "32400000001", text: "Hallo, ik wil een site", timestamp: ts };
  const a = await receiveIntoQueue(m, { routes, now, testData: true });
  const b = await receiveIntoQueue(m, { routes, now, testData: true });
  assert.deepEqual([a.duplicate, b.duplicate], [false, true]);
  const q = await teamQueue("punchsite", "ventures-online");
  assert.equal(q.length, 1); assert.equal(q[0].deliveries, 2); assert.equal(q[0].status, "nieuw_contact");
  assert.equal((await teamQueue("gevelzorg", "b2b")).length, 0);
});

test("tweede bericht van dezelfde afzender komt bij het bestaande dossier", async () => {
  const finder = async (_c: string, sender: string) => sender === "+32400000002" ? "case:dossier-7" : null;
  const r = await receiveIntoQueue({ messageId: "wamid.TEST2", phoneNumberId: "100000000000001", from: "+32 400 00 00 02", text: "Nog een vraag", timestamp: ts }, { routes, findDossier: finder, now, testData: true });
  assert.deepEqual([r.dossier, r.status, r.team], ["case:dossier-7", "concept_klaar", "b2b"]);
});

test("onbekend ontvangend nummer wordt geweigerd", async () => {
  await assert.rejects(receiveIntoQueue({ messageId: "wamid.TEST3", phoneNumberId: "999", from: "32400000003", text: "x", timestamp: ts }, { routes, now }), /niet aan een merk/);
});

test("uitgaand pas na vrijgave en binnen het 24-uursvenster", () => {
  const last = new Date("2026-12-01T09:00:00Z");
  assert.equal(mayReply({ lastInboundAt: last, now, released: false, template: false }).ok, false);
  assert.equal(mayReply({ lastInboundAt: last, now, released: true, template: false }).ok, true);
  const late = new Date("2026-12-02T10:00:01Z");
  assert.equal(mayReply({ lastInboundAt: last, now: late, released: true, template: false }).ok, false);
  assert.equal(mayReply({ lastInboundAt: last, now: late, released: true, template: true }).ok, true);
});
