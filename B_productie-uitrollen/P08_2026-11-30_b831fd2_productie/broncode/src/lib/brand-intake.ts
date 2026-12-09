// Masterprompt 30 nov 2026, punt 12: de route van merkaanvraag naar dossier, per transportstap zichtbaar.
//
// Oorzaak (broncode en lokale kopie van 29 nov):
//  1. De merksites (Zorg-merken, template/server/_kern.js) mailen een "Offerteaanvraag <merk>: <dienst>" met een vaste
//     referentie en Reply-To de klant. De agency ontdubbelt alleen op mailbox + IMAP-uid (ingestMail). Dezelfde aanvraag
//     die opnieuw binnenkomt (nieuwe serverinstantie, doorgestuurde kopie) wordt een tweede dossier.
//  2. Elke mail in een marketingpostvak die geen B2B-antwoord is, wordt 'private_lead': op de kopie zijn dat 39
//     "aanvragen", grotendeels nieuwsbrieven en meldingen. Geen enkele kreeg een antwoordconcept.
//  3. Een mislukte verwerking na ontvangst laat geen spoor met een herstelpad.
//
// Deze module zit vóór ingestMail: de herkenbare formulierreferentie is de sleutel van het dossier, elke stap
// (geaccepteerd, verwerkt, doorgestuurd, mislukt, nakijken) wordt vastgelegd met omgeving en tijdstip, en er komt een
// antwoordconcept in de stem van het merk. Er wordt niets verstuurd: het concept wacht op goedkeuring.
import { createHash } from "node:crypto";
import { query, database } from "./db";
import { BRANDS } from "./brands";
import type { InboundMail } from "./mail-transport";

export type IntakeBox = { id: string; company_id: string; department_id: string; email: string };
export type Ingest = (message: InboundMail) => Promise<string>;

/** The five original brands with their own voice for the reply concept. */
export const INTAKE_BRANDS: Record<string, { name: string; voice: string; next: string }> = {
  gevelzorg: { name: "GevelZorg", voice: "We bekijken uw gevel graag.", next: "Stuur ons gerust een paar foto's van de gevel; dan maken we een eerste inschatting en spreken we een plaatsbezoek af." },
  keukensvoordeel: { name: "KeukensVoordeel", voice: "Fijn dat u aan een nieuwe keuken denkt.", next: "Heeft u een plan of een paar foto's van de ruimte? Stuur ze gerust mee; dan maken we een eerste voorstel." },
  badkamervoordeel: { name: "BadkamerVoordeel", voice: "Fijn dat u aan uw badkamer wil beginnen.", next: "Stuur gerust een paar foto's en de afmetingen van de badkamer; daarna plannen we een plaatsbezoek." },
  binnendeurenvoordeel: { name: "BinnendeurenVoordeel", voice: "Bedankt voor uw vraag over binnendeuren.", next: "Laat ons weten hoeveel deuren het zijn en welke stijl u zoekt; daarna komen we opmeten." },
  "ramen-en-deurenvoordeel": { name: "Ramen & Deuren Voordeel", voice: "Bedankt voor uw vraag over ramen en deuren.", next: "Laat ons weten hoeveel ramen of deuren het zijn; een opmeting is gratis en daarna krijgt u een offerte." },
};
const brandByName = (name: string) => {
  const n = name.trim().toLowerCase();
  return Object.entries(INTAKE_BRANDS).find(([, b]) => b.name.toLowerCase() === n)?.[0]
    || BRANDS.find(b => b.name.toLowerCase() === n)?.id || null;
};

export type ParsedRequest = { brand: string | null; reference: string; fields: Record<string, string>; missing: string[]; forwarded: boolean; doubt: string | null };
/**
 * Reads a website form mail. Forwarded copies ("Fwd:", "Doorgestuurd bericht") are read the same way. The reference
 * is the form's own; without one, a hash of brand and fields stands in, so the same content always gives the same key.
 */
export function parseRequest(message: Pick<InboundMail, "subject" | "body" | "replyTo" | "sender">, boxCompany: string): ParsedRequest {
  const forwarded = /^\s*(fwd?|doorgestuurd|tr)\s*:/i.test(message.subject) || /doorgestuurd bericht|forwarded message/i.test(message.body);
  const line = (name: string) => message.body.match(new RegExp("^\\s*>?\\s*" + name + "\\s*:\\s*(.{1,600})$", "im"))?.[1].trim() || "";
  const fields: Record<string, string> = {};
  for (const name of ["naam", "email", "telefoon", "gemeente", "dienst", "vraag"]) { const v = line(name); if (v) fields[name] = v; }
  if (!fields.email && message.replyTo) fields.email = message.replyTo.trim();
  const named = line("Merk") || message.subject.match(/Offerteaanvraag\s+(.+?)\s*:/i)?.[1] || "";
  const fromName = named ? brandByName(named) : null;
  let doubt: string | null = null;
  if (named && !fromName) doubt = "Onbekend merk in de aanvraag (" + named.slice(0, 60) + ").";
  else if (fromName && fromName !== boxCompany) doubt = "Aanvraag voor " + fromName + " kwam binnen in het postvak van " + boxCompany + ".";
  const brand = fromName || (INTAKE_BRANDS[boxCompany] ? boxCompany : null);
  const missing = ["naam", "email"].filter(f => !fields[f]);
  if (!fields.dienst && !fields.vraag) missing.push("dienst of vraag");
  const formRef = line("Referentie").toUpperCase().replace(/[^A-Z0-9-]/g, "");
  const reference = formRef || "H" + createHash("sha256").update(JSON.stringify([brand, fields])).digest("hex").slice(0, 9).toUpperCase();
  return { brand, reference, fields, missing, forwarded, doubt };
}

/** Reply concept in the brand's voice. No dashes as list marks, no phone number, no price or term. */
export function replyConcept(brand: string, fields: Record<string, string>, reference: string) {
  const b = INTAKE_BRANDS[brand];
  const first = (fields.naam || "").split(/\s+/)[0];
  return {
    subject: "Uw aanvraag bij " + b.name + " (" + reference + ")",
    body: [(first ? "Beste " + first : "Beste") + ",", "", "Bedankt voor uw aanvraag. " + b.voice, "", b.next, "",
      "Antwoord gewoon op deze mail.", "", "Met vriendelijke groet,", b.name].join("\n"),
  };
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS intake_dossiers(
 key text PRIMARY KEY, brand text, company_id text NOT NULL, department_id text NOT NULL, mailbox_id text NOT NULL,
 reference text NOT NULL, message_id text, case_id text, status text NOT NULL CHECK(status IN ('geaccepteerd','verwerkt','doorgestuurd','mislukt','nakijken')),
 reason text NOT NULL DEFAULT '', reply_subject text NOT NULL DEFAULT '', reply_body text NOT NULL DEFAULT '',
 environment text NOT NULL, test_data boolean NOT NULL DEFAULT false, attempts integer NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS intake_stages(
 id bigserial PRIMARY KEY, dossier text NOT NULL REFERENCES intake_dossiers(key), stage text NOT NULL, detail text NOT NULL, at timestamptz NOT NULL DEFAULT now());`;
export async function ensureIntake() { await query("SELECT 1"); await (await database()).exec(SCHEMA); }

const stage = (key: string, name: string, detail: string) => query("INSERT INTO intake_stages(dossier,stage,detail) VALUES($1,$2,$3)", [key, name, detail]);
const environmentName = () => process.env.DATABASE_URL ? "online" : "lokaal (" + (process.env.AGENCY_DATA_DIR || ".agency-data/postgres") + ")";

export type IntakeResult = { key: string; status: string; duplicate: boolean; caseId: string | null; reason: string };
/**
 * One form mail from accepted to forwarded. A second mail with the same brand and reference is recorded as a duplicate
 * stage on the existing dossier, never as a second dossier. A reply in the same conversation becomes a stage too.
 */
export async function intakeRequest(box: IntakeBox, message: InboundMail, ingest: Ingest, options: { testData?: boolean } = {}): Promise<IntakeResult> {
  await ensureIntake();
  if (message.inReplyTo) {
    const thread = (await query<{ key: string; status: string; case_id: string | null }>("SELECT key,status,case_id FROM intake_dossiers WHERE message_id=$1", [message.inReplyTo]))[0];
    if (thread) { await stage(thread.key, "reactie", "Reactie in hetzelfde gesprek; geen nieuw dossier."); return { key: thread.key, status: thread.status, duplicate: true, caseId: thread.case_id, reason: "reactie in gesprek" }; }
  }
  const parsed = parseRequest(message, box.company_id);
  const key = (parsed.brand || box.company_id) + ":" + parsed.reference;
  const inserted = await query("INSERT INTO intake_dossiers(key,brand,company_id,department_id,mailbox_id,reference,message_id,status,environment,test_data) VALUES($1,$2,$3,$4,$5,$6,$7,'geaccepteerd',$8,$9) ON CONFLICT(key) DO NOTHING RETURNING key",
    [key, parsed.brand, box.company_id, box.department_id, box.id, parsed.reference, message.messageId || null, environmentName(), Boolean(options.testData)]);
  if (!inserted.length) {
    const existing = (await query<{ status: string; case_id: string | null }>("SELECT status,case_id FROM intake_dossiers WHERE key=$1", [key]))[0];
    await stage(key, "dubbel", (parsed.forwarded ? "Doorgestuurde kopie" : "Dubbele inzending") + " van " + parsed.reference + "; bestaand dossier behouden.");
    return { key, status: existing.status, duplicate: true, caseId: existing.case_id, reason: "dubbele inzending" };
  }
  await stage(key, "geaccepteerd", "Formulierreferentie " + parsed.reference + (parsed.forwarded ? " (doorgestuurd bericht)" : "") + " in postvak " + box.id + ".");
  return processDossier(key, message, ingest, parsed);
}

/** Retry after a failed downstream step: same dossier, same case if one already exists. */
export async function retryIntake(key: string, message: InboundMail, ingest: Ingest) {
  const row = (await query<{ status: string; company_id: string }>("SELECT status,company_id FROM intake_dossiers WHERE key=$1", [key]))[0];
  if (!row || row.status !== "mislukt") return null;
  await stage(key, "herstel", "Nieuwe poging na een mislukte verwerking.");
  return processDossier(key, message, ingest, parseRequest(message, row.company_id));
}

async function processDossier(key: string, message: InboundMail, ingest: Ingest, parsed: ParsedRequest): Promise<IntakeResult> {
  let caseId: string;
  try { caseId = await ingest(message); }
  catch (error) {
    const reason = "Verwerking mislukt: " + String((error as Error).message).slice(0, 200) + ". Herstel met 'opnieuw verwerken'; de aanvraag zelf is bewaard.";
    await query("UPDATE intake_dossiers SET status='mislukt',reason=$2,attempts=attempts+1,updated_at=now() WHERE key=$1", [key, reason]);
    await stage(key, "mislukt", reason);
    return { key, status: "mislukt", duplicate: false, caseId: null, reason };
  }
  await query("UPDATE intake_dossiers SET case_id=$2,status='verwerkt',attempts=attempts+1,updated_at=now() WHERE key=$1", [key, caseId]);
  await stage(key, "verwerkt", "Dossier " + caseId + " in de agency.");
  const doubt = parsed.doubt || (parsed.missing.length ? "Onvolledige aanvraag: " + parsed.missing.join(", ") + " ontbreekt." : !parsed.brand ? "Merk niet herkend." : null);
  if (doubt) {
    await query("UPDATE intake_dossiers SET status='nakijken',reason=$2,updated_at=now() WHERE key=$1", [key, doubt]);
    await stage(key, "nakijken", doubt + " Een medewerker kijkt dit na; er komt geen automatisch antwoordconcept.");
    return { key, status: "nakijken", duplicate: false, caseId, reason: doubt };
  }
  const reply = replyConcept(parsed.brand!, parsed.fields, parsed.reference);
  const team = (await query<{ name: string }>("SELECT d.name FROM intake_dossiers i JOIN departments d ON d.id=i.department_id WHERE i.key=$1", [key]))[0]?.name || "onbekend team";
  await query("UPDATE intake_dossiers SET status='doorgestuurd',reply_subject=$2,reply_body=$3,reason='',updated_at=now() WHERE key=$1", [key, reply.subject, reply.body]);
  await stage(key, "doorgestuurd", "Naar " + team + " met een antwoordconcept in de stem van " + INTAKE_BRANDS[parsed.brand!].name + "; wacht op goedkeuring, niets verstuurd.");
  return { key, status: "doorgestuurd", duplicate: false, caseId, reason: "" };
}

export async function intakeOverview(testData = false) {
  await ensureIntake();
  return query<{ key: string; brand: string | null; department_id: string; status: string; case_id: string | null; environment: string; created_at: string; stages: number }>(
    "SELECT i.key,i.brand,i.department_id,i.status,i.case_id,i.environment,i.created_at::text,(SELECT count(*)::int FROM intake_stages s WHERE s.dossier=i.key) stages FROM intake_dossiers i WHERE test_data=$1 ORDER BY created_at", [testData]);
}
