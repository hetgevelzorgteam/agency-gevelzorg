// PunchSite order chain by order number: Mollie readiness without the key, start from Mollie's status without a mail,
// paid / canceled / failed / expired / test, doubled and parallel notices, stuck order and recovery, VAT reverse charge
// and credit notes. Fake Mollie and fake VIES, temporary database; nothing is called or sent.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { closeDatabase, one, query } from "../src/lib/db";
import { ensureCommunications } from "../src/lib/communications";
import { ensureVenturesCompany } from "../src/lib/ventures-company";
import { applyCompanySplit } from "../src/lib/split-companies";
import { sealCommunicationSecret } from "../src/lib/communication-security";
import { mollieReadiness, handleMollieNotice, orderChain, stuckOrders, recoverOrder, pollMolliePayments } from "../src/lib/order-chain";
import { createCreditNote } from "../src/lib/invoices";
import { invoiceUbl, invoicePdf, type Invoice } from "../src/lib/invoice-files";
import { REVERSE_CHARGE_MENTION } from "../src/lib/punchsite-vat";

const realFetch = globalThis.fetch;
before(async () => {
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "agency-order-chain-")), "postgres");
  delete process.env.DATABASE_URL; delete process.env.VERCEL; delete process.env.OPENAI_API_KEY; delete process.env.MOLLIE_API_KEY;
  process.env.AGENCY_COMMUNICATION_KEY = Buffer.alloc(32, 9).toString("base64");
  await ensureCommunications(); await ensureVenturesCompany("test-owner"); await applyCompanySplit("test-owner"); await ensureCommunications();
  await query("UPDATE agency_mailboxes SET status='connected',connected_at=now(),credentials=$1 WHERE id IN ('mail-punchsite','mail-punchsite-orders')",
    [sealCommunicationSecret({ email: "info@punchsite.be", password: "Isolated-Test-Password", login: "eigenaar@punchsite.be" })]);
});
after(async () => { globalThis.fetch = realFetch; delete process.env.MOLLIE_API_KEY; await closeDatabase(); });

// ---- fake Mollie and VIES ----
type Pay = { id: string; status: string; mode: string; paidAt: string | null; amount: { value: string; currency: string }; amountRefunded?: { value: string }; metadata: Record<string, unknown> };
const payments = new Map<string, Pay>();
let mollieDown = false, mollieCalls = 0, vies: { valid: boolean; requestIdentifier: string } | null = { valid: true, requestIdentifier: "WAPIVIESREF01" };
const fake = (async (input: string | URL, init?: RequestInit) => {
  const url = String(input);
  if (url.includes("ec.europa.eu")) return vies ? new Response(JSON.stringify({ ...vies, requestDate: "2026-11-30T10:00:00Z", name: "Fixture BV" })) : new Response("{}", { status: 503 });
  mollieCalls++;
  if (mollieDown) throw new Error("offline");
  assert.match(String((init?.headers as Record<string, string>)?.Authorization), /^Bearer (live|test)_/);
  if (url.endsWith("/profiles/me")) return new Response(JSON.stringify({ name: "PunchSite", website: "https://punchsite.be", status: "verified", mode: "live" }));
  if (url.includes("/payments?")) return new Response(JSON.stringify({ _embedded: { payments: [...payments.values()] } }));
  const p = payments.get(url.split("/payments/")[1]);
  return p ? new Response(JSON.stringify(p)) : new Response("{}", { status: 404 });
}) as unknown as typeof fetch;
const pay = (id: string, ref: string, change: Partial<Pay> = {}, meta: Record<string, unknown> = {}): Pay => {
  const p: Pay = { id, status: "paid", mode: "live", paidAt: "2026-11-30T09:00:00+00:00", amount: { value: "211.75", currency: "EUR" },
    metadata: { merk: "punchsite", ref, pakket: "basic", extras: [], naam: "Interne Proef", onderneming: "Bouwwerken De Lille J (proef)", email: "proef@punchsite.be", btwnummer: "BE 0799.832.009", straat: "Proefstraat 1", postcode: "9990", gemeente: "Maldegem", ...meta }, ...change };
  payments.set(id, p); return p;
};
const count = async (sql: string, params: unknown[] = []) => Number((await one<{ count: number }>(sql, params))!.count);
const live = () => { process.env.MOLLIE_API_KEY = "live_fixturekey"; globalThis.fetch = fake; };

test("Mollie readiness: names the variable and destination, checks profile, never returns the key", async () => {
  assert.equal((await mollieReadiness(undefined, fake)).level, "koppeling_nodig");
  assert.match((await mollieReadiness(undefined, fake)).problem!, /MOLLIE_API_KEY.*agency-de-lille/);
  assert.equal((await mollieReadiness("org_abc", fake)).level, "fout");
  const ok = await mollieReadiness("live_secretvalue123", fake);
  assert.deepEqual([ok.level, ok.mode, ok.profile?.status], ["werkt", "live", "verified"]);
  assert.doesNotMatch(JSON.stringify(ok), /secretvalue/);
  const unverified = await mollieReadiness("live_secretvalue123", (async () => new Response(JSON.stringify({ name: "X", website: "https://punchsite.be", status: "unverified" }))) as unknown as typeof fetch);
  assert.equal(unverified.level, "fout");
  assert.equal((await mollieReadiness("live_x", (async () => new Response("{}", { status: 401 })) as unknown as typeof fetch)).level, "fout");
  assert.equal((await mollieReadiness("live_x", (async () => new Response(JSON.stringify({ website: "https://gevelzorg.be", status: "verified" }))) as unknown as typeof fetch)).level, "fout");
});

test("paid at Mollie, no mail at all: one dossier, one build, one invoice; a doubled webhook changes nothing", async () => {
  live();
  pay("tr_chainpaid01", "PSB0000001");
  const first = await handleMollieNotice("tr_chainpaid01", "webhook");
  assert.deepEqual([first.started, first.duplicate, first.reference], ["dossier", false, "PSB0000001"]);
  const again = await handleMollieNotice("tr_chainpaid01", "webhook");
  assert.deepEqual([again.started, again.duplicate], ["already", true]);
  await handleMollieNotice("tr_chainpaid01", "poll");
  assert.equal(await count("SELECT count(*)::int count FROM assignments WHERE work_key='punchsite-order:PSB0000001'"), 1);
  assert.equal(await count("SELECT count(*)::int count FROM punchsite_builds WHERE reference='PSB0000001'"), 1);
  assert.equal(await count("SELECT count(*)::int count FROM sales_invoices WHERE order_reference='PSB0000001'"), 1);
  assert.equal(await count("SELECT count(*)::int count FROM communication_outbox WHERE idempotency_key='punchsite-site_invoice:PSB0000001'"), 1);
  assert.equal(await count("SELECT count FROM punchsite_payment_notices WHERE payment_id='tr_chainpaid01'"), 3, "every notice is counted");
  const chain = await orderChain("PSB0000001");
  assert.deepEqual(chain.steps.filter(s => !s.ok).map(s => s.step), ["privépreview"], JSON.stringify(chain.steps));
  assert.equal(chain.doubles, 1);
});

test("parallel notices for the same payment still give one assignment and one invoice", async () => {
  live();
  pay("tr_chainpar001", "PSB0000002");
  await Promise.all([handleMollieNotice("tr_chainpar001", "webhook"), handleMollieNotice("tr_chainpar001", "webhook"), handleMollieNotice("tr_chainpar001", "poll")]);
  assert.equal(await count("SELECT count(*)::int count FROM assignments WHERE work_key='punchsite-order:PSB0000002'"), 1);
  assert.equal(await count("SELECT count(*)::int count FROM sales_invoices WHERE order_reference='PSB0000002'"), 1);
});

test("canceled, failed, expired and open payments start nothing", async () => {
  live();
  for (const [i, status] of ["canceled", "failed", "expired", "open"].entries()) {
    const ref = "PSB000001" + i;
    pay("tr_chainnot00" + i, ref, { status, paidAt: null });
    const outcome = await handleMollieNotice("tr_chainnot00" + i, "webhook");
    assert.equal(outcome.started, "none", status);
    assert.equal(await count("SELECT count(*)::int count FROM assignments WHERE work_key=$1", ["punchsite-order:" + ref]), 0, status);
    assert.equal(await count("SELECT count(*)::int count FROM sales_invoices WHERE order_reference=$1", [ref]), 0, status);
    assert.equal(await count("SELECT count(*)::int count FROM punchsite_builds WHERE reference=$1", [ref]), 0, status);
  }
  assert.equal(await count("SELECT count(*)::int count FROM activities WHERE kind='order_payment_canceled'"), 1);
});

test("a test payment: dossier only with a test key, never an invoice; on a live key it starts nothing", async () => {
  pay("tr_chaintest01", "PSB0000020", { mode: "test" });
  live();
  assert.equal((await handleMollieNotice("tr_chaintest01", "webhook")).started, "none");
  await query("DELETE FROM punchsite_payment_notices WHERE payment_id='tr_chaintest01'");
  await query("DELETE FROM communication_cases WHERE id='mollie-tr_chaintest01'");
  process.env.MOLLIE_API_KEY = "test_fixturekey";
  assert.equal((await handleMollieNotice("tr_chaintest01", "webhook", fake, "test_fixturekey")).started, "dossier");
  assert.equal(await count("SELECT count(*)::int count FROM sales_invoices WHERE order_reference='PSB0000020'"), 0, "a test payment never takes a number from the legal series");
});

test("stuck order: Mollie down during intake, listed as stuck, the recovery adds only what is missing", async () => {
  live();
  pay("tr_chainstuck1", "PSB0000030");
  mollieDown = false;
  // The webhook reaches the agency (its own lookup works), but Mollie fails during the intake's payment proof.
  const original = globalThis.fetch;
  globalThis.fetch = (async () => { throw new Error("offline"); }) as typeof fetch;
  const outcome = await handleMollieNotice("tr_chainstuck1", "webhook", fake);
  globalThis.fetch = original;
  assert.equal(outcome.started, "none");
  assert.equal(await count("SELECT count(*)::int count FROM assignments WHERE work_key='punchsite-order:PSB0000030'"), 0);
  await query("UPDATE punchsite_payment_notices SET first_at=now()-interval '1 hour' WHERE payment_id='tr_chainstuck1'");
  assert.deepEqual((await stuckOrders()).map(s => s.reference), ["PSB0000030"]);
  assert.equal((await orderChain("PSB0000030")).stuck, true);
  const recovered = await recoverOrder("PSB0000030", "test-owner");
  assert.ok(recovered.ok);
  assert.equal(await count("SELECT count(*)::int count FROM assignments WHERE work_key='punchsite-order:PSB0000030'"), 1);
  assert.equal(await count("SELECT count(*)::int count FROM sales_invoices WHERE order_reference='PSB0000030'"), 1);
  await recoverOrder("PSB0000030", "test-owner"); // a second recovery is harmless
  assert.equal(await count("SELECT count(*)::int count FROM sales_invoices WHERE order_reference='PSB0000030'"), 1);
  assert.equal(await count("SELECT count(*)::int count FROM assignments WHERE work_key='punchsite-order:PSB0000030'"), 1);
  assert.equal((await stuckOrders()).length, 0);
  assert.equal((await recoverOrder("PSB0000099", "test-owner")).ok, false, "unknown order: nothing done");
});

test("the Mollie poll finds a paid order whose webhook and mail never arrived", async () => {
  live();
  pay("tr_chainpoll01", "PSB0000040");
  const result = await pollMolliePayments();
  assert.ok(result.started.includes("PSB0000040"));
  assert.equal((await pollMolliePayments()).started.length, 0, "a second poll starts nothing");
});

test("NL business with a VIES-valid number: reverse-charge invoice with mention and VIES proof; credit notes once per refund", async () => {
  live();
  vies = { valid: true, requestIdentifier: "WAPIVIESREF01" };
  // Website (to be ported): NL B2B with valid VIES pays excl. VAT: Basic EUR 175.00.
  pay("tr_chainnl0001", "PSB0000050", { amount: { value: "175.00", currency: "EUR" } }, { land: "NL", klanttype: "business", btwnummer: "NL123456789B01", postcode: "1012AB", gemeente: "Amsterdam" });
  await handleMollieNotice("tr_chainnl0001", "webhook");
  const row = (await one<{ number: string; data: Invoice }>("SELECT number,data FROM sales_invoices WHERE order_reference='PSB0000050'"))!;
  assert.deepEqual([row.data.exclCents, row.data.vatCents, row.data.totalCents], [17500, 0, 17500]);
  assert.deepEqual([row.data.vat?.reverseCharge, row.data.vat?.mention, row.data.vat?.vies?.reference, row.data.buyer.enterpriseNumber], [true, REVERSE_CHARGE_MENTION, "WAPIVIESREF01", "NL123456789B01"]);
  const xml = invoiceUbl(row.data);
  assert.match(xml, /<cbc:ID>AE<\/cbc:ID><cbc:Percent>0<\/cbc:Percent><cbc:TaxExemptionReasonCode>VATEX-EU-AE/);
  assert.match(xml, /schemeID="9944">NL123456789B01</);
  assert.ok(invoicePdf(row.data).toString("latin1").includes("Btw verlegd"));

  // Same order type, but the website charged 21% while VIES says valid: the invoice stops instead of guessing.
  pay("tr_chainnl0002", "PSB0000051", { amount: { value: "211.75", currency: "EUR" } }, { land: "NL", klanttype: "business", btwnummer: "NL123456789B01" });
  await handleMollieNotice("tr_chainnl0002", "webhook");
  assert.equal(await count("SELECT count(*)::int count FROM sales_invoices WHERE order_reference='PSB0000051'"), 0);

  // Credit notes: partial, repeat of the same refund, then the rest closes the invoice exactly.
  const be = (await one<{ number: string; data: Invoice }>("SELECT number,data FROM sales_invoices WHERE order_reference='PSB0000001'"))!;
  const part = await createCreditNote({ invoiceNumber: be.number, refundId: "re_chainpart01", refundCents: 5000, reason: "extra pagina vervalt" });
  assert.equal(part.created, true);
  assert.equal((await createCreditNote({ invoiceNumber: be.number, refundId: "re_chainpart01", refundCents: 5000, reason: "dubbel" })).created, false, "same refund id: same credit note");
  await assert.rejects(createCreditNote({ invoiceNumber: be.number, refundId: "re_chaintoo001", refundCents: be.data.totalCents, reason: "te veel" }), /CREDIT_AMOUNT/);
  const rest = await createCreditNote({ invoiceNumber: be.number, refundId: "re_chainrest01", refundCents: be.data.totalCents - 5000, reason: "annulatie" });
  assert.equal(part.invoice.exclCents + rest.invoice.exclCents, be.data.exclCents);
  assert.equal(part.invoice.vatCents + rest.invoice.vatCents, be.data.vatCents);
  assert.match(part.invoice.number, /^PSC-\d{4}-0001$/);
  assert.match(invoiceUbl(part.invoice), /<CreditNote [^>]*><cbc:CustomizationID>[\s\S]*<cbc:CreditNoteTypeCode>381<\/cbc:CreditNoteTypeCode>[\s\S]*<cac:BillingReference><cac:InvoiceDocumentReference><cbc:ID>PS-/);
  assert.match((await orderChain("PSB0000001")).steps.find(s => s.step === "factuur")!.detail, /creditnota's PSC-/);
});
