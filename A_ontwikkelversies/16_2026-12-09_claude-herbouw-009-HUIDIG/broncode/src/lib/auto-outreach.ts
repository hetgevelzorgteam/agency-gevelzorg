// Autonomous B2B outreach, decided by the owner on 23 Nov 2026: from info@gevelzorg.be, at most 25 first
// contacts/follow-ups per working day (raised from 10 the same evening). Replies to people who answered don't count.
// Belgian rule (WER XII.13 / KB 4 april 2003): unsolicited mail to a legal person is allowed only at its
// impersonal, published company address (info@, office@ ...) and always with an opt-out. Natural persons
// (eenmanszaak, particulier) need prior consent: they are never contacted automatically.
// Never on a recovery copy, never outside Mon-Fri 08.30-17.30, never after an objection or human takeover.
import { randomUUID } from "node:crypto";
import { query, one, database } from "./db";
import { FREE_IN_SHARED_POOL_SQL } from "./prospect-pool";
import { event, getSettings } from "./store";
import { AppError } from "./security";
import {
  AUTO_OUTREACH_ACTOR, AUTO_OUTREACH_MAX_PER_DAY, autoOutreachPolicy, b2bSendingWindow, communicationPolicy,
  createOutreachDraft, ensureCommunications, type AutoOutreachPolicy, type CompanyOutreachPolicy,
  GEVELZORG, companyMailboxId, companyOutreachPolicy, companyPolicyKey, queueCompanyFollowUps, COMPANY_OUTREACH_DEFAULT_PER_DAY,
  outreachMaxFor, outreachCompanyAllowed, GEVELZORG_OUTREACH_MAILBOX,
} from "./communications";
import { PUNCHSITE_COMPANY } from "./ventures-company";
import { PUNCHSITE_CLOSER, checkProspects, lookupKboForms, authorizePunchsiteContacts, preparePunchsiteDrafts } from "./punchsite-outreach";
import { isVenturesFamily } from "./ventures-company";
import { localOfficeTime, officeInstant, addOfficeDay } from "./office-clock";
import { VERIFIED_FOR_SENDING_SQL } from "./contact-verification";
import { recordBounces } from "./outreach-volume";
import { verifyBusinessContacts } from "./public-business-contact";

export const OPT_OUT_LINE = "Geen interesse in verdere berichten? Antwoord met 'afmelden', dan contacteren wij u niet meer.";

export { detectLegalForm, legalPersonForm } from "./legal-form";
import { detectLegalForm, legalPersonForm } from "./legal-form";

/** Records the contact basis for leads whose published generic address and legal form are both on their own website. */
export async function autoAuthorizeContacts(limit = 10, companyId = GEVELZORG) {
  const leads = await query<{ id: string; name: string; canonical_domain: string; contact_email: string; kbo_form: string | null }>(
    "SELECT id,name,canonical_domain,contact_email,(SELECT k.legal_form FROM kbo_companies k WHERE k.lead_id=leads.id LIMIT 1) kbo_form FROM leads WHERE company_id=$2 AND contact_basis='not_verified' AND email_kind LIKE 'generic_entity_%' AND contact_email<>'' AND objection='' AND verified_at IS NOT NULL ORDER BY priority DESC,updated_at LIMIT $1", [limit, companyId]);
  let authorized = 0;
  for (const lead of leads) {
    // Only text that the agency actually fetched from the lead's own domain counts as evidence.
    const sources = await query<{ url: string; evidence: string }>("SELECT url,evidence FROM source_records WHERE evidence ILIKE $1 ORDER BY retrieved_at DESC LIMIT 5", ["%" + lead.contact_email + "%"]);
    const own = sources.filter(s => { try { return new URL(s.url).hostname.replace(/^www\./, "") === lead.canonical_domain; } catch { return false; } });
    if (!own.length) continue;
    // The official company register (KBO) is stronger evidence of the legal form than a website footer.
    // The address itself must still be published on the company's own website.
    const fromRegister = lead.kbo_form && legalPersonForm(lead.kbo_form) ? lead.kbo_form : "";
    const form = fromRegister || own.map(s => detectLegalForm(s.evidence)).find(Boolean) || "";
    if (!form || !legalPersonForm(form)) continue;
    await (await database()).transaction(async tx => {
      const changed = await tx.query("UPDATE leads SET contact_basis='legal_entity_generic',legal_form=$2,email_kind='generic_entity_published',updated_at=now() WHERE id=$1 AND contact_basis='not_verified' RETURNING id", [lead.id, form]);
      if (changed.rows.length) await tx.query("INSERT INTO lead_events(id,company_id,lead_id,kind,body,actor_id) VALUES($1,$5,$2,'contact_authorization',$3,$4)",
        [randomUUID(), lead.id, `Automatisch vastgesteld volgens eigenaarsbeleid: rechtsvorm ${form}${fromRegister ? " (KBO)" : ""} en algemeen adres ${lead.contact_email} gepubliceerd op ${own[0].url}.`, AUTO_OUTREACH_ACTOR, companyId]);
    });
    authorized++;
  }
  return authorized;
}

/** Measured 9 Dec 2026 in production: GevelZorg had 5 and the brands 4 contact-checked leads, but 0 intro drafts, so 0
 *  mails. Drafts only came from an AI writer inside a round. Now every sending pass writes the fixed introduction of
 *  the company's search profile (brand-prospecting.ts, no AI) for checked leads that have no draft yet. A brand's own
 *  finder already searched for its target group, so a brand lead with a published address counts as qualified
 *  (qualifyOwnFinderLeads, before the contact check, which only looks at qualified leads); GevelZorg keeps its
 *  qualification step. The company signature is added at sending, so the template's own closing is left out. */
export async function qualifyOwnFinderLeads(companyId: string) {
  if (companyId === GEVELZORG) return 0;
  const { profileOf, SEARCH_PROFILES } = await import("./brand-prospecting");
  const profile = SEARCH_PROFILES.find(p => p.companyId === companyId) || profileOf(companyId);
  if (!profile) return 0;
  const rows = await query<{ id: string }>("UPDATE leads SET qualified=true,updated_at=now() WHERE company_id=$1 AND NOT qualified AND contact_email<>'' AND objection='' AND verified_at IS NOT NULL RETURNING id", [companyId]);
  for (const r of rows) await query("INSERT INTO lead_events(id,company_id,lead_id,kind,body,actor_id) VALUES($1,$2,$3,'qualification',$4,$5)",
    [randomUUID(), companyId, r.id, "Gevonden door de eigen opspoorder voor de doelgroep van " + profile.name + "; het contactadres wordt nog gecontroleerd.", AUTO_OUTREACH_ACTOR]);
  return rows.length;
}
export async function prepareTemplateDrafts(companyId: string, limit: number) {
  const { profileOf, SEARCH_PROFILES } = await import("./brand-prospecting");
  const profile = SEARCH_PROFILES.find(p => p.companyId === companyId) || profileOf(companyId);
  if (!profile || limit <= 0) return 0;
  const leads = await query<{ id: string; name: string }>(
    `SELECT l.id,l.name FROM leads l WHERE l.company_id=$1 AND l.qualified AND l.contact_email<>'' AND l.objection='' AND l.verified_at IS NOT NULL
       AND ${VERIFIED_FOR_SENDING_SQL}
       AND NOT EXISTS(SELECT 1 FROM outreach_drafts d WHERE d.lead_id=l.id)
       AND NOT EXISTS(SELECT 1 FROM communication_outbox o WHERE o.idempotency_key='first-outreach:'||l.id)
     ORDER BY l.priority DESC,l.updated_at LIMIT $2`, [companyId, limit]);
  for (const lead of leads) {
    const mail = profile.intro(lead.name);
    const body = mail.body.replace(/\n\nMet vriendelijke groet,\n[^\n]*\n/, "\n");
    await query("INSERT INTO outreach_drafts(id,company_id,lead_id,subject,body) VALUES($1,$2,$3,$4,$5)", [randomUUID(), companyId, lead.id, mail.subject, body]);
  }
  return leads.length;
}

/** Owner 8 Dec 2026: leads without a published address no longer wait for an agent round. Each outreach pass reads the
 *  public website of a few of them (plain HTTPS, no AI cost), bounded to 8 s; the source records hang on the
 *  company's latest task, as in a round. Hard bounces go on the suppression list first. */
export async function prepareContacts(companyId: string) {
  const bounces = await recordBounces(companyId);
  const task = await one<{ id: string }>("SELECT id FROM assignments WHERE company_id=$1 ORDER BY created_at DESC LIMIT 1", [companyId]);
  const contacts = task && await one("SELECT id FROM leads WHERE company_id=$1 AND contact_email='' AND objection='' AND canonical_domain IS NOT NULL LIMIT 1", [companyId])
    ? await verifyBusinessContacts(task.id, companyId, 8000).catch(() => null) : null;
  return { bounces, found: contacts?.genericAddressesFound || 0 };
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

/** Turns ready outreach drafts into rule-approved messages, within today's remaining allowance.
 *  GevelZorg first (unchanged), then every other company whose own owner policy is on. */
export async function queueAutoOutreach(now = new Date()) {
  const gevelzorg = await queueGevelZorgOutreach(now);
  return { ...gevelzorg, companies: await queueCompaniesOutreach(now) };
}

async function queueGevelZorgOutreach(now: Date) {
  const policy = await autoOutreachPolicy();
  if (!policy) return { status: "off", queued: 0 };
  if (await recoveryCopy()) return { status: "recovery_copy", queued: 0 };
  if ((await getSettings()).paused) return { status: "paused", queued: 0 };
  if (!(await communicationPolicy()).enabled) return { status: "communication_off", queued: 0 };
  if (!b2bSendingWindow(now)) return { status: "outside_window", queued: 0 };
  if (!await one("SELECT id FROM agency_mailboxes WHERE id=$1 AND status='connected'", [policy.senderMailboxId])) return { status: "no_sender", queued: 0 };
  await prepareContacts(GEVELZORG);
  const authorized = await autoAuthorizeContacts();
  await (await import("./contact-verification")).verifyContacts({ limit: 40, collect: false });
  const { start, end } = brusselsDayBounds(now);
  const used = Number((await one<{ count: number }>("SELECT count(*)::int count FROM communication_outbox WHERE company_id='gevelzorg' AND purpose IN ('outreach','follow_up') AND status IN ('approved','sending','sent','uncertain') AND COALESCE(approved_at,created_at)>=$1 AND COALESCE(approved_at,created_at)<$2", [start, end]))?.count || 0);
  const remaining = Math.max(0, policy.dailyLimit - used);
  if (!remaining) return { status: "daily_limit", queued: 0, authorized };
  await prepareTemplateDrafts(GEVELZORG, remaining);
  const drafts = await query<{ id: string; lead_id: string; subject: string; body: string }>(
    `SELECT d.id,d.lead_id,d.subject,d.body FROM outreach_drafts d JOIN leads l ON l.id=d.lead_id
     WHERE d.company_id='gevelzorg' AND d.status='draft' AND l.qualified AND l.verified_at IS NOT NULL AND l.contact_email<>''
       AND l.contact_basis IN ('legal_entity_generic','consent') AND l.objection='' AND ${VERIFIED_FOR_SENDING_SQL} AND ${FREE_IN_SHARED_POOL_SQL}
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
  if (queued) await event({ companyId: "gevelzorg", agentId: "b2b-manager", kind: "auto_outreach_queued", message: `${queued} B2B-introductie(s) volgens eigenaarsbeleid klaargezet vanaf victor@gevelzorg-b2b.com (vandaag ${used + queued}/${policy.dailyLimit}).` });
  return { status: "queued", queued, authorized };
}

export async function setAutoOutreachPolicy(input: { enabled: boolean; dailyLimit: number; autoReplies: boolean }, actor: string): Promise<AutoOutreachPolicy> {
  if (input.enabled && await recoveryCopy()) throw new AppError(409, "Zelfstandige verzending kan niet op een lokale herstelkopie; dat gebeurt alleen online met de actuele gegevens.", "RECOVERY_COPY");
  if (!Number.isInteger(input.dailyLimit) || input.dailyLimit < 0 || input.dailyLimit > AUTO_OUTREACH_MAX_PER_DAY) throw new AppError(400, `Kies hoogstens ${AUTO_OUTREACH_MAX_PER_DAY} berichten per dag.`);
  await ensureCommunications();
  const value: AutoOutreachPolicy = { enabled: input.enabled, dailyLimit: input.dailyLimit, autoReplies: input.autoReplies, senderMailboxId: GEVELZORG_OUTREACH_MAILBOX, approvedAt: new Date().toISOString(), approvedBy: actor };
  await query("INSERT INTO settings(key,value) VALUES('auto_outreach_policy',$1::jsonb) ON CONFLICT(key) DO UPDATE SET value=$1::jsonb", [JSON.stringify(value)]);
  if (!input.enabled) await query("UPDATE communication_outbox SET status='draft',approved_by=NULL,approved_at=NULL WHERE company_id='gevelzorg' AND status='approved' AND approved_by=$1", [AUTO_OUTREACH_ACTOR]);
  await event({ companyId: "gevelzorg", actorId: actor, kind: "auto_outreach_policy", message: input.enabled ? `Zelfstandige B2B-mail aangezet: vanaf victor@gevelzorg-b2b.com, hoogstens ${input.dailyLimit} nieuwe contacten en opvolgmails per werkdag (ma-vr 08.30-17.30; antwoorden aan wie reageerde tellen niet mee), alleen algemene bedrijfsadressen van rechtspersonen, met afmeldzin.${input.autoReplies ? " Antwoorden op vragen gaan ook zelfstandig." : ""}` : "Zelfstandige B2B-mail uitgezet; nog niet verstuurde berichten wachten weer op goedkeuring." });
  return value;
}

export async function autoOutreachStatus(now = new Date()) {
  const policy = (await one<{ value: AutoOutreachPolicy }>("SELECT value FROM settings WHERE key='auto_outreach_policy'"))?.value || null;
  const { start, end } = brusselsDayBounds(now);
  const today = await one<{ sent: number; waiting: number }>("SELECT count(*) FILTER (WHERE status IN ('sent','sending','uncertain'))::int sent,count(*) FILTER (WHERE status='approved')::int waiting FROM communication_outbox WHERE company_id='gevelzorg' AND purpose IN ('outreach','follow_up') AND COALESCE(approved_at,created_at)>=$1 AND COALESCE(approved_at,created_at)<$2", [start, end]);
  const ready = await one<{ count: number }>("SELECT count(*)::int count FROM outreach_drafts d JOIN leads l ON l.id=d.lead_id WHERE d.company_id='gevelzorg' AND d.status='draft' AND l.qualified AND l.contact_basis IN ('legal_entity_generic','consent') AND l.objection=''");
  const recovery = !process.env.DATABASE_URL && Boolean(await one("SELECT key FROM settings WHERE key='recovery_import'"));
  const recoveryOutbound = (await one<{ value: { allowed?: boolean; approvedAt?: string } }>("SELECT value FROM settings WHERE key='recovery_outbound_allowed'"))?.value || null;
  return { policy, recovery, recoveryOutboundAllowed: recoveryOutbound?.allowed === true, sendingWindowOpen: b2bSendingWindow(now), today: { sent: today?.sent || 0, waiting: today?.waiting || 0 }, readyDrafts: ready?.count || 0, sender: await one<{ status: string; last_error: string | null }>("SELECT status,last_error FROM agency_mailboxes WHERE id=$1", [GEVELZORG_OUTREACH_MAILBOX]) || null };
}

/** Per-company outreach (owner request 28 Nov 2026). Off until the owner turns it on for that company in the Postvak.
 *  Same rules as GevelZorg: legal persons at their published generic address, opt-out line, Mon-Fri 08.30-17.30,
 *  one fixed follow-up, an answer goes to Brecht. Sender is always the company's own mailbox. Ventures never sends. */
async function queueCompaniesOutreach(now: Date) {
  const keys = await query<{ key: string }>("SELECT key FROM settings WHERE key LIKE 'auto_outreach_policy:%' AND value->>'enabled'='true' ORDER BY key");
  const results: Record<string, { status: string; queued: number; followUps?: number; message?: string }> = {};
  // 9 Dec 2026: one company's failure no longer stops the companies after it (keys run alphabetically).
  for (const { key } of keys) {
    const companyId = key.slice("auto_outreach_policy:".length);
    try { results[companyId] = await queueCompanyOutreach(companyId, now); }
    catch (error) { results[companyId] = { status: "error", queued: 0, message: error instanceof Error ? error.message.slice(0, 200) : "onbekend" }; }
  }
  return results;
}

export async function queueCompanyOutreach(companyId: string, now = new Date()) {
  const policy = await companyOutreachPolicy(companyId, now);
  if (!policy) return { status: "off", queued: 0 };
  if (await recoveryCopy()) return { status: "recovery_copy", queued: 0 };
  if ((await getSettings()).paused) return { status: "paused", queued: 0 };
  if (!(await communicationPolicy()).enabled) return { status: "communication_off", queued: 0 };
  if (!b2bSendingWindow(now)) return { status: "outside_window", queued: 0 };
  if (!await one("SELECT id FROM agency_mailboxes WHERE id=$1 AND company_id=$2 AND status='connected'", [policy.senderMailboxId, companyId])) return { status: "no_sender", queued: 0 };
  const punchsite = companyId === PUNCHSITE_COMPANY;
  // PunchSite's writer is Jules Goossens; its texts are fixed (no AI), its legal filter is per country (BE/NL).
  const closer = punchsite ? PUNCHSITE_CLOSER : companyId + "-b2b-closer";
  if (!await one("SELECT id FROM employees WHERE id=$1 AND company_id=$2", [closer, companyId])) return { status: "no_writer", queued: 0 };
  if (punchsite) { await checkProspects({ limit: 20, now }); await lookupKboForms({ limit: 20 }); await authorizePunchsiteContacts(); await preparePunchsiteDrafts(policy.dailyLimit); }
  else { await prepareContacts(companyId); await qualifyOwnFinderLeads(companyId); await autoAuthorizeContacts(10, companyId); }
  await (await import("./contact-verification")).verifyContacts({ limit: 40, collect: false });
  const { start, end } = brusselsDayBounds(now);
  const usedToday = async () => Number((await one<{ count: number }>("SELECT count(*)::int count FROM communication_outbox WHERE company_id=$3 AND purpose IN ('outreach','follow_up') AND status IN ('approved','sending','sent','uncertain') AND COALESCE(approved_at,created_at)>=$1 AND COALESCE(approved_at,created_at)<$2", [start, end, companyId]))?.count || 0);
  const followUps = await queueCompanyFollowUps(companyId, policy.dailyLimit - await usedToday());
  const used = await usedToday();
  const remaining = Math.max(0, policy.dailyLimit - used);
  if (!remaining) return { status: "daily_limit", queued: 0, followUps };
  if (!punchsite) await prepareTemplateDrafts(companyId, remaining);
  const drafts = await query<{ id: string; lead_id: string; subject: string; body: string }>(
    `SELECT d.id,d.lead_id,d.subject,d.body FROM outreach_drafts d JOIN leads l ON l.id=d.lead_id AND l.company_id=d.company_id
     WHERE d.company_id=$2 AND d.status='draft' AND l.qualified AND l.verified_at IS NOT NULL AND l.contact_email<>''
       AND l.contact_basis IN ('legal_entity_generic','consent') AND l.objection='' AND ${VERIFIED_FOR_SENDING_SQL} AND ${FREE_IN_SHARED_POOL_SQL}
       AND NOT EXISTS(SELECT 1 FROM communication_outbox o WHERE o.idempotency_key='first-outreach:'||l.id)
       AND NOT EXISTS(SELECT 1 FROM suppression s WHERE lower(s.address) IN (lower(l.contact_email),split_part(lower(l.contact_email),'@',2)))
     ORDER BY l.priority DESC,d.created_at LIMIT $1`, [remaining, companyId]);
  let queued = 0;
  for (const draft of drafts) {
    const body = /af(?:\s+te\s+)?meld|uitschrijv|geen (?:verdere )?(?:berichten|contact|mails)/i.test(draft.body) ? draft.body : draft.body.trimEnd() + "\n\n" + OPT_OUT_LINE;
    try {
      await createOutreachDraft({ leadId: draft.lead_id, agentId: closer, subject: draft.subject, body }, AUTO_OUTREACH_ACTOR, { approvedBy: AUTO_OUTREACH_ACTOR });
      await query("UPDATE outreach_drafts SET status='queued' WHERE id=$1", [draft.id]);
      queued++;
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      await query("UPDATE outreach_drafts SET status='blocked' WHERE id=$1", [draft.id]);
      await event({ companyId, agentId: closer, kind: "auto_outreach_blocked", message: "Introductie niet automatisch verstuurd: " + error.message, detail: { draftId: draft.id, leadId: draft.lead_id } });
    }
  }
  if (queued || followUps) await event({ companyId, agentId: closer, kind: "auto_outreach_queued", message: `${queued} introductie(s) en ${followUps} opvolgmail(s) volgens eigenaarsbeleid klaargezet vanaf de eigen mailbox (vandaag ${used + queued}/${policy.dailyLimit}).` });
  return { status: "queued", queued, followUps };
}

/** Owner action in the Postvak: turn one company's outreach on or off. Nothing is sent before this. */
export async function setCompanyOutreachPolicy(companyId: string, input: { enabled: boolean; dailyLimit?: number }, actor: string): Promise<CompanyOutreachPolicy> {
  if (companyId === GEVELZORG) throw new AppError(409, "Gebruik voor GevelZorg de bestaande schakelaar.");
  if (!outreachCompanyAllowed(companyId)) throw new AppError(409, "De Lille Ventures en IronDeal versturen nooit zelfstandig mail; elke stap naar buiten is een besluit van de eigenaar.");
  const max = outreachMaxFor(companyId), punchsite = companyId === PUNCHSITE_COMPANY;
  const dailyLimit = input.dailyLimit ?? (punchsite ? max : COMPANY_OUTREACH_DEFAULT_PER_DAY);
  if (!Number.isInteger(dailyLimit) || dailyLimit < 0 || dailyLimit > max) throw new AppError(400, `Kies hoogstens ${max} berichten per dag.`);
  await ensureCommunications();
  const company = await one<{ name: string }>("SELECT name FROM companies WHERE id=$1", [companyId]);
  if (!company) throw new AppError(404, "Deze onderneming bestaat niet.");
  const box = await one<{ email: string; status: string }>("SELECT email,status FROM agency_mailboxes WHERE id=$1 AND company_id=$2", [companyMailboxId(companyId), companyId]);
  if (input.enabled) {
    if (!box) throw new AppError(409, "Koppeling nodig: domein en mailbox.", "MAILBOX_REQUIRED");
    if (box.status !== "connected") throw new AppError(409, "Koppeling nodig: verbind eerst " + box.email + ".", "MAILBOX_REQUIRED");
    if (await recoveryCopy()) throw new AppError(409, "Zelfstandige verzending kan niet op een lokale herstelkopie; dat gebeurt alleen online met de actuele gegevens.", "RECOVERY_COPY");
  }
  // PunchSite's ramp starts on the first day the owner switches it on and is kept when he switches it off and on again.
  const previous = (await one<{ value: CompanyOutreachPolicy }>("SELECT value FROM settings WHERE key=$1", [companyPolicyKey(companyId)]))?.value;
  const rampStart = punchsite ? previous?.rampStart || (input.enabled ? localOfficeTime().day : undefined) : undefined;
  const value: CompanyOutreachPolicy = { companyId, enabled: input.enabled, dailyLimit, senderMailboxId: companyMailboxId(companyId), approvedAt: new Date().toISOString(), approvedBy: actor, ...(rampStart ? { rampStart } : {}) };
  await query("INSERT INTO settings(key,value) VALUES($1,$2::jsonb) ON CONFLICT(key) DO UPDATE SET value=$2::jsonb", [companyPolicyKey(companyId), JSON.stringify(value)]);
  if (punchsite) {
    await event({ companyId, actorId: actor, kind: "auto_outreach_policy", message: input.enabled
      ? `Werving van PunchSite aangezet vanaf ${box!.email}: opbouw 25 per werkdag in week 1, 50 in week 2, daarna hoogstens ${Math.min(dailyLimit, max)} (start ${rampStart}). Ma tot vr 08.30 tot 17.30, alleen rechtspersonen op hun algemene adres (BE), alleen BV en NV (NL), met afmeldzin en hoogstens één herinnering na 5 werkdagen. Een positief antwoord wordt een voorbeeldtaak voor Jules.`
      : "Werving van PunchSite uitgezet; nog niet verstuurde berichten wachten weer op goedkeuring." });
    if (!input.enabled) await query("UPDATE communication_outbox SET status='draft',approved_by=NULL,approved_at=NULL WHERE company_id=$2 AND status='approved' AND approved_by=$1", [AUTO_OUTREACH_ACTOR, companyId]);
    return value;
  }
  if (!input.enabled) await query("UPDATE communication_outbox SET status='draft',approved_by=NULL,approved_at=NULL WHERE company_id=$2 AND status='approved' AND approved_by=$1", [AUTO_OUTREACH_ACTOR, companyId]);
  await event({ companyId, actorId: actor, kind: "auto_outreach_policy", message: input.enabled
    ? `Zelfstandige B2B-mail voor ${company.name} aangezet: vanaf ${box!.email}, hoogstens ${dailyLimit} nieuwe contacten en opvolgmails per werkdag (ma-vr 08.30-17.30), alleen algemene bedrijfsadressen van rechtspersonen op hun eigen website, met afmeldzin, één opvolgmail, elk antwoord naar Brecht.`
    : `Zelfstandige B2B-mail voor ${company.name} uitgezet; nog niet verstuurde berichten wachten weer op goedkeuring.` });
  return value;
}
