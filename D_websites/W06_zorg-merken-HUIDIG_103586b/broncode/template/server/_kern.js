// Controle en verzending van één offerteaanvraag. Wordt bij het bouwen naar dist/<merk>/api/ gekopieerd.
import { createHash } from "node:crypto";

export const MAX_BODY = 20000;
const MIN_INVULTIJD = 3000;
const VENSTER = 15 * 60 * 1000;
const MAX_PER_VENSTER = 5;
const ONTHOUD = 60 * 60 * 1000;
const VERPLICHT = ["naam", "email", "gemeente", "vraag"];
const EMAIL = /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[^\s@<>(),;:"\\]{2,}$/;

// Geheugen van één serverinstantie. Er is bewust geen database: zie README, "Offerteformulier".
export const maakGeheugen = () => ({ verzonden: new Map(), bezig: new Set(), pogingen: new Map() });

const fout = (status, code, melding, velden) => ({ status, json: { ok: false, code, melding, velden } });
const schoon = (waarde, meerdereRegels) =>
  String(waarde).replace(meerdereRegels ? /[\u0000-\u0008\u000b-\u001f\u007f]/g : /[\u0000-\u001f\u007f]+/g, meerdereRegels ? "" : " ").trim();

// Extra spamregel van de eigenaar. Geef een korte uitleg terug om te weigeren, of "" om door te laten.
export function weigerReden(velden) {
  // TODO(human): bepaal welke aanvragen u niet wilt ontvangen (bijvoorbeeld te veel links in velden.vraag).
  return "";
}

export function smtpOpties(env) {
  const port = Number(env.SMTP_PORT || 587);
  // Alleen voor de lokale test met een nagebootste mailserver; op Vercel is versleuteling altijd verplicht.
  const lokaal = env.SMTP_HOST === "127.0.0.1" && !env.VERCEL;
  return {
    host: env.SMTP_HOST, port, secure: port === 465, requireTLS: !lokaal, ignoreTLS: lokaal,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
    tls: { minVersion: "TLSv1.2", rejectUnauthorized: true },
    connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 10000,
    disableFileAccess: true, disableUrlAccess: true,
  };
}

export const mailIngesteld = (env) => Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD);

export async function verwerk(verzoek, { merk, env, verstuur, geheugen, nu = Date.now }) {
  const { method, headers, body, ip } = verzoek;
  if (method !== "POST") return fout(405, "methode", "Gebruik het aanvraagformulier.");
  let herkomst = "";
  try { herkomst = new URL(headers.origin).host; } catch { /* geen of ongeldige herkomst */ }
  if (!herkomst || herkomst !== (headers["x-forwarded-host"] || headers.host))
    return fout(403, "herkomst", "Herlaad de pagina en probeer opnieuw.");
  if (!String(headers["content-type"] || "").startsWith("application/json"))
    return fout(415, "inhoud", "Gebruik het aanvraagformulier.");
  if (!body || typeof body !== "object" || typeof body.velden !== "object" || !body.velden)
    return fout(400, "inhoud", "De aanvraag kon niet gelezen worden. Probeer opnieuw.");
  if (JSON.stringify(body).length > MAX_BODY) return fout(413, "te_groot", "Uw bericht is te lang. Kort uw vraag wat in.");
  if (body.referentie_intern) return fout(400, "spam", "Deze aanvraag kon niet worden verwerkt. Mail of bel ons.");
  if (typeof body.id !== "string" || !/^[A-Za-z0-9-]{16,40}$/.test(body.id))
    return fout(400, "inhoud", "Herlaad de pagina en probeer opnieuw.");
  if (!(Number(body.invultijd) >= MIN_INVULTIJD))
    return fout(400, "te_snel", "Dat ging erg snel. Wacht een paar seconden en verzend opnieuw.");

  const velden = {};
  const fouten = {};
  for (const naam of merk.velden) {
    const waarde = body.velden[naam];
    if (waarde !== undefined && typeof waarde !== "string") fouten[naam] = "Ongeldige waarde.";
    const tekst = schoon(typeof waarde === "string" ? waarde : "", naam === "vraag");
    if (tekst.length > (naam === "vraag" ? 4000 : 200)) fouten[naam] = "Te lang.";
    velden[naam] = tekst;
  }
  for (const naam of VERPLICHT) if (!velden[naam]) fouten[naam] = "Vul dit veld in.";
  if (velden.email && !EMAIL.test(velden.email)) fouten.email = "Controleer uw e-mailadres.";
  if (velden.dienst !== "andere" && !Object.hasOwn(merk.diensten, velden.dienst)) fouten.dienst = "Kies uit de lijst.";
  if (Object.keys(fouten).length) return fout(422, "velden", "Controleer de aangeduide velden.", fouten);
  const reden = weigerReden(velden);
  if (reden) return fout(422, "geweigerd", reden);
  if (!mailIngesteld(env)) return fout(503, "niet_ingesteld", "Online verzenden staat nog niet aan.");

  const tijd = nu();
  for (const [sleutel, wanneer] of geheugen.verzonden) if (tijd - wanneer > ONTHOUD) geheugen.verzonden.delete(sleutel);
  // Sleutel uit id én inhoud: dezelfde aanvraag gaat maar één keer weg, een aangepaste wel opnieuw.
  const sleutel = createHash("sha256").update(JSON.stringify([merk.id, body.id, velden])).digest("hex").slice(0, 32);
  const referentie = sleutel.slice(0, 10).toUpperCase();
  if (geheugen.verzonden.has(sleutel)) return { status: 200, json: { ok: true, referentie, dubbel: true } };
  if (geheugen.bezig.has(sleutel)) return fout(409, "bezig", "Uw aanvraag wordt al verzonden. Wacht even.");

  const recent = (geheugen.pogingen.get(ip) || []).filter((t) => tijd - t < VENSTER);
  if (recent.length >= MAX_PER_VENSTER)
    return fout(429, "te_vaak", "Er zijn te veel aanvragen na elkaar. Probeer over een kwartier opnieuw, of bel ons.");
  geheugen.pogingen.set(ip, [...recent, tijd]);

  const dienst = merk.diensten[velden.dienst] || "Iets anders";
  const adres = env.MAIL_FROM || env.SMTP_USER;
  const regels = merk.velden.filter((n) => velden[n]).map((n) => `${n}: ${n === "dienst" ? dienst : velden[n]}`);
  geheugen.bezig.add(sleutel);
  try {
    const aanvaard = await verstuur({
      from: { name: merk.naam, address: adres },
      to: env.ENQUIRY_TO || merk.email,
      replyTo: velden.email,
      subject: `Offerteaanvraag ${merk.naam}: ${dienst}`,
      text: [`Merk: ${merk.naam}`, `Referentie: ${referentie}`, "", ...regels].join("\n"),
      messageId: `<offerte-${sleutel}@${adres.split("@").pop()}>`,
    });
    if (!aanvaard) throw new Error("niet-aanvaard");
    geheugen.verzonden.set(sleutel, tijd);
    return { status: 200, json: { ok: true, referentie, dubbel: false } };
  } catch (error) {
    console.error("offerte: verzenden mislukt", merk.id, referentie, error?.code || error?.message);
    return fout(502, "verzenden", "We konden niet bevestigen dat uw aanvraag is aangekomen.");
  } finally {
    geheugen.bezig.delete(sleutel);
  }
}
