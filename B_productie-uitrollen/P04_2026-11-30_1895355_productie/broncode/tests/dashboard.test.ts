import { test } from "node:test";
import assert from "node:assert/strict";
import { lastMonths } from "../src/lib/dashboard";

test("dashboard: zes Belgische maanden, oudste eerst, over de jaargrens", () => {
  assert.deepEqual(lastMonths(6, new Date("2026-11-29T12:00:00Z")), ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"]);
  assert.deepEqual(lastMonths(3, new Date("2027-02-10T12:00:00Z")), ["2026-12", "2027-01", "2027-02"]);
});

test("dashboard: maandgrens volgt Brussel, niet UTC", () => {
  // 30 november 23.30 UTC is in Brussel al 1 december.
  assert.equal(lastMonths(1, new Date("2026-11-30T23:30:00Z"))[0], "2026-12");
});
