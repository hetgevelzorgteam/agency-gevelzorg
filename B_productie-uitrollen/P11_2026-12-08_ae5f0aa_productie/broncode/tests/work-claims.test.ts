// Punt 6 (masterprompt 30 nov): twee claims, een stilgevallen uitvoerder, lege voorraad en overschrijding van de
// teamcapaciteit, in een afgeschermde testdatabase. Geen AI, geen verzending.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { query, closeDatabase } from "../src/lib/db";
import { addWork, claimNext, finishWork, extendLease, managerRound, setTeamCapacity, teamCapacity, boundedCapacity, nextRound, queueMetrics, CAPACITY_CEILING } from "../src/lib/work-claims";

before(async () => {
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "agency-claims-")), "postgres");
  delete process.env.DATABASE_URL; delete process.env.VERCEL; delete process.env.OPENAI_API_KEY;
});
after(closeDatabase);
const t0 = new Date("2026-12-01T09:00:00Z");
const later = (min: number) => new Date(t0.getTime() + min * 60000);

test("capaciteit blijft binnen de plafonds", () => {
  assert.deepEqual(boundedCapacity({ concurrent: 99, roundsPerDay: 0 }), { concurrent: CAPACITY_CEILING.concurrent, roundsPerDay: 2 });
  assert.deepEqual(boundedCapacity(undefined), { concurrent: 2, roundsPerDay: 2 });
});

test("twee gelijktijdige claims op één taak: maar één medewerker krijgt ze", async () => {
  await addWork({ key: "t-een", team: "team-a", queue: "zoeken", title: "Eén taak", testData: true });
  const [a, b] = await Promise.all([claimNext("team-a", "anna", t0), claimNext("team-a", "bram", t0)]);
  const winners = [a, b].filter(c => c.key);
  assert.equal(winners.length, 1);
  assert.match((a.key ? b : a).key === null ? ((a.key ? b : a) as { reason: string }).reason : "", /geen werk/);
});

test("stilgevallen uitvoerder: na de vervaltijd neemt een ander over en kan de oude niet meer afronden", async () => {
  await addWork({ key: "t-stil", team: "team-b", queue: "zoeken", title: "Stilgevallen", testData: true });
  const first = await claimNext("team-b", "carl", t0, 60);
  assert.ok(first.key);
  assert.equal((await claimNext("team-b", "dirk", later(0.5), 60)).key, null, "binnen de lease geen tweede claim");
  assert.equal(await extendLease("t-stil", "carl", first.token, later(2), 60), false, "verlopen lease niet meer verlengen");
  const second = await claimNext("team-b", "dirk", later(2), 60);
  assert.equal(second.key, "t-stil");
  assert.equal((await finishWork("t-stil", "carl", first.token, "laat resultaat", 0, later(3))).ok, false);
  assert.equal((await finishWork("t-stil", "dirk", second.key ? second.token : 0, "klaar", 1500, later(3))).ok, true);
  assert.equal((await finishWork("t-stil", "dirk", second.key ? second.token : 0, "dubbel", 1500, later(4))).ok, false, "geen dubbele afronding");
  const log = await query<{ detail: string }>("SELECT detail FROM team_work_log WHERE key='t-stil' AND kind='claim' ORDER BY id");
  assert.match(log[1].detail, /Overgenomen na verlopen claim van carl/);
});

test("lege voorraad en teamcapaciteit geven een leesbare reden per medewerker", async () => {
  await setTeamCapacity("team-c", { concurrent: 2 }, "manager-test");
  assert.equal((await teamCapacity("team-c")).concurrent, 2);
  for (const k of ["c1", "c2", "c3"]) await addWork({ key: k, team: "team-c", queue: "concepten", title: k, testData: true });
  const round = await managerRound("team-c", [
    { id: "e1", role: "specialist" }, { id: "e2", role: "specialist" }, { id: "e3", role: "specialist" },
    { id: "e4", role: "reserve" }, { id: "e5", role: "specialist", blocked: "Buiten de werkuren; volgende stap om 07.30 uur." },
  ], t0);
  const by = Object.fromEntries(round.placements.map(p => [p.id, p]));
  assert.equal(by.e1.state, "actief"); assert.equal(by.e2.state, "actief");
  assert.equal(by.e3.state, "zonder werk"); assert.match(by.e3.reason, /teamcapaciteit vol \(2 van 2\)/);
  assert.equal(by.e4.state, "reserve"); assert.equal(by.e5.state, "geblokkeerd");
  assert.ok(Date.parse(round.nextRound) > t0.getTime(), "volgende ronde is zichtbaar");
  // Hervatting na onderbreking: e1 rondt af; de volgende ronde geeft de derde taak aan de eerste vrije medewerker,
  // e2 werkt verder aan zijn eigen taak en e3 wacht op capaciteit.
  await finishWork(by.e1.key!, "e1", by.e1.token!, "klaar", 0, later(5));
  const resumed = await managerRound("team-c", [{ id: "e1", role: "specialist" }, { id: "e2", role: "specialist" }, { id: "e3", role: "specialist" }], later(6));
  assert.deepEqual(resumed.placements.map(p => p.state), ["actief", "actief", "zonder werk"]);
  assert.equal(resumed.placements[0].key, "c3"); assert.equal(resumed.placements[1].key, by.e2.key);
  assert.match(resumed.placements[2].reason, /teamcapaciteit vol \(2 van 2\)/);
  // Lege voorraad.
  const empty = await managerRound("team-leeg", [{ id: "x", role: "specialist" }], t0);
  assert.equal(empty.placements[0].reason, "geen werk in de wachtrij");
  const metrics = await queueMetrics("team-c");
  assert.equal(metrics[0].done, 1);
});

test("volgende ronde valt binnen de werkdag van 07.30 tot 19.30", () => {
  const n = nextRound(new Date("2026-12-01T20:00:00Z"), 2);
  assert.equal(n.toISOString(), "2026-12-02T06:30:00.000Z");
  assert.equal(nextRound(new Date("2026-12-01T07:00:00Z"), 2).toISOString(), "2026-12-01T12:30:00.000Z");
});
