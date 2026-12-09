// Online bestellen en betalen via Mollie. Wordt bij het bouwen naar dist/<merk>/api/_bestelkern.js gekopieerd.
// De server rekent altijd zelf met de prijslijst; bedragen uit de browser tellen niet mee.
import { createHash } from "node:crypto";

export const BTW = 21;
const MOLLIE = "https://api.mollie.com/v2";
const VENSTER = 15 * 60 * 1000;
const MAX_PER_VENSTER = 5;
const EMAIL = /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[^\s@<>(),;:"\\]{2,}$/;
// Korte grenzen: wat naar de metadata van Mollie gaat (ongeveer 1 kB) moet daarin passen.
const LENGTE = { onderneming: 80, btwnummer: 20, straat: 80, postcode: 4, gemeente: 50, naam: 60, email: 100, telefoon: 30, regios: 150, website: 100, opmerking: 200,
  ads_maandbudget: 7, ads_wat_promoten: 200, ads_regio: 100, ads_doel: 40, ads_account: 20,
  zaak_omschrijving: 600, zaak_klanten: 200, zaak_doel: 40, zaak_stijl: 200, zaak_domein: 80, zaak_datum: 60, zaak_paginas: 200, zaak_uren: 200, zaak_moet: 300,
  zaak_kort: 120, zaak_sector: 40, zaak_regio: 80, zaak_heeft_site: 10 };
const IN_METADATA = ["onderneming", "btwnummer", "straat", "postcode", "gemeente", "naam", "email", "telefoon", "regios"];
// Eigenaar 29 nov: geen struikelpunten vóór het betalen. Alleen dit is verplicht; de rest mag ook na de betaling.
export const VERPLICHT = ["onderneming", "naam", "email", "zaak_kort"];
// Zonder deze gegevens mag er geen factuur vertrekken; we vragen ze na de betaling.
export const VOOR_FACTUUR = ["btwnummer", "straat", "postcode", "gemeente"];
// Dezelfde vragen als het open te klikken blok vóór de betaling (bestel.mjs: websiteVragen en factuurVelden).
export const WEBSITE_VRAGEN = ["zaak_omschrijving", "zaak_klanten", "zaak_doel", "zaak_paginas", "zaak_stijl", "website", "zaak_domein", "zaak_uren", "zaak_moet", "zaak_datum"];
const NA_BETALING = [...WEBSITE_VRAGEN, "btwnummer", "straat", "postcode", "gemeente", "opmerking"];
export const ontbreekt = (v) => VOOR_FACTUUR.filter((n) => !v[n]);
const NAAM = { btwnummer: "ondernemingsnummer", straat: "straat en nummer", postcode: "postcode", gemeente: "gemeente" };
const MAX_REGIOS = 20;
const MAX_PAGINAS = 20;
// Aantal extra pagina's uit de browser: alleen een geheel getal telt, de prijs komt van de server.
export const aantalPaginas = (w) => (w === undefined || w === null || w === "" ? 0 : Number(w));
// Mollie-methodes (docs.mollie.com, gelezen 29 nov 2026). Apple Pay verschijnt alleen op Apple-toestellen en wordt bij Mollie als kaartbetaling geboekt.
export const METHODES = ["bancontact", "creditcard", "applepay"];
// Wat de klant op /bedankt ziet. "authorized" komt alleen bij uitgestelde betalingen voor, hier niet gebruikt.
const KLANTSTATUS = { paid: "betaald", open: "open", pending: "open", authorized: "open", canceled: "geannuleerd", expired: "verlopen", failed: "mislukt" };
export const MAX_BODY = 8000;

// Herkomst van een bestelling (eigenaar 30 nov: geen advertentie-euro zonder meting). Komt uit de link (gclid, utm) of de verwijzende site,
// zonder cookie en zonder opslag in de browser. Alleen kleine letters, cijfers, punt, streep en underscore.
export const bron = (waarde) => String(waarde || "").toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 40) || "direct";

export const maakGeheugen = () => ({ pogingen: new Map(), bezig: new Set(), gemeld: new Set() });
// Elke regio die de klant noemt is één pagina; dubbels tellen niet.
export const regioLijst = (tekst) => [...new Map(String(tekst || "").split(/[,;\n]/).map((r) => r.trim()).filter(Boolean).map((r) => [r.toLowerCase(), r])).values()];
// Zonder werkende mail nemen we geen bestelling aan: anders weet niemand dat er besteld is.
export const mailKan = (env) => Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD);
// Online betalen alleen met betaalsleutel én mail. Zonder sleutel komt de bestelling binnen; de zaak stuurt een betaalverzoek en start pas na betaling.
export const actief = (env) => Boolean(env.MOLLIE_API_KEY) && mailKan(env);
// Met een testsleutel wordt er niets echt betaald; de bestelpagina en de mails zeggen dat duidelijk.
export const testsleutel = (env) => String(env.MOLLIE_API_KEY || "").startsWith("test_");
export const geld = (cent) => (cent / 100).toFixed(2);
const toonGeld = (cent) => "€" + geld(cent).replace(".", ",");

export function bereken({ pakketten, diensten }, pakket, extras, regios = [], paginas = 0) {
  const p = Object.hasOwn(pakketten, pakket) ? pakketten[pakket] : null;
  if (!p || !Array.isArray(extras) || new Set(extras).size !== extras.length || regios.length > MAX_REGIOS || !Number.isInteger(paginas) || paginas < 0 || paginas > MAX_PAGINAS) return null;
  const regels = [["Website " + p.naam, p.prijs]];
  for (const id of extras) {
    const extra = typeof id !== "string" ? null : Object.hasOwn(p.extras, id) ? p.extras[id] : Object.hasOwn(diensten, id) && !diensten[id].perStuk && !diensten[id].aantal ? diensten[id] : null;
    if (!extra) return null;
    regels.push([extra.naam, extra.prijs]);
  }
  if (regios.length) regels.push([`${diensten.regio.naam}: ${regios.length} x (${regios.join(", ")})`, regios.length * diensten.regio.prijs]);
  if (paginas) regels.push([`${diensten.pagina.naam}: ${paginas} x`, paginas * diensten.pagina.prijs]);
  const excl = regels.reduce((som, [, prijs]) => som + prijs * 100, 0);
  const btw = Math.round((excl * BTW) / 100);
  return { naam: p.naam, regels, excl, btw, totaal: excl + btw };
}

// Belgisch ondernemingsnummer: tien cijfers, de laatste twee zijn de controle (modulo 97).
export function ondernemingsnummer(tekst) {
  const c = String(tekst).toUpperCase().replace(/^\s*BE/, "").replace(/[\s.]/g, "");
  if (!/^[01]\d{9}$/.test(c) || 97 - (Number(c.slice(0, 8)) % 97) !== Number(c.slice(8))) return "";
  return `BE ${c.slice(0, 4)}.${c.slice(4, 7)}.${c.slice(7)}`;
}

const fout = (status, code, melding, velden) => ({ status, json: { ok: false, code, melding, velden } });
const mollie = (fetchFn, env, methode, pad, inhoud, extra = {}) => fetchFn(MOLLIE + pad, {
  method: methode,
  headers: { Authorization: "Bearer " + env.MOLLIE_API_KEY, "Content-Type": "application/json", ...extra },
  body: inhoud ? JSON.stringify(inhoud) : undefined,
  signal: AbortSignal.timeout(10000),
});

export async function bestel(verzoek, { merk, prijzen, env, verstuur, geheugen, fetchFn = fetch, nu = Date.now }) {
  const { method, headers, body, ip } = verzoek;
  if (method === "GET") return { status: 200, json: { ok: true, actief: actief(env), mail: mailKan(env), test: testsleutel(env) } };
  if (method !== "POST") return fout(405, "methode", "Gebruik het bestelformulier.");
  let herkomst = "";
  try { herkomst = new URL(headers.origin).host; } catch { /* geen of ongeldige herkomst */ }
  if (!herkomst || herkomst !== (headers["x-forwarded-host"] || headers.host)) return fout(403, "herkomst", "Herlaad de pagina en probeer opnieuw.");
  if (!String(headers["content-type"] || "").startsWith("application/json") || !body || typeof body.velden !== "object" || !body.velden)
    return fout(400, "inhoud", "De bestelling kon niet gelezen worden. Probeer opnieuw.");
  if (JSON.stringify(body).length > MAX_BODY) return fout(413, "te_groot", "Uw bericht is te lang.");
  if (body.referentie_intern) return fout(400, "spam", "Deze bestelling kon niet worden verwerkt. Mail ons gerust.");
  if (body.soort === "gegevens") return nagegevens(body, { merk, env, verstuur, geheugen, ip, nu });
  if (typeof body.id !== "string" || !/^[A-Za-z0-9-]{16,40}$/.test(body.id)) return fout(400, "inhoud", "Herlaad de pagina en probeer opnieuw.");
  if (!(Number(body.invultijd) >= 3000)) return fout(400, "te_snel", "Dat ging erg snel. Wacht een paar seconden en probeer opnieuw.");

  const velden = {};
  const fouten = {};
  for (const [naam, max] of Object.entries(LENGTE)) {
    // In de omschrijving van de zaak blijven nieuwe regels staan; elders worden stuurtekens spaties.
    const weg = naam === "zaak_omschrijving" ? /[\u0000-\u0008\u000b-\u001f\u007f]+/g : /[\u0000-\u001f\u007f]+/g;
    const waarde = typeof body.velden[naam] === "string" ? body.velden[naam].replace(weg, " ").trim() : "";
    if (waarde.length > max) fouten[naam] = "Te lang.";
    else if (!waarde && VERPLICHT.includes(naam)) fouten[naam] = "Vul dit veld in.";
    velden[naam] = waarde;
  }
  if (!fouten.email && !EMAIL.test(velden.email)) fouten.email = "Controleer uw e-mailadres.";
  // Ingevuld moet het kloppen; leeg mag.
  if (!fouten.postcode && velden.postcode && !/^\d{4}$/.test(velden.postcode)) fouten.postcode = "Vul een Belgische postcode van vier cijfers in.";
  const nummer = velden.btwnummer ? ondernemingsnummer(velden.btwnummer) : "";
  if (!fouten.btwnummer && velden.btwnummer && !nummer) fouten.btwnummer = "Dit ondernemingsnummer klopt niet. U mag het ook leeg laten.";
  const regios = regioLijst(velden.regios);
  if (regios.length > MAX_REGIOS) fouten.regios = `Maximaal ${MAX_REGIOS} regio's per bestelling.`;
  const metAds = Array.isArray(body.extras) && body.extras.includes("ads");
  if (metAds) {
    if (velden.ads_maandbudget && !/^[1-9]\d{0,6}$/.test(velden.ads_maandbudget)) fouten.ads_maandbudget = "Vul uw maandbudget in als een getal.";
  }
  const som = bereken(prijzen, body.pakket, body.extras, regios.slice(0, MAX_REGIOS), aantalPaginas(body.paginas));
  if (!som) fouten.pakket = "Kies een pakket.";
  if (Object.keys(fouten).length) return fout(422, "velden", "Controleer de aangeduide velden.", fouten);
  if (!mailKan(env)) return fout(503, "niet_ingesteld", "Online verzenden staat nog niet aan.");
  const metBetaling = actief(env);

  const tijd = nu();
  const recent = (geheugen.pogingen.get(ip) || []).filter((t) => tijd - t < VENSTER);
  if (recent.length >= MAX_PER_VENSTER) return fout(429, "te_vaak", "Te veel pogingen na elkaar. Probeer over een kwartier opnieuw, of mail ons.");
  geheugen.pogingen.set(ip, [...recent, tijd]);

  velden.btwnummer = nummer;
  // Dezelfde bestelling (id en inhoud) geeft bij Mollie maar één betaling.
  const sleutel = createHash("sha256").update(JSON.stringify([merk.id, body.id, body.pakket, body.extras, aantalPaginas(body.paginas), velden])).digest("hex").slice(0, 32);
  const referentie = "PS" + sleutel.slice(0, 8).toUpperCase();
  const site = "https://" + prijzen.domain;
  const bestelbron = bron(body.bron);
  try {
    // Alle antwoorden komen meteen bij ons binnen, ook als de klant daarna niet betaalt.
    if (!geheugen.gemeld.has(sleutel)) {
      const adres = env.MAIL_FROM || env.SMTP_USER;
      const gelukt = await verstuur({
        from: { name: merk.naam, address: adres }, to: env.ENQUIRY_TO || merk.email, replyTo: velden.email,
        subject: `Bestelling ${referentie} (${metBetaling ? "wacht op betaling" : "betaalverzoek sturen"}): ${som.naam}`,
        text: [`${metBetaling ? "Nog niet betaald" : "Online betalen staat uit: stuur de klant meteen een betaalverzoek; pas starten na betaling"}. Te betalen: ${toonGeld(som.totaal)} incl. btw.`, ...som.regels.map(([naam, prijs]) => `${naam}: ${toonGeld(prijs * 100)}`), "",
          ...Object.entries(velden).filter(([, w]) => w).map(([naam, w]) => `${naam}: ${w}`), "",
          `Bron: ${bestelbron}`, "Voorwaarden aanvaard door te bestellen (zin bij de bestelknop).",
          ...(ontbreekt(velden).length ? [`Nog nodig voor de factuur: ${ontbreekt(velden).map((n) => NAAM[n]).join(", ")}. Geen factuur zonder deze gegevens.`] : [])].join("\n"),
        messageId: `<order-${sleutel}@${adres.split("@").pop()}>`,
      });
      if (!gelukt) throw new Error("bestelling niet gemaild");
      geheugen.gemeld.add(sleutel);
    }
    // Geen mail naar de klant bij een onbetaalde bestelling: zo kan niemand onze mailbox misbruiken om anderen te mailen.
    if (!metBetaling) return { status: 200, json: { ok: true, besteld: true, referentie } };
    const aanvraag = {
      amount: { currency: "EUR", value: geld(som.totaal) },
      description: `${merk.naam} ${som.naam} ${referentie}`,
      method: METHODES,
      redirectUrl: `${site}/bedankt?ref=${referentie}`,
      cancelUrl: `${site}/bestellen?geannuleerd=1`,
      webhookUrl: `${site}/api/betaling`,
      locale: "nl_BE",
      metadata: { merk: merk.id, ref: referentie, pakket: body.pakket, extras: body.extras, paginas: aantalPaginas(body.paginas), bron: bestelbron, ...Object.fromEntries(IN_METADATA.map((n) => [n, velden[n]])) },
    };
    let antwoord = await mollie(fetchFn, env, "POST", "/payments", aanvraag, { "Idempotency-Key": sleutel });
    // Staat een van de methodes (nog) niet aan in het Mollie-profiel, dan toont Mollie wat er wél aanstaat.
    if (antwoord.status === 422) {
      const reden = await antwoord.json().catch(() => ({}));
      if (reden?.field !== "method") throw new Error("mollie 422 " + (reden?.field || ""));
      const { method, ...zonder } = aanvraag;
      antwoord = await mollie(fetchFn, env, "POST", "/payments", zonder, { "Idempotency-Key": sleutel + "-alle" });
    }
    const betaling = await antwoord.json();
    const url = betaling?._links?.checkout?.href;
    if (!antwoord.ok || !String(url).startsWith("https://")) throw new Error("mollie " + antwoord.status);
    return { status: 200, json: { ok: true, referentie, url, betaling: betaling.id } };
  } catch (error) {
    console.error("bestel: verwerken mislukt", referentie, error?.message);
    return fout(502, "betaling", metBetaling ? "De betaalpagina kon niet geopend worden. Er is niets betaald. Probeer opnieuw of mail ons." : "We konden niet bevestigen dat uw bestelling is aangekomen. Probeer opnieuw of mail ons.");
  }
}

// Na de bestelling vult de klant op /bedankt aan wat we pas dan nodig hebben. Alles gaat alleen naar ons.
async function nagegevens(body, { merk, env, verstuur, geheugen, ip, nu }) {
  const ref = String(body.referentie || "");
  if (!/^PS[0-9A-F]{8}$/.test(ref)) return fout(400, "inhoud", "Uw referentie ontbreekt. Antwoord gewoon op onze mail.");
  if (!(Number(body.invultijd) >= 2000)) return fout(400, "te_snel", "Dat ging erg snel. Wacht een paar seconden en probeer opnieuw.");
  const velden = {}, fouten = {};
  for (const naam of NA_BETALING) {
    const weg = naam === "zaak_omschrijving" ? /[\u0000-\u0008\u000b-\u001f\u007f]+/g : /[\u0000-\u001f\u007f]+/g;
    const waarde = typeof body.velden[naam] === "string" ? body.velden[naam].replace(weg, " ").trim() : "";
    if (waarde.length > LENGTE[naam]) fouten[naam] = "Te lang.";
    velden[naam] = waarde;
  }
  if (velden.postcode && !/^\d{4}$/.test(velden.postcode)) fouten.postcode = "Vul een Belgische postcode van vier cijfers in.";
  if (velden.btwnummer) {
    const nummer = ondernemingsnummer(velden.btwnummer);
    if (nummer) velden.btwnummer = nummer; else fouten.btwnummer = "Dit ondernemingsnummer klopt niet.";
  }
  if (Object.keys(fouten).length) return fout(422, "velden", "Controleer de aangeduide velden.", fouten);
  if (!Object.values(velden).some(Boolean)) return fout(422, "leeg", "Vul minstens één veld in.");
  if (!mailKan(env)) return fout(503, "niet_ingesteld", "Versturen lukt nu niet. Antwoord op onze mail.");
  const tijd = nu();
  const recent = (geheugen.pogingen.get(ip) || []).filter((t) => tijd - t < VENSTER);
  if (recent.length >= MAX_PER_VENSTER) return fout(429, "te_vaak", "Te veel pogingen na elkaar. Antwoord gewoon op onze mail.");
  geheugen.pogingen.set(ip, [...recent, tijd]);
  const adres = env.MAIL_FROM || env.SMTP_USER;
  try {
    const gelukt = await verstuur({
      from: { name: merk.naam, address: adres }, to: env.ENQUIRY_TO || merk.email,
      subject: `Gegevens ${ref}: factuur en website`,
      text: [`Aanvulling van de klant bij bestelling ${ref} (via /bedankt). Niet nagekeken: vergelijk met de bestelling.`, "",
        ...Object.entries(velden).filter(([, w]) => w).map(([naam, w]) => `${naam}: ${w}`), "",
        ontbreekt(velden).length ? `Nog niet ontvangen voor de factuur: ${ontbreekt(velden).map((n) => NAAM[n]).join(", ")}.` : "Alle gegevens voor de factuur zijn er."].join("\n"),
    });
    if (!gelukt) throw new Error("niet gemaild");
    return { status: 200, json: { ok: true } };
  } catch (error) {
    console.error("nagegevens: mailen mislukt", ref, error?.message);
    return fout(502, "mail", "Versturen lukte niet. Antwoord gewoon op onze mail.");
  }
}

// Huisstijl voor klantmails van PunchSite (eigenaar 29 nov 2026): warm, kort, met "u", geen streepjes als opsomming,
// geen straatadres, woordlogo in tekst (geen afbeelding), max 600 px, en altijd een gewone tekstversie.
// Gedeeld met de agency: dezelfde opbouw (kop, alinea's, genummerde stappen, knop, kader, ondertekening).
const KLEUR = { donker: "#12102b", accent: "#ff4f6d", grond: "#faf8ff", tekst: "#1c1a33", lijn: "#e3def3" };
const html = (t) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export function huisstijlMail({ merk, aanhef, alineas = [], kader = [], stappenTitel = "", stappen = [], knop = null, slot = [] }) {
  const tel = merk.telefoon || "";
  const telLink = tel.replace(/[^+\d]/g, "");
  const p = (t) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.55;color:${KLEUR.tekst}">${html(t)}</p>`;
  const kaderHtml = kader.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 18px;border:1px solid ${KLEUR.lijn};border-radius:12px;background:#fff">${kader.map(([k, v], i) => `<tr><td style="padding:10px 14px;font-size:15px;color:${KLEUR.tekst};${i ? "border-top:1px solid " + KLEUR.lijn + ";" : ""}">${html(k)}</td><td align="right" style="padding:10px 14px;font-size:15px;font-weight:700;color:${KLEUR.donker};${i ? "border-top:1px solid " + KLEUR.lijn + ";" : ""}">${html(v)}</td></tr>`).join("")}</table>` : "";
  const stappenHtml = stappen.length ? `<p style="margin:8px 0 10px;font-size:17px;font-weight:800;color:${KLEUR.donker}">${html(stappenTitel)}</p>${stappen.map((s, i) => `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 10px"><tr><td valign="top" style="width:30px"><div style="width:24px;height:24px;border-radius:12px;background:${KLEUR.accent};color:#fff;font-weight:800;font-size:13px;line-height:24px;text-align:center">${i + 1}</div></td><td style="font-size:16px;line-height:1.5;color:${KLEUR.tekst}">${html(s)}</td></tr></table>`).join("")}` : "";
  const knopHtml = knop ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:10px 0 22px"><tr><td style="border-radius:12px;background:${KLEUR.accent}"><a href="${html(knop.url)}" style="display:inline-block;padding:14px 26px;font-size:16px;font-weight:800;color:${KLEUR.donker};text-decoration:none">${html(knop.tekst)}</a></td></tr></table>` : "";
  const htmlVersie = `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${html(merk.naam)}</title></head>
<body style="margin:0;padding:0;background:${KLEUR.grond}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${KLEUR.grond}"><tr><td align="center" style="padding:20px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;font-family:Segoe UI,Arial,sans-serif">
<tr><td style="background:${KLEUR.donker};border-radius:16px 16px 0 0;padding:20px 24px;font-size:26px;font-weight:800;letter-spacing:-.5px"><span style="color:#fff">Punch</span><span style="color:${KLEUR.accent}">Site</span></td></tr>
<tr><td style="background:#fff;border-radius:0 0 16px 16px;padding:26px 24px 10px">
${p(aanhef)}${alineas.map(p).join("")}${kaderHtml}${stappenHtml}${knopHtml}${slot.map(p).join("")}
<p style="margin:18px 0 6px;font-size:16px;line-height:1.55;color:${KLEUR.tekst}">Tot snel,<br><strong>Het team van ${html(merk.naam)}</strong></p>
<p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#555"><a href="mailto:${html(merk.email)}" style="color:${KLEUR.donker}">${html(merk.email)}</a>${tel ? `<br><a href="tel:${telLink}" style="color:${KLEUR.donker}">${html(tel)}</a>` : ""}</p>
</td></tr>
<tr><td style="padding:14px 8px;font-size:12px;color:#777;text-align:center">Deze mail is verstuurd door ${html(merk.naam)}. U kunt er gewoon op antwoorden.${merk.wettelijk ? "<br>" + html(merk.wettelijk) : ""}</td></tr>
</table></td></tr></table></body></html>`;
  const tekst = [aanhef, "", ...alineas.flatMap((a) => [a, ""]),
    ...kader.map(([k, v]) => `${k}: ${v}`), ...(kader.length ? [""] : []),
    ...(stappen.length ? [stappenTitel, ...stappen.map((s, i) => `${i + 1}. ${s}`), ""] : []),
    ...(knop ? [`${knop.tekst}: ${knop.url}`, ""] : []), ...slot.flatMap((a) => [a, ""]),
    "Tot snel,", `Het team van ${merk.naam}`, merk.email, ...(tel ? [tel] : []), ...(merk.wettelijk ? ["", merk.wettelijk] : [])].join("\n");
  return { html: htmlVersie, text: tekst };
}

// Bevestiging na betaling, in de huisstijl. Ook gebruikt voor het voorbeeldbestand mails/voorbeeld-bevestiging.html.
export function bevestigingMail({ merk, domein, m, bedrag, regels, test, ontbreektVoorFactuur = [] }) {
  const spoed = Array.isArray(m.extras) && m.extras.includes("spoed");
  const link = `https://${domein}/bedankt?ref=${m.ref}`;
  return huisstijlMail({
    merk,
    aanhef: `Hallo ${m.naam},`,
    alineas: [
      test ? `Dit was een testbestelling: er is niets echt betaald.` : `Top, uw betaling is binnen! Vanaf nu stropen wij de mouwen op en geven we uw website de punch die ze verdient.`,
      "Hieronder ziet u wat u besteld hebt en hoe het verder gaat. Geen gedoe, gewoon helder.",
    ],
    kader: [...regels, ["Betaald, incl. btw", bedrag], ["Uw bestelnummer", m.ref]],
    stappenTitel: "Wat er nu gebeurt",
    stappen: [
      "U vult de gegevens voor uw website aan. Dat duurt een paar minuten.",
      `Wij maken uw eerste voorbeeld binnen ${spoed ? "1 werkdag" : "2 werkdagen"} nadat we uw gegevens hebben.`,
      "U kijkt het rustig na. Twee correctierondes zijn inbegrepen. Daarna zetten we uw website online.",
    ],
    knop: { tekst: "Gegevens aanvullen", url: link },
    slot: [
      ...(ontbreektVoorFactuur.length ? [`Voor uw factuur hebben we nog nodig: ${ontbreektVoorFactuur.join(", ")}. Dat vult u ook in via de knop hierboven.`] : ["Uw factuur sturen we u apart."]),
      "Liever gewoon mailen? Antwoord dan op deze mail en vertel ons wat uw zaak doet en voor wie, welke pagina's u wilt, welke kleuren en stijl u mooi vindt, uw openingsuren, en wat absoluut op de site moet.",
      "Hebt u een logo of foto's? Stuur ze gerust mee als antwoord op deze mail.",
      "Een vraag? Antwoord gewoon op deze mail. We helpen u graag.",
    ],
  });
}

// Voor /bedankt: alleen de toestand en de referentie, nooit klantgegevens. De toestand komt altijd van Mollie zelf.
export async function betaalstatus(id, { merk, env, prijzen = null, fetchFn = fetch }) {
  if (typeof id !== "string" || !/^tr_[A-Za-z0-9]{4,64}$/.test(id)) return { status: 400, json: { ok: false } };
  if (!env.MOLLIE_API_KEY) return { status: 503, json: { ok: false } };
  try {
    const antwoord = await mollie(fetchFn, env, "GET", "/payments/" + id);
    if (!antwoord.ok) return { status: antwoord.status === 404 ? 404 : 502, json: { ok: false } };
    const p = await antwoord.json();
    if (p.metadata?.merk !== merk.id) return { status: 404, json: { ok: false } };
    const som = p.status === "paid" && prijzen ? bereken(prijzen, p.metadata.pakket, p.metadata.extras, regioLijst(p.metadata.regios), aantalPaginas(p.metadata.paginas)) : null;
    return { status: 200, json: { ok: true, status: KLANTSTATUS[p.status] || "open", referentie: p.metadata.ref, test: p.mode === "test", ...(som ? { waarde: som.excl / 100 } : {}) } };
  } catch (error) {
    console.error("betaalstatus: opvragen mislukt", id, error?.message);
    return { status: 502, json: { ok: false } };
  }
}

// Melding van Mollie: alleen het betalingsnummer. De echte toestand halen we altijd zelf bij Mollie op.
export async function betaling(id, { merk, prijzen, env, verstuur, geheugen, fetchFn = fetch }) {
  if (typeof id !== "string" || !/^tr_[A-Za-z0-9]{4,64}$/.test(id)) return 200;
  if (!actief(env)) return 503;
  if (geheugen.bezig.has(id)) return 409;
  geheugen.bezig.add(id);
  try {
    const antwoord = await mollie(fetchFn, env, "GET", "/payments/" + id);
    if (antwoord.status === 404) return 200;
    if (!antwoord.ok) return 502; // Mollie probeert later opnieuw.
    const betaald = await antwoord.json();
    const m = betaald.metadata || {};
    if (betaald.status !== "paid" || m.merk !== merk.id || m.gemeld) return 200;
    const som = bereken(prijzen, m.pakket, m.extras, regioLijst(m.regios), aantalPaginas(m.paginas));
    const bedrag = "€" + String(betaald.amount?.value).replace(".", ",");
    // Het betaalde bedrag moet kloppen met wat de server nu zelf uitrekent; anders beslist de eigenaar.
    const klopt = Boolean(som) && betaald.amount?.currency === "EUR" && betaald.amount?.value === geld(som.totaal);
    const regels = som ? som.regels.map(([naam, prijs]) => `${naam}: ${toonGeld(prijs * 100)}`) : [`Pakket: ${m.pakket}`];
    const adres = env.MAIL_FROM || env.SMTP_USER;
    const from = { name: merk.naam, address: adres };
    // Een testbetaling mag nooit als "Betaalde bestelling" binnenkomen: de agency start daarop werk.
    const test = betaald.mode === "test";
    const gemeld = await verstuur({
      from, to: env.ENQUIRY_TO || merk.email, replyTo: m.email,
      subject: `${test ? "TEST (niet echt betaald)" : klopt ? "Betaalde bestelling" : "CONTROLE bedrag wijkt af"} ${m.ref}: ${som ? som.naam : m.pakket} (${bedrag})`,
      text: [`${test ? "TESTBETALING, er is geen geld ontvangen" : "Betaald"}: ${bedrag} incl. btw (Mollie ${id})`,
        ...(klopt ? [] : [`LET OP: volgens de prijslijst is het ${som ? toonGeld(som.totaal) : "onbekend"}. Niet automatisch factureren, eerst nakijken.`]), ...regels, "",
        `Onderneming: ${m.onderneming}`, ...(m.btwnummer ? [`Ondernemingsnummer: ${m.btwnummer}`] : []), ...(m.straat || m.gemeente ? [`Adres: ${m.straat}, ${m.postcode} ${m.gemeente}`] : []),
        ...(ontbreekt(m).length ? [`Nog nodig voor de factuur: ${ontbreekt(m).map((n) => NAAM[n]).join(", ")}. Factuur pas maken als die er zijn (mail "Gegevens ${m.ref}" of antwoord van de klant).`] : []),
        `Contact: ${m.naam}, ${m.email}${m.telefoon ? ", " + m.telefoon : ""}`, `Bron: ${bron(m.bron)}`, "",
        `Alle antwoorden (ook Google Ads) staan in de eerdere mail "Bestelling ${m.ref}".`, "Te doen: voorbeeld van de website maken en de factuur voor deze betaling (agency)."].join("\n"),
      messageId: `<bestelling-${id}@${adres.split("@").pop()}>`,
    });
    if (!gemeld) return 502;
    try {
      await verstuur({
        from, to: m.email, replyTo: merk.email,
        subject: `${test ? "TEST: " : ""}Bedankt! Uw website krijgt nu z'n punch 👊`,
        ...bevestigingMail({ merk, domein: prijzen.domain, m, bedrag, test, ontbreektVoorFactuur: ontbreekt(m).map((n) => NAAM[n]),
          regels: som ? som.regels.map(([naam, prijs]) => [naam, toonGeld(prijs * 100) + " excl. btw"]) : [["Pakket", String(m.pakket)]] }),
        messageId: `<bevestiging-${id}@${adres.split("@").pop()}>`,
      });
    } catch (error) { console.error("betaling: bevestiging aan klant mislukt", m.ref, error?.code || error?.message); }
    // Onthouden bij Mollie zelf (er is geen eigen database), zodat een herhaalde melding niet opnieuw mailt.
    const bewaard = await mollie(fetchFn, env, "PATCH", "/payments/" + id, { metadata: { ...m, gemeld: true } });
    if (!bewaard.ok) console.error("betaling: markeren mislukt", m.ref, bewaard.status);
    return 200;
  } catch (error) {
    console.error("betaling: verwerken mislukt", id, error?.code || error?.message);
    return 502;
  } finally {
    geheugen.bezig.delete(id);
  }
}
