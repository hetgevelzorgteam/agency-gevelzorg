import { test } from "node:test";
import assert from "node:assert/strict";
import { rhythmPhase, eveningInstruction, MORNING_MINUTE, EVENING_MINUTE, ON_HOLD_COMPANIES } from "../src/lib/day-rhythm";
import { freeInSharedPool, SHARED_POOL_DAYS, FREE_IN_SHARED_POOL_SQL } from "../src/lib/prospect-pool";
import { TARGET_SEGMENTS, segmentOfDay, segmentInstruction, weekDealInstruction, isoWeek, WEEKDEAL_MAX_DISCOUNT } from "../src/lib/target-segments";
import { DGWORKS_ROSTER } from "../src/lib/dgworks-company";
import { SEARCH_PROFILES, qualify } from "../src/lib/brand-prospecting";

test("dagritme: 07.30 ochtendoproep, 18.00 avondplan", () => {
  assert.equal(MORNING_MINUTE, 7 * 60 + 30);
  assert.equal(EVENING_MINUTE, 18 * 60);
  assert.equal(rhythmPhase(6 * 60), "nacht");
  assert.equal(rhythmPhase(MORNING_MINUTE), "ochtend");
  assert.equal(rhythmPhase(12 * 60), "dag");
  assert.equal(rhythmPhase(EVENING_MINUTE), "avond");
  assert.match(eveningInstruction("2026-12-10"), /AVONDPLAN.*2026-12-10.*zoek dan zelf nieuw werk/s);
  assert.deepEqual(ON_HOLD_COMPANIES, ["pleisterwerken"]);
});

test("gedeelde lijsten: niet tegelijk hetzelfde bedrijf benaderen", () => {
  const now = new Date("2026-12-09T09:00:00Z"), day = 86_400_000;
  assert.equal(freeInSharedPool([], now), true);
  assert.equal(freeInSharedPool([{ status: "researched", lastIntroAt: null }], now), true, "alleen in een andere lijst: vrij");
  assert.equal(freeInSharedPool([{ status: "contacted", lastIntroAt: new Date(now.getTime() - 5 * day) }], now), false, "ander merk mailde vorige week");
  assert.equal(freeInSharedPool([{ status: "contacted", lastIntroAt: new Date(now.getTime() - (SHARED_POOL_DAYS + 1) * day) }], now), true, "rustperiode voorbij zonder gesprek");
  assert.equal(freeInSharedPool([{ status: "interested", lastIntroAt: new Date(now.getTime() - 200 * day) }], now), false, "in gesprek met een ander merk");
  assert.match(FREE_IN_SHARED_POOL_SQL, /other\.company_id<>l\.company_id/);
  assert.match(FREE_IN_SHARED_POOL_SQL, new RegExp("interval '" + SHARED_POOL_DAYS + " days'"));
});

test("doelgroeplijsten: GevelZorg heeft alle soorten prospecten en elke lijst komt aan de beurt", () => {
  const keys = TARGET_SEGMENTS.gevelzorg.map(s => s.key);
  for (const k of ["aannemers", "totaalrenovatie", "renovatiepartners", "syndici", "vastgoedbeheer", "architecten", "projectontwikkelaars"]) assert.ok(keys.includes(k), k);
  assert.ok(!TARGET_SEGMENTS.steigerdirect.some(s => s.key === "architecten"), "architecten zijn voor SteigerDirect niet interessant");
  const seen = new Set<string>();
  for (let i = 0; i < TARGET_SEGMENTS.gevelzorg.length; i++) seen.add(segmentOfDay("gevelzorg", new Date(Date.UTC(2026, 11, 9 + i)).toISOString().slice(0, 10))!.key);
  assert.equal(seen.size, TARGET_SEGMENTS.gevelzorg.length);
  assert.equal(segmentOfDay("punchsite", "2026-12-09"), null);
  assert.equal(segmentInstruction("punchsite", "2026-12-09"), "");
  assert.match(segmentInstruction("gevelzorg", "2026-12-09"), /Doelgroeplijst van vandaag: .*partner_type/);
});

test("GevelZorg-zoekprofiel kwalificeert architecten in de regio", () => {
  const p = SEARCH_PROFILES.find(x => x.brand === "gevelzorg")!;
  const r = qualify(p, { orgKey: "kbo:1", name: "Studio Plan BV", domain: "studioplan.be", legalForm: "BV", region: "Oost-Vlaanderen", country: "BE", nace: ["71111"], categories: [], description: "", source: "test", sourceRef: "1" });
  assert.equal(r.decision, "qualified", r.reasons.join("; "));
});

test("SteigerDirect weekdeal: één per week, hoogstens 10% korting, drie kanalen", () => {
  assert.equal(WEEKDEAL_MAX_DISCOUNT, 0.10);
  assert.equal(isoWeek("2026-12-09"), isoWeek("2026-12-13"));
  assert.notEqual(isoWeek("2026-12-13"), isoWeek("2026-12-14"));
  assert.equal(isoWeek("2026-01-01"), "2026-W01");
  const text = weekDealInstruction("steigerdirect", "2026-12-09");
  assert.match(text, /10%/); assert.match(text, /Facebook en Instagram/); assert.match(text, /website/); assert.match(text, /closer/);
  assert.equal(weekDealInstruction("gevelzorg", "2026-12-09"), "");
});

test("DGworks: manager met eigen team, geen bod of account zonder eigenaar", () => {
  assert.equal(DGWORKS_ROSTER.filter(e => e.role === "manager").length, 1);
  assert.ok(DGWORKS_ROSTER.every(e => e.role === "manager" ? e.manager === "director" : e.manager === "dgworks-manager"));
  for (const e of DGWORKS_ROSTER) assert.match(e.instructions, /geen account aanmaken, geen bod plaatsen/);
});
