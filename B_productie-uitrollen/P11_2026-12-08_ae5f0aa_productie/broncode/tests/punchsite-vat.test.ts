// PunchSite VAT rule: BE/NL, B2B/B2C, VIES, rounding, refund and credit note. A fake VIES; nothing leaves the machine.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseVatNumber, checkVies, vatTreatment, vatAmounts, creditAmounts, mollieValue, REVERSE_CHARGE_MENTION, type ViesCheck } from "../src/lib/punchsite-vat";

const vies = (answer: unknown, status = 200, seen: unknown[] = []) => (async (_url: string, init: RequestInit) => {
  seen.push(JSON.parse(String(init.body)));
  return new Response(JSON.stringify(answer), { status });
}) as unknown as typeof fetch;
const fixedNow = () => new Date("2026-11-30T10:00:00Z");

test("VAT numbers are normalised per country and impossible formats are refused", () => {
  assert.deepEqual(parseVatNumber("BE 0799.832.009", "BE"), { country: "BE", number: "0799832009" });
  assert.deepEqual(parseVatNumber("799832009", "BE"), { country: "BE", number: "0799832009" }, "old nine-digit number gets its leading zero");
  assert.equal(parseVatNumber("BE0799832008", "BE"), null, "modulo 97 fails");
  assert.deepEqual(parseVatNumber("nl 123456789 b01", "NL"), { country: "NL", number: "123456789B01" });
  assert.equal(parseVatNumber("NL123456789", "NL"), null);
  assert.equal(parseVatNumber("NL123456789B01", "BE"), null, "a Dutch number with a Belgian address goes to the owner");
});

test("VIES: valid with consultation reference, invalid, missing and unreachable are recorded with time", async () => {
  const seen: unknown[] = [];
  const ok = await checkVies("NL123456789B01", "NL", vies({ valid: true, requestDate: "2026-11-30T10:00:01Z", requestIdentifier: "WAPIAAAAZ1", name: "Voorbeeld BV" }, 200, seen), fixedNow);
  assert.deepEqual(ok, { status: "geldig", country: "NL", number: "123456789B01", checkedAt: "2026-11-30T10:00:01Z", reference: "WAPIAAAAZ1", name: "Voorbeeld BV" });
  assert.deepEqual(seen[0], { countryCode: "NL", vatNumber: "123456789B01", requesterMemberStateCode: "BE", requesterNumber: "0799832009" }, "our own number as requester, for the reference");
  assert.equal((await checkVies("NL123456789B01", "NL", vies({ valid: false, requestIdentifier: "X" }), fixedNow)).status, "ongeldig");
  assert.equal((await checkVies("", "NL", vies({}), fixedNow)).status, "ontbrekend");
  assert.equal((await checkVies("NL12", "NL", vies({}), fixedNow)).status, "ongeldig", "impossible format never reaches VIES");
  assert.equal((await checkVies("NL123456789B01", "NL", vies({ actionSucceed: false, errorWrappers: [{ error: "MS_UNAVAILABLE" }] }), fixedNow)).status, "onbereikbaar");
  assert.equal((await checkVies("NL123456789B01", "NL", vies({}, 503), fixedNow)).status, "onbereikbaar");
  const down = (async () => { throw new Error("offline"); }) as unknown as typeof fetch;
  const unreachable = await checkVies("NL123456789B01", "NL", down, fixedNow);
  assert.equal(unreachable.status, "onbereikbaar"); assert.equal(unreachable.checkedAt, "2026-11-30T10:00:00.000Z");
});

const check = (status: ViesCheck["status"]): ViesCheck => ({ status, country: "NL", number: "123456789B01", checkedAt: "2026-11-30T10:00:00Z", reference: status === "geldig" ? "REF1" : null });
const basic = [{ quantity: 1, unitCents: 17500 }, { quantity: 3, unitCents: 1900 }]; // EUR 232 excl.

test("BE B2B and B2C: 21%, the same final amount for checkout, Mollie and invoice", () => {
  for (const customerType of ["business", "consumer"] as const) {
    const t = vatTreatment({ customerType, country: "BE" });
    const a = vatAmounts(basic, t);
    assert.deepEqual([a.exclCents, a.vatCents, a.totalCents, a.reverseCharge, a.mention], [23200, 4872, 28072, false, null]);
    assert.equal(mollieValue(a.totalCents), "280.72");
  }
});

test("NL B2B with a valid VIES number: reverse charge with mention; otherwise 21%", () => {
  const reverse = vatAmounts(basic, vatTreatment({ customerType: "business", country: "NL", vies: check("geldig") }));
  assert.deepEqual([reverse.exclCents, reverse.vatCents, reverse.totalCents, reverse.reverseCharge, reverse.mention], [23200, 0, 23200, true, REVERSE_CHARGE_MENTION]);
  for (const status of ["ongeldig", "ontbrekend"] as const) {
    const t = vatTreatment({ customerType: "business", country: "NL", vies: check(status) });
    assert.equal(t.kind === "standard" && t.rate, 21, status);
    assert.equal(t.kind === "standard" && t.recheck, false);
  }
  const unreachable = vatTreatment({ customerType: "business", country: "NL", vies: check("onbereikbaar") });
  assert.equal(unreachable.kind === "standard" && unreachable.recheck, true, "VIES down: 21% now, recheck later");
  assert.equal(vatAmounts(basic, vatTreatment({ customerType: "consumer", country: "NL" })).totalCents, 28072, "NL consumer: Belgian 21%");
  const elsewhere = vatTreatment({ customerType: "business", country: "DE" });
  assert.equal(elsewhere.kind, "handmatig");
  assert.throws(() => vatAmounts(basic, elsewhere), /VAT_MANUAL/);
});

test("rounding: half a cent rounds up, on the total excl. (as the website does)", () => {
  // 0.21 * 1050 = 220.5 -> 221; per line it would be 2 x round(110.25) = 220.
  const a = vatAmounts([{ quantity: 2, unitCents: 525 }], vatTreatment({ customerType: "consumer", country: "BE" }));
  assert.deepEqual([a.exclCents, a.vatCents, a.totalCents], [1050, 221, 1271]);
  // Every real PunchSite price combination: the invoice formula equals the website formula.
  for (const excl of [17500, 21900, 29900, 17500 + 4900 + 1900 * 3, 29900 + 17900 + 3900]) assert.equal(vatAmounts([{ quantity: 1, unitCents: excl }], vatTreatment({ customerType: "business", country: "BE" })).vatCents, Math.round(excl * 21 / 100));
  assert.throws(() => vatAmounts([{ quantity: 1, unitCents: 10.5 }], vatTreatment({ customerType: "business", country: "BE" })), /VAT_LINE/);
});

test("refund and credit note: full refund returns the invoice exactly, partial splits at the invoice rate", () => {
  const invoice = { exclCents: 23200, vatCents: 4872, totalCents: 28072, rate: 21 };
  assert.deepEqual(creditAmounts(invoice, 28072), { exclCents: 23200, vatCents: 4872, totalCents: 28072, rate: 21, reverseCharge: false, mention: null });
  const part = creditAmounts(invoice, 5000); // EUR 50 back incl. VAT
  assert.deepEqual([part.exclCents, part.vatCents, part.totalCents], [4132, 868, 5000]);
  const reverse = creditAmounts({ exclCents: 23200, vatCents: 0, totalCents: 23200, rate: 0 }, 1900);
  assert.deepEqual([reverse.exclCents, reverse.vatCents, reverse.reverseCharge], [1900, 0, true]);
  assert.throws(() => creditAmounts(invoice, 0), /CREDIT_AMOUNT/);
  assert.throws(() => creditAmounts(invoice, 28073), /CREDIT_AMOUNT/);
});
