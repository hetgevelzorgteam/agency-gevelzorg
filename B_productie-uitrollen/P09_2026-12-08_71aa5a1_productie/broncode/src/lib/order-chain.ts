// The PunchSite order chain by order number (masterprompt 30 Nov 2026, chat B): request, order, Mollie status, build
// assignment, confirmation and invoice, all found from one reference "PS…". A paid order starts from Mollie's own
// answer, not from a mail: the mail can be late, lost or forged, Mollie cannot. Every step is idempotent (unique keys
// in the database, one lock per order), so a retried or doubled Mollie notice never gives a second build or invoice.
import { query, one, database, withDatabaseLock } from "./db";
import { event } from "./store";
import { teamCompany } from "./ventures-company";
import { emailAddress } from "./communication-security";

const MOLLIE = "https://api.mollie.com/v2";
export const REFERENCE = /^PS[0-9A-F]{8}$/;
export const PAYMENT_ID = /^tr_[A-Za-z0-9]{4,64}$/;
/** A paid order with no build assignment after this long counts as stuck. */
export const STUCK_AFTER_MINUTES = 20;

type MolliePayment = { id?: string; status?: string; mode?: string; paidAt?: string; amount?: { value?: string; currency?: string }; amountRefunded?: { value?: string }; metadata?: Record<string, unknown> };
const text = (v: unknown) => (typeof v === "string" ? v : "");
const auth = (key: string) => ({ Authorization: "Bearer " + key });

// ---- 1. Mollie configuration, without ever showing the key ---------------------------------------------------------
export type MollieReadiness = { level: "werkt" | "koppeling_nodig" | "fout"; keyName: "MOLLIE_API_KEY"; destination: string; mode: "live" | "test" | null; profile?: { name: string; website: string; status: string; mode: string }; problem?: string };
/**
 * Account, profile and authentication of the agency's Mollie key: one GET /v2/profiles/me (Mollie docs, "Get current
 * profile", works with an API key). Returns only mode, profile name, website and verification status. The key itself,
 * or any part of it beyond "live"/"test", never leaves this function.
 */
export async function mollieReadiness(key = process.env.MOLLIE_API_KEY, fetcher: typeof fetch = fetch, destination = "Vercel-project agency-de-lille, Environment Variables, Production"): Promise<MollieReadiness> {
  const base = { keyName: "MOLLIE_API_KEY" as const, destination };
  if (!key) return { ...base, level: "koppeling_nodig", mode: null, problem: "Eigenaar: zet MOLLIE_API_KEY (live_…, uit Mollie, Ontwikkelaars, API-sleutels, profiel PunchSite) in " + destination + " en herstart de uitrol." };
  const mode = key.startsWith("live_") ? "live" : key.startsWith("test_") ? "test" : null;
  if (!mode) return { ...base, level: "fout", mode, problem: "De waarde van MOLLIE_API_KEY begint niet met live_ of test_; een organisatietoken of profiel-id werkt hier niet." };
  let response: Response;
  try { response = await fetcher(MOLLIE + "/profiles/me", { headers: auth(key), signal: AbortSignal.timeout(10000) }); }
  catch { return { ...base, level: "fout", mode, problem: "Mollie was niet bereikbaar; niets gecontroleerd." }; }
  if (response.status === 401) return { ...base, level: "fout", mode, problem: "Mollie weigert de sleutel (401): ingetrokken of verkeerd gekopieerd. Eigenaar: nieuwe sleutel zetten." };
  if (!response.ok) return { ...base, level: "fout", mode, problem: "Mollie antwoordde " + response.status + "." };
  const p = await response.json().catch(() => ({})) as { name?: string; website?: string; status?: string; mode?: string };
  const profile = { name: text(p.name).slice(0, 80), website: text(p.website).slice(0, 120), status: text(p.status) || "onbekend", mode: text(p.mode) || mode };
  if (profile.status !== "verified") return { ...base, level: "fout", mode, profile, problem: "Profiel " + profile.name + " is bij Mollie '" + profile.status + "', niet 'verified'." };
  if (!/punchsite\.be/i.test(profile.website)) return { ...base, level: "fout", mode, profile, problem: "De sleutel hoort bij profiel " + (profile.website || profile.name) + ", niet bij punchsite.be." };
  return { ...base, level: "werkt", mode, profile };
}

// ---- 2. Notices and the paid start -----------------------------------------------------------------------------------
let ready: Promise<void> | undefined;
export async function ensureOrderChain() {
  ready ||= (async () => {
    await query("SELECT 1");
    await (await database()).exec(`CREATE TABLE IF NOT EXISTS punchsite_payment_notices(
      payment_id text NOT NULL, status text NOT NULL, reference text, mode text, amount_cents integer, source text NOT NULL,
      first_at timestamptz NOT NULL DEFAULT now(), last_at timestamptz NOT NULL DEFAULT now(), count integer NOT NULL DEFAULT 1,
      PRIMARY KEY(payment_id, status));
    CREATE INDEX IF NOT EXISTS punchsite_payment_notices_ref ON punchsite_payment_notices(reference);`);
  })().catch(error => { ready = undefined; throw error; });
  await ready;
}

export type NoticeOutcome = { status: string; reference: string | null; started: "dossier" | "already" | "none"; duplicate: boolean; reason: string; taskId?: string | null };
async function fetchPayment(id: string, key: string, fetcher: typeof fetch): Promise<MolliePayment | null> {
  const response = await fetcher(MOLLIE + "/payments/" + id, { headers: auth(key), signal: AbortSignal.timeout(10000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("MOLLIE_" + response.status);
  return await response.json() as MolliePayment;
}
/** The body the order intake reads: the payment line verifyPaidOrder needs, then the order fields as "name: value". */
function caseBody(p: MolliePayment) {
  const m = p.metadata || {};
  const fields = ["pakket", "onderneming", "naam", "email", "btwnummer", "straat", "postcode", "gemeente", "regios", "land", "klanttype", "bron"]
    .filter(f => text(m[f]).trim()).map(f => f + ": " + text(m[f]).replace(/[\r\n]+/g, " ").slice(0, 200));
  return ["Betaald: €" + text(p.amount?.value).replace(".", ",") + " incl. btw (Mollie " + p.id + ")", "Gestart vanuit de Mollie-status, niet vanuit een mail.", ...fields].join("\n");
}

/**
 * One Mollie notice (webhook, poll or recovery) for a payment id. Fetches the payment from Mollie with the agency's key
 * (a notice itself proves nothing), records the (payment, status) pair, and for a paid PunchSite payment opens the
 * dossier through the normal order intake. Doubles are counted, never processed twice: the intake's own keys hold
 * (one case per payment, one build and one invoice per reference, one assignment per work key).
 */
export async function handleMollieNotice(paymentId: string, source: "webhook" | "poll" | "herstel", fetcher: typeof fetch = fetch, key = process.env.MOLLIE_API_KEY): Promise<NoticeOutcome> {
  if (!PAYMENT_ID.test(paymentId)) return { status: "onbekend", reference: null, started: "none", duplicate: false, reason: "Geen geldig Mollie-betalingsnummer." };
  if (!key) return { status: "onbekend", reference: null, started: "none", duplicate: false, reason: "Koppeling nodig: MOLLIE_API_KEY ontbreekt in de agency." };
  await ensureOrderChain();
  const payment = await fetchPayment(paymentId, key, fetcher);
  const m = payment?.metadata || {}, reference = text(m.ref).toUpperCase();
  if (!payment || m.merk !== "punchsite" || !REFERENCE.test(reference)) return { status: payment?.status || "onbekend", reference: null, started: "none", duplicate: false, reason: "Geen PunchSite-betaling." };
  const status = text(payment.status) || "onbekend";
  const amountCents = Math.round(Number(payment.amount?.value || 0) * 100);
  const seen = await one<{ count: number }>(`INSERT INTO punchsite_payment_notices(payment_id,status,reference,mode,amount_cents,source) VALUES($1,$2,$3,$4,$5,$6)
    ON CONFLICT(payment_id,status) DO UPDATE SET count=punchsite_payment_notices.count+1,last_at=now() RETURNING count`, [paymentId, status, reference, text(payment.mode), amountCents, source]);
  const duplicate = Number(seen?.count || 1) > 1;
  const company = await teamCompany("ventures-online");
  if (status !== "paid") {
    if (!duplicate && ["canceled", "expired", "failed"].includes(status))
      await event({ companyId: company, kind: "order_payment_" + status, message: "Bestelling " + reference + ": betaling " + ({ canceled: "geannuleerd", expired: "verlopen", failed: "mislukt" } as Record<string, string>)[status] + " volgens Mollie. Geen bouwopdracht, geen factuur.", detail: { paymentId } });
    return { status, reference, started: "none", duplicate, reason: "Status " + status + ": er start niets." };
  }
  // One lock per order: a webhook and a mail arriving at the same moment are handled one after the other.
  return withDatabaseLock("punchsite-order:" + reference, async () => {
    const before = await one<{ id: string }>("SELECT id FROM assignments WHERE work_key=$1", ["punchsite-order:" + reference]);
    let customer: string;
    try { customer = emailAddress(text(m.email)); } catch { customer = ""; }
    if (!customer) return { status, reference, started: "none" as const, duplicate, reason: "Betaald, maar zonder geldig klantadres in Mollie; Brecht kijkt." };
    const caseId = "mollie-" + paymentId;
    await query(`INSERT INTO communication_cases(id,company_id,department_id,mailbox_id,channel,external_id,sender,subject,body,received_at,classification,status)
      VALUES($1,$2,'ventures-online',NULL,'email',$3,$4,$5,$6,$7,'website_order','website_order') ON CONFLICT DO NOTHING`,
      [caseId, company, "mollie:" + paymentId, customer, "Betaalde bestelling " + reference + ": " + (text(m.pakket) || "pakket onbekend"), caseBody(payment), payment.paidAt || new Date().toISOString()]);
    // The stuck case: an earlier intake could not reach Mollie and parked the dossier for the owner. Mollie now says
    // paid, so only that parking is undone; any other owner note (daily maximum, control order, his own takeover) stays.
    await query("UPDATE communication_cases SET classification='website_order',status='website_order' WHERE id=$1 AND human_owned=false AND classification='owner_review' AND classification_reason LIKE '%betaling niet bevestigd door Mollie%'", [caseId]);
    const { queueWebsiteOrder } = await import("./punchsite-orders");
    const taskId = await queueWebsiteOrder(caseId, { reference, customer, paid: true });
    if (!before && taskId) await event({ companyId: company, taskId, kind: "order_started_from_mollie", message: "Bestelling " + reference + " gestart vanuit de Mollie-status (" + source + "), los van de bestelmail.", detail: { paymentId } });
    return { status, reference, started: before ? "already" as const : taskId ? "dossier" as const : "none" as const, duplicate, reason: before ? "Dossier bestond al; niets dubbel gestart." : taskId ? "Dossier gestart." : "Niet gestart; zie de notitie op het dossier.", taskId };
  });
}

/** Recent PunchSite payments straight from Mollie (GET /v2/payments, newest first): the mail-independent safety net. */
export async function pollMolliePayments(fetcher: typeof fetch = fetch, key = process.env.MOLLIE_API_KEY, limit = 50) {
  if (!key) return { checked: 0, started: [] as string[], reason: "Koppeling nodig: MOLLIE_API_KEY." };
  const response = await fetcher(MOLLIE + "/payments?limit=" + Math.min(250, Math.max(1, limit)), { headers: auth(key), signal: AbortSignal.timeout(15000) });
  if (!response.ok) return { checked: 0, started: [] as string[], reason: "Mollie antwoordde " + response.status + "." };
  const list = ((await response.json().catch(() => ({}))) as { _embedded?: { payments?: MolliePayment[] } })._embedded?.payments || [];
  const started: string[] = [];
  await ensureOrderChain();
  for (const p of list) {
    if (p.metadata?.merk !== "punchsite" || !p.id || !PAYMENT_ID.test(p.id)) continue;
    const known = await one("SELECT 1 FROM punchsite_payment_notices WHERE payment_id=$1 AND status=$2", [p.id, text(p.status)]);
    if (known) continue;
    const outcome = await handleMollieNotice(p.id, "poll", fetcher, key);
    if (outcome.started === "dossier" && outcome.reference) started.push(outcome.reference);
  }
  return { checked: list.length, started, reason: "" };
}

// ---- 3. The chain of one order, stuck orders and the recovery ------------------------------------------------------
export type ChainStep = { step: string; ok: boolean; detail: string };
export async function orderChain(reference: string) {
  const ref = reference.toUpperCase();
  if (!REFERENCE.test(ref)) throw new Error("REFERENCE: bestelnummer heeft de vorm PS gevolgd door 8 tekens.");
  await ensureOrderChain();
  const studio = await import("./punchsite-studio"); await studio.ensureStudio();
  const { ensureSchema } = await import("./invoices"); await ensureSchema();
  const [cases, notices, assignment, build, outbox, invoices] = await Promise.all([
    query<{ id: string; subject: string; status: string; received_at: string }>("SELECT id,subject,status,received_at FROM communication_cases WHERE strpos(upper(subject),$1)>0 ORDER BY received_at", [ref]),
    query<{ payment_id: string; status: string; mode: string; amount_cents: number; count: number; source: string; first_at: string }>("SELECT payment_id,status,mode,amount_cents,count,source,first_at FROM punchsite_payment_notices WHERE reference=$1 ORDER BY first_at", [ref]),
    one<{ id: string; status: string }>("SELECT id,status FROM assignments WHERE work_key=$1", ["punchsite-order:" + ref]),
    one<{ status: string; blocker: string; preview_hash: string | null }>("SELECT status,blocker,preview_hash FROM punchsite_builds WHERE reference=$1", [ref]),
    query<{ purpose: string; status: string; idempotency_key: string }>("SELECT o.purpose,o.status,o.idempotency_key FROM communication_outbox o WHERE o.idempotency_key LIKE $1 ORDER BY o.created_at", ["%" + ref + "%"]),
    query<{ number: string; data: { creditFor?: string; totalCents: number } | string }>("SELECT number,data FROM sales_invoices WHERE order_reference=$1 OR data->>'orderReference'=$1 ORDER BY series,seq", [ref]),
  ]);
  const paid = notices.find(n => n.status === "paid");
  const docs = invoices.map(i => ({ number: i.number, ...(typeof i.data === "string" ? JSON.parse(i.data) : i.data) as { creditFor?: string; totalCents: number } }));
  const invoice = docs.find(d => !d.creditFor), credits = docs.filter(d => d.creditFor);
  const mail = (purpose: string) => outbox.filter(o => o.purpose === purpose);
  const steps: ChainStep[] = [
    { step: "aanvraag", ok: cases.length > 0, detail: cases.length ? cases.length + " dossier(s): " + cases.map(c => c.id).join(", ") : "geen" },
    { step: "mollie", ok: Boolean(paid), detail: notices.length ? notices.map(n => n.status + " (" + n.mode + ", " + n.count + "x, " + n.source + ")").join("; ") : "nog geen melding van Mollie" },
    { step: "bouwopdracht", ok: Boolean(assignment && build), detail: assignment ? assignment.id + " " + assignment.status + (build ? ", studio " + build.status + (build.blocker ? " · " + build.blocker : "") : ", geen studiodossier") : "geen" },
    { step: "privépreview", ok: Boolean(build?.preview_hash), detail: build?.preview_hash ? "testviewlink aangemaakt (alleen de hash staat in de database)" : "nog niet" },
    { step: "bevestiging", ok: mail("site_invoice").length + mail("order_confirmation").length > 0, detail: [...mail("order_confirmation"), ...mail("site_invoice")].map(o => o.purpose + " " + o.status).join("; ") || "de website stuurt de bevestiging; de factuurmail van de agency staat nog niet klaar" },
    { step: "factuur", ok: Boolean(invoice), detail: invoice ? invoice.number + (credits.length ? "; creditnota's " + credits.map(c => c.number).join(", ") : "") : "nog geen" },
  ];
  const stuck = Boolean(paid) && !assignment && Date.now() - new Date(paid!.first_at).getTime() > STUCK_AFTER_MINUTES * 60_000;
  return { reference: ref, paymentId: paid?.payment_id || notices[0]?.payment_id || null, steps, stuck, doubles: notices.filter(n => n.count > 1).length };
}

/** Paid at Mollie, no build assignment after STUCK_AFTER_MINUTES: the list the owner (and the office tick) sees. */
export async function stuckOrders() {
  await ensureOrderChain();
  return query<{ reference: string; payment_id: string; first_at: string }>(`SELECT n.reference,n.payment_id,n.first_at FROM punchsite_payment_notices n
    WHERE n.status='paid' AND n.first_at < now() - ($1 || ' minutes')::interval
    AND NOT EXISTS(SELECT 1 FROM assignments a WHERE a.work_key='punchsite-order:'||n.reference) ORDER BY n.first_at`, [String(STUCK_AFTER_MINUTES)]);
}

/**
 * The safe recovery for a stuck order: asks Mollie again and runs the same idempotent intake. It can only ever add the
 * missing step; an existing build, invoice or mail is found by its key and never made twice. Owner control orders and
 * unpaid payments stay untouched, exactly as in the normal intake.
 */
export async function recoverOrder(reference: string, actor: string, fetcher: typeof fetch = fetch, key = process.env.MOLLIE_API_KEY) {
  const chain = await orderChain(reference);
  const paymentId = chain.paymentId || (await one<{ body: string }>("SELECT body FROM communication_cases WHERE strpos(upper(subject),$1)>0 AND body ~ 'Mollie tr_' ORDER BY received_at LIMIT 1", [chain.reference]))?.body.match(/Mollie (tr_[A-Za-z0-9]{4,64})\b/)?.[1];
  if (!paymentId) return { ok: false as const, reason: "Geen Mollie-betaling bekend voor " + chain.reference + "; niets gedaan." };
  const outcome = await handleMollieNotice(paymentId, "herstel", fetcher, key);
  await event({ companyId: await teamCompany("ventures-online"), actorId: actor, kind: "order_recovery", message: "Herstel van bestelling " + chain.reference + ": " + outcome.reason, detail: { paymentId, status: outcome.status } });
  return { ok: true as const, outcome, chain: await orderChain(chain.reference) };
}
