// Autonomous B2B outreach, decided by the owner on 23 Nov 2026: from info@gevelzorg.be, at most 25 first
// contacts/follow-ups per working day (raised from 10 the same evening). Replies to people who answered don't count.
// Belgian rule (WER XII.13 / KB 4 april 2003): unsolicited mail to a legal person is allowed only at its
// impersonal, published company address (info@, office@ ...) and always with an opt-out. Natural persons
// (eenmanszaak, particulier) need prior consent: they are never contacted automatically.
// Never on a recovery copy, never outside Mon-Fri 08.30-17.30, never after an objection or human takeover.
import { randomUUID } from "node:crypto";
import { query, one, database } from "./db";
import { event, getSettings } from "./store";
import { AppError } from "./security";
import {
  AUTO_OUTREACH_ACTOR, AUTO_OUTREACH_MAX_PER_DAY, autoOutreachPolicy, b2bSendingWindow, communicationPolicy,
  createOutreachDraft, ensureCommunications, type AutoOutreachPolicy,
} from "./communications";
import { localOfficeTime, officeInstant, addOfficeDay } from "./office-clock";

export const OPT_OUT_LINE = "Geen interesse in verdere berichten? Antwoord met 'afmelden', dan contacteren wij u niet meer.";

/** Legal-form markers as published on Belgian company websites (footer, contact page, terms).
 *  Abbreviations only count directly after a capitalised name ("Peeters BV"), so "stuur uw CV" or "bv." in prose do not. */
const NAME = String.raw`[A-Z0-9][\w&'.-]*\s`;
const LEGAL_FORMS: [RegExp, string][] = [
  [new RegExp(NAME + String.raw`(?:B\.?V\.?|BVBA)(?![\w])`), "BV"], [/\bbesloten vennootschap\b/i, "BV"],
  [new RegExp(NAME + String.raw`N\.?V\.?(?![\w])`), "NV"], [/\bnaamloze vennootschap\b/i, "NV"],
  [new RegExp(NAME + String.raw`(?:C\.?V\.?|CVBA)(?![\w])`), "CV"], [/\bco[öo]peratieve vennootschap\b/i, "CV"],
  [new RegExp(NAME + String.raw`Comm\.?\s?V\.?(?![\w])`), "CommV"], [/\bcommanditaire vennootschap\b/i, "CommV"],
  [new RegExp(NAME + String.raw`VOF(?![\w])`), "VOF"], [/\bvennootschap onder firma\b/i, "VOF"],
  [new RegExp(NAME + String.raw`I?VZW(?![\w])`), "VZW"],
  [new RegExp(NAME + String.raw`(?:SRL|SPRL|S\.A\.|SA|ASBL)(?![\w])`), "SRL/SA"],
  [/\b(?:VME|ACP)\b|\bvereniging van mede-eigenaars\b/i, "VME"],
  [/\beenmanszaak\b/i, "eenmanszaak"],
];

/** First legal form named in the text, or "" when none is published. Case-sensitive on purpose: "nv" in prose is not a legal form. */
export function detectLegalForm(text: string): string {
  for (const [pattern, form] of LEGAL_FORMS) if (pattern.test(text)) return form;
  return "";
}

/** Whether a detected form is a legal person that may be mailed at its generic company address without prior consent. */
export function legalPersonForm(form: string): boolean {
  // Owner decision 23 Nov 2026 (delegated, strictest reading): legal persons with limited liability,
  // associations and co-ownership associations count. VOF is excluded on purpose: its partners are often
  // natural persons with personal liability. Eenmanszaak and "no evidence" never count.
  return ["BV", "NV", "CV", "CommV", "VZW", "SRL/SA", "VME"].includes(form);
}

/** Records the contact basis for leads whose published generic address and legal form are both on their own website. */
export async function autoAuthorizeContacts(limit = 10) {
  const leads = await query<{ id: string; name: string; canonical_domain: string; contact_email: string }>(
    "SELECT id,name,canonical_domain,contact_email FROM leads WHERE company_id='gevelzorg' AND contact_basis='not_verified' AND email_kind LIKE 'generic_entity_%' AND contact_email<>'' AND objection='' AND verified_at IS NOT NULL ORDER BY priority DESC,updated_at LIMIT $1", [limit]);
  let authorized = 0;
  for (const lead of leads) {
    // Only text that the agency actually fetched from the lead's own domain counts as evidence.
    const sources = await query<{ url: string; evidence: string }>("SELECT url,evidence FROM source_records WHERE evidence ILIKE $1 ORDER BY retrieved_at DESC LIMIT 5", ["%" + lead.contact_email + "%"]);
    const own = sources.filter(s => { try { return new URL(s.url).hostname.replace(/^www\./, "") === lead.canonical_domain; } catch { return false; } });
    const form = own.map(s => detectLegalForm(s.evidence)).find(Boolean) || "";
    if (!form || !legalPersonForm(form)) continue;
    await (await database()).transaction(async tx => {
      const changed = await tx.query("UPDATE leads SET contact_basis='legal_entity_generic',legal_form=$2,email_kind='generic_entity_published',updated_at=now() WHERE id=$1 AND contact_basis='not_verified' RETURNING id", [lead.id, form]);
      if (changed.rows.length) await tx.query("INSERT INTO lead_events(id,company_id,lead_id,kind,body,actor_id) VALUES($1,'gevelzorg',$2,'contact_authorization',$3,$4)",
        [randomUUID(), lead.id, `Automatisch vastgesteld volgens eigenaarsbeleid: rechtsvorm ${form} en algemeen adres ${lead.contact_email} gepubliceerd op ${own[0].url}.`, AUTO_OUTREACH_ACTOR]);
    });
    authorized++;
  }
  return authorized;
}

function brusselsDayBounds(now = new Date()) {
  const { day } = localOfficeTime(now);
  return { start: officeInstant(day, 0).toISOString(), end: officeInstant(addOfficeDay(day), 0).toISOString() };
}

/** A recovery copy never sends, unless the owner explicitly allowed it for this copy. */
async function recoveryCopy() {
  if (process.env.DATABASE_URL || !await one("SELECT key FROM settings WHERE key='recovery_import'")) return false;
  return (await one<{ value: { allowed?: boolean } }>("SELECT value FROM settings WHERE key='recovery_outbound_allowed'"))?.value.allowed !== true;
}

/** Turns ready outreach drafts into rule-approved messages, within today's remaining allowance. */
export async function queueAutoOutreach(now = new Date()) {
  const policy = await autoOutreachPolicy();
  if (!policy) return { status: "off", queued: 0 };
  if (await recoveryCopy()) return { status: "recovery_copy", queued: 0 };
  if ((await getSettings()).paused) return { status: "paused", queued: 0 };
  if (!(await communicationPolicy()).enabled) return { status: "communication_off", queued: 0 };
  if (!b2bSendingWindow(now)) return { status: "outside_window", queued: 0 };
  if (!await one("SELECT id FROM agency_mailboxes WHERE id=$1 AND status='connected'", [policy.senderMailboxId])) return { status: "no_sender", queued: 0 };
  const authorized = await autoAuthorizeContacts();
  const { start, end } = brusselsDayBounds(now);
  const used = Number((await one<{ count: number }>("SELECT count(*)::int count FROM communication_outbox WHERE purpose IN ('outreach','follow_up') AND status IN ('approved','sending','sent','uncertain') AND COALESCE(approved_at,created_at)>=$1 AND COALESCE(approved_at,created_at)<$2", [start, end]))?.count || 0);
  const remaining = Math.max(0, policy.dailyLimit - used);
  if (!remaining) return { status: "daily_limit", queued: 0, authorized };
  const drafts = await query<{ id: string; lead_id: string; subject: string; body: string }>(
    `SELECT d.id,d.lead_id,d.subject,d.body FROM outreach_drafts d JOIN leads l ON l.id=d.lead_id
     WHERE d.company_id='gevelzorg' AND d.status='draft' AND l.qualified AND l.verified_at IS NOT NULL AND l.contact_email<>''
       AND l.contact_basis IN ('legal_entity_generic','consent') AND l.objection=''
       AND NOT EXISTS(SELECT 1 FROM communication_outbox o WHERE o.idempotency_key='first-outreach:'||l.id)
       AND NOT EXISTS(SELECT 1 FROM suppression s WHERE s.company_id='gevelzorg' AND lower(s.address) IN (lower(l.contact_email),split_part(lower(l.contact_email),'@',2)))
     ORDER BY l.priority DESC,d.created_at LIMIT $1`, [remaining]);
  let queued = 0;
  for (const draft of drafts) {
    const body = /af(?:\s+te\s+)?meld|uitschrijv|geen (?:verdere )?(?:berichten|contact|mails)/i.test(draft.body) ? draft.body : draft.body.trimEnd() + "\n\n" + OPT_OUT_LINE;
    try {
      await createOutreachDraft({ leadId: draft.lead_id, agentId: "b2b-sales-writer", subject: draft.subject, body }, AUTO_OUTREACH_ACTOR, { approvedBy: AUTO_OUTREACH_ACTOR });
      await query("UPDATE outreach_drafts SET status='queued' WHERE id=$1", [draft.id]);
      queued++;
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      await query("UPDATE outreach_drafts SET status='blocked' WHERE id=$1", [draft.id]);
      await event({ companyId: "gevelzorg", agentId: "b2b-sales-writer", kind: "auto_outreach_blocked", message: "Introductie niet automatisch verstuurd: " + error.message, detail: { draftId: draft.id, leadId: draft.lead_id } });
    }
  }
  if (queued) await event({ companyId: "gevelzorg", agentId: "b2b-manager", kind: "auto_outreach_queued", message: `${queued} B2B-introductie(s) volgens eigenaarsbeleid klaargezet vanaf info@gevelzorg.be (vandaag ${used + queued}/${policy.dailyLimit}).` });
  return { status: "queued", queued, authorized };
}

export async function setAutoOutreachPolicy(input: { enabled: boolean; dailyLimit: number; autoReplies: boolean }, actor: string): Promise<AutoOutreachPolicy> {
  if (input.enabled && await recoveryCopy()) throw new AppError(409, "Zelfstandige verzending kan niet op een lokale herstelkopie; dat gebeurt alleen online met de actuele gegevens.", "RECOVERY_COPY");
  if (!Number.isInteger(input.dailyLimit) || input.dailyLimit < 0 || input.dailyLimit > AUTO_OUTREACH_MAX_PER_DAY) throw new AppError(400, `Kies hoogstens ${AUTO_OUTREACH_MAX_PER_DAY} berichten per dag.`);
  await ensureCommunications();
  const value: AutoOutreachPolicy = { enabled: input.enabled, dailyLimit: input.dailyLimit, autoReplies: input.autoReplies, senderMailboxId: "mail-info", approvedAt: new Date().toISOString(), approvedBy: actor };
  await query("INSERT INTO settings(key,value) VALUES('auto_outreach_policy',$1::jsonb) ON CONFLICT(key) DO UPDATE SET value=$1::jsonb", [JSON.stringify(value)]);
  if (!input.enabled) await query("UPDATE communication_outbox SET status='draft',approved_by=NULL,approved_at=NULL WHERE status='approved' AND approved_by=$1", [AUTO_OUTREACH_ACTOR]);
  await event({ companyId: "gevelzorg", actorId: actor, kind: "auto_outreach_policy", message: input.enabled ? `Zelfstandige B2B-mail aangezet: vanaf info@gevelzorg.be, hoogstens ${input.dailyLimit} nieuwe contacten en opvolgmails per werkdag (ma-vr 08.30-17.30; antwoorden aan wie reageerde tellen niet mee), alleen algemene bedrijfsadressen van rechtspersonen, met afmeldzin.${input.autoReplies ? " Antwoorden op vragen gaan ook zelfstandig." : ""}` : "Zelfstandige B2B-mail uitgezet; nog niet verstuurde berichten wachten weer op goedkeuring." });
  return value;
}

export async function autoOutreachStatus(now = new Date()) {
  const policy = (await one<{ value: AutoOutreachPolicy }>("SELECT value FROM settings WHERE key='auto_outreach_policy'"))?.value || null;
  const { start, end } = brusselsDayBounds(now);
  const today = await one<{ sent: number; waiting: number }>("SELECT count(*) FILTER (WHERE status IN ('sent','sending','uncertain'))::int sent,count(*) FILTER (WHERE status='approved')::int waiting FROM communication_outbox WHERE purpose IN ('outreach','follow_up') AND COALESCE(approved_at,created_at)>=$1 AND COALESCE(approved_at,created_at)<$2", [start, end]);
  const ready = await one<{ count: number }>("SELECT count(*)::int count FROM outreach_drafts d JOIN leads l ON l.id=d.lead_id WHERE d.status='draft' AND l.qualified AND l.contact_basis IN ('legal_entity_generic','consent') AND l.objection=''");
  const recovery = !process.env.DATABASE_URL && Boolean(await one("SELECT key FROM settings WHERE key='recovery_import'"));
  const recoveryOutbound = (await one<{ value: { allowed?: boolean; approvedAt?: string } }>("SELECT value FROM settings WHERE key='recovery_outbound_allowed'"))?.value || null;
  return { policy, recovery, recoveryOutboundAllowed: recoveryOutbound?.allowed === true, sendingWindowOpen: b2bSendingWindow(now), today: { sent: today?.sent || 0, waiting: today?.waiting || 0 }, readyDrafts: ready?.count || 0, sender: await one<{ status: string; last_error: string | null }>("SELECT status,last_error FROM agency_mailboxes WHERE id='mail-info'") || null };
}
