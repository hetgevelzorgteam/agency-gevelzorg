// Paid order to invoice, with a fake Mollie and a temporary database. Nothing is called or sent.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { closeDatabase, one, query } from "../src/lib/db";
import { queueWebsiteOrder } from "../src/lib/punchsite-orders";
import { invoicePaidOrder, recordOrderInvoice } from "../src/lib/invoice-orders";
import { invoicesOfMonth, setInvoiceSeller } from "../src/lib/invoices";
import { ensureVenturesCompany } from "../src/lib/ventures-company";
import { ensureCommunications } from "../src/lib/communications";

before(async () => {
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "agency-invoice-orders-")), "postgres");
  delete process.env.DATABASE_URL; delete process.env.VERCEL; delete process.env.MOLLIE_API_KEY;
  process.env.AGENCY_COMMUNICATION_KEY = Buffer.alloc(32, 6).toString("base64");
  await ensureCommunications(); // seeds the team the company needs
  await ensureVenturesCompany("test-owner");
  await setInvoiceSeller({ street: "Teststraat 1", zip: "9000", city: "Teststad" });
});
after(closeDatabase);

const paid = (change: Record<string, unknown> = {}) => ({ status: "paid", mode: "live", paidAt: "2026-11-29T23:30:00+00:00", amount: { value: "497.31", currency: "EUR" },
  metadata: { merk: "punchsite", ref: "PS1A2B3C4D", pakket: "basic", extras: ["ads"], regios: "Gent, Aalst, gent, Ninove", onderneming: "Voorbeeld bv", btwnummer: "BE 0799.832.009", straat: "Straat 1", postcode: "9000", gemeente: "Gent", email: "klant@example.test" }, ...change });
const mollie = (payment: unknown, asked: string[] = []) => (async (url: string) => (asked.push(String(url)), new Response(JSON.stringify(payment)))) as unknown as typeof fetch;
const mail = "Betaald: €497,31 incl. btw (Mollie tr_test12345)";

test("no invoice without proof from Mollie", async () => {
  const run = (payment: unknown, text = mail, key = "live_nagebootst") => invoicePaidOrder("PS1A2B3C4D", text, mollie(payment), key);
  for (const outcome of [
    await invoicePaidOrder("PS1A2B3C4D", mail, mollie(paid()), ""),
    await run(paid(), "Betaald zonder nummer"),
    await run(paid({ status: "open" })),
    await run(paid({ mode: "test" })),
    await run(paid({ metadata: { ...paid().metadata, ref: "PS00000000" } })),
    await run(paid({ amountRefunded: { value: "10.00" } })),
  ]) assert.equal(outcome.status, "waiting", JSON.stringify(outcome));
  await assert.rejects(run(paid({ amount: { value: "1.00", currency: "EUR" } })), /AMOUNT_MISMATCH/);
  assert.equal((await invoicesOfMonth("2026-11")).length, 0);
});

test("a paid live order gives exactly one invoice with the right lines", async () => {
  const asked: string[] = [];
  const first = await invoicePaidOrder("PS1A2B3C4D", mail, mollie(paid(), asked), "live_nagebootst");
  assert.equal(first.status, "created");
  assert.deepEqual(asked, ["https://api.mollie.com/v2/payments/tr_test12345"]);
  assert.equal((await invoicePaidOrder("PS1A2B3C4D", mail, mollie(paid()), "live_nagebootst")).status, "existing");
  const month = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(new Date()).slice(0, 7);
  const [invoice, ...rest] = await invoicesOfMonth(month);
  assert.equal(rest.length, 0);
  assert.equal(invoice.paidDate, "2026-11-30", "the Belgian day of the payment");
  assert.deepEqual(invoice.lines.map(l => [l.quantity, l.unitCents]), [[1, 17500], [1, 17900], [3, 1900]]);
  assert.equal(invoice.totalCents, 49731);
});

// Owner 29 Nov 2026: without Mollie's proof a "Betaalde bestelling" mail starts nothing, also when an assignment exists.
test("a paid order mail without proof from Mollie stops before invoice, studio and AI", async () => {
  await query("INSERT INTO communication_cases(id,company_id,department_id,mailbox_id,channel,external_id,sender,subject,body,received_at,classification,status) VALUES('invoice-case','de-lille-ventures','ventures-online',NULL,'email','invoice-case','klant@example.test','Betaalde bestelling PSABCDEF12: Basic','geen nummer',now(),'website_order','website_order')");
  await query("INSERT INTO assignments(id,company_id,department_id,manager_id,created_by,title,brief,status,phase,work_key,run_limit_micro_usd) VALUES('invoice-existing','de-lille-ventures','ventures-online','ventures-online-manager','test','Fixture','Fixture','completed','done','punchsite-order:PSABCDEF12',1000)");
  assert.equal(await queueWebsiteOrder("invoice-case", { reference: "PSABCDEF12", customer: "klant@example.test", paid: true }), null);
  assert.ok(await one("SELECT id FROM activities WHERE kind='order_payment_unverified' AND message LIKE '%PSABCDEF12%'"));
  assert.equal(await one("SELECT id FROM communication_outbox WHERE idempotency_key LIKE '%PSABCDEF12%'"), undefined);
});

test("the mail intake records why there is no invoice yet and does not fail", async () => {
  assert.equal((await recordOrderInvoice("PS99999999", "geen nummer")).status, "waiting");
  assert.match((await one<{ message: string }>("SELECT message FROM activities WHERE kind='invoice_waiting' ORDER BY id DESC LIMIT 1"))!.message, /PS99999999.*Mollie-sleutel/);
});
