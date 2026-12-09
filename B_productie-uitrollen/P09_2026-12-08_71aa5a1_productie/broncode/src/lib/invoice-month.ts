// Once a month the agency sends the owner the "folder" of last month's PunchSite invoices as one ZIP (owner
// 29 Nov 2026): PDFs, Peppol XML and an overview. He books them officially himself. Sent once; an uncertain
// delivery is never repeated by itself.
import { query, one } from "./db";
import { event } from "./store";
import { localOfficeTime } from "./office-clock";
import { openCommunicationSecret } from "./communication-security";
import { transportFor, type Mailbox } from "./communications";
import { monthZip, invoicesOfMonth } from "./invoices";
import { amount } from "./invoice-files";
import type { MailCredentials, MailTransport } from "./mail-transport";
import { teamCompany } from "./ventures-company";

export const OWNER = "info@gevelzorg.be";
// Only info@ of PunchSite: bestellingen@punchsite.be only receives orders (owner 29 Nov 2026).
const SENDERS = ["mail-punchsite"];

export function previousMonth(day: string) {
  const [year, month] = day.split("-").map(Number);
  return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, "0")}`;
}

export async function sendInvoiceMonth(transport?: MailTransport, today = localOfficeTime().day) {
  const month = previousMonth(today), key = "invoice_month:" + month;
  if (await one("SELECT key FROM settings WHERE key=$1", [key])) return { status: "done" as const, month };
  const invoices = await invoicesOfMonth(month);
  if (!invoices.length) return { status: "empty" as const, month };
  let box: Mailbox | undefined;
  for (const id of SENDERS) box ||= await one<Mailbox>("SELECT * FROM agency_mailboxes WHERE id=$1 AND status='connected' AND credentials IS NOT NULL", [id]);
  if (!box) return { status: "no_mailbox" as const, month }; // tried again at the next check
  const data = (await monthZip(month))!;
  const total = invoices.reduce((sum, i) => sum + i.totalCents, 0), vat = invoices.reduce((sum, i) => sum + i.vatCents, 0);
  // Claim the month first: two checks at the same time send one mail.
  const claimed = await query("INSERT INTO settings(key,value) VALUES($1,$2::jsonb) ON CONFLICT(key) DO NOTHING RETURNING key", [key, JSON.stringify({ status: "sending", at: new Date().toISOString() })]);
  if (!claimed.length) return { status: "done" as const, month };
  const mark = (status: string) => query("UPDATE settings SET value=$2::jsonb WHERE key=$1", [key, JSON.stringify({ status, at: new Date().toISOString(), count: invoices.length })]);
  try {
    await (transport || transportFor(box)).send(openCommunicationSecret<MailCredentials>(box.credentials!), {
      id: "invoice-month-" + month, email: box.email, name: "PunchSite", recipient: OWNER,
      subject: `PunchSite facturen ${month}: ${invoices.length} stuks`,
      body: [`In de bijlage zit het mapje van ${month}: per factuur een pdf en een Peppol-bestand, plus een overzicht voor Excel.`, "",
        `Aantal facturen: ${invoices.length}`, `Totaal incl. btw: € ${amount(total).replace(".", ",")}`, `Waarvan btw: € ${amount(vat).replace(".", ",")}`, "",
        "Te doen: breng ze officieel in en verstuur ze via Peppol met hetzelfde factuurnummer, vóór de 15de van deze maand."].join("\n"),
      attachments: [{ filename: `punchsite-facturen-${month}.zip`, content: data, contentType: "application/zip" }],
    });
  } catch (error) {
    await mark("uncertain");
    await event({ companyId: await teamCompany("ventures-online"), kind: "invoice_month_uncertain", message: "Het factuurmapje van " + month + " is mogelijk niet aangekomen; het wordt niet vanzelf opnieuw verstuurd." });
    console.error("invoice month:", month, (error as Error).message);
    return { status: "uncertain" as const, month };
  }
  await mark("sent");
  await event({ companyId: await teamCompany("ventures-online"), kind: "invoice_month_sent", message: "Factuurmapje van " + month + " (" + invoices.length + " facturen) naar " + OWNER + " verstuurd." });
  return { status: "sent" as const, month, count: invoices.length };
}
