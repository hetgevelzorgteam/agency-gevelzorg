# IronDeal en PunchSite

Twee sites met een eigen kleine bouwer. De gedeelde sjablonen van de andere merken worden niet gewijzigd; het formulier gebruikt wel dezelfde serverfunctie (`template/server`).

| Merk | Inhoud | Taal | Domein |
| --- | --- | --- | --- |
| IronDeal, internationaal handelskantoor | `irondeal.mjs`, formulierscript `offerte-en.js` | Engels, met één Nederlandse overzichtspagina | irondeal.eu |
| PunchSite | `merken.mjs`, formulierscript `template/offerte.js` | Nederlands | punchsite.be |

Gedeelde bouwblokken staan in `blokken.mjs`. Een .eu-domein kan alleen op naam van een EU- of EER-burger of een daar gevestigde organisatie.

Bouwen: `node online-merken/bouw.mjs [irondeal|punchsite]` maakt `dist/<merk>/`.
Controle: `node --test online-merken/test.mjs`.

## Testversies (28 november 2026, akkoord eigenaar)

* IronDeal: https://irondeal.vercel.app (Vercelproject `irondeal`)
* PunchSite: https://punchsite-green.vercel.app (Vercelproject `punchsite`; `punchsite.vercel.app` is niet van ons)

Opnieuw publiceren, vanuit `dist/<merk>` na het bouwen:
`node <vercel-cli>/node_modules/vercel/dist/vc.js deploy --prod --yes --scope het-gevelzorg-team`

## Vóór publicatie

* Publiceren alleen na akkoord van de eigenaar.
* De sites blijven `noindex` en gebruiken alleen info@gevelzorg.be en +32470987076.
* Sinds 29 november (eigenaar): IronDeal toont **geen telefoonnummer**; alles loopt via de website en info@irondeal.eu (`geenTelefoon` in `irondeal.mjs`).
* **Open stap voor de eigenaar:** merkcontrole bij BOIP en EUIPO voor IronDeal en PunchSite. Niet gedaan.

## Na aankoop van domein en mailbox

1. In `merken.mjs`, blok `INSTELLINGEN`: `mailboxKlaar: true`, `legal` invullen, `live: true`.
2. Opnieuw bouwen en publiceren (`dist/<merk>` is één Vercelproject).
3. Domein koppelen aan dat Vercelproject.
4. In Vercel voor dat project de omgevingsvariabelen zetten (zie hoofd-README, "Offerteformulier"). Het wachtwoord typt alleen de eigenaar.

Zolang `mailboxKlaar` uit staat, tonen de sites `info@gevelzorg.be`. Zonder ondernemingsgegevens blijft een site altijd op `noindex`.

## Laat de eigenaar deze beloften bevestigen vóór `live: true`

* PunchSite: domeinnaam en inhoud blijven van de klant; twee correctierondes; voorschot of afgesproken betaling vóór oplevering; 5 tot 8 pagina's in de bedrijfswebsite; een mens controleert elk resultaat.
* IronDeal: alleen ondernemingen; vergoeding vooraf schriftelijk; opvolging van transport en documenten; nooit de koopsom op eigen rekening; controle van bedrijven en documenten; screening op sancties en exportregels; de lijst met goederen die nooit verhandeld worden; aanvragen van over de hele wereld met controle per route; douaneformaliteiten via een erkende douanevertegenwoordiger.

## Chatassistent (IronDeal)

Bestanden: `chat.js`, `chat.css`, `server/chat.js`, `server/chat-kern.js`; controle: `node --test online-merken/chat.test.mjs`.

* **Zonder instelling** is de chat een vaste vragenlijst: geen AI-aanroep, geen kosten.
* **Met AI:** alleen de eigenaar zet in het Vercelproject `irondeal` de variabelen `OPENAI_API_KEY` (Sensitive, eigen project met uitgavenlimiet) en `CHAT_AI=on`; optioneel `CHAT_DAILY_LIMIT` (standaard 300 antwoorden per serverinstantie per dag) en `CHAT_MODEL`. Daarna opnieuw publiceren. De echte aanroep naar OpenAI is **nog niet getest**.
* De limieten gelden per serverinstantie. De echte begrenzing is de uitgavenlimiet bij OpenAI.
* De aanvraag vertrekt pas als de bezoeker op "Send my request" drukt, via `/api/aanvraag` naar het contactadres. Zonder e-mailinstellingen krijgt de bezoeker de knop om zelf te mailen.
* De assistent noemt geen prijzen, belooft niets en antwoordt niet namens een mens.

## Film op de startpagina van PunchSite

Bestanden: `film.mjs` (zeven scènes), `film.css`, `film.js`. Getekend in de browser, zonder videobestand; alles in de film is een voorbeeld.

De film staat **aan** sinds het akkoord van de eigenaar (29 nov 2026): `film: true` in `merken.mjs`. Op `/websites#film` speelt dezelfde film als voorbeeld bij de extra van €99.

**Stem.** De knop "Met geluid" speelt `stem/1.mp3` tot `7.mp3` (of `.m4a`). Maak ze met `maak-stem.ps1` (OpenAI, eigen sleutel) of neem ze zelf op (`stem/TEKST.md`). Zonder bestanden gebruikt de film een natuurlijke Nederlandse stem van het toestel; is die er niet, dan blijft de knop verborgen.

## Online bestellen en betalen (PunchSite)

Pagina's `/bestellen`, `/bedankt` en `/voorwaarden`; serverfuncties `server/bestel.js` en `server/betaling.js` (Mollie). Bedragen komen uit `PAKKETTEN`, de server rekent ze zelf na met 21% btw. Regel van de eigenaar: de klant betaalt bij het bestellen, daarna volgen een voorbeeld en de correctierondes. Zonder `MOLLIE_API_KEY` komt de bestelling per mail binnen, krijgt de klant op de pagina te horen dat er een betaalverzoek volgt en starten we pas na betaling; zonder SMTP biedt de pagina aan de bestelling met het eigen mailprogramma te sturen. Na een betaling gaat er een mail naar info@punchsite.be en naar de klant; de factuur voor de betaling maakt de agency.

Extra's bij elk pakket staan in `DIENSTEN` (Google Ads optimalisatie, SEO regiopagina per stuk). Bij het bestellen gaan alle antwoorden meteen per mail naar info@punchsite.be, nog vóór de betaling; Mollie krijgt alleen de kerngegevens.

Staat **aan** sinds 29 nov 2026 (`bestellen: true`). Online betalen aanzetten: sleutel zetten met `scripts\zet-mollie-sleutel.ps1`, opnieuw publiceren en eerst met de testsleutel een bestelling doen. Controle: `node --test online-merken/bestel.test.mjs`.

## Niet inbegrepen

Prijzen, Albanese vertaling en advertentiemeting.

## IronDeal startpagina (29 november 2026, nog niet gepubliceerd)

Opdracht van de eigenaar: snel invullen wat je zoekt, met een film die blijft staan tijdens het scrollen (telefoon met voorbeeldmails, van aanvraag tot levering, en tekeningen uit acht sectoren).

* Bestanden: `irondeal-film.mjs` (tekeningen en scenes), `irondeal-film.js`, `irondeal-wereld.js` (wereldbol als achtergrond), `irondeal-stijl.css`. Stijl en script gaan in elke pagina zelf; `bouw.mjs` is niet gewijzigd.
* Bekijken: `node online-merken/irondeal-voorbeeld.mjs` (poort 4195, bouwt buiten `dist/`, verstuurt niets).
* Transport: IronDeal zoekt offertes, de klant boekt en betaalt de vervoerder zelf.

Vóór publicatie te regelen:

* De site belooft een e-mail na de aanvraag. Die gaat **niet automatisch**: iemand moet ze zelf sturen, of de automatische bevestiging moet eerst gebouwd worden.
* Eigenaar bevestigt: inspecteur ter plaatse tegen vergoeding, vervoerofferte, opvolging per mail.

### Verkopen en vendors (29 november 2026, niet gepubliceerd)

* `/sell` is eenmalig verkopen, met hoogstens 3 foto's als bijlage. `/vendors` is aanmelden als vaste aanbieder, met toestemming om kopersvragen te ontvangen.
* Eigen serverfunctie: `server/irondeal-aanvraag.js` en `server/irondeal-fotos.js` (meegegeven via `api` in `irondeal.mjs`). Controle: `node --test online-merken/irondeal.test.mjs`.
* Er is nog **geen vendorlijst of databank**: een aanmelding komt als e-mail binnen, kopersvragen doorsturen gebeurt met de hand.

### Online sinds 29 november 2026 (akkoord eigenaar: "ja zet maar online")

* https://irondeal.eu, uitrol `irondeal-q0t85rftq`, 121 pagina's, gebouwd op 42e20a4. Terug naar de vorige versie: `vercel rollback irondeal-3mhxrvwgn-het-gevelzorg-team.vercel.app --scope het-gevelzorg-team`.
* Gecontroleerd: pagina's 200, onbekende pagina 404, geen telefoonnummer, indexeerbaar, formulierfunctie antwoordt (niets verstuurd).
* **Formulieren mailen nog niet:** in Vercel ontbreekt `SMTP_PASSWORD`. De eigenaar voert `scripts/zet-mailwachtwoord.ps1` uit; daarna een echte testaanvraag met foto doen.
* De regels hierboven met "niet gepubliceerd" zijn hiermee achterhaald. De automatische ontvangstmail bestaat nog niet.
