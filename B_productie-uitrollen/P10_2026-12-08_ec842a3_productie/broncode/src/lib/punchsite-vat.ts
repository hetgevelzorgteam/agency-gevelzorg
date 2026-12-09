// PunchSite VAT (masterprompt 30 Nov 2026, chat B): one shared rule for customer type, country and VAT number, used by
// checkout, Mollie amount and invoice, so all three come to the same final amount. Pure functions plus one VIES call;
// no database, no dependencies, so the website (Zorg-merken/online-merken/server/bestel-kern.js) can port it 1:1.
//
// What this file decides is ONLY the mechanical rule the owner already uses (Belgian 21%, Belgian rounding) plus the
// textbook EU B2B reverse charge for a VIES-valid business in another member state. Everything fiscal beyond that
// (OSS above the EUR 10 000 threshold, place of supply of hosting or bundles, consumer route outside BE/NL) is a
// question for the accountant and returns "handmatig" instead of a guess. See docs/online-handel/masterprompt/B-bestelketen.md.

export type CustomerType = "business" | "consumer";
export type VatCountry = "BE" | "NL";
export const SUPPORTED_COUNTRIES: readonly VatCountry[] = ["BE", "NL"];
/** Belgian standard rate; the seller is Belgian, so every non-reverse-charge sale here uses it. */
export const BE_RATE = 21;
export const SELLER_VAT = { country: "BE" as const, number: "0799832009" };

export type ViesStatus = "geldig" | "ongeldig" | "ontbrekend" | "onbereikbaar";
/** What is stored as proof of the VIES check: number, time and VIES consultation reference. */
export type ViesCheck = { status: ViesStatus; country: string; number: string; checkedAt: string; reference: string | null; name?: string; error?: string };

/** Belgian enterprise number: ten digits, the last two check the first eight (modulo 97). */
const beNumber = (digits: string) => /^[01]\d{9}$/.test(digits) && 97 - (Number(digits.slice(0, 8)) % 97) === Number(digits.slice(8));
/** Dutch VAT id (btw-id): 9 digits, "B", 2 digits. The checksum differs between old and new ids, so VIES decides. */
const nlNumber = (body: string) => /^\d{9}B\d{2}$/.test(body);

/**
 * Normalises what a customer typed ("BE 0799.832.009", "nl123456789b01") to country plus bare number, or null when the
 * format is impossible. A missing prefix is read as the given country. Format only: validity is VIES' answer.
 */
export function parseVatNumber(raw: string, country: VatCountry): { country: VatCountry; number: string } | null {
  const text = String(raw || "").toUpperCase().replace(/[\s.\-]/g, "");
  if (!text) return null;
  const prefix = text.slice(0, 2), withPrefix = prefix === "BE" || prefix === "NL";
  const cc = (withPrefix ? prefix : country) as VatCountry, body = withPrefix ? text.slice(2) : text;
  if (cc !== country) return null; // a Dutch number with a Belgian address (or the reverse) is for the owner to look at
  if (cc === "BE") { const digits = body.length === 9 ? "0" + body : body; return beNumber(digits) ? { country: cc, number: digits } : null; }
  return nlNumber(body) ? { country: cc, number: body } : null;
}
export const vatId = (v: { country: string; number: string }) => v.country + v.number;

/**
 * Asks VIES (the EU service, ec.europa.eu) whether the number is valid. With our own number as requester, VIES returns
 * a consultation reference (requestIdentifier) that is the legal proof of the check. Never throws: an outage is
 * "onbereikbaar", a missing number "ontbrekend".
 */
export async function checkVies(raw: string, country: VatCountry, fetcher: typeof fetch = fetch, now = () => new Date()): Promise<ViesCheck> {
  const checkedAt = now().toISOString();
  const parsed = parseVatNumber(raw, country);
  if (!String(raw || "").trim()) return { status: "ontbrekend", country, number: "", checkedAt, reference: null };
  if (!parsed) return { status: "ongeldig", country, number: String(raw).slice(0, 20), checkedAt, reference: null, error: "Formaat klopt niet." };
  let response: Response;
  try {
    response = await fetcher("https://ec.europa.eu/taxation_customs/vies/rest-api/check-vat-number", {
      method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, signal: AbortSignal.timeout(10000),
      body: JSON.stringify({ countryCode: parsed.country, vatNumber: parsed.number, requesterMemberStateCode: SELLER_VAT.country, requesterNumber: SELLER_VAT.number }),
    });
  } catch { return { status: "onbereikbaar", ...parsed, checkedAt, reference: null, error: "VIES niet bereikbaar." }; }
  const body = await response.json().catch(() => ({})) as { valid?: unknown; requestDate?: string; requestIdentifier?: string; name?: string; errorWrappers?: { error?: string }[]; userError?: string };
  const error = body.errorWrappers?.[0]?.error || (body.userError && !["VALID", "INVALID"].includes(body.userError) ? body.userError : "");
  if (!response.ok || error || typeof body.valid !== "boolean")
    return { status: "onbereikbaar", ...parsed, checkedAt, reference: null, error: (error || "HTTP " + response.status).slice(0, 60) };
  return { status: body.valid ? "geldig" : "ongeldig", ...parsed, checkedAt: body.requestDate || checkedAt, reference: body.requestIdentifier || null, ...(body.name && body.name !== "---" ? { name: body.name.slice(0, 120) } : {}) };
}

export type VatTreatment =
  | { kind: "standard"; rate: number; reverseCharge: false; mention: null; recheck: boolean; note: string }
  | { kind: "reverse_charge"; rate: 0; reverseCharge: true; mention: string; recheck: false; note: string }
  | { kind: "handmatig"; reason: string };

/** The invoice mention for an intra-EU B2B service (Btw-richtlijn art. 44 and 196). Exact wording: accountant. */
export const REVERSE_CHARGE_MENTION = "Btw verlegd: de afnemer is de btw verschuldigd (art. 196 Richtlijn 2006/112/EG).";

/**
 * The VAT rule for one sale. BE: always 21% (B2B and B2C, the Belgian number is still checked for the invoice).
 * NL business with a VIES-valid number: reverse charge, 0% with the mention. NL without a valid number counts as a
 * consumer: Belgian 21% (valid below the EU distance-sales threshold; the accountant confirms). VIES unreachable: 21%
 * now, marked for a recheck, never a guess in the customer's favour. Other countries: the owner decides by hand.
 */
export function vatTreatment(input: { customerType: CustomerType; country: string; vies?: ViesCheck | null }): VatTreatment {
  const country = String(input.country || "").toUpperCase();
  if (!SUPPORTED_COUNTRIES.includes(country as VatCountry)) return { kind: "handmatig", reason: "Land " + (country || "onbekend") + " wordt nog niet automatisch verwerkt; Brecht en de boekhouder beslissen." };
  const standard = (note: string, recheck = false): VatTreatment => ({ kind: "standard", rate: BE_RATE, reverseCharge: false, mention: null, recheck, note });
  if (country === "BE") return standard(input.customerType === "business" ? "Belgische onderneming: 21% btw." : "Belgische consument: 21% btw.");
  if (input.customerType === "consumer") return standard("Nederlandse consument: Belgische 21% btw (onder de EU-drempel van EUR 10 000, na te kijken door de boekhouder).");
  const status = input.vies?.status || "ontbrekend";
  if (status === "geldig") return { kind: "reverse_charge", rate: 0, reverseCharge: true, mention: REVERSE_CHARGE_MENTION, recheck: false, note: "Nederlandse onderneming met geldig btw-nummer (VIES " + (input.vies?.reference || "zonder referentie") + "): btw verlegd." };
  if (status === "onbereikbaar") return standard("VIES was niet bereikbaar: 21% aangerekend, opnieuw controleren; bij een geldig nummer volgt een creditnota en een factuur met verlegging.", true);
  return standard("Nederlandse onderneming zonder geldig btw-nummer (" + status + "): behandeld als consument, 21% btw.");
}

export type VatAmounts = { exclCents: number; vatCents: number; totalCents: number; rate: number; reverseCharge: boolean; mention: string | null };
/** Same rounding as the website and the invoice: VAT on the total excl., rounded half up to the cent. */
export function vatAmounts(lines: { quantity: number; unitCents: number }[], treatment: VatTreatment): VatAmounts {
  if (treatment.kind === "handmatig") throw new Error("VAT_MANUAL: " + treatment.reason);
  for (const l of lines) if (!Number.isInteger(l.quantity) || !Number.isInteger(l.unitCents) || l.quantity < 0 || l.unitCents < 0) throw new Error("VAT_LINE: aantal en prijs moeten gehele, positieve getallen zijn.");
  const exclCents = lines.reduce((sum, l) => sum + l.quantity * l.unitCents, 0);
  const vatCents = Math.round((exclCents * treatment.rate) / 100);
  return { exclCents, vatCents, totalCents: exclCents + vatCents, rate: treatment.rate, reverseCharge: treatment.reverseCharge, mention: treatment.mention };
}

/**
 * A (partial) refund as a credit note: the refunded amount incl. VAT split back into excl. and VAT at the invoice's
 * rate, so that a full refund gives exactly the invoice amounts back (no cent left over).
 */
export function creditAmounts(invoice: { exclCents: number; vatCents: number; totalCents: number; rate: number }, refundCents: number): VatAmounts {
  if (!Number.isInteger(refundCents) || refundCents <= 0 || refundCents > invoice.totalCents) throw new Error("CREDIT_AMOUNT: terugbetaling moet tussen 1 cent en het factuurbedrag liggen.");
  if (refundCents === invoice.totalCents) return { exclCents: invoice.exclCents, vatCents: invoice.vatCents, totalCents: invoice.totalCents, rate: invoice.rate, reverseCharge: invoice.rate === 0, mention: null };
  const exclCents = Math.round((refundCents * 100) / (100 + invoice.rate));
  return { exclCents, vatCents: refundCents - exclCents, totalCents: refundCents, rate: invoice.rate, reverseCharge: invoice.rate === 0, mention: null };
}

/** The euro string Mollie expects ("217.79"), from the same cents the invoice uses. */
export const mollieValue = (cents: number) => (cents / 100).toFixed(2);
