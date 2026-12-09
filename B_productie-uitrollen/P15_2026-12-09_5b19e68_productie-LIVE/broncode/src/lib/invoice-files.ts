// The files of one PunchSite invoice and of a month folder: a one page PDF, a Peppol BIS Billing 3.0 XML,
// a semicolon CSV for the owner's bookkeeping and a ZIP. Pure functions, no database and no dependencies.
import { crc32 } from "node:zlib";

export type Party = { name: string; tradeName?: string; enterpriseNumber: string; street: string; zip: string; city: string; email: string };
export type Seller = Party & { legalForm?: string; manager?: string; phone?: string; register?: string; iban?: string };
export type InvoiceLine = { description: string; quantity: number; unitCents: number };
export type Invoice = {
  number: string; issueDate: string; paidDate: string; orderReference: string; paymentReference: string;
  seller: Seller; buyer: Party; lines: InvoiceLine[]; exclCents: number; vatCents: number; totalCents: number;
  /** Since 30 Nov 2026 (chat B): the VAT rule of punchsite-vat.ts. Absent on older invoices, which are 21% Belgian. */
  vat?: InvoiceVat;
  /** A credit note (refund) names the invoice it corrects; its amounts are positive, the document type says credit. */
  creditFor?: string;
};
export type InvoiceVat = { rate: number; reverseCharge: boolean; mention: string | null; vies?: { status: string; checkedAt: string; reference: string | null } | null };
export const VAT_PERCENT = 21;

export const amount = (cents: number) => (cents / 100).toFixed(2);
const euro = (cents: number) => "€ " + amount(cents).replace(".", ",");
const day = (iso: string) => iso.split("-").reverse().join("/");
/** A Belgian enterprise number is stored as ten digits; a foreign VAT id (NL…) keeps its country prefix. */
const foreign = (n: string) => /^[A-Z]{2}/.test(n);
export const vatNumber = (enterpriseNumber: string) => foreign(enterpriseNumber) ? enterpriseNumber : "BE" + enterpriseNumber;
const shown = (n: string) => foreign(n) ? n : `BE ${n.slice(0, 4)}.${n.slice(4, 7)}.${n.slice(7)}`;
export const rateOf = (i: Pick<Invoice, "vat">) => i.vat ? i.vat.rate : VAT_PERCENT;

// ---------- PDF ----------
// Helvetica with WinAnsi encoding; only these characters are measured, for right aligned amounts.
const WIDTHS: Record<string, number> = { " ": 278, ",": 278, ".": 278, "-": 333, "%": 889, "€": 556 };
const width = (text: string, size: number) => [...text].reduce((sum, c) => sum + (WIDTHS[c] ?? 556), 0) * size / 1000;
const SPECIAL: Record<string, number> = { "€": 0x80, "’": 0x92, "‘": 0x91, "“": 0x93, "”": 0x94, "–": 0x96, "—": 0x97 };
const pdfText = (text: string) => [...text].map(c => {
  const code = SPECIAL[c] ?? c.charCodeAt(0);
  const byte = code < 32 || code > 255 ? 63 : code;
  return byte === 40 || byte === 41 || byte === 92 ? "\\" + String.fromCharCode(byte) : String.fromCharCode(byte);
}).join("");
export function wrap(text: string, max: number): string[] {
  const out: string[] = [""];
  for (const word of text.split(/\s+/).flatMap(w => w.match(new RegExp(`.{1,${max}}`, "g")) || [])) {
    const last = out[out.length - 1];
    if (last && (last + " " + word).length > max) out.push(word);
    else out[out.length - 1] = last ? last + " " + word : word;
  }
  return out;
}

// The colours of punchsite.be.
const INK = "#12102b", ACCENT = "#ff4f6d", YELLOW = "#ffd66b", PURPLE = "#6a5cff", GREEN = "#2fb58a", PAPER = "#faf8ff", LINE = "#e3def3", WHITE = "#ffffff", GREY = "#6b6880";
const rgb = (hex: string) => [1, 3, 5].map(n => (parseInt(hex.slice(n, n + 2), 16) / 255).toFixed(3)).join(" ");

export function invoicePdf(i: Invoice): Buffer {
  const ops: string[] = [];
  const put = (x: number, y: number, text: string, size = 10, bold = false, colour = INK) => ops.push(`${rgb(colour)} rg BT /F${bold ? 2 : 1} ${size} Tf ${x.toFixed(1)} ${y.toFixed(1)} Td (${pdfText(text)}) Tj ET`);
  const right = (x: number, y: number, text: string, size = 10, bold = false, colour = INK) => put(x - width(text, size), y, text, size, bold, colour);
  const shape = (colour: string, ...points: [number, number][]) => ops.push(`${rgb(colour)} rg ${points.map(([x, y], n) => `${x} ${y} ${n ? "l" : "m"}`).join(" ")} h f`);
  /** A rectangle with round corners; k is the usual curve factor for a quarter circle. */
  const box = (colour: string, x: number, y: number, w: number, h: number, r = 10) => {
    const k = r * 0.5523, f = (v: number) => v.toFixed(2);
    ops.push(`${rgb(colour)} rg ${f(x + r)} ${f(y)} m ${f(x + w - r)} ${f(y)} l ${f(x + w - r + k)} ${f(y)} ${f(x + w)} ${f(y + r - k)} ${f(x + w)} ${f(y + r)} c ${f(x + w)} ${f(y + h - r)} l ${f(x + w)} ${f(y + h - r + k)} ${f(x + w - r + k)} ${f(y + h)} ${f(x + w - r)} ${f(y + h)} c ${f(x + r)} ${f(y + h)} l ${f(x + r - k)} ${f(y + h)} ${f(x)} ${f(y + h - r + k)} ${f(x)} ${f(y + h - r)} c ${f(x)} ${f(y + r)} l ${f(x)} ${f(y + r - k)} ${f(x + r - k)} ${f(y)} ${f(x + r)} ${f(y)} c h f`);
  };
  /** The lightning bolt of the website logo (drawn in a 64 by 64 square). */
  const bolt = (x: number, y: number, s: number, colour: string) => ops.push(`q ${s} 0 0 ${-s} ${x} ${y} cm ${rgb(colour)} rg 37 6 m 14 36 l 29 36 l 25 58 l 50 26 l 34 26 l h f Q`);
  const brand = i.seller.tradeName || i.seller.name;

  // Head: the dark film of the website, with the slanted running band under it.
  shape(INK, [0, 842], [595, 842], [595, 676], [0, 702]);
  shape(ACCENT, [0, 702], [595, 676], [595, 662], [0, 688]);
  shape(YELLOW, [0, 688], [595, 662], [595, 657], [0, 683]);
  bolt(300, 850, 2.6, "#1f1b45"); // a large quiet bolt in the background
  box(ACCENT, 46, 766, 40, 40, 9); bolt(46, 806, 0.625, INK);
  // "Punch" in white and "Site" in the accent colour, like the logo (82.5 = width of "Punch" in Helvetica Bold 27).
  if (brand === "PunchSite") { put(96, 776, "Punch", 27, true, WHITE); put(96 + 82.5, 776, "Site", 27, true, ACCENT); }
  else put(96, 776, brand, 27, true, WHITE);
  put(46, 747, "Websites en teksten die raak zijn.", 11, true, YELLOW);
  // Owner 30 Nov 2026: at the top only the brand, its mail and the VAT number; no phone, no name.
  put(46, 729, [i.seller.email, "www." + i.seller.email.split("@")[1], "Btw " + shown(i.seller.enterpriseNumber)].join("   ·   "), 9, false, "#c9c6e0");
  put(392, 786, i.creditFor ? "CREDITNOTA" : "FACTUUR", i.creditFor ? 24 : 30, true, WHITE);
  put(392, 764, i.number, 14, true, ACCENT);

  // Who and when.
  box(PAPER, 46, 538, 262, 108);
  put(60, 628, "FACTUUR VOOR", 8, true, ACCENT);
  [...wrap(i.buyer.name, 38), i.buyer.street, `${i.buyer.zip} ${i.buyer.city}`, `Btw ${shown(i.buyer.enterpriseNumber)}`, i.buyer.email].slice(0, 7)
    .forEach((line, n) => put(60, 611 - n * 13, line, n ? 9.5 : 11.5, n === 0));
  (i.creditFor ? [["Datum", day(i.issueDate)], ["Op factuur", i.creditFor], ["Uw bestelling", i.orderReference]] : [["Factuurdatum", day(i.issueDate)], ["Betaald op", day(i.paidDate)], ["Uw bestelling", i.orderReference]])
    .forEach(([label, value], n) => { put(336, 628 - n * 20, label, 9.5, false, GREY); put(430, 628 - n * 20, value, 10.5, true); });
  box(GREEN, 336, 545, 108, 24, 12); put(i.creditFor ? 344 : 361, 553, i.creditFor ? "TERUGBETAALD" : "BETAALD", i.creditFor ? 10 : 11, true, WHITE);

  // Lines on a dark head, every other row softly shaded.
  box(INK, 46, 492, 503, 26, 8);
  put(60, 501, "Omschrijving", 9.5, true, WHITE); right(372, 501, "Aantal", 9.5, true, WHITE); right(456, 501, "Prijs", 9.5, true, WHITE); right(536, 501, "Bedrag", 9.5, true, WHITE);
  const rows = i.lines.map(line => ({ line, text: wrap(line.description, 48) }));
  const needed = rows.reduce((sum, r) => sum + r.text.length * 13 + 13, 0);
  const squeeze = Math.min(1, 255 / needed); // many lines move closer instead of running into the totals
  let y = 492;
  rows.forEach(({ line, text }, n) => {
    const height = (text.length * 13 + 13) * squeeze, base = y - 17 * squeeze;
    if (n % 2) box(PAPER, 46, y - height, 503, height, 4);
    text.forEach((part, k) => put(60, base - k * 13 * squeeze, part, squeeze < 0.75 ? 8 : 10));
    right(372, base, String(line.quantity)); right(456, base, euro(line.unitCents)); right(536, base, euro(line.unitCents * line.quantity), 10, true);
    y -= height;
  });
  shape(LINE, [46, y - 6], [549, y - 6], [549, y - 7], [46, y - 7]);

  // Totals: the amount stands out the way prices do on the website.
  y -= 26;
  for (const [label, value] of [["Totaal excl. btw", euro(i.exclCents)], [i.vat?.reverseCharge ? "Btw verlegd" : `Btw ${rateOf(i)}%`, euro(i.vatCents)]]) { put(336, y, label, 10, false, GREY); right(536, y, value, 10, true); y -= 17; }
  box(INK, 322, y - 38, 227, 44);
  put(336, y - 20, "Totaal incl. btw", 11, true, WHITE); right(536, y - 22, euro(i.totalCents), 19, true, ACCENT);
  put(336, y - 55, "Nog te betalen", 10, false, GREY); right(536, y - 55, euro(0), 10, true);

  // Thank you.
  shape(PURPLE, [46, y - 2], [50, y - 2], [50, y - 46], [46, y - 46]);
  put(60, y - 14, "Bedankt voor uw bestelling!", 15, true);
  put(60, y - 31, "Wij gaan voor u aan de slag.", 10, false, GREY);
  if (i.vat?.mention) put(46, 125, i.vat.mention, 9, true);
  put(46, 112, i.creditFor ? `Dit bedrag is terugbetaald (referentie ${i.paymentReference}).` : `Dit bedrag is betaald op ${day(i.paidDate)} (betalingsreferentie ${i.paymentReference}).`, 9, false, GREY);
  put(46, 99, "De elektronische factuur volgt via Peppol met hetzelfde factuurnummer.", 9, false, GREY);

  // Owner 29 Nov 2026: the invoice speaks as PunchSite. The legal company data the law requires stand once, small, at the foot.
  shape(LINE, [46, 63], [549, 63], [549, 62], [46, 62]);
  [[`${brand} is een handelsnaam van ${i.seller.name}${i.seller.legalForm ? " (" + i.seller.legalForm + ")" : ""}, ${i.seller.street}, ${i.seller.zip} ${i.seller.city}`],
    [`Ondernemingsnummer en btw ${shown(i.seller.enterpriseNumber)}`, i.seller.register || "", i.seller.iban ? "IBAN " + i.seller.iban : ""]]
    .flatMap(parts => wrap(parts.filter(Boolean).join("  |  "), 140)).forEach((line, n) => put(50, 50 - n * 9, line, 7, false, GREY));
  shape(ACCENT, [0, 0], [595, 0], [595, 14], [0, 24]);

  const stream = Buffer.from(ops.join("\n"), "latin1");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
  ].map(body => Buffer.from(body, "latin1"));
  objects.push(Buffer.concat([Buffer.from(`<< /Length ${stream.length} >>\nstream\n`), stream, Buffer.from("\nendstream")]));
  const parts = [Buffer.from("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n", "latin1")];
  const offsets: number[] = [];
  let size = parts[0].length;
  objects.forEach((body, n) => {
    const object = Buffer.concat([Buffer.from(`${n + 1} 0 obj\n`), body, Buffer.from("\nendobj\n")]);
    offsets.push(size); parts.push(object); size += object.length;
  });
  parts.push(Buffer.from(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(o => String(o).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${size}\n%%EOF\n`));
  return Buffer.concat(parts);
}

// ---------- Peppol BIS Billing 3.0 ----------
const xml = (text: string) => text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const tag = (name: string, value: string, attributes = "") => `<${name}${attributes}>${xml(value)}</${name}>`;
const money = (name: string, cents: number) => tag("cbc:" + name, amount(cents), ' currencyID="EUR"');
const taxScheme = "<cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>";
// EndpointID scheme 0208: Belgian enterprise number; 9944: Dutch VAT id (Peppol EAS code list).
const party = (p: Party) => "<cac:Party>"
  + tag("cbc:EndpointID", p.enterpriseNumber, foreign(p.enterpriseNumber) ? ' schemeID="9944"' : ' schemeID="0208"')
  + `<cac:PartyName>${tag("cbc:Name", p.tradeName || p.name)}</cac:PartyName>`
  + `<cac:PostalAddress>${tag("cbc:StreetName", p.street)}${tag("cbc:CityName", p.city)}${tag("cbc:PostalZone", p.zip)}<cac:Country><cbc:IdentificationCode>${foreign(p.enterpriseNumber) ? p.enterpriseNumber.slice(0, 2) : "BE"}</cbc:IdentificationCode></cac:Country></cac:PostalAddress>`
  + `<cac:PartyTaxScheme>${tag("cbc:CompanyID", vatNumber(p.enterpriseNumber))}${taxScheme}</cac:PartyTaxScheme>`
  + `<cac:PartyLegalEntity>${tag("cbc:RegistrationName", p.name)}${foreign(p.enterpriseNumber) ? "" : tag("cbc:CompanyID", p.enterpriseNumber, ' schemeID="0208"')}</cac:PartyLegalEntity>`
  + `<cac:Contact>${tag("cbc:ElectronicMail", p.email)}</cac:Contact></cac:Party>`;
// S: standard rate. AE: reverse charge (0%); its subtotal needs an exemption reason (EN 16931 BR-AE-10).
const category = (name: string, i: Invoice) => i.vat?.reverseCharge
  ? `<cac:${name}><cbc:ID>AE</cbc:ID><cbc:Percent>0</cbc:Percent>${name === "TaxCategory" ? tag("cbc:TaxExemptionReasonCode", "VATEX-EU-AE") + tag("cbc:TaxExemptionReason", i.vat.mention || "Reverse charge") : ""}${taxScheme}</cac:${name}>`
  : `<cac:${name}><cbc:ID>S</cbc:ID><cbc:Percent>${rateOf(i)}</cbc:Percent>${taxScheme}</cac:${name}>`;

export function invoiceUbl(i: Invoice): string {
  const doc = i.creditFor ? "CreditNote" : "Invoice", line = i.creditFor ? "CreditNoteLine" : "InvoiceLine", qty = i.creditFor ? "CreditedQuantity" : "InvoicedQuantity";
  return `<?xml version="1.0" encoding="UTF-8"?>\n<${doc} xmlns="urn:oasis:names:specification:ubl:schema:xsd:${doc}-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">`
    + tag("cbc:CustomizationID", "urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0")
    + tag("cbc:ProfileID", "urn:fdc:peppol.eu:2017:poacc:billing:01:1.0")
    + tag("cbc:ID", i.number) + tag("cbc:IssueDate", i.issueDate) + (i.creditFor ? tag("cbc:CreditNoteTypeCode", "381") : tag("cbc:DueDate", i.paidDate) + tag("cbc:InvoiceTypeCode", "380"))
    + tag("cbc:DocumentCurrencyCode", "EUR") + tag("cbc:BuyerReference", i.orderReference)
    + (i.creditFor ? `<cac:BillingReference><cac:InvoiceDocumentReference>${tag("cbc:ID", i.creditFor)}</cac:InvoiceDocumentReference></cac:BillingReference>` : "")
    + `<cac:AccountingSupplierParty>${party(i.seller)}</cac:AccountingSupplierParty>`
    + `<cac:AccountingCustomerParty>${party(i.buyer)}</cac:AccountingCustomerParty>`
    + `<cac:Delivery>${tag("cbc:ActualDeliveryDate", i.paidDate)}</cac:Delivery>`
    // 68: paid through an online payment service.
    + `<cac:PaymentMeans><cbc:PaymentMeansCode>68</cbc:PaymentMeansCode>${tag("cbc:PaymentID", i.paymentReference)}</cac:PaymentMeans>`
    + `<cac:TaxTotal>${money("TaxAmount", i.vatCents)}<cac:TaxSubtotal>${money("TaxableAmount", i.exclCents)}${money("TaxAmount", i.vatCents)}${category("TaxCategory", i)}</cac:TaxSubtotal></cac:TaxTotal>`
    + `<cac:LegalMonetaryTotal>${money("LineExtensionAmount", i.exclCents)}${money("TaxExclusiveAmount", i.exclCents)}${money("TaxInclusiveAmount", i.totalCents)}${money("PrepaidAmount", i.totalCents)}${money("PayableAmount", 0)}</cac:LegalMonetaryTotal>`
    + i.lines.map((l, n) => `<cac:${line}>${tag("cbc:ID", String(n + 1))}${tag("cbc:" + qty, String(l.quantity), ' unitCode="C62"')}${money("LineExtensionAmount", l.unitCents * l.quantity)}<cac:Item>${tag("cbc:Name", l.description)}${category("ClassifiedTaxCategory", i)}</cac:Item><cac:Price>${money("PriceAmount", l.unitCents)}</cac:Price></cac:${line}>`).join("")
    + `</${doc}>\n`;
}

// ---------- overview and ZIP ----------
// A customer's name starting with = + - @ must not run as a formula in a spreadsheet.
const cell = (value: string) => `"${(/^[=+\-@\t\r]/.test(value) ? "'" : "") + value.replace(/"/g, '""')}"`;
export function overviewCsv(invoices: Invoice[]): string {
  const rows = [["Factuurnummer", "Factuurdatum", "Betaald op", "Klant", "Btw nummer klant", "Excl btw", "Btw", "Incl btw", "Bestelling", "Betalingsreferentie"],
    ...invoices.map(i => [i.number, day(i.issueDate), day(i.paidDate), i.buyer.name, vatNumber(i.buyer.enterpriseNumber), ...[i.exclCents, i.vatCents, i.totalCents].map(c => amount(c).replace(".", ",")), i.orderReference, i.paymentReference])];
  // The byte order mark keeps accents right in Excel.
  return "﻿" + rows.map(r => r.map(cell).join(";")).join("\r\n") + "\r\n";
}

/** A ZIP without compression: invoices are small and this needs no library. */
export function zip(files: { name: string; data: Buffer }[]): Buffer {
  const body: Buffer[] = [], directory: Buffer[] = [];
  let offset = 0;
  for (const file of files) {
    const name = Buffer.from(file.name, "utf8"), crc = crc32(file.data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(0x21, 12);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(file.data.length, 18); local.writeUInt32LE(file.data.length, 22); local.writeUInt16LE(name.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(20, 4); entry.writeUInt16LE(20, 6); entry.writeUInt16LE(0x0800, 8); entry.writeUInt16LE(0x21, 14);
    entry.writeUInt32LE(crc, 16); entry.writeUInt32LE(file.data.length, 20); entry.writeUInt32LE(file.data.length, 24); entry.writeUInt16LE(name.length, 28); entry.writeUInt32LE(offset, 42);
    body.push(local, name, file.data); directory.push(entry, name);
    offset += local.length + name.length + file.data.length;
  }
  const central = Buffer.concat(directory), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(central.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...body, central, end]);
}
