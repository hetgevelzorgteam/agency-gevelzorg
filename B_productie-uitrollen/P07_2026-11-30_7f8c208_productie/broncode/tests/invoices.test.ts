// PunchSite invoices against a temporary local database. Nothing is sent anywhere.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { closeDatabase, query } from "../src/lib/db";
import { createInvoice, enterpriseNumber, invoiceSeller, invoicesOfMonth, monthZip, setInvoiceSeller, writeMonthFolder, type PaidOrder } from "../src/lib/invoices";
import { invoicePdf, invoiceUbl, overviewCsv, wrap } from "../src/lib/invoice-files";

before(async () => {
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "agency-invoices-")), "postgres");
  delete process.env.DATABASE_URL; delete process.env.VERCEL;
});
after(closeDatabase);

// Example data only: no real customer, no real address.
const order = (n: number, change: Partial<PaidOrder> = {}): PaidOrder => ({
  orderReference: "PS0000000" + n, paymentReference: "tr_voorbeeld" + n, paidDate: "2026-11-29",
  buyer: { name: "Voorbeeld & Zonen bv", enterpriseNumber: "BE 0799.832.009", street: "Voorbeeldstraat 1", zip: "9000", city: "Gent", email: "klant@example.test" },
  lines: [{ description: "Website Basic", quantity: 1, unitCents: 17500 }, { description: "Google Ads optimalisatie", quantity: 1, unitCents: 17900 }, { description: "Extra SEO regiopagina", quantity: 3, unitCents: 1900 }],
  paidCents: 49731, ...change,
});

test("enterprise number: only a correct check number", () => {
  assert.equal(enterpriseNumber("be 0799.832.009"), "0799832009");
  assert.equal(enterpriseNumber("0799832008"), "");
});

test("no invoice without the seller's address, or when the amount does not match", async () => {
  assert.equal((await invoiceSeller()).city, "Maldegem");
  await query("INSERT INTO settings(key,value) VALUES('punchsite_invoice_seller',$1::jsonb)", [JSON.stringify({ street: "" })]);
  await assert.rejects(createInvoice(order(1)), /SELLER_INCOMPLETE/);
  await setInvoiceSeller({ street: "Teststraat 1", zip: "9000", city: "Teststad" });
  // Owner 30 Nov 2026: sole proprietorship of Brecht De Lille, never "Gevelzorg bv"; an old stored name is replaced.
  assert.equal((await invoiceSeller()).name, "Brecht De Lille");
  await query("UPDATE settings SET value=value||$1::jsonb WHERE key='punchsite_invoice_seller'", [JSON.stringify({ name: "Gevelzorg bv", manager: "Brecht De Lille", phone: "0470 98 70 76" })]);
  const seller = await invoiceSeller();
  assert.deepEqual([seller.name, seller.legalForm, seller.manager, seller.phone, seller.street], ["Brecht De Lille", "eenmanszaak", "", "", "Teststraat 1"]);
  await assert.rejects(createInvoice(order(1, { paidCents: 100 })), /AMOUNT_MISMATCH/);
  assert.equal((await invoicesOfMonth("2026-11")).length, 0, "a refused order uses no number");
});

test("numbers follow each other without gaps and one order gets one invoice", async () => {
  const results = await Promise.all([1, 2, 3, 1].map(n => createInvoice(order(n), "2026-11-29")));
  assert.deepEqual((await invoicesOfMonth("2026-11")).map(i => i.number), ["PS-2026-0001", "PS-2026-0002", "PS-2026-0003"]);
  assert.equal(results.filter(r => r.created).length, 3);
  assert.equal((await createInvoice(order(4), "2027-01-02")).invoice.number, "PS-2027-0001", "a new year starts its own series");
});

test("the PDF, the Peppol XML and the overview carry the legal data", async () => {
  const [invoice] = await invoicesOfMonth("2026-11");
  assert.equal(invoice.vatCents, 8631);
  const pdf = invoicePdf(invoice).toString("latin1");
  for (const text of ["%PDF-1.4", "FACTUUR", "PS-2026-0001", "Teststraat 1", "\x80 497,31", "Extra SEO regiopagina", "PunchSite is een handelsnaam van Brecht De Lille \\(eenmanszaak\\), Teststraat 1", "Btw BE 0799.832.009", "btw BE 0799.832.009"]) assert.ok(pdf.includes(text), text);
  // Owner 30 Nov 2026: PunchSite and the VAT number on top; his name and address once, small, at the foot; no phone.
  assert.equal(pdf.split("Gevelzorg").length - 1, 0);
  assert.equal(pdf.split("Brecht De Lille").length - 1, 1);
  assert.ok(!/0470|\+32/.test(pdf), "geen telefoonnummer");
  assert.match(pdf, /\/F1 7 Tf 50\.0 50\.0 Td \(PunchSite is een handelsnaam van Brecht De Lille \\\(eenmanszaak\\\)/);
  const xref = Number(pdf.match(/startxref\n(\d+)/)![1]);
  assert.equal(pdf.slice(xref, xref + 4), "xref");
  for (const [n, offset] of [...pdf.matchAll(/^(\d{10}) 00000 n/gm)].entries()) assert.ok(pdf.slice(Number(offset[1])).startsWith(`${n + 1} 0 obj`), "object " + (n + 1));
  const xml = invoiceUbl(invoice);
  for (const text of ["billing:3.0", "<cbc:ID>PS-2026-0001</cbc:ID>", 'schemeID="0208">0799832009', "<cbc:CompanyID>BE0799832009</cbc:CompanyID>", "Voorbeeld &amp; Zonen bv", '<cbc:TaxInclusiveAmount currencyID="EUR">497.31', '<cbc:PayableAmount currencyID="EUR">0.00', '<cbc:LineExtensionAmount currencyID="EUR">57.00']) assert.ok(xml.includes(text), text);
  assert.match(overviewCsv([{ ...invoice, buyer: { ...invoice.buyer, name: "=KWAAD()" } }]), /"'=KWAAD\(\)";"BE0799832009";"411,00";"86,31";"497,31"/);
  assert.deepEqual(wrap("a".repeat(7) + " bb", 5), ["aaaaa", "aa bb"]);
});

test("the month folder and its ZIP hold overview, PDF and XML of every invoice", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "invoice-folder-"));
  const made = await writeMonthFolder("2026-11", root);
  assert.equal(made!.count, 3);
  assert.equal((await readdir(made!.folder)).length, 7);
  assert.match(await readFile(path.join(made!.folder, "overzicht-2026-11.csv"), "utf8"), /PS-2026-0003/);
  const archive = (await monthZip("2026-11"))!;
  assert.equal(archive.readUInt32LE(0), 0x04034b50);
  assert.equal(archive.readUInt16LE(archive.length - 12), 7, "seven files in the directory");
  assert.equal(await monthZip("2026-10"), null);
});
