// From a paid PunchSite order to its invoice. The order mail only names the payment: whether it is paid, how much and
// by whom comes from Mollie itself, so a forged mail can never create an invoice or use up a number.
import { createInvoice } from "./invoices";
import { event } from "./store";
import { localOfficeTime } from "./office-clock";
import { teamCompany } from "./ventures-company";
import { checkVies, vatTreatment, SUPPORTED_COUNTRIES, type VatCountry } from "./punchsite-vat";

// The website's prices (owner 29 Nov 2026), excl. VAT in cents. A difference with what was paid stops the invoice.
const PACKAGES: Record<string, [string, number]> = { basic: ["Website Basic (4 pagina's)", 17500], professional: ["Website Professional (7 tot 12 pagina's)", 21900], ultra: ["Website Ultra (tot 35 pagina's)", 29900] };
// Extras, owner decision 29 Nov 2026 (evening): film now EUR 49, plus rush, extra page, Google Business Profile, language.
export const EXTRAS: Record<string, [string, number]> = { "3d": ["3D animatie", 5000], film: ["Bewegende film", 4900], ads: ["Google Ads optimalisatie", 17900],
  spoed: ["Spoed: eerste voorbeeld binnen 1 werkdag", 3900], pagina: ["Extra pagina", 1900], gbp: ["Google Bedrijfsprofiel klaarzetten", 3900], taal: ["Extra taal", 4900] };
const REGION_CENTS = 1900;
/**
 * The ordered extras with their quantities. An extra may appear several times in `extras`; a count field
 * (`paginas`) or a language list (`talen`: "FR, EN" or an array) wins over repetition when present.
 */
export function orderExtras(m: Record<string, unknown>) {
  const list = Array.isArray(m.extras) ? m.extras.map(e => text(e).toLowerCase().trim()).filter(Boolean) : [];
  const counts: Record<string, number> = {}, unknown: string[] = [];
  for (const e of list) { if (EXTRAS[e]) counts[e] = (counts[e] || 0) + 1; else unknown.push(e); }
  // The website sends the number of extra pages as metadata.paginas (whole number 0 to 20), with or without "pagina" in
  // extras (session Mollie, 29 Nov 2026). An invalid number is an unknown extra: the invoice stops instead of guessing.
  if (m.paginas !== undefined && m.paginas !== null && m.paginas !== "") {
    const pages = Number(m.paginas);
    if (!Number.isInteger(pages) || pages < 0 || pages > 20) unknown.push("paginas=" + String(m.paginas).slice(0, 10));
    else if (pages > 0) counts.pagina = pages; else delete counts.pagina;
  }
  const languages = [...new Set((Array.isArray(m.talen) ? m.talen.map(text) : text(m.talen).split(/[,;\s]+/)).map(l => l.trim().toUpperCase()).filter(l => /^[A-Z]{2}$/.test(l)))];
  if (counts.taal && languages.length) counts.taal = languages.length;
  return { counts, unknown, languages, rush: Boolean(counts.spoed), extraPages: counts.pagina || 0, businessProfile: Boolean(counts.gbp) };
}

export type InvoiceOutcome = { status: "created" | "existing"; number: string } | { status: "waiting"; reason: string };
type Payment = { status?: string; mode?: string; paidAt?: string; amount?: { value?: string; currency?: string }; amountRefunded?: { value?: string }; metadata?: Record<string, unknown> };

const text = (value: unknown) => (typeof value === "string" ? value : "");
/** Same rule as the website: every named region is one page, doubles count once. */
const regions = (value: unknown) => [...new Map(text(value).split(/[,;\n]/).map(r => r.trim()).filter(Boolean).map(r => [r.toLowerCase(), r])).values()];

type VerifiedPayment = Payment & { paidAt: string; amount: { value: string; currency: string } };
export type PaymentProof = { ok: true; id: string; live: boolean; payment: VerifiedPayment } | { ok: false; reason: string };
/**
 * Payment proof for a PunchSite order, straight from Mollie (owner 29 Nov 2026: "er moet intern een betaalbewijs
 * zijn"). The order mail only names the payment id; anyone can send a mail with the subject "Betaalde bestelling".
 * Nothing starts for the customer (studio, confirmation, AI, invoice) without this proof. A test payment counts only
 * when the agency itself runs on a Mollie test key, and never gives an invoice.
 */
export async function verifyPaidOrder(reference: string, mailText: string, fetcher: typeof fetch = fetch, key = process.env.MOLLIE_API_KEY): Promise<PaymentProof> {
  const no = (reason: string): PaymentProof => ({ ok: false, reason });
  if (!key) return no("De agency heeft nog geen Mollie-sleutel om de betaling te controleren.");
  const id = mailText.match(/Mollie (tr_[A-Za-z0-9]{4,64})\b/)?.[1];
  if (!id) return no("In de bestelmail staat geen betalingsnummer.");
  let response: Response;
  try { response = await fetcher("https://api.mollie.com/v2/payments/" + id, { headers: { Authorization: "Bearer " + key }, signal: AbortSignal.timeout(10000) }); }
  catch { return no("Mollie was niet bereikbaar; de betaling is niet gecontroleerd."); }
  if (!response.ok) return no("Mollie kon de betaling niet bevestigen (" + response.status + ").");
  const payment = await response.json().catch(() => ({})) as Payment, m = payment.metadata || {};
  if (payment.status !== "paid" || !payment.paidAt) return no("Volgens Mollie is deze bestelling niet betaald.");
  if (m.merk !== "punchsite" || m.ref !== reference) return no("De betaling hoort niet bij deze bestelling.");
  if (Number(payment.amountRefunded?.value || 0) > 0 || payment.amount?.currency !== "EUR" || !payment.amount.value) return no("De betaling is (deels) terugbetaald of niet in euro; kijk dit zelf na.");
  const live = payment.mode === "live";
  if (!live && !key.startsWith("test_")) return no("Dit was een testbetaling; die start niets op de echte agency.");
  return { ok: true, id, live, payment: payment as VerifiedPayment };
}

/** Address and VAT number the customer sent after payment ("Gegevens PS…" mail); Mollie's metadata is not updated. */
export type LateDetails = Partial<Record<"btwnummer" | "straat" | "postcode" | "gemeente", string>>;
export async function invoicePaidOrder(reference: string, mailText: string, fetcher: typeof fetch = fetch, key = process.env.MOLLIE_API_KEY, late: LateDetails = {}): Promise<InvoiceOutcome> {
  const waiting = (reason: string): InvoiceOutcome => ({ status: "waiting", reason });
  const proof = await verifyPaidOrder(reference, mailText, fetcher, key);
  if (!proof.ok) return waiting(proof.reason);
  // A test payment must never take a number from the legal series.
  if (!proof.live) return waiting("Dit was een testbetaling; daarvoor komt geen factuur.");
  const { id, payment } = proof, m: Record<string, unknown> = { ...payment.metadata };
  for (const [field, value] of Object.entries(late)) if (!text(m[field]).trim() && value?.trim()) m[field] = value.trim();
  // The short order form asks address and VAT number after payment: the invoice waits for them, the studio does not.
  if (![m.onderneming, m.btwnummer, m.straat, m.postcode, m.gemeente].every(v => text(v).trim())) return waiting("Adres of btw-nummer van de klant ontbreekt nog; de factuur volgt zodra ze er zijn.");
  const pack = PACKAGES[text(m.pakket)], order = orderExtras(m);
  if (!pack || order.unknown.length) return waiting("De agency kent dit pakket of deze extra niet" + (order.unknown.length ? " (" + order.unknown.join(", ") + ")" : "") + ".");
  // Masterprompt 30 Nov 2026: the shared VAT rule. Belgium (and every order without "land") stays the 21% it always was.
  // Another country: VIES is asked here, number, time and reference go on the invoice; the treatment must match what
  // Mollie received, otherwise createInvoice stops on AMOUNT_MISMATCH and the owner looks.
  const country = (text(m.land).trim().toUpperCase() || "BE");
  let vat: Parameters<typeof createInvoice>[0]["vat"];
  if (country !== "BE") {
    if (!SUPPORTED_COUNTRIES.includes(country as VatCountry)) return waiting("Bestelling uit " + country.slice(0, 2) + ": de btw-regel beslist Brecht met de boekhouder.");
    const vies = await checkVies(text(m.btwnummer), country as VatCountry, fetcher);
    const rule = vatTreatment({ customerType: text(m.klanttype) === "consumer" ? "consumer" : "business", country, vies });
    if (rule.kind === "handmatig") return waiting(rule.reason);
    vat = { rate: rule.rate as 0 | 21, reverseCharge: rule.reverseCharge, mention: rule.mention, vies: { status: vies.status, checkedAt: vies.checkedAt, reference: vies.reference } };
    if (vies.status === "geldig") m.btwnummer = vies.country + vies.number;
  }
  const places = regions(m.regios);
  const lines = [{ description: pack[0], quantity: 1, unitCents: pack[1] }];
  for (const [key, quantity] of Object.entries(order.counts)) {
    const [description, cents] = EXTRAS[key];
    // 3D is included in Ultra (owner 29 Nov 2026): shown on the invoice at EUR 0.
    lines.push({ description: key === "taal" && order.languages.length ? description + ": " + order.languages.join(", ") : description + (key === "3d" && text(m.pakket) === "ultra" ? " (inbegrepen in Ultra)" : ""),
      quantity, unitCents: key === "3d" && text(m.pakket) === "ultra" ? 0 : cents });
  }
  if (places.length) lines.push({ description: ("Extra SEO regiopagina: " + places.join(", ")).slice(0, 200), quantity: places.length, unitCents: REGION_CENTS });
  const { invoice, created } = await createInvoice({
    orderReference: reference, paymentReference: id, paidDate: localOfficeTime(new Date(payment.paidAt)).day,
    buyer: { name: text(m.onderneming), enterpriseNumber: text(m.btwnummer), street: text(m.straat), zip: text(m.postcode), city: text(m.gemeente), email: text(m.email) },
    lines, paidCents: Math.round(Number(payment.amount.value) * 100), ...(vat ? { vat } : {}),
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
    : { companyId: await teamCompany("ventures-online"), kind: "invoice_created", message: "Factuur " + outcome.number + " gemaakt voor bestelling " + reference + "." });
  return outcome;
}
