// Gedeelde prospectlijsten (eigenaar 8 dec 2026): "KeukensVoordeel kan dezelfde B2B-lijsten als GevelZorg bewandelen,
// juist niet dezelfde prospect tegelijk benaderen". Elke onderneming mag hetzelfde bedrijf in haar eigen CRM hebben,
// maar een introductie gaat pas weg als geen andere onderneming van de agency dat bedrijf (zelfde domein):
//  * de afgelopen SHARED_POOL_DAYS dagen een eerste mail stuurde, of
//  * nu in gesprek heeft (antwoord, interesse, afspraak).
// Na die rustperiode zonder gesprek mag het volgende merk zijn eigen aanbod voorstellen. Een afmelding blijft voor alle
// ondernemingen gelden via de suppressielijst, los van deze regel.
export const SHARED_POOL_DAYS = 45;
export const IN_CONVERSATION = ["replied", "interested", "meeting"] as const;

/** SQL condition on lead alias `l`: no other company of the agency is approaching or talking to this company now. */
export const FREE_IN_SHARED_POOL_SQL = `NOT EXISTS(SELECT 1 FROM leads other WHERE other.canonical_domain=l.canonical_domain AND other.company_id<>l.company_id
  AND (other.status IN (${IN_CONVERSATION.map(s => "'" + s + "'").join(",")})
   OR EXISTS(SELECT 1 FROM communication_outbox sent WHERE sent.idempotency_key='first-outreach:'||other.id AND sent.status IN ('approved','sending','sent','uncertain') AND COALESCE(sent.approved_at,sent.created_at)>now()-interval '${SHARED_POOL_DAYS} days')))`;

/** Pure version of the same rule, for tests and the dashboard. */
export function freeInSharedPool(others: { status: string; lastIntroAt: Date | null }[], now = new Date()) {
  return !others.some(o => (IN_CONVERSATION as readonly string[]).includes(o.status)
    || (o.lastIntroAt !== null && now.getTime() - o.lastIntroAt.getTime() < SHARED_POOL_DAYS * 86_400_000));
}
