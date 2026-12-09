# Chat C: verkoopkanalen klaarzetten (masterprompt deel 3)

30 november 2026. Alles voorbereid en gesimuleerd. **Niets verstuurd, niets gepubliceerd, geen account aangemaakt, geen geld uitgegeven.** `communications.ts` en `punchsite-studio.ts` niet aangeraakt.

## Kort

| Taak | Status | Wat Brecht moet doen |
| --- | --- | --- |
| 1. KBO-controle 28 dossiers en eerste batch | klaar ter vrijgave: 3 geschikt, 24 in beoordeling, 1 afgewezen | batch van 3 vrijgeven of niet; KBO Open Data-inschrijving |
| 2. Warme introducties | sjabloon en registratie klaar | 3 namen invullen, zelf versturen |
| 3. Sectorpagina's | werken in de preview, tests groen; live nog 404 | publicatie vrijgeven (gebundeld) |
| 4. Social | rollen in het taakbord, CTA-test groen, meting per kanaal | rollen, Noor en de video's, Instagram en TikTok bevestigen |

## 1. Werving via info@punchsite.be: KBO en eerste batch

**Status:** register gemaakt, eerste batch ter vrijgave. Werving staat uit.

**Bewijs**

* Register van alle 28 dossiers met bron, status, ondernemingsnummer, rechtsvorm met bron, contactcategorie, toegelaten kanaal, bezwaren en wat ontbreekt: [kbo-dossiers.md](kbo-dossiers.md). Gemaakt met `scripts/punchsite-dossiers.ts` (echte, openbare GET op elke site met robots.txt gerespecteerd; 4 opvragingen in de publieke KBO-zoekfunctie met 3 s pauze; eigen tijdelijke database).
* Uitkomst: **3 voorlopig geschikt** (Dakwerken Flement, Coiffure Image, 't Stoveke: alle drie BV, actief in de KBO), **24 in beoordeling**, **1 afgewezen** (eenmanszaak). Dat sluit aan op de "3 voorlopig geschikt en 25 met ontbrekende informatie" uit de masterprompt.
* Meest ontbrekend: geen ondernemingsnummer op de eigen site (23), rechtsvorm onbekend (21), adres niet letterlijk op de site (4), geen vastgesteld probleem (4), rechtsvorm alleen van de eigen site (3), site onbereikbaar of weigert bezoekers (3).
* Regels in `src/lib/punchsite-dossiers.ts` (`assessDossier`), getest in `tests/punchsite-sales-prep.test.ts`:
  * harde nee: afmeldlijst, dubbel adres of domein, bezwaar op de eigen site ("geen reclame", "acquisitie niet op prijs gesteld", "pas de démarchage" ...), natuurlijk persoon, niet actief, persoonlijk adres, NL zonder BV of NV;
  * **rechtsvorm alleen geeft geen toestemming**: staat de rechtsvorm enkel op de eigen site, of is het nummer niet in de KBO nagekeken, dan blijft het dossier in beoordeling;
  * van een natuurlijk persoon nemen we uit de KBO niets over behalve "geen rechtspersoon"; het mailadres komt altijd van de eigen site.
* Waarborgen, nagekeken in de code:

| Waarborg | Waar | Stand |
| --- | --- | --- |
| Ontdubbeling | `importProspects` (domein in CRM, afmeldlijst), `duplicates()` (adres en domein in de lijst), idempotency key `first-outreach:` | werkt, getest |
| Afmeldlijst | tabel `suppression`, "afmelden" in een antwoord, controle in droge proef en verzending | werkt, getest (bestaande tests) |
| Verzendlimiet | `punchsiteDailyLimit`: 25, 50, dan 100 per werkdag, ma tot vr 08.30 tot 17.30 | werkt, getest |
| Bounce-opvolging | `bouncedRecipient`, `hardBounce` (nieuw, getest) | **nog niet gekoppeld** aan de inkomende mail: hoort in `communications.ts` (chat B, overdracht in de gedeelde notities) |
| Pauzeknop | globale `paused` in de instellingen stopt queue en verzending; werving per onderneming aan/uit in het Postvak; `scaleDecision` zet pauze bij 1 klacht of 5% bounce | werkt; `scaleDecision` nog niet in de dagronde gekoppeld |
| Opschalen op meting | `scaleDecision`: pas na 50 verstuurde mails, bounce onder 2%, geen klachten en minstens één reactie | getest; 100 per dag en elk verwacht resultaat blijven aannames |

* Bronvoorwaarden, gelezen op 30 nov 2026:
  * economie.fgov.be, hergebruik publieke KBO-gegevens (pagina bijgewerkt 15 okt 2026) en de licentie KBO Open Data: gratis (art. 7), inschrijving met een opgegeven doel en alleen voor dat doel (art. 2.3), persoonsgegevens, met name alle gegevens van een natuurlijk persoon, niet voor direct marketing (art. 2.2), bron en datum vermelden (art. 2.8). Het volledige bestand voor commercieel gebruik kost €30.000 per jaar en is niet nodig.
  * Wet: België WER XII.13 en KB 4 april 2003 (rechtspersoon, onpersoonlijk adres, afmelding); Nederland art. 11.7 Telecommunicatiewet (alleen BV of NV). De GBA-pagina over direct marketing gaf 404; niet opnieuw geraden.
* **Verschil met de bestaande droge proef:** [punchsite-werving-proef.md](../punchsite-werving-proef.md) liet 6 mails door, ook 3 met een rechtsvorm die alleen op de eigen site staat. De live filter `decideLegal` in `punchsite-outreach.ts` doet dat nog steeds. Die file bevat ongecommit werk van een andere sessie; C heeft hem niet aangepast en het voorstel in de overdracht gezet.

**Volgende actie:** vóór het aanzetten van de werving de live filter gelijktrekken met `assessDossier` (eis KBO-rechtsvorm voor BE) en de bounce-opvolging koppelen.

**Brecht geeft vrij**

* De eerste batch: 3 mails, exacte teksten in [kbo-dossiers.md](kbo-dossiers.md), vanaf info@punchsite.be op een werkdag. Eventuele vervolgruns: alleen op werkdagen, binnen de opbouw.
* KBO Open Data: zelf inschrijven (gratis) met als doel "rechtsvorm en status van ondernemingen nakijken vóór B2B-contact". Zonder dat blijft de agency bij de publieke zoekfunctie (hoogstens 100 per dag, stopt bij CAPTCHA).
* De 24 dossiers in beoordeling: niet mailen tot het ontbrekende is aangevuld.

## 2. Warme introducties en klantcases

**Status:** sjabloon en registratie klaar, geen namen ingevuld.

**Bewijs:** [warme-introducties.md](warme-introducties.md); `composeWarmIntro`, `prepareWarmIntro`, `intakeSocialMessage` (kanaal "warm"), `recordConversationPayment`, `recordCaseConsent` en `FEEDBACK_REQUEST` in `src/lib/punchsite-social.ts`, getest. Prijs €175 excl. btw nagekeken in `merken.mjs`. Geen streepjes, geen telefoon of adres, geen korting aan een review gekoppeld. Een klantcase kan pas als naam, beelden en resultaten elk "ja" zijn.

**Volgende actie:** na de namen de drie concepten klaarzetten met `prepareWarmIntro`; antwoorden en betalingen registreren.

**Brecht geeft vrij:** drie bedrijven en voornamen, de berichten (hij verstuurt zelf), later de toestemming per klantcase.

## 3. Sectorpagina's en Google

**Status:** bouw, horeca en kappers werken in de preview; live geven ze 404 omdat de laatste bouw (commit `0d19f1b` in Zorg-merken) nog niet gepubliceerd is. Dat is de "herstelling" van /websites/bouw: publiceren, niets aan de inhoud.

**Bewijs**

* Preview gebouwd met de bestaande bouwer naar een eigen map (niet `dist/`), lokaal geserveerd (launch-config `punchsite-sectoren-preview`). Op 375 px breed: alle drie HTTP 200, geen horizontaal scrollen, sectorvoorbeeld (bewegende showreel) bovenaan, prijzen €175, €219, €299, €49, €19 allemaal vastgestelde bedragen, geen telefoonnummer.
* Eén bestelroute per pagina: bouw naar `/bestellen?pakket=professional`, horeca en kappers naar `/bestellen?pakket=basic`. Klik op de knop opent de bestelpagina met het pakket voorgekozen (nagekeken in de browser). De betaling zelf is in de preview niet doorlopen: `/api` antwoordt daar bewust niet.
* Sitemap van de preview bevat de drie sectorpagina's; `robots.txt` laat alles toe; canonieke link naar punchsite.be; geen `noindex`. `/websites` linkt naar de drie.
* Nieuwe vaste test in `Zorg-merken/online-merken/test.mjs`: elke sectorpagina bestaat, toont het voorbeeld, heeft precies één bestelroute naar een bestaand pakket, staat in de sitemap en wordt gelinkt vanaf /websites. Sitetests 10/10 groen.
* **Google Bedrijfsprofiel: niet geschikt.** support.google.com/business/answer/7039811 en de richtlijn 13763036: alleen bedrijven met persoonlijk contact met klanten tijdens de openingsuren; "online-only businesses" zijn uitgesloten. PunchSite werkt volledig online, zonder bezoek. Geen profiel aanmaken; dat zou ook tegen de regel "geen adressen online" ingaan.
* In plaats daarvan Search Console: punchsite.be staat er als domeineigendom met ingediende sitemap (vastgelegd 29 nov). Na publicatie: sitemap opnieuw indienen en de drie URL's laten inspecteren. Klantreferenties pas na toestemming (taak 2).

**Volgende actie:** na vrijgave bouwen en publiceren volgens `online-merken/README.md`, daarna live nakijken: drie pagina's HTTP 200, knop tot de betaalstap, sitemap met de drie URL's.

**Brecht geeft vrij:** de gebundelde publicatie van de drie sectorpagina's (samen met wat chat A en D voor punchsite.be voorleggen). Let op: `bestel.js` en `server/bestel-kern.js` in Zorg-merken hebben ongecommit werk van chat B; een publicatie neemt dat mee.

## 4. Social Media Studio en Community en Groei

**Status:** rollen in het taakbord, interne CTA-test groen, meting klaar. Geen inbox verbonden, niets gepost.

**Bewijs**

* Nieuwe lijn "Social gesprek tot betaling" in het bestaande taakbord (`src/lib/punchsite-team.ts`), op bestaande profielen:

| Rol | Wie | Doet |
| --- | --- | --- |
| lead | Noor Peeters | Facebook, Instagram, TikTok, planning per 7 dagen, de 30 video's |
| videomaker | Lien Maes | bestaande video's tot mobiele demo, voor-en-na en sectorvoorbeeld |
| copywriter | Simon Goossens | bijschriften met de CTA "Stuur VOORBEELD" |
| inboxmedewerker | Jules Goossens | DM's en reacties in het CRM, aanvraag naar een verkoopdossier |
| samenwerkingsmedewerker | Tibo Janssens | doorverwijzers, Search Console, sectorpagina's |
| verkoper | Lotte De Smet | verkoopdossier tot voorbeeld, bestelling en betaling |

  De ketencontrole (`auditLines`) vindt geen gaten, geen ongecontroleerde stap naar buiten en geen gebroken overdracht.
* Interne test (`tests/punchsite-sales-prep.test.ts`): een Instagrambericht "Mooie video!" wordt een gesprek zonder dossier; daarna "Stuur VOORBEELD" van dezelfde afzender opent precies één verkoopdossier (taak `punchsite_sales_dossier`, status "wacht op goedkeuring", dus geen AI-kosten), met het horeca-voorbeeld en de berichttekst als onbetrouwbare invoer. Een tweede "voorbeeld" opent geen tweede dossier. Betaling geregistreerd, meting per kanaal klopt: Instagram 1 gesprek, 1 aanvraag, 1 betaling; TikTok 0; een klaargezette warme introductie telt pas als gesprek na een antwoord.
* Meting per kanaal: `channelStats()` geeft gesprekken, gekwalificeerde aanvragen, betalingen en bedrag voor Instagram, TikTok, Facebook en warme introducties. Alleen echte rijen, geen schattingen. Nog niet op een scherm: dat hoort bij de studio- of dashboardsessie.

**Volgende actie:** zodra een Meta- of TikTok-inbox verbonden is, die koppeling `intakeSocialMessage` laten aanroepen; tot dan zet Jules een DM met de hand over.

**Brecht bevestigt**

* De rolverdeling hierboven.
* Of Noor de 30 video's en de geplande Facebookposts (6 posts, 1 tot 12 dec) beheert.
* Instagram @punchsite.be koppelen aan de Facebookpagina (zijn aanmelding), het publieke nummer controleren (memory: geen telefoonnummer in klantcontact) en geldige herstelgegevens behouden.
* TikTok-account @punchsite.be maken in de app; daarna rollen, planning en inbox nakijken. Advertentiegeld blijft €0 tot de eerste betaalde bestelling.

## Tests

* `tests/punchsite-sales-prep.test.ts`: 11/11 groen.
* `Zorg-merken/online-merken/test.mjs`: 10/10 groen (nieuw: sectorpagina's).
* Volledige agency-suite: zie onderaan.

## Bestanden van chat C

* `src/lib/punchsite-dossiers.ts`, `src/lib/punchsite-social.ts`, `scripts/punchsite-dossiers.ts`, `tests/punchsite-sales-prep.test.ts`
* `src/lib/punchsite-team.ts` (lijn "social" toegevoegd)
* `docs/online-handel/masterprompt/C-verkoop.md`, `kbo-dossiers.md`, `warme-introducties.md`
* Zorg-merken: `online-merken/test.mjs` (sectortest)
