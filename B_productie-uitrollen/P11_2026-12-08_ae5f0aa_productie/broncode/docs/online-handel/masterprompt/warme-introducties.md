# Warme introducties: shortlist van 3 (sjabloon)

Masterprompt 30 nov 2026, deel 3. **Brecht vult de namen in en verstuurt zelf, na vrijgave.** Niets is verstuurd.

Doel: de eerste drie betalende klanten uit Brechts eigen netwerk. Een warme introductie is een persoonlijk bericht van Brecht aan iemand die hem kent; daarom "je" en ondertekend met "Brecht". Geen telefoonnummer, geen adres, geen korting gekoppeld aan een review.

Prijs nagekeken op 30 nov 2026 in `Zorg-merken/online-merken/merken.mjs` (PAKKETTEN): Basic €175, Professional €219, Ultra €299, alles excl. btw. Past chat D de prijzen aan, dan eerst dit bericht aanpassen.

## Shortlist

| # | Bedrijf | Voornaam contact | Sector | Passend voorbeeld | Waarom deze zaak |
| --- | --- | --- | --- | --- | --- |
| 1 | _(Brecht vult in)_ | | | | |
| 2 | | | | | |
| 3 | | | | | |

Passend voorbeeld per sector (alleen pagina's van punchsite.be, `sectorExample` in `src/lib/punchsite-social.ts`):

* bouw, dakwerk, renovatie, schilder: `https://punchsite.be/websites/bouw`
* horeca, restaurant, café: `https://punchsite.be/websites/horeca`
* kapper, beauty, salon: `https://punchsite.be/websites/kappers`
* andere sectoren: `https://punchsite.be/voorbeelden`

**Let op:** de drie sectorpagina's staan in de preview maar nog niet live (punchsite.be/websites/bouw geeft nu 404). Stuur een sectorlink pas na publicatie, of gebruik tot dan `/voorbeelden` (live, 200).

## Bericht (concept uit de masterprompt, prijs ingevuld)

Gemaakt door `composeWarmIntro({ voornaam, sector })`. Voorbeeld voor een dakwerker die An heet:

```
Dag An,

Ik ben gestart met PunchSite. We bouwen websites voor vakbedrijven, vanaf €175 excl. btw.
Zo ziet dat eruit voor jouw sector: https://punchsite.be/websites/bouw

Wil je zelf je werk beter online tonen, of ken je iemand die dat wil? Ik maak graag een passend voorbeeld, gratis en vrijblijvend.

Groetjes,
Brecht
```

Persoonlijke zin toevoegen mag (hoe Brecht de persoon kent), zonder beloftes over termijnen of resultaten.

## Registreren in de agency

Alles komt in het CRM van PunchSite, met dezelfde meting als social (`src/lib/punchsite-social.ts`):

| Moment | Functie | Wat er gebeurt |
| --- | --- | --- |
| Concept klaarzetten | `prepareWarmIntro({ bedrijf, voornaam, sector })` | lead in het CRM, concept als notitie, telt nog niet als gesprek |
| Antwoord ontvangen | `intakeSocialMessage({ channel: "warm", handle: bedrijf, text })` | gesprek; met "voorbeeld" in het antwoord een verkoopdossier voor Lotte De Smet dat op een mens wacht |
| Betaald | `recordConversationPayment({ channel: "warm", handle, cents, reference })` | lead gewonnen, bedrag en referentie (Mollie) bewaard |
| Na oplevering | vaste tekst `FEEDBACK_REQUEST` | neutrale vraag om eerlijke feedback, los van elke korting |
| Klantcase | `recordCaseConsent({ naam, beelden, resultaten })` | alleen als alle drie "ja" zijn mag de case op /voorbeelden |

Opvolgregister (Brecht of Jules houdt dit bij tot een scherm het toont):

| # | Verstuurd op | Antwoord | Voorbeeld gemaakt | Bestelling | Betaald (bedrag, ref.) | Feedback gevraagd | Toestemming case (naam / beelden / resultaten) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | | | | | | | nee / nee / nee |
| 2 | | | | | | | nee / nee / nee |
| 3 | | | | | | | nee / nee / nee |

## Klantcases op /voorbeelden

Pas publiceren als voor die klant naam, beelden en resultaten elk schriftelijk "ja" zijn (`recordCaseConsent` geeft dan `true`). Geen verzonnen cijfers, geen sterren of reviews, geen korting in ruil voor een case of review.
