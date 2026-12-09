// From a paid PunchSite order to its invoice. The order mail only names the payment: whether it is paid, how much and
// by whom comes from Mollie itself, so a forged mail can never create an invoice or use up a number.
import { createInvoice } from "./invoices";
import { event } from "./store";
import { localOfficeTime } from "./office-clock";
import { teamCompany } from "./ventures-company";

// The website's prices (owner 29 Nov 2026), excl. VAT in cents. A difference with what was paid stops the invoice.
const PACKAGES: Record<string, [string, number]> = { basic: ["Website Basic (4 pagina's)", 17500], professional: ["Website Professional (7 tot 12 pagina's)", 21900], ultra: ["Website Ultra (tot 35 pagina's)", 29900] };
const EXTRAS: Record<string, [string, number]> = { "3d": ["3D animatie", 5000], film: ["Bewegende film", 9900], ads: ["Google Ads optimalisatie", 17900] };
const REGION_CENTS = 1900;

export type InvoiceOutcome = { status: "created" | "existing"; number: string } | { status: "waiting"; reason: string };
type Payment = { status?: string; mode?: string; paidAt?: string; amount?: { value?: string; currency?: string }; amountRefunded?: { value?: string }; metadata?: Record<string, unknown> };

const text = (value: unknown) => (typeof value === "string" ? value : "");
/** Same rule as the website: every named region is one page, doubles count once. */
const regions = (value: unknown) => [...new Map(text(value).split(/[,;\n]/).map(r => r.trim()).filter(Boolean).map(r => [r.toLowerCase(), r])).values()];

export async function invoicePaidOrder(reference: string, mailText: string, fetcher: typeof fetch = fetch, key = process.env.MOLLIE_API_KEY): Promise<InvoiceOutcome> {
  const waiting = (reason: string): InvoiceOutcome => ({ status: "waiting", reason });
  if (!key) return waiting("De agency heeft nog geen Mollie-sleutel om de betaling te controleren.");
  const id = mailText.match(/Mollie (tr_[A-Za-z0-9]{4,64})\b/)?.[1];
  if (!id) return waiting("In de bestelmail staat geen betalingsnummer.");
  const response = await fetcher("https://api.mollie.com/v2/payments/" + id, { headers: { Authorization: "Bearer " + key }, signal: AbortSignal.timeout(10000) });
  if (!response.ok) return waiting("Mollie kon de betaling niet bevestigen (" + response.status + ").");
  const payment = await response.json() as Payment, m = payment.metadata || {};
  if (payment.status !== "paid" || !payment.paidAt) return waiting("Volgens Mollie is deze bestelling niet betaald.");
  // A test payment must never take a number from the legal series.
  if (payment.mode !== "live") return waiting("Dit was een testbetaling; daarvoor komt geen factuur.");
  if (m.merk !== "punchsite" || m.ref !== reference) return waiting("De betaling hoort niet bij deze bestelling.");
  if (Number(payment.amountRefunded?.value || 0) > 0 || payment.amount?.currency !== "EUR") return waiting("De betaling is (deels) terugbetaald of niet in euro; kijk dit zelf na.");
  const pack = PACKAGES[text(m.pakket)], extras = Array.isArray(m.extras) ? m.extras.map(e => EXTRAS[text(e)]) : [];
  if (!pack || extras.some(e => !e)) return waiting("De agency kent dit pakket of deze extra niet.");
  const places = regions(m.regios);
  const lines = [pack, ...extras].map(([description, unitCents]) => ({ description, quantity: 1, unitCents }));
  if (places.length) lines.push({ description: ("Extra SEO regiopagina: " + places.join(", ")).slice(0, 200), quantity: places.length, unitCents: REGION_CENTS });
  const { invoice, created } = await createInvoice({
    orderReference: reference, paymentReference: id, paidDate: localOfficeTime(new Date(payment.paidAt)).day,
    buyer: { name: text(m.onderneming), enterpriseNumber: text(m.btwnummer), street: text(m.straat), zip: text(m.postcode), city: text(m.gemeente), email: text(m.email) },
    lines, paidCents: Math.round(Number(payment.amount.value) * 100),
  });
  return { status: created ? "created" : "existing", number: invoice.number };
}

/** For the mail intake: records what happened and never stops the handling of the order itself. */
export async function recordOrderInvoice(reference: string, mailText: string) {
  let outcome: InvoiceOutcome;
  try { outcome = await invoicePaidOrder(reference, mailText); }
  catch (error) { outcome = { status: "waiting", reason: String((error as Error).message).slice(0, 300) }; }
  if (outcome.status === "existing") return outcome;
  await event("reason" in outcome
    ? { companyId: await teamCompany("ventures-online"), kind: "invoice_waiting", message: "Nog geen factuur voor bestelling " + reference + ": " + outcome.reason }
    : { companyId: await teamCompany("ventures-online"), kind: "invoice_created", message: "Factuur " + outcome.number + " gemaakt voor bestelling " + reference + ". Ze is nog niet verstuurd." });
  return outcome;
}
