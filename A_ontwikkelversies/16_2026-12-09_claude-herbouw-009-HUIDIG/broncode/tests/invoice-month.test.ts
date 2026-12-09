// The monthly invoice folder mail, with a fake mail server and a temporary database. Nothing is sent.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { closeDatabase, one, query } from "../src/lib/db";
import { ensureCommunications, connectMailbox } from "../src/lib/communications";
import { sealCommunicationSecret } from "../src/lib/communication-security";
import { ensureVenturesCompany } from "../src/lib/ventures-company";
import { createInvoice } from "../src/lib/invoices";
import { previousMonth, sendInvoiceMonth } from "../src/lib/invoice-month";
import type { MailSend, MailTransport } from "../src/lib/mail-transport";

const sent: MailSend[] = [];
const transport: MailTransport = { verify: async () => {}, scan: async () => ({ uidValidity: "1", lastUid: 0, messages: [] }), send: async (_c, input) => { sent.push(input); return { id: "<f@punchsite.be>", response: "fixture" }; } };

before(async () => {
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "agency-invoice-month-")), "postgres");
  delete process.env.DATABASE_URL; delete process.env.VERCEL;
  process.env.AGENCY_COMMUNICATION_KEY = Buffer.alloc(32, 7).toString("base64");
  await ensureCommunications(); await ensureVenturesCompany("test-owner"); await ensureCommunications();
  // Example data only.
  await createInvoice({ orderReference: "PS00000001", paymentReference: "tr_voorbeeld", paidDate: "2026-11-29",
    buyer: { name: "Voorbeeld bv", enterpriseNumber: "0799832009", street: "Straat 1", zip: "9000", city: "Gent", email: "klant@example.test" },
    lines: [{ description: "Website Basic", quantity: 1, unitCents: 17500 }], paidCents: 21175 }, "2026-11-29");
});
after(closeDatabase);

test("previous month, also across the year", () => {
  assert.equal(previousMonth("2026-12-01"), "2026-11");
  assert.equal(previousMonth("2027-01-15"), "2026-12");
});

test("without a connected mailbox nothing happens and the month stays open", async () => {
  assert.equal((await sendInvoiceMonth(transport, "2026-12-01")).status, "no_mailbox");
  assert.equal(await one("SELECT key FROM settings WHERE key='invoice_month:2026-11'"), undefined);
});

test("one mail with the ZIP to the owner, only once", async () => {
  // The PunchSite mailboxes are no longer held (GOOGLE_BULK_EXCLUDED is empty); here they are marked connected
  // the way they will be after the owner connects them. bestellingen@ never sends (owner 29 Nov 2026).
  await query("UPDATE agency_mailboxes SET status='connected',credentials=$1 WHERE id='mail-punchsite-orders'", [sealCommunicationSecret({ email: "bestellingen@punchsite.be", password: "x" })]);
  assert.equal((await sendInvoiceMonth(transport, "2026-12-01")).status, "no_mailbox", "bestellingen@ alone never sends the folder");
  await query("UPDATE agency_mailboxes SET status='connected',credentials=$1 WHERE id='mail-punchsite'", [sealCommunicationSecret({ email: "info@punchsite.be", password: "Isolated-Test-Password", login: "eigenaar@punchsite.be" })]);
  assert.equal((await sendInvoiceMonth(transport, "2026-11-30")).status, "empty", "the running month is not sent yet");
  const results = await Promise.all([sendInvoiceMonth(transport, "2026-12-01"), sendInvoiceMonth(transport, "2026-12-01")]);
  assert.deepEqual(results.map(r => r.status).sort(), ["done", "sent"]);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].recipient, "info@gevelzorg.be");
  assert.equal(sent[0].attachments![0].filename, "punchsite-facturen-2026-11.zip");
  assert.equal(sent[0].attachments![0].content.readUInt32LE(0), 0x04034b50);
  assert.match(sent[0].body, /211,75/);
  assert.match(sent[0].body, /vóór de 15de/);
  assert.equal((await sendInvoiceMonth(transport, "2026-12-20")).status, "done");
});

test("a failed delivery is marked uncertain and not repeated", async () => {
  await query("DELETE FROM settings WHERE key='invoice_month:2026-11'");
  const broken: MailTransport = { ...transport, send: async () => { throw new Error("verbinding verbroken"); } };
  assert.equal((await sendInvoiceMonth(broken, "2026-12-01")).status, "uncertain");
  assert.equal((await sendInvoiceMonth(transport, "2026-12-01")).status, "done");
  assert.equal(sent.length, 1);
});
