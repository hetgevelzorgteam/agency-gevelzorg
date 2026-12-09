// PunchSite invoices made by the agency (owner 29 Nov 2026). One gapless number series per year, one invoice per
// paid order, never changed afterwards. Once a month the owner gets a folder and books the invoices officially
// himself; for Belgian business customers the legal e-invoice goes through Peppol with the same number.
import { z } from "zod";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { database, query, one, withDatabaseLock } from "./db";
import { localOfficeTime } from "./office-clock";
import { VAT_PERCENT, rateOf, invoicePdf, invoiceUbl, overviewCsv, zip, type Invoice, type Seller } from "./invoice-files";
import { parseVatNumber, vatAmounts, creditAmounts, REVERSE_CHARGE_MENTION } from "./punchsite-vat";

export const SERIES_PREFIX = "PS";
const SELLER_KEY = "punchsite_invoice_seller";
/** Known from the owner (address confirmed 29 Nov 2026). Register and IBAN are his to fill in.
 *  Owner 30 Nov 2026: the KBO lists 0799.832.009 as a sole proprietorship of Brecht De Lille, not "Gevelzorg bv". The
 *  invoice speaks as PunchSite with the VAT number; his name and address stand only small at the foot (the law asks
 *  name and address of the seller on an invoice). No phone number (contact by mail). */
export const SELLER_DEFAULT = { name: "Brecht De Lille", legalForm: "eenmanszaak", tradeName: "PunchSite", manager: "", enterpriseNumber: "0799832009", email: "info@punchsite.be", street: "Thijskenstraat 17b", zip: "9990", city: "Maldegem", phone: "", register: "", iban: "" };
/** Stored seller data from before 30 Nov 2026 named "Gevelzorg bv"; that name and the phone number are dropped. */
const OLD_SELLER_NAMES = ["Gevelzorg bv", "Gevelzorg BV", "GevelZorg bv"];

/** Belgian enterprise number: ten digits, the last two check the rest (modulo 97). */
export function enterpriseNumber(text: string): string {
  const n = String(text).toUpperCase().replace(/^\s*BE/, "").replace(/[\s.]/g, "");
  return /^[01]\d{9}$/.test(n) && 97 - (Number(n.slice(0, 8)) % 97) === Number(n.slice(8)) ? n : "";
}
const clean = (max: number) => z.string().transform(s => s.replace(/[\u0000-\u001f\u007f]+/g, " ").trim()).pipe(z.string().max(max));
const required = (max: number) => clean(max).pipe(z.string().min(1));
const number = z.string().transform(enterpriseNumber).pipe(z.string().length(10, "Ongeldig ondernemingsnummer"));
/** A buyer: a Belgian enterprise number (ten digits) or, since 30 Nov 2026, a Dutch VAT id kept with its "NL" prefix. */
const buyerNumber = z.string().transform(v => enterpriseNumber(v) || (() => { const nl = parseVatNumber(v, "NL"); return nl ? "NL" + nl.number : ""; })()).pipe(z.string().min(1, "Ongeldig ondernemings- of btw-nummer"));
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(d => !Number.isNaN(Date.parse(d + "T12:00:00Z")));
const party = { name: required(120), enterpriseNumber: number, street: required(120), zip: required(10), city: required(60), email: required(100).pipe(z.email()) };
const sellerSchema = z.object({ ...party, legalForm: clean(40), tradeName: clean(80), manager: clean(80), phone: clean(30), register: clean(80), iban: clean(40) });
export const orderSchema = z.object({
  orderReference: required(40),
  paymentReference: required(80),
  paidDate: day,
  buyer: z.object({ ...party, enterpriseNumber: buyerNumber }),
  lines: z.array(z.object({ description: required(200), quantity: z.number().int().min(1).max(1000), unitCents: z.number().int().min(0).max(100_000_00) })).min(1).max(20),
  /** What the customer really paid, including VAT. The invoice must come to the same amount. */
  paidCents: z.number().int().positive(),
  /** The VAT rule of punchsite-vat.ts that checkout and Mollie used. Absent: Belgian 21% (every order before 30 Nov). */
  vat: z.object({ rate: z.union([z.literal(0), z.literal(21)]), reverseCharge: z.boolean(), mention: z.string().max(200).nullable(),
    vies: z.object({ status: z.string().max(20), checkedAt: z.string().max(40), reference: z.string().max(80).nullable() }).nullable().optional() }).optional(),
});
export type PaidOrder = z.input<typeof orderSchema>;

let ready: Promise<void> | undefined;
/** Also run by the online schema step (scripts/hosting/migrate-online.ts), so the merge finds the table. */
export async function ensureSchema() {
  ready ||= (async () => {
    await query("SELECT 1"); // the agency schema first
    await (await database()).exec("CREATE TABLE IF NOT EXISTS sales_invoices(number text PRIMARY KEY, series text NOT NULL, seq integer NOT NULL, order_reference text NOT NULL UNIQUE, issue_date text NOT NULL, data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(series,seq))");
  })().catch(error => { ready = undefined; throw error; });
  await ready;
}

export async function invoiceSeller(): Promise<typeof SELLER_DEFAULT> {
  const row = await one<{ value: Partial<typeof SELLER_DEFAULT> }>("SELECT value FROM settings WHERE key=$1", [SELLER_KEY]);
  const stored = { ...row?.value };
  // A seller stored before 30 Nov 2026 still says "Gevelzorg bv" with the owner as manager and his phone number.
  if (stored.name && OLD_SELLER_NAMES.includes(stored.name)) Object.assign(stored, { name: SELLER_DEFAULT.name, legalForm: SELLER_DEFAULT.legalForm, manager: "", phone: "" });
  return { ...SELLER_DEFAULT, ...stored };
}
export async function setInvoiceSeller(change: Partial<typeof SELLER_DEFAULT>) {
  const next = sellerSchema.parse({ ...await invoiceSeller(), ...change });
  await query("INSERT INTO settings(key,value) VALUES($1,$2::jsonb) ON CONFLICT(key) DO UPDATE SET value=excluded.value", [SELLER_KEY, JSON.stringify(next)]);
  return next;
}

const stored = (row: { data: Invoice | string }) => (typeof row.data === "string" ? JSON.parse(row.data) : row.data) as Invoice;

/** Makes the invoice of one paid order, or returns the one that already exists. */
export async function createInvoice(input: PaidOrder, today = localOfficeTime().day): Promise<{ invoice: Invoice; created: boolean }> {
  const order = orderSchema.parse(input);
  await ensureSchema();
  const seller = sellerSchema.safeParse(await invoiceSeller());
  if (!seller.success) throw new Error("SELLER_INCOMPLETE: vul eerst het adres van " + SELLER_DEFAULT.name + " in (" + seller.error.issues.map(i => i.path.join(".")).join(", ") + ").");
  // Same function the checkout uses (punchsite-vat.ts), so invoice, Mollie and checkout give the same final amount.
  if (order.vat && order.vat.reverseCharge !== (order.vat.rate === 0)) throw new Error("VAT_RULE: verlegging hoort bij 0% en omgekeerd.");
  if (order.vat?.reverseCharge && (!order.vat.mention || order.vat.vies?.status !== "geldig" || !/^NL/.test(order.buyer.enterpriseNumber))) throw new Error("VAT_RULE: verlegging alleen met vermelding en een geldig VIES-resultaat voor een Nederlands btw-nummer.");
  const { exclCents, vatCents } = vatAmounts(order.lines, order.vat?.reverseCharge
    ? { kind: "reverse_charge", rate: 0, reverseCharge: true, mention: order.vat.mention || REVERSE_CHARGE_MENTION, recheck: false, note: "" }
    : { kind: "standard", rate: order.vat ? order.vat.rate : VAT_PERCENT, reverseCharge: false, mention: null, recheck: false, note: "" });
  if (exclCents + vatCents !== order.paidCents) throw new Error("AMOUNT_MISMATCH: de lijnen geven " + (exclCents + vatCents) + " cent, betaald is " + order.paidCents + " cent.");
  return withDatabaseLock("sales-invoice-series", async () => {
    const existing = await one<{ data: Invoice }>("SELECT data FROM sales_invoices WHERE order_reference=$1", [order.orderReference]);
    if (existing) return { invoice: stored(existing), created: false };
    const series = SERIES_PREFIX + "-" + today.slice(0, 4);
    const seq = Number((await one<{ seq: number }>("SELECT coalesce(max(seq),0)+1 AS seq FROM sales_invoices WHERE series=$1", [series]))!.seq);
    const { paidCents, ...rest } = order;
    const invoice: Invoice = { ...rest, number: series + "-" + String(seq).padStart(4, "0"), issueDate: today, seller: seller.data as Seller, exclCents, vatCents, totalCents: paidCents };
    await query("INSERT INTO sales_invoices(number,series,seq,order_reference,issue_date,data) VALUES($1,$2,$3,$4,$5,$6::jsonb)", [invoice.number, series, seq, invoice.orderReference, today, JSON.stringify(invoice)]);
    return { invoice, created: true };
  });
}

/**
 * A credit note for a (partial) Mollie refund of an invoiced order. One per refund id: a repeated webhook or retry
 * returns the existing one. Own gapless series "PSC-<year>" (series choice: accountant, see B-bestelketen.md); amounts
 * from creditAmounts(), so a full refund gives back exactly the invoice.
 */
export async function createCreditNote(input: { invoiceNumber: string; refundId: string; refundCents: number; reason: string }, today = localOfficeTime().day): Promise<{ invoice: Invoice; created: boolean }> {
  if (!/^re_[A-Za-z0-9]{4,64}$/.test(input.refundId)) throw new Error("REFUND_ID: gebruik het Mollie-terugbetalingsnummer (re_…).");
  await ensureSchema();
  return withDatabaseLock("sales-invoice-series", async () => {
    const key = "credit:" + input.refundId;
    const existing = await one<{ data: Invoice }>("SELECT data FROM sales_invoices WHERE order_reference=$1", [key]);
    if (existing) return { invoice: stored(existing), created: false };
    const row = await one<{ data: Invoice }>("SELECT data FROM sales_invoices WHERE number=$1", [input.invoiceNumber]);
    if (!row) throw new Error("CREDIT_INVOICE: factuur " + input.invoiceNumber + " bestaat niet.");
    const original = stored(row);
    if (original.creditFor) throw new Error("CREDIT_INVOICE: een creditnota kan niet zelf gecrediteerd worden.");
    const earlier = (await query<{ data: Invoice }>("SELECT data FROM sales_invoices WHERE data->>'creditFor'=$1", [original.number])).map(stored);
    const sum = (k: "exclCents" | "vatCents" | "totalCents") => earlier.reduce((total, c) => total + c[k], 0);
    if (sum("totalCents") + input.refundCents > original.totalCents) throw new Error("CREDIT_AMOUNT: samen met eerdere creditnota's meer dan de factuur.");
    // The credit note that closes the invoice takes exactly what is left, so all credits together equal the invoice.
    const amounts = sum("totalCents") + input.refundCents === original.totalCents
      ? { exclCents: original.exclCents - sum("exclCents"), vatCents: original.vatCents - sum("vatCents"), totalCents: input.refundCents }
      : creditAmounts({ ...original, rate: rateOf(original) }, input.refundCents);
    const series = "PSC-" + today.slice(0, 4);
    const seq = Number((await one<{ seq: number }>("SELECT coalesce(max(seq),0)+1 AS seq FROM sales_invoices WHERE series=$1", [series]))!.seq);
    const credit: Invoice = { ...original, number: series + "-" + String(seq).padStart(4, "0"), issueDate: today, paymentReference: input.refundId, creditFor: original.number,
      lines: [{ description: ("Terugbetaling op factuur " + original.number + ": " + input.reason).slice(0, 200), quantity: 1, unitCents: amounts.exclCents }],
      exclCents: amounts.exclCents, vatCents: amounts.vatCents, totalCents: amounts.totalCents, vat: original.vat ? { ...original.vat } : undefined };
    await query("INSERT INTO sales_invoices(number,series,seq,order_reference,issue_date,data) VALUES($1,$2,$3,$4,$5,$6::jsonb)", [credit.number, series, seq, key, today, JSON.stringify(credit)]);
    return { invoice: credit, created: true };
  });
}

export async function invoicesOfMonth(month: string): Promise<Invoice[]> {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error("MONTH: gebruik jjjj-mm.");
  await ensureSchema();
  return (await query<{ data: Invoice }>("SELECT data FROM sales_invoices WHERE issue_date LIKE $1 ORDER BY series, seq", [month + "-%"])).map(stored);
}

/** The month folder: per invoice a PDF and the Peppol XML, plus one overview. */
export async function monthFiles(month: string) {
  const invoices = await invoicesOfMonth(month);
  return invoices.length ? [
    { name: `overzicht-${month}.csv`, data: Buffer.from(overviewCsv(invoices), "utf8") },
    ...invoices.flatMap(i => [{ name: i.number + ".pdf", data: invoicePdf(i) }, { name: i.number + ".xml", data: Buffer.from(invoiceUbl(i), "utf8") }]),
  ] : [];
}
export async function monthZip(month: string): Promise<Buffer | null> {
  const files = await monthFiles(month);
  return files.length ? zip(files) : null;
}
export async function writeMonthFolder(month: string, root: string) {
  const files = await monthFiles(month);
  if (!files.length) return null;
  const folder = path.join(root, "facturen-" + month);
  await mkdir(folder, { recursive: true });
  for (const file of files) await writeFile(path.join(folder, file.name), file.data);
  return { folder, count: (files.length - 1) / 2 };
}
