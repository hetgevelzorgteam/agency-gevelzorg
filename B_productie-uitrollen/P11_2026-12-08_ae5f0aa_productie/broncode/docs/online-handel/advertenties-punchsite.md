# PunchSite: advertenties en bestellingen (29 november 2026)

Doel: echte, betaalde bestellingen op punchsite.be. Niet: klikken of vertoningen.

## 1. Stand van zaken (gecontroleerd 29 november, ±17.00)

| Onderdeel | Stand | Bron |
| --- | --- | --- |
| punchsite.be | live, 8 pagina's, prijzen staan publiek (Basic €175, Professional €219, Ultra €299 excl. btw, 3D +€50, film +€99) | live opgehaald |
| Bestelpagina `/bestellen` | **live sinds 29 nov avond** (200), betalen na factuur. Maar `/api/bestel` meldt `mail: false`: de server kan de bestelling niet mailen, de klant moet ze dan zelf met zijn mailprogramma versturen | Zorg-merken commit 3e26342, live opgehaald |
| Online betalen (Mollie) | code klaar, **Mollie-account ontbreekt**. Zonder Mollie komt de bestelling per mail binnen en volgt een factuur | `online-merken/README.md` |
| Mail van formulieren | **werkt nog niet**: app-wachtwoord info@gevelzorg.be ontbreekt (`zet-mailwachtwoord.ps1`). Zonder mail valt de bestelpagina terug op het mailprogramma van de klant | RESULTAAT §28, §32 |
| Factuur via Billit/Peppol | te bouwen, API-toegang bij Billit gevraagd door eigenaar | sessie Online handel |
| Agency | bestelmail wordt een AI-taak (Jules en Simon Goossens), antwoord wacht op Brecht | `src/lib/punchsite-orders.ts` |
| **Advertentiemeting** | **geen**. De site belooft "geen cookies of trackers" | `online-merken/bouw.mjs` |
| **Advertentiebudget PunchSite** | **geen**. De €300/maand is van GevelZorg en volledig gebruikt door campagne 24466270293 | eigenaarsbesluit 23 nov |

Wie doet wat: de sessie *Online handel* bouwt bestellen, betalen en factureren. Deze sessie doet de advertentiekant. Geen van beide raakt de bestanden van de ander zonder afspraak.

## 2. Nuchtere rekensom

Echte zoekgegevens Google Ads, België, Nederlands (Keyword Planner via Supermetrics, 29 november):

| Zoekwoord | Zoekopdrachten/maand | Bod bovenaan (laag tot hoog) |
| --- | --- | --- |
| website laten maken | 1.000 | €4,68 tot €12,14 |
| webdesign | 720 | €2,41 tot €7,05 |
| webdesigner | 390 | €2,04 tot €6,67 |
| website bouwen | 320 | €3,97 tot €15,74 |
| website laten maken prijs / prijzen | 140 | €4,10 tot €8,44 |
| website laten maken antwerpen | 110 | €4,09 tot €7,73 |
| professionele website laten maken | 90 | €4,09 tot €13,76 |
| goedkope website | 90 | €1,39 tot €9,62 |
| goedkoop website laten maken | 50 | €3,08 tot €7,22 |
| website laten maken gent | 50 | €3,84 tot €8,73 |
| website laten maken kosten | 40 | €3,83 tot €7,87 |
| webshop laten maken prijs | 30 | €4,82 tot €9,97 |

Wat dat betekent:

* Een klik kost **€4 à €8**. Bestelt 1 op 30 bezoekers (3%, optimistisch voor een nieuwe site zonder beoordelingen), dan kost **één bestelling €130 à €270** aan klikken.
* Een Basic levert **€175 excl. btw** op. Met advertenties alleen is Basic dus **verlieslatend of break-even**. Winst komt pas bij Professional en Ultra, extra's (regiopagina's, Google Ads optimalisatie, film) en vervolgopdrachten.
* GevelZorg toont het risico: €64 aan klikken, 0 echte aanvragen (controle 27 nov).
* Gouden regel van de eigenaar: investeren uit verdiensten, niet vooraf. Er is nog geen PunchSite-euro verdiend.

**Advies:** geen betaalde advertenties vóór de vier voorwaarden van §3 kloppen. Daarna een kleine, begrensde test met een harde stopregel (§5). Tot dan de gratis kanalen van §6.

## 3. Voorwaarden voor de eerste advertentie-euro

1. **Bestellen staat live** (`/bestellen` geeft 200) en een testbestelling komt aan in info@punchsite.be. *(sessie Online handel + eigenaar: voorwaarden akkoord, mailwachtwoord)*
2. **Meting werkt**: een bestelling telt als conversie in Google Ads, met toestemming van de bezoeker (§4). Zonder meting is elke euro blind.
3. **Budget vastgelegd door de eigenaar** als apart bedrag naast de €300 van GevelZorg, met einddatum.
4. **Eén aanspreekpunt voor antwoord**: een bestelling krijgt binnen een werkdag antwoord (agency-taak + Brecht).

Afspraken met de coördinatie (29 november): maandag 30 november freeze vanaf 06.15 en overstap om 06.30; PunchSite gaat daar niet mee. Commits alleen vóór 06.00 of na de overstap, en alleen eigen bestanden. Mail: na 06.30 verbindt de sessie Postvak de merkmailboxen met een nieuw app-wachtwoord; de eigenaar zet hetzelfde wachtwoord met `zet-mailwachtwoord.ps1` als SMTP_PASSWORD voor de sites, daarna geeft `/api/bestel` `mail: true`. Een PunchSite-campagne komt er alleen met een nieuw, uitdrukkelijk bedrag van de eigenaar en na zijn eindcontrole.

## 4. Meting (voorstel, nog niet gebouwd)

De site belooft nu "geen cookies of trackers". Meten zonder toestemming mag niet. Voorstel, zoals op gevelzorg.be (daar live en gecontroleerd):

* Toestemmingsbalk bij het eerste bezoek: "Alleen noodzakelijk" en "Advertentiemeting toestaan". Zonder keuze laadt er niets.
* Pas na "toestaan" laadt de Google-tag. Conversie **"PunchSite bestelling"** op de bevestiging na een geslaagde bestelling, met de bestelwaarde excl. btw.
* Privacytekst en voettekst aanpassen ("geen cookies" klopt dan niet meer).
* In Google Ads: nieuwe conversieactie "PunchSite bestelling" als **enige** primaire voor deze campagne. GevelZorg-conversies blijven buiten deze campagne.

Nodig van de eigenaar: akkoord dat de privacybelofte wijzigt, en akkoord om de conversieactie aan te maken in account 454-222-2174 (of een eigen PunchSite-account).

## 5. Campagne (klaar om in te stellen na akkoord, start gepauzeerd)

* **Account:** 454-222-2174 (Gevelzorg bv, dezelfde factuur) of een apart PunchSite-account. Advies: hetzelfde account, aparte campagne, apart budget; Google rekent per campagne.
* **Type:** alleen Zoeken, geen Display, geen Zoekpartners, geen automatisch toegepaste aanbevelingen voor deze campagne.
* **Regio:** Vlaanderen en Brussel, "aanwezig in". Taal Nederlands.
* **Bod:** Klikken maximaliseren, CPC-limiet **€4**. Pas naar Conversies maximaliseren na 15 echte bestellingen.
* **Budget (voorstel, zie §7 A):** pas na de eerste betaalde bestelling; dan uit de verdiensten, hoogstens **€5 per dag en €150 per maand**.
* **Stopregel:** na **€100 zonder bestelling** pauzeren (eigenaar beslist). Na €150 altijd stoppen en evalueren.
* **Landingspagina:** rechtstreeks `/bestellen?pakket=...` (bestelling in één stap), met `utm_source=google&utm_medium=cpc&utm_campaign=punchsite-zoeken`.

### Advertentiegroepen en zoekwoorden

| Groep | Zoekwoorden (woordgroep en exact) | Landing |
| --- | --- | --- |
| Prijs | website laten maken prijs, prijzen website laten maken, website laten maken kosten, kosten website laten maken, goedkoop website laten maken, website laten maken goedkoop, goedkope website laten maken | `/websites` (prijzen vergelijken) |
| Laten maken | website laten maken, professionele website laten maken, nieuwe website laten maken, website laten bouwen | `/bestellen?pakket=professional` |
| Regio | website laten maken antwerpen, website laten maken gent | `/bestellen?pakket=professional` |

Bewust **niet**: "webdesign", "webdesigner", "website bouwen" (veel doe-het-zelvers en vakmensen die werk zoeken), en webshop (geen pakket).

### Uitsluitingen (vanaf dag 1)

gratis, zelf, zelf maken, wix, wordpress cursus, cursus, opleiding, vacature, job, stage, freelance, template, thema, hosting, domeinnaam kopen, inloggen, login, webshop, shopify, wat kost, hoe

### Advertentie (responsieve zoekadvertentie, alle lengtes gecontroleerd: koppen ≤30, beschrijvingen ≤90 tekens, geen streepjes)

Koppen:
1. Website laten maken
2. Website vanaf €175 excl. btw
3. Vaste prijs, geen verrassing
4. Bestel en betaal online
5. Voor zelfstandigen en kmo's
6. Tot 4 pagina's voor €175
7. Professional: 7 à 12 pagina's
8. Ultra met 3D animatie
9. Vooraf weet u wat u betaalt
10. 2 correctierondes inbegrepen
11. Uw domeinnaam blijft van u
12. PunchSite websites
13. Website voor uw zaak
14. Teksten die raak zijn
15. Bestel nu bij PunchSite

Beschrijvingen:
1. Kies uw pakket, betaal veilig online en wij bouwen uw website. Prijs vooraf vast.
2. Basic €175, Professional €219, Ultra €299 excl. btw. Twee correctierondes inbegrepen.
3. Voor zelfstandigen en kleine bedrijven in Vlaanderen. Uw domein en inhoud blijven van u.
4. Liever eerst een voorstel? Vraag het vrijblijvend aan en beslis daarna in alle rust.

Kop 4 en beschrijving 1 alleen zolang online bestellen live staat. Alle beloften komen van de site zelf (README "beloften"); geen termijnen, geen garanties, geen beoordelingen.

Sitelinks: Pakketten en prijzen (`/websites`), Werkwijze (`/werkwijze`), Voorbeelden (`/voorbeelden`), Vragen (`/vragen`).
Highlights: Vaste prijs vooraf · Twee correctierondes · Domein blijft van u · Betalen via Mollie (dit laatste pas met Mollie).

## 6. Gratis kanalen eerst (gouden regel)

Gerangschikt op verwachte euro per uur:

1. **Eigen netwerk van GevelZorg**: aannemers, onderaannemers (Hydrofluxx) en klanten die zelf geen goede site hebben. Eén persoonlijk bericht van de eigenaar, met link naar `/bestellen`. Kost niets, hoogste kans.
2. **Google Bedrijfsprofiel PunchSite** (gratis, verificatie door de eigenaar).
3. **De agency**: Jules Goossens zoekt kmo's zonder of met een verouderde website en zet introductiemails klaar. Versturen pas na de goedgekeurde verzendregels (startlijst punt 8).
4. **Elke opgeleverde site**: kleine vermelding "Website door PunchSite" in de voet, alleen met akkoord van de klant.

## 6b. Sociale media en video (gestart 29 november, avond, op vraag van de eigenaar)

| Chat | Taak | Oplevering |
| --- | --- | --- |
| punch-video | 10 TikTok-, 5 Facebook- en 5 Instagramvideo's met een zachte, professionele stem; eerst een stemproef voor de eigenaar | `Zorg-merken/online-merken/video/` |
| punch-facebook | pagina, Meta-portfolio, advertentieaccount, gepauzeerde campagne, postplanning | `social/facebook.md` |
| punch-instagram | bedrijfsprofiel, gekoppeld aan het portfolio, raster en Reels als concept | `social/instagram.md` |
| punch-tiktok | bedrijfsaccount, 10 video's als concept, Ads Manager zonder uitgaven | `social/tiktok.md` |

Voor alle vier: wachtwoorden, codes en betaalgegevens doet de eigenaar zelf; elke post en elke voorwaarde pas na zijn ja. Advertentiegeld €0 tot de eerste betaalde bestelling. Pixels worden aangemaakt maar niet op de site gezet tot er een toestemmingsbalk is.

## 6c. Weg naar 1.000 verkochte websites (29 november, avond)

Rekensom: 1.000 sites × ±€200 excl. btw = ±€200.000 omzet. Met alleen Google Ads (±€130 à €270 per bestelling) gaat bijna alles naar klikken; de groei moet dus uit voorproef-mails, doorverwijzers en gratis kanalen komen, met advertenties als versterker volgens de budgetregel.

| Fase | Doel | Wat moet kloppen | Stopregel |
| --- | --- | --- | --- |
| 1 | eerste 10 betaalde sites | mail en Mollie werken, studio levert een goed voorbeeld binnen het pakket, rechtsvorm correct | geen enkele betaalde bestelling na 4 weken voorproef-mails = aanbod of prijs herzien |
| 2 | 100 | voorproef-machine (dagelijks begrensd aantal), 3 sectorpagina's, eerste reviews (zonder beloning), advertenties uit verdiensten | kost per bestelling > gemiddelde orderwaarde = kanaal stoppen |
| 3 | 1.000 | bouwcapaciteit: hoeveel sites per week kan de studio plus controle aan; hosting en domein als vast maandabonnement; doorverwijzers (boekhouders, ondernemersverenigingen) | wachtlijst in plaats van tragere oplevering |

Open beslissingen eigenaar: rechtsvorm (bv of eenmanszaak) en handelsnamen; prijs voor hosting en domein (staat nu "apart"); maximum aantal sites per week; doorverwijsvergoeding.

## 7. Beslissingen voor de eigenaar

| # | Vraag | Advies |
| --- | --- | --- |
| A | Apart advertentiebudget PunchSite? (nu **€0**; de €300/maand geldt alleen voor GevelZorg, eigenaar 29 nov) | Volgens de gouden regel: **€0 tot de eerste betaalde bestelling** via gratis kanalen. Daarna per maand hoogstens **50% van de betaalde PunchSite-omzet excl. btw van de vorige maand**, met een vaste bovengrens van **€150/maand** (€5/dag). Verwachte kost per bestelling €130 à €270. Stopregel: €100 zonder bestelling = pauzeren; een maand met een kost per bestelling boven de gemiddelde orderwaarde = budget halveren. **Besluit eigenaar 29 november 2026: akkoord** (50%, hoogstens €150/maand, pas na de eerste betaalde bestelling). Een campagne starten blijft pas na zijn eindcontrole |
| B | Privacybelofte "geen cookies" vervangen door toestemmingsbalk met advertentiemeting? | Ja, zodra A ja is; anders niet nodig |
| C | Hetzelfde Google Ads-account (Gevelzorg bv) of apart? | Hetzelfde account, aparte campagne en eigen conversie |

## 8. Volle snee: grote groepen tegelijk overtuigen

### Eerst dicht te zetten (anders lekt elke bestelling weg)

| # | Wat | Waarom | Wie |
| --- | --- | --- | --- |
| 1 | Mailwachtwoord zetten (`zet-mailwachtwoord.ps1`) | `mail: false`: nu moet de klant zelf nog op verzenden drukken; veel bestellingen gaan zo verloren | eigenaar |
| 2 | Meting met toestemmingsbalk en conversie "PunchSite bestelling" | zonder meting weet niemand welke advertentie verkoopt | Claude, na akkoord |
| 3 | Drie echte voorbeeldsites per sector (bv. aannemer, kapper/schoonheid, horeca) | `/voorbeelden` toont nu alleen eigen merken; een klant wil zijn eigen sector zien | Claude/agency |
| 4 | Factuur via de agency, Peppol voor B2B | betalen gebeurt na factuur | sessie Online handel |
| 5 | Capaciteit vastleggen: hoeveel sites per week kunnen we opleveren? | groepsaanpak kan meer bestellingen geven dan we bouwen; dan liever een wachtlijst dan boze klanten | eigenaar |

### Hoe we groepen tegelijk overtuigen (gerangschikt op verwachte bestellingen per euro)

1. **"Uw nieuwe website staat al klaar" (voorproef).** De agency zoekt per sector en regio zaken zonder website of met een verouderde site (geen https, niet op gsm, oud jaartal). Per zaak een voorproef van de startpagina met hun naam, sector en gemeente, op een eigen link. Mail aan het algemene bedrijfsadres: "Zo kan uw website eruitzien, voor €175 excl. btw online." Iemand die zijn eigen zaak al ziet staan, beslist veel sneller dan iemand die een advertentie leest. Grenzen: alleen B2B naar algemene adressen met afmeldlink, eerst de verzendregels van de eigenaar (startlijst punt 8), hoogstens een vast aantal per dag binnen het AI-budget (sjabloon plus een korte AI-tekst, geen volledig AI-ontwerp per zaak).
2. **Per sector één aanbod.** "Website voor aannemers", "Website voor kappers": eigen landingspagina, eigen voorbeeldsite, eigen advertenties en mails. Een groep voelt zich aangesproken als de tekst over hun vak gaat.
3. **Doorverwijzers die al veel kmo's kennen.** Boekhouders, starterscoaches, lokale ondernemersverenigingen en het eigen netwerk van GevelZorg (aannemers, onderaannemers). Eén afspraak brengt tientallen klanten. Een doorverwijsvergoeding per betaalde bestelling beslist de eigenaar.
4. **Advertenties als versterker, niet als motor** (zie hieronder).

### Welke advertenties

| Type | Waarvoor | Start |
| --- | --- | --- |
| **Google Zoeken** | mensen die nu zoeken naar "website laten maken prijs": hoogste koopintentie, maar €4 à €8 per klik | test €5/dag na §3 |
| **Google Bedrijfsprofiel** | gratis zichtbaar op Maps en bij "webdesign in de buurt" | meteen, verificatie door eigenaar |
| **Facebook en Instagram (Meta)** | zelfstandigen bereiken die nog niet zoeken, met de bewegende film en een voor-en-na per sector. Doel: bezoek aan `/bestellen` of `/aanvraag` | pas met een echt Meta-bedrijfsaccount, meting en een eigen testbudget |
| **Microsoft Ads (Bing)** | dezelfde zoekwoorden, vaak goedkoper per klik, kleiner volume | na een geslaagde Google-test |
| **Opnieuw tonen (retargeting)** | bezoekers die niet bestelden | pas na toestemmingsbalk en genoeg bezoekers |

Niet doen: Display, Performance Max, LinkedIn (te duur per klik voor een pakket van €175) en TikTok. Die kosten geld zonder duidelijke koopintentie.

Er is niets aangemaakt, niets gewijzigd in Google Ads en niets uitgegeven.

## 8. Raming opstartbudget (30 november, op vraag van de eigenaar)

Uitgangspunten: alleen Google Zoeken (§5), klik gemiddeld ±€4 (limiet €4, zoekwoorden €4 à €8), 2 à 3% van de bezoekers bestelt, gemiddelde bestelling ±€220 excl. btw.

| Budget | Klikken | Verwachte bestellingen | Omzet excl. btw | Oordeel |
| --- | --- | --- | --- | --- |
| €150/maand (huidige regel na eerste bestelling) | ±35 | 0 à 1 per maand | ±€0 à €220 | te dun om op te leren; 4+ maanden voor een oordeel |
| **€600 over 8 weken (±€75/week, €300/maand)** | ±150 | 3 à 5 | ±€650 à €1.100 | **advies voor de opstart**: genoeg om te zien of het werkt |
| €300 eenmalig (4 weken) | ±75 | 1 à 2 | ±€220 à €440 | minimum; toeval weegt zwaar |

Stopregels: na €150 zonder bestelling pauzeren en zoektermen en landingspagina nakijken; na €300 zonder bestelling stoppen. Kost per bestelling na 8 weken hoger dan €220: stoppen of aanbod herzien. Meta en TikTok in de opstart €0 (geen meting op de site, weinig koopintentie); alleen gratis posts.

Meting sinds 30 november (Zorg-merken, nog niet uitgerold): elke bestelling krijgt een **bron** mee (`google-ads.<campagne>` bij een Google-klik, `utm_source.utm_campaign`, `facebook`, de verwijzende site of `direct`), zonder cookie of opslag in de browser. De bron staat in de bestelmail, in de betaalde mail en in de Mollie-metadata. Gevolg: alle advertenties landen op `/bestellen?...` (anders gaat de bron verloren bij het doorklikken) met `utm_campaign=punchsite-zoeken`. Een conversie in Google Ads zelf blijft nodig voor automatisch bieden, maar pas na 15 bestellingen (§5).

Beslissing eigenaar: dit wijkt af van de regel "€0 tot de eerste betaalde bestelling, daarna 50% van de omzet, max €150/maand". Zonder nieuw, uitdrukkelijk bedrag blijft die regel gelden.
