# Masterprompt deel 1, chat A: proefsite en review (30 november 2026)

Doel: nagaan of de PunchSite-studio een Basic-site voor €175 betrouwbaar kan bouwen, en wat ontbreekt voor 100 klanten in 14 dagen. Alles in een aparte testdatabase (`.agency-data/claude-proefsite-test/postgres`), met een fictief bedrijf. Niets verstuurd, niets gepubliceerd, geen echte betaling, geen factuur.

## Samenvatting

| Taak | Status | Kern |
| --- | --- | --- |
| 1. Prijs en scope €175 | Klopt, met één gat | Basic €175 excl. btw, 4 pagina's, 2 correctierondes zit overal gelijk. punchsite.be belooft ook een **contactformulier**; de studio maakt er geen. |
| 2. Echte AI-proef | Gedaan, 3 runs | De keten liep eerst **nooit**: elke echte bouwstap faalde. Hersteld. Daarna volledig doorlopen; uitkomst: terecht naar menselijke review. AI-kost alle runs samen ± USD 0,018. |
| 3. Review mobiel/desktop | Deels | Automatisch beoordeeld op de echte HTML (alle controles groen behalve contactflow). Visuele browsercontrole niet afgerond: de pc liep vol geheugen (0,3 GB vrij van 5,8 GB) en deze chat crashte bij het starten van de preview. |
| 4. Drie Basic-controles | Gebouwd en getest | `src/lib/punchsite-basic-checks.ts`, in de studio aangehaakt; afwijkingen gaan naar menselijke review. 7 tests groen vóór de crash. |
| 5. Reviewtijd en vrijgave | Voorstel | Beslissing voor Brecht, zie onderaan. |

**Kritieke blokkades voor opschaling** (zonder deze geen 100 Basic-sites):
1. **Geen contactformulier en geen formulierbezorging.** Basic belooft het; de studio levert statische pagina's zonder formulier. Beide AI-supervisors keurden de proefsite daarom af. Dit moet eerst opgelost.
2. **De studio werkte niet met echte AI** (opgelost in deze chat, zie taak 2). Dat dit pas in een echte proef bleek, betekent dat de bestaande tests alleen met nep-AI liepen; elke grote wijziging hoort voortaan één echte proefrun te krijgen.
3. **Testview bereikt de klant nog niet**: geen publiek https-adres voor de agency (bestaande blokkade, `AGENCY_PUBLIC_URL`).

## Taak 1: prijs en scope van Basic

| Bron | Basic |
| --- | --- |
| punchsite.be `/websites` (bron in `Zorg-merken/dist/punchsite`, 29 nov) | €175 excl. btw, "4 pagina's met teksten, Contactformulier, Werkt op gsm, Twee correctierondes" |
| `api/_prijzen.js` van de site | `basic.prijs: 175` |
| Agency, factuur (`src/lib/invoice-orders.ts`) | `Website Basic (4 pagina's)`, 17500 cent |
| Agency, studio (`PACKAGES.basic = 4`) | max 4 pagina's in de eerste bouw |
| Correctierondes (`punchsite-rounds.ts`) | 2 inbegrepen, daarna €9,99 excl. btw |
| Voorwaarden | niet inbegrepen: webwinkel, fotografie, onderhoud; domein en hosting apart |

Bevindingen:
1. Prijs en paginagrens kloppen tussen site, factuur en studio.
2. **Contactformulier**: beloofd, niet geleverd (zie blokkade 1).
3. De vragenpagina zegt "Een mens controleert het resultaat vóór u het krijgt". De studio stuurt de testview nu automatisch na de AI-supervisors, zonder mens. Dat is een belofte die niet klopt; zie taak 5.
4. De lokale kopie van `_prijzen.js` (29 nov 17.09) noemt film nog €99, de factuurcode en de stand van 30 nov €49. Live niet opnieuw opgevraagd in deze chat.

Volgende actie: blokkade 1 oplossen; de zin over menselijke controle laten kloppen met de gekozen werkwijze (taak 5).

## Taak 2: echte AI-proef

Invoer (fictief, geen adres, geen beelden): Renovaties Lindeveld, binnenrenovatie in de Denderstreek (badkamers, vloeren, zolders, gyproc), klanten in Aalst, Dendermonde, Ninove; pagina's home, diensten, realisaties, contact; "offerte aanvragen via een formulier"; telefoon 0470 00 00 00 en info@lindeveld.example in de opmerking. Pakket Basic, betaling via een Mollie-fixture in **testmodus** (de echte betaalcontrole liep, maar een testbetaling neemt nooit een factuurnummer). Script: `scripts/punchsite-proefsite.ts` (echte AI alleen met `PROEF_ECHTE_AI=1`, sleutel uit `.env.local` tijdens het draaien, nooit getoond of weggeschreven; plafond USD 1 per run bovenop de agencylimiet).

| Run | Uitkomst | Tijd | AI-oproepen | Kost (agencyregister) |
| --- | --- | --- | --- | --- |
| PSA0000001 | Jules routeerde naar bouw (Wout Claeys), daarna **faalde de bouwer**: `Transforms cannot be represented in JSON Schema` | 10 s | 1 | USD 0,0006 |
| PSA0000002 | Volledig doorlopen: bouw, 2 supervisors + techniek, 1 herwerking, opnieuw keuren → **menselijke review** | 50 s | 7 | USD 0,0045 |
| PSA0000003 | Zelfde keten; providerbreuk (`response.incomplete`) bij Ilse in ronde 2, hervat zoals de kantoorplanner doet (alleen de mislukte stap opnieuw) → **menselijke review** | 189 s incl. breuk | 8 | USD 0,0132 |
| Totaal | | | 16 | **± USD 0,018** |

Resultaat van run 3 (gebouwde site): 4 pagina's (Home "Binnenrenovatie in de Denderstreek", Diensten met badkamers, vloeren, zolders, gyproc, werkgebied; Realisaties; Contact met openingsuren en werkgebied). Geen verzonnen claims, geen prijzen, geen adres. Wel: telefoon en e-mail weggelaten, geen formulier.

Waarom niet goedgekeurd (Elias en Ilse, terecht):
1. Klant vraagt een offerteformulier; er is er geen en niemand testte dat aanvragen aankomen.
2. Contactgegevens ontbreken. Oorzaak deels de proef: de AI herkende `.example` en `0470 00 00 00` als nepgegevens en liet ze weg. Met echte klantgegevens wordt dat anders, maar onbevestigd blijft het een risico.
3. Realisatiepagina zonder projecten wekt de indruk van werk dat er niet is. Advies: bij Basic zonder foto's geen aparte realisatiepagina, of een eerlijke "binnenkort"-tekst die de supervisors vooraf aanvaarden.

Handmatige ingrepen (tussen runs, nooit tijdens een run):
1. `siteSchema`: slug was een Zod-`transform`; OpenAI kan dat niet als gestructureerde uitvoer aannemen. Vervangen door een patroon (`kleine-letters-en-koppeltekens`). **Dit liet elke echte betaalde bestelling falen**, ook in productie. Gedekt door een test.
2. Studio: een mislukte AI-stap liet de bestelling stil op "checking" staan. Nu verschijnt "AI-stap mislukt …" als blokkade; de kantoorplanner probeert opnieuw en afgewerkte stappen worden niet opnieuw betaald.
3. Klanttekst van de proef: markering "fictief/TESTMODUS" weggehaald na run 2 (de AI liet daardoor alles weg).
4. Contrast van twee sectorkleuren (zie taak 3).

Privépreview: de testview-route `/site/<token>` werkt op de testdatabase (link voor run 3 aangemaakt, niet naar een klant). Openen in de browser lukte niet: de devserver startte, maar de pc had geen geheugen meer en deze chat stopte. Opnieuw proberen met de configuratie `punchsite-proefsite` (poort 3340) in `.claude/launch.json` zodra er minder chats draaien, of de pagina's statisch laten schrijven met `PROEF_RENDER=<record.json> PROEF_HTML_DIR=<map>`.

Beslissing voor Brecht: geen; wel bevestigen dat de herstelde schemafout mee gaat in de volgende uitrol (zonder die fix bouwt de agency geen enkele site).

## Taak 3: beoordeling mobiel en desktop

Automatisch op de gerenderde HTML van run 3 (zelfde renderer als de testview):

| Punt | Uitkomst |
| --- | --- |
| Inhoud | Klopt met de bestelling, sober, niets verzonnen. Realisatiepagina leeg (zie taak 2). |
| Geloofwaardigheid | Goed op tekst; zonder foto's, logo en contactgegevens oogt het als een sjabloon. |
| Navigatie | 4 menu-items, alle interne links bestaan, één hoofdtitel per pagina. |
| Toegankelijkheid | Taal `nl`, kopniveaus in orde. **Fout gevonden en hersteld**: knoptekst op de accentkleur had te weinig contrast bij sector diensten (4,1:1) en auto (4,4:1); WCAG vraagt 4,5:1. Nu getest voor alle 9 sectorthema's. |
| Snelheid | Geen scripts, geen externe bestanden, elke pagina ruim onder 60 kB. |
| Beeldrechten | Geen enkel beeld; alleen een placeholder "Foto van de klant [nog aan te leveren]". Geen risico. |
| Formulierbezorging | **Kritiek**: geen formulier. Bezoekers kunnen alleen bellen of mailen, en in run 3 stonden die gegevens er niet. |

Niet gedaan: visuele controle in de browser op gsm- en desktopbreedte (geheugen, zie taak 2). Volgende actie: die controle herhalen zodra de pc ruimte heeft; vooral de plakkende balk onderaan de testview op een smal scherm bekijken.

## Taak 4: drie automatische controles voor Basic

Bestand `src/lib/punchsite-basic-checks.ts` (puur, geen AI-kost). Draait in `runStudio` na goedkeuring door de supervisors en vóór de testview, alleen voor Basic. Elke afwijking: status `owner_review`, blokkade "Menselijke review (Basic-controles): …", drie extra regels in de controles op het studioscherm, **geen testview naar de klant**.

| Controle | Wat ze nakijkt |
| --- | --- |
| (a) Inhoud en pakket | Max 4 pagina's (+ betaalde extra pagina's); elke door de klant gevraagde pagina bestaat; naam staat in de bestelling; niet te leeg (meer dan de helft van de tekstblokken placeholder); alle regels van de technische supervisor (prijzen, beloftes, links, streepjes, contactgegevens); sectorclaims bouw (VCA, erkend, verzekerd, premie, btw-tarief, gratis, garantie, jaren ervaring) alleen als de klant ze aanleverde. |
| (b) Mobiel en techniek | Viewport, taal, titel, metabeschrijving, één h1, kopniveaus, geen scripts of externe bestanden, max 60 kB per pagina, alt-tekst, geen dode links, max 6 menu-items, contrast van het sectorthema. |
| (c) Bestelling, rechten en contactflow | Betaling bevestigd; geldig klantadres voor de testview; elk beeld moet uit de lijst met aangeleverde rechten komen; geen straat of postcode online; contactpagina aanwezig; contactformulier dat naar een echt adres verstuurt met naam, e-mail, bericht; telefoon of e-mail van de zaak. |

Systeemgat apart: het ontbrekende formulier geldt voor **elke** Basic-site. Om niet elke bestelling stil te zetten op één bekende oorzaak staat het in `OPEN_SYSTEM_GAPS`: zichtbaar als "Beslissing eigenaar" bij de studioblokkades, niet per bestelling naar review. Zodra het formulier bestaat, haal je de regel weg en wordt het per site afgedwongen.

Tests: `tests/punchsite-basic-checks.test.ts` (7 tests: schema's om te zetten naar JSON Schema, Basic-belofte, goede site slaagt, elke controle vangt haar fouten, studioketen stuurt een schone site naar de testview en een afwijking naar review zonder klantmail, systeemgat bij de blokkades). Laatste volledige run vóór de crash: 7/7 groen, samen met `punchsite-orders.test.ts` 16/16. Na de crash kon geen test meer starten (PGlite: "could not allocate memory"); de laatste kleine wijziging (blokkade bij mislukte AI-stap) is daardoor nog niet in een testrun gezien. Volgende actie: `tests/punchsite-basic-checks.test.ts`, `tests/punchsite-orders.test.ts` en `tests/order-chain.test.ts` opnieuw draaien met voldoende vrij geheugen.

Opmerking voor de coördinatie: `tests/punchsite-growth.test.ts` ("teamketen na de uitbouw") faalde al door een niet-vastgelegde wijziging van een andere chat in `punchsite-team.ts`, niet door deze chat.

## Taak 5: voorstel reviewtijd en vrijgave (beslissing voor Brecht)

**Meten van actieve reviewtijd.** De agency registreert per bestelling wanneer een build in `owner_review` komt en wanneer Brecht beslist. Dat is wachttijd, geen werktijd. Voorstel:
1. Op het studioscherm per build een knop "Ik begin" en "Klaar" (of automatisch: openen van de build tot de beslissing, met een plafond van 20 minuten per sessie, inactiviteit na 3 minuten telt niet).
2. Per bestelling opslaan: aantal reviewmomenten, actieve minuten, wat er werd aangepast (tekst, contact, structuur, niets).
3. Per week tonen: gemiddelde actieve minuten per Basic en het aandeel builds dat zonder enige aanpassing door kon.

Doel om aan te toetsen: bij 100 klanten in 14 dagen (± 7 per dag) houdt Brecht het vol bij hoogstens 5 actieve minuten per Basic (± 35 minuten per dag).

**Wanneer mag het team zelf een preview sturen of publiceren.** Drie trappen, elk pas na een meetperiode:

| Trap | Team mag zelf | Voorwaarde |
| --- | --- | --- |
| 0 (nu voorgesteld) | Niets naar de klant zonder Brecht | Tot contactformulier en publiek adres er zijn. Past ook bij de belofte "een mens controleert" op punchsite.be. |
| 1 | Testview sturen | Alle drie Basic-controles en beide supervisors groen, en de laatste 10 Basic-sites gingen zonder inhoudelijke aanpassing door Brecht door. |
| 2 | Publiceren op het domein van de klant | Trap 1 loopt 2 weken zonder klacht, de klant klikte zelf "Akkoord, zet online", PunchSite heeft aantoonbaar toegang tot het domein of de klant zette zelf de DNS-records, en er is een publicatiekoppeling (nu niet: hosting is niet gekoppeld). |

Eén terugval (klacht, verzonnen gegeven online, formulier dat niet aankomt) zet het team een trap terug. Als Brecht trap 1 kiest zonder zelf te kijken, moet de zin op punchsite.be "Een mens controleert het resultaat vóór u het krijgt" aangepast worden.

Beslissing voor Brecht:
1. Welke trap nu (voorstel: 0).
2. Hoe het contactformulier bezorgd wordt (voorstel: één formulierdienst van de agency die naar het e-mailadres van de klant doorstuurt, met spamfilter; vergt het publieke agencyadres).
3. Of een Basic zonder foto's een realisatiepagina krijgt.

## Bestanden van deze chat

* `src/lib/punchsite-studio.ts` (schemafix, contrast, Basic-controles aangehaakt, blokkade bij mislukte AI-stap)
* `src/lib/punchsite-basic-checks.ts` (nieuw)
* `tests/punchsite-basic-checks.test.ts` (nieuw)
* `scripts/punchsite-proefsite.ts` (nieuw, echte proef en verslaggeving)
* `.claude/launch.json` kreeg een configuratie `punchsite-proefsite` (niet vastgelegd: gedeeld bestand)
