// Masterprompt 30 nov 2026, punt 10: inkomende WhatsApp-wachtrij per merk en dossier, zonder klantverkeer.
//
// Oorzaak (30 nov, stroom C, broncode): whatsapp.ts en ingestWhatsApp (communications.ts) bestaan al, met handtekening-
// controle en ontdubbeling op (channel, external_id). Maar: één vast nummer (+32470987076) en elk bericht gaat naar
// GevelZorg Marketing; geen merk per nummer, geen koppeling aan een bestaand dossier, geen antwoordconcept. Er is geen
// WhatsApp Business-app, geen phone_number_id en geen toegangssleutel in de agency (status "Koppeling nodig").
//
// Deze module staat naast de bestaande code en wijzigt die niet: een wachtrij met het bericht-ID van Meta als sleutel,
// merk en team uit het ontvangende nummer, dossierkoppeling op afzender, een antwoordconcept en een poort voor uitgaand
// verkeer (24-uursvenster plus vrijgave van de eigenaar). Er wordt niets verzonden.
import { createHash } from "node:crypto";
import { query, one, database } from "./db";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS whatsapp_inbox(
 message_id text PRIMARY KEY, phone_number_id text NOT NULL, company_id text NOT NULL, team text NOT NULL,
 sender text NOT NULL, body text NOT NULL, received_at timestamptz NOT NULL, dossier_ref text,
 status text NOT NULL DEFAULT 'nieuw' CHECK(status IN ('nieuw','nieuw_contact','concept_klaar','afgehandeld')),
 reply_draft text, deliveries integer NOT NULL DEFAULT 1, created_at timestamptz NOT NULL DEFAULT now(), test_data boolean NOT NULL DEFAULT false);
CREATE INDEX IF NOT EXISTS whatsapp_inbox_sender ON whatsapp_inbox(sender, received_at DESC);`;
export async function ensureWhatsAppInbox() { await query("SELECT 1"); await (await database()).exec(SCHEMA); }

export type NumberRoute = { companyId: string; team: string; label: string };
/**
 * Which business number belongs to which brand. Read from WHATSAPP_NUMBER_ROUTES (JSON: {"<phone_number_id>":
 * {"companyId":"gevelzorg","team":"b2b","label":"GevelZorg"}}). Unknown numbers are refused, never guessed.
 */
export function numberRoutes(env = process.env): Record<string, NumberRoute> {
  try { const parsed = JSON.parse(env.WHATSAPP_NUMBER_ROUTES || "{}"); return typeof parsed === "object" && parsed ? parsed : {}; } catch { return {}; }
}
export const normalizeSender = (raw: string) => { const d = String(raw || "").replace(/\D/g, ""); if (d.length < 8 || d.length > 15) throw new Error("Ongeldig afzendernummer."); return "+" + d; };

/** Finds an existing dossier for this sender at this company: an earlier WhatsApp case, or an earlier queued message. */
export type DossierFinder = (companyId: string, sender: string) => Promise<string | null>;
export const defaultDossierFinder: DossierFinder = async (companyId, sender) => {
  const prior = await one<{ dossier_ref: string }>("SELECT dossier_ref FROM whatsapp_inbox WHERE company_id=$1 AND sender=$2 AND dossier_ref IS NOT NULL ORDER BY received_at DESC LIMIT 1", [companyId, sender]);
  if (prior) return prior.dossier_ref;
  const tableExists = await one<{ ok: boolean }>("SELECT to_regclass('public.communication_cases') IS NOT NULL AS ok");
  if (!tableExists?.ok) return null;
  const c = await one<{ id: string }>("SELECT id FROM communication_cases WHERE company_id=$1 AND channel='whatsapp' AND sender=$2 ORDER BY received_at DESC LIMIT 1", [companyId, sender]);
  return c ? "case:" + c.id : null;
};

export type Incoming = { messageId: string; phoneNumberId: string; from: string; text: string; timestamp: number };
/**
 * Meta delivers webhooks at least once, so the same message id may arrive twice: the second delivery only counts up.
 * A sender without dossier becomes a new contact for the intake of that brand's team.
 */
export async function receiveIntoQueue(m: Incoming, opts: { routes?: Record<string, NumberRoute>; findDossier?: DossierFinder; now?: Date; testData?: boolean } = {}) {
  await ensureWhatsAppInbox();
  const route = (opts.routes || numberRoutes())[m.phoneNumberId];
  if (!route) throw new Error("Dit bericht kwam binnen op een nummer dat niet aan een merk gekoppeld is.");
  if (!m.messageId || m.messageId.length > 300) throw new Error("Bericht-ID ontbreekt.");
  const sender = normalizeSender(m.from), now = opts.now || new Date();
  const received = new Date(Math.min(now.getTime(), m.timestamp * 1000));
  const dup = await query<{ message_id: string }>("UPDATE whatsapp_inbox SET deliveries=deliveries+1 WHERE message_id=$1 RETURNING message_id", [m.messageId]);
  if (dup.length) return { messageId: m.messageId, duplicate: true as const };
  const dossier = await (opts.findDossier || defaultDossierFinder)(route.companyId, sender);
  const draft = replyDraft(route.label, !!dossier);
  const inserted = await query<{ message_id: string }>(
    `INSERT INTO whatsapp_inbox(message_id,phone_number_id,company_id,team,sender,body,received_at,dossier_ref,status,reply_draft,test_data)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT(message_id) DO UPDATE SET deliveries=whatsapp_inbox.deliveries+1 RETURNING (xmax=0) AS fresh, message_id`,
    [m.messageId, m.phoneNumberId, route.companyId, route.team, sender, m.text.slice(0, 16000), received, dossier, dossier ? "concept_klaar" : "nieuw_contact", draft, !!opts.testData]);
  const fresh = (inserted[0] as unknown as { fresh: boolean })?.fresh !== false;
  return { messageId: m.messageId, duplicate: !fresh, companyId: route.companyId, team: route.team, dossier, status: dossier ? "concept_klaar" : "nieuw_contact" };
}

/** A short, neutral draft; a person or the team's AI completes it. No phone numbers, no promises, no dashes as bullets. */
export function replyDraft(brand: string, knownDossier: boolean) {
  return knownDossier
    ? `Dank je voor je bericht. We bekijken het bij je dossier en antwoorden je zo snel mogelijk. Groeten, ${brand}`
    : `Dank je voor je bericht aan ${brand}. Waarmee kunnen we je helpen? Stuur gerust je vraag en, als het kan, een foto. Groeten, ${brand}`;
}

/**
 * WhatsApp Business rules (Meta, checked 30 Nov 2026): a free-form reply is allowed only within 24 hours after the
 * customer's last message; outside that window only an approved template may be sent. Here, on top: nothing at all
 * leaves before the owner released customer traffic for that brand.
 */
export function mayReply(i: { lastInboundAt: Date; now: Date; released: boolean; template: boolean }) {
  if (!i.released) return { ok: false, reason: "Klantverkeer via WhatsApp is nog niet vrijgegeven door de eigenaar." };
  if (i.now.getTime() - i.lastInboundAt.getTime() <= 24 * 3600_000) return { ok: true, reason: "Binnen het 24-uursvenster." };
  return i.template ? { ok: true, reason: "Buiten het venster, met goedgekeurd sjabloon." } : { ok: false, reason: "Buiten het 24-uursvenster: alleen een goedgekeurd sjabloon mag." };
}

export async function teamQueue(companyId: string, team: string) {
  await ensureWhatsAppInbox();
  return query<{ message_id: string; status: string; dossier_ref: string | null; deliveries: number }>(
    "SELECT message_id,status,dossier_ref,deliveries FROM whatsapp_inbox WHERE company_id=$1 AND team=$2 ORDER BY received_at", [companyId, team]);
}
/** Stable, non-reversible label for logs and screens, so the full number need not be shown. */
export const senderLabel = (sender: string) => "wa-" + createHash("sha256").update(sender).digest("hex").slice(0, 8);
