// De bestelpagina, de bedankpagina en de verkoopsvoorwaarden van PunchSite.
import { kop, veld, lijst } from "./blokken.mjs";

// Eigenaar 29 nov 2026: haalbaar omdat de AI-studio het voorbeeld maakt en er alleen nog controle volgt. Geen datum voor online: dat hangt af van de correcties en het akkoord van de klant.
export const LEVERTIJD = "Uw eerste voorbeeld binnen 2 werkdagen na uw betaling en uw gegevens. Met spoed binnen 1 werkdag.";
const SECTOREN = ["Bouw en renovatie", "Horeca", "Kapper en schoonheid", "Zorg en welzijn", "Winkel", "Zakelijke diensten", "Andere"];
const EXTRA_NAAM = { "3d": "3D animatie", film: "Bewegende film" };

// Eén bron voor de prijzen: de pakketten en extra's op de site. De server krijgt dezelfde lijst.
export const prijslijst = (b, pakketten, diensten) => ({
  domain: b.domain,
  pakketten: Object.fromEntries(pakketten.map((p) => [p.id, { naam: p.naam, prijs: p.prijs,
    extras: Object.fromEntries(p.extra.map(([, prijs, id]) => [id, { naam: EXTRA_NAAM[id], prijs }])) }])),
  diensten: Object.fromEntries(diensten.map((d) => [d.id, { naam: d.naam, prijs: d.prijs, perStuk: Boolean(d.perStuk), aantal: Boolean(d.aantal) }])),
});

const kiesUit = (label, naam, opties) => `<label>${label}<select name="${naam}"><option value="">Kies</option>${opties.map((o) => `<option>${o}</option>`).join("")}</select></label>`;
// De vragen die we nodig hebben voor Google Ads; op de aanvraagpagina en bij het bestellen dezelfde.
export const adsVragen = () => `<fieldset class="extras ads-vragen"><legend>Vragen voor Google Ads</legend>
<label>Maandbudget voor advertenties in euro<input name="ads_maandbudget" inputmode="numeric" maxlength="7" placeholder="bv. 300"></label>
<label>Wat wilt u promoten<input name="ads_wat_promoten" maxlength="200" placeholder="bv. dakwerken en dakgoten"></label>
<label>In welke streek wilt u klanten<input name="ads_regio" maxlength="100" placeholder="bv. 30 km rond Aalst"></label>
${kiesUit("Uw doel", "ads_doel", ["Meer aanvragen", "Meer telefoontjes", "Meer verkoop", "Meer bekendheid"])}
${kiesUit("Hebt u al een Google Ads account", "ads_account", ["Ja", "Nee", "Weet ik niet"])}
<p class="note">Uw advertentiebudget betaalt u zelf aan Google. Het zit niet in onze prijs.</p></fieldset>`;

export function bestelPagina(b, pakketten, diensten) {
  const lijstData = JSON.stringify(prijslijst(b, pakketten, diensten)).replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  const keuzes = pakketten.map((p) => `<label class="kies"><input type="radio" name="pakket" value="${p.id}"${p.top ? " checked" : ""}><span><b>${p.naam}</b> ${p.paginas}</span><strong>€${p.prijs}</strong></label>`).join("");
  const extras = pakketten.flatMap((p) => p.extra.map(([, prijs, id]) => `<label class="kies" data-extra-van="${p.id}"><input type="checkbox" name="extra" value="${id}"><span><b>${EXTRA_NAAM[id]}</b></span><strong>€${prijs}</strong></label>`)).join("");
  const los = diensten.filter((d) => !d.perStuk && !d.aantal).map((d) => `<label class="kies"><input type="checkbox" name="extra" value="${d.id}"><span><b>${d.naam}</b> ${d.per}</span><strong>€${d.prijs}</strong></label>`).join("");
  const regio = diensten.find((d) => d.perStuk);
  // Eigenaar 29 nov: twee schermen. 1 Over u (vier verplichte velden), 2 Pakket en betalen. Eén formulier, zodat niets verloren gaat.
  return `${kop("Bestel online", "In twee korte stappen. Voor zelfstandigen en ondernemingen in België.")}
<section class="sectie"><div class="wrap twee"><div>
<p class="melding" data-geannuleerd hidden>De betaling is afgebroken. Er is niets betaald. Uw gegevens staan er nog.</p>
<ol class="voortgang" aria-label="Stappen"><li data-voortgang="1" aria-current="step"><b>1</b> Over u</li><li data-voortgang="2"><b>2</b> Pakket en betalen</li></ol>
<form class="quote bestel" id="bestel" method="post" action="/api/bestel" data-email="${b.email}" data-telefoon="${b.phoneLabel}" data-prijzen="${lijstData}">
<div class="vangveld" aria-hidden="true"><label>Laat dit veld leeg<input name="referentie_intern" tabindex="-1" autocomplete="off"></label></div>
<div class="stap" data-stap="1">
<h2 tabindex="-1">1. Over u</h2>
${veld("Uw naam", "naam", 'required autocomplete="name" maxlength="60"')}
${veld("Naam van uw zaak", "onderneming", 'required autocomplete="organization" maxlength="80"')}
${veld("E-mail", "email", 'required autocomplete="email" maxlength="100"', "email")}
${veld("Wat doet uw zaak? In één regel", "zaak_kort", 'required maxlength="120" placeholder="bv. dakwerken en dakgoten"')}
<label>Sector (optioneel)<select name="zaak_sector"><option value="">Kies</option>${SECTOREN.map((x) => `<option>${x}</option>`).join("")}</select></label>
${veld("Gemeente of regio (optioneel)", "zaak_regio", 'maxlength="80" placeholder="bv. Aalst en omgeving"')}
<label>Hebt u al een website? (optioneel)<select name="zaak_heeft_site"><option value="">Kies</option><option>Ja</option><option>Nee</option></select></label>
<details class="meer"><summary>Meer details (optioneel, kan ook na betaling)</summary>
${veld("Telefoon", "telefoon", 'autocomplete="tel" maxlength="30"', "tel")}
${websiteVragen()}
</details>
<button class="button groot" type="button" data-verder>Verder</button>
</div>
<div class="stap" data-stap="2">
<h2 tabindex="-1">2. Pakket en betalen</h2>
<fieldset class="extras"><legend>Uw pakket</legend>${keuzes}</fieldset>
<fieldset class="extras"><legend>Extra's (optioneel)</legend>${extras}${los}
<label class="regios">${regio.naam}: €${regio.prijs} per pagina. Voor welke regio's?<input name="regios" maxlength="150" placeholder="bv. Gent, Aalst, Dendermonde"></label>
<p class="note">Eén pagina per regio, gescheiden door komma's. Leeg betekent geen extra pagina's.</p>
<label class="regios">Extra pagina's: €${diensten.find((d) => d.aantal).prijs} per pagina. Hoeveel?<input name="extra_paginas" type="number" min="0" max="20" step="1" inputmode="numeric" value="0"></label></fieldset>
${adsVragen()}
<details class="meer"><summary>Meer details (optioneel, kan ook na betaling)</summary>
${factuurVelden()}
</details>
<dl class="overzicht-kort" data-overzicht-kort></dl>
<p class="note">Online bestellen is voor zelfstandigen en ondernemingen. Door te bestellen gaat u akkoord met de <a href="/voorwaarden" target="_blank">voorwaarden</a>.</p>
<button class="button groot" type="submit" data-betaal>Bestel nu</button>
<p class="note"><strong>${LEVERTIJD}</strong></p>
<p class="note" data-betaaluitleg>U betaalt bij het bestellen. U krijgt een betaalverzoek per mail; we starten zodra u betaald hebt. Daarna krijgt u een voorbeeld van uw website en twee correctierondes.</p>
<button class="terug" type="button" data-terug>Terug naar stap 1</button>
</div></form>
<div id="bestel-status" class="quote-status" role="status" tabindex="-1"></div>
<noscript><p>Voor online bestellen is JavaScript nodig. <a href="mailto:${b.email}">Mail ons</a>${b.phoneLabel ? " of bel " + b.phoneLabel : ""}.</p></noscript>
</div><aside class="card overzicht" aria-live="polite"><h3>Uw bestelling</h3><dl data-overzicht></dl><p>Niet inbegrepen: webwinkel, fotografie en onderhoud. Domeinnaam en hosting spreken we apart af.</p></aside></div></section>`;
}

// Eigenaar 29 nov: alle vragen voor de website, vóór de betaling open te klikken en erna opnieuw (voorgevuld).
const websiteVragen = () => `<label>Wat doet uw zaak, in detail?<textarea name="zaak_omschrijving" rows="4" maxlength="600" placeholder="bv. Wij zijn dakwerkers. We doen platte daken, dakgoten en herstellingen."></textarea></label>
<label>Voor welke klanten en in welke regio?<input name="zaak_klanten" maxlength="200" placeholder="bv. particulieren en syndici, 30 km rond Aalst"></label>
<label>Wat moet uw website vooral opleveren?<select name="zaak_doel"><option value="">Kies</option><option>Meer aanvragen</option><option>Meer telefoontjes</option><option>Ons werk of onze producten tonen</option><option>Professioneel online staan</option></select></label>
<label>Welke pagina's wilt u?<input name="zaak_paginas" maxlength="200" placeholder="bv. home, diensten, realisaties, over ons, contact"></label>
<label>Kleuren, stijl of websites die u mooi vindt<input name="zaak_stijl" maxlength="200"></label>
<label>Uw huidige website (als u er een hebt)<input name="website" maxlength="100" autocomplete="url"></label>
<label>Gewenste domeinnaam (als u er nog geen hebt)<input name="zaak_domein" maxlength="80"></label>
<label>Openingsuren en hoe klanten u bereiken<input name="zaak_uren" maxlength="200" placeholder="bv. ma tot vr 8 tot 17 uur, bel of mail"></label>
<label>Wat moet absoluut op de site?<textarea name="zaak_moet" rows="3" maxlength="300"></textarea></label>
<label>Tegen wanneer wilt u online?<input name="zaak_datum" maxlength="60"></label>
<p class="note">Logo en foto's: stuur ze na uw bestelling als antwoord op onze mail.</p>`;
const factuurVelden = () => `<p class="note">Voor uw factuur:</p>
${veld("Ondernemingsnummer", "btwnummer", 'maxlength="20" placeholder="BE 0123.456.789"')}
${veld("Straat en nummer", "straat", 'autocomplete="street-address" maxlength="80"')}${veld("Postcode", "postcode", 'autocomplete="postal-code" inputmode="numeric" maxlength="4"')}${veld("Gemeente", "gemeente", 'autocomplete="address-level2" maxlength="50"')}
<label>Nog iets dat we moeten weten?<textarea name="opmerking" rows="3" maxlength="200"></textarea></label>`;

const nagegevens = () => `<form class="quote" id="nagegevens" hidden><h2>Gegevens voor uw website en uw factuur</h2>
<p class="note">Vul in wat u nog niet invulde. Wat u bij het bestellen al gaf, staat er al. De rest mag later, als antwoord op onze mail.</p>
<div class="vangveld" aria-hidden="true"><label>Laat dit veld leeg<input name="referentie_intern" tabindex="-1" autocomplete="off"></label></div>
${websiteVragen()}
${factuurVelden()}
<button class="button groot" type="submit">Verzenden</button><div class="quote-status" role="status" tabindex="-1" data-nastatus></div></form>`;

export const bedanktPagina = (b) => `${kop("Bedankt", "U krijgt een e-mail met uw referentie.")}<section class="sectie"><div class="wrap tekst"><p class="melding" id="betaalstatus" data-betaalstatus tabindex="-1" aria-live="polite" hidden></p>${nagegevens()}<p>Geen e-mail gekregen, of ging er iets mis bij het betalen? Mail <a href="mailto:${b.email}">${b.email}</a>${b.phoneLabel ? " of bel " + b.phoneLabel : ""} voordat u opnieuw betaalt.</p><p><a class="button" href="/">Naar de startpagina</a></p></div></section>`;

export function voorwaardenPagina(b) {
  const wie = [b.legal.entity, "ondernemingsnummer " + b.legal.enterpriseNumber, b.legal.address].filter(Boolean).join(", ");
  const wieZin = b.legal.tradeName ? `${b.name} (btw ${b.legal.enterpriseNumber}) is een handelsnaam van ${b.legal.entity}.` : `${b.name} is een merk van ${wie}.`;
  const deel = (titel, regels) => `<h2>${titel}</h2>${lijst(regels)}`;
  return `${kop("Voorwaarden", "Voor online bestellingen bij " + b.name + ".")}<section class="sectie"><div class="wrap tekst">
${deel("Wie", [wieZin, `Bereikbaar via <a href="mailto:${b.email}">${b.email}</a>${b.phoneLabel ? " en " + b.phoneLabel : ""}.`, "Online bestellen is voor zelfstandigen en ondernemingen in België.", "Door te bestellen aanvaardt u deze voorwaarden."])}
${deel("Wat u bestelt", ["Het pakket en de extra's zoals beschreven op de pagina met pakketten op het moment van uw bestelling.", "Niet inbegrepen: webwinkel, fotografie en onderhoud. Domeinnaam en hosting spreken we apart af."])}
${deel("Google Ads en regiopagina's", ["Google Ads optimalisatie is een eenmalige opdracht. Uw advertentiebudget betaalt u zelf rechtstreeks aan Google.", "Daarvoor geeft u ons toegang tot uw Google Ads account.", "Een SEO regiopagina is een extra pagina over uw werk in die regio. U bezorgt ons wat u daar doet."])}
${deel("Prijs en betaling", ["De prijzen zijn excl. btw. Bij het bestellen komt er 21% btw bij.", "U betaalt het volledige bedrag bij uw bestelling, veilig via betaaldienst Mollie of via het betaalverzoek dat u bij uw bestelling krijgt.", "We starten nadat u betaald hebt. U ontvangt een factuur voor uw betaling."])}
${deel("Uitvoering", ["U bezorgt ons uw gegevens, foto's en logo. U staat ervoor in dat u ze mag gebruiken.", "Twee correctierondes zijn inbegrepen. Bijkomende wensen spreken we vooraf af.", "Uw website gaat online na uw akkoord.", "Uw domeinnaam en uw inhoud blijven van u."])}
${deel("Levering", ["We starten nadat u betaald hebt. Gegevens die we nog missen, vragen we u daarna.", "U krijgt eerst een testversie te zien. Uw website gaat online na uw akkoord.", "Uw eerste voorbeeld krijgt u binnen 2 werkdagen nadat we uw betaling en uw gegevens hebben. Met de extra spoed binnen 1 werkdag.", "Lukt dat een keer niet, dan melden we het u meteen met een nieuwe datum. Een latere levering geeft geen recht op schadevergoeding, behalve bij opzet of zware fout.", "Wanneer uw website online staat, hangt af van de correctierondes en uw akkoord. Daar beloven we geen datum voor.", "De levering gebeurt online; er worden geen goederen verzonden."])}
${deel("Annuleren en terugbetalen", ["Zolang we niet gestart zijn, kunt u per e-mail annuleren. U krijgt dan het volledige bedrag terug.", "Zijn we al gestart, dan betaalt u het uitgevoerde deel en krijgt u de rest terug.", "We betalen terug met dezelfde betaalmethode waarmee u betaalde."])}
${deel("Aansprakelijkheid en geschillen", ["Onze aansprakelijkheid is beperkt tot het bedrag van uw bestelling, behalve bij opzet of zware fout.", "We beloven geen plaats in zoekresultaten en geen verkoopresultaat.", "Het Belgische recht is van toepassing. Bevoegd zijn de rechtbanken van het arrondissement van onze zetel."])}
</div></section>`;
}
