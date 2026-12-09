# Team per onderneming (29 en 30 november 2026)

Opdracht eigenaar: de AI-medewerkers per onderneming functioneel op elkaar afstemmen. Geen overtollige opdrachten, maar ook geen enkele opdracht te weinig. PunchSite, IronDeal en YouTube apart zichtbaar als eigen onderneming; de aanbestedingsradar als gedeelde dienst in de zijbalk.

De code die dit vastlegt en controleert: `src/lib/team-roles.ts` (functiekaart, controle, vingerafdruk), `src/lib/split-companies.ts` (PunchSite en IronDeal als eigen onderneming), `src/lib/company-rounds.ts` (rondes per onderneming), `src/lib/team-flow.ts` (volgorde). Test: `tests/team-roles.test.ts`.

## Werkwijze voor elk team

1. Wie vindt, levert eerst (doellijst, cijfers, aanvragen).
2. Wie uitzoekt, bouwt daarop voort (haakje, invalshoek).
3. Wie controleert en wie schrijft, werkt op dat resultaat.
4. De manager sluit af. Hij schrijft geen samenvatting maar besluiten en per persoon de volgende actie.

Elke medewerker ziet het werk en het overdrachtsbericht van wie vóór hem kwam en schrijft een kort bericht aan wie na hem komt.

## GevelZorg

| Stap | Functie | Medewerker (id) | Geeft door aan |
|---|---|---|---|
| Marketing 1 | Website-analist | marketing-analyst | Google Ads-analist |
| Marketing 2 | Google Ads-analist | marketing-google-ads | Social media |
| Marketing 3 | Social media | marketing-meta-ads | Marketingmanager |
| Marketing 4 | Marketingmanager | marketing-manager | eigenaar |
| B2B 1 | Opspoorder | b2b-prospector | Benaderingsonderzoeker |
| B2B 2 | Benaderingsonderzoeker | b2b-company-research | Closer |
| B2B 3 | Closer | b2b-sales-writer | B2B-manager |
| B2B 4 | B2B-manager | b2b-manager | eigenaar |

Hulpfuncties met een vaste technische taak en zonder rondewerk: adrescontrole (b2b-contact-research), kwalificatie bij binnenkomende mail (b2b-qualification), antwoorden (b2b-communications), opvolging (b2b-follow-up). Zo kan een manager hen geen dubbel van het werk van de opspoorder of de closer geven.

## PunchSite (eigen onderneming sinds 29 november)

| Stap | Functie | Medewerker | Geeft door aan |
|---|---|---|---|
| 1 | Klanten en verkoop | Jules Goossens (ventures-online-sales) | Simon Goossens |
| 2 | Copywriter voorstellen en opleveringen | Simon Goossens (ventures-online-executor) | Noor Peeters |
| 3 | Sociale media | Noor Peeters (ventures-online-social) | Elias Van Hove |
| 4 | Bedrijfsleider | Elias Van Hove (ventures-online-manager) | eigenaar |

De zes sectorbouwers (ventures-online-build-*) werken alleen aan betaalde bestellingen in de studio, niet in rondes. Ilse Coene (controleur De Lille Ventures) blijft supervisor in de studio en is in de rondes van PunchSite en IronDeal beschikbaar voor marge en regels, op vraag van de bedrijfsleider.

Mailboxen: info@punchsite.be en bestellingen@punchsite.be.

## IronDeal (eigen onderneming sinds 29 november)

| Stap | Functie | Medewerker | Geeft door aan |
|---|---|---|---|
| 1 | Aanbodscanner en dealrekenaar | Niels Bekaert (ventures-trading-executor) | Simon Bekaert |
| 2 | Leverancierscontroleur | Simon Bekaert (ventures-trading-supplier-check) | Jules Bekaert |
| 3 | Klanten en deals | Jules Bekaert (ventures-trading-deals) | Mira De Sutter |
| 4 | Bedrijfsleider | Mira De Sutter (ventures-trading-manager) | eigenaar |

Mailbox: info@irondeal.eu.

## YouTube (eigen onderneming sinds 30 november)

| Stap | Functie | Medewerker | Geeft door aan |
|---|---|---|---|
| 1 | Videomaker | Jasper Nys (ventures-media-executor) | Ilse Coene |
| 2 | Controleur (gedeeld) | Ilse Coene (ventures-controller) | Lotte Van Rompaey |
| 3 | Bedrijfsleider | Lotte Van Rompaey (ventures-media-manager) | eigenaar |

Kanaal en videogeneratie koppelt de eigenaar; tot dan staat dat op 'Koppeling nodig'.

## Gedeelde diensten (geen onderneming, eigen item in de zijbalk)

Aanbestedingsradar, voor elke onderneming:

| Stap | Functie | Medewerker | Geeft door aan |
|---|---|---|---|
| 1 | Aanbestedingsanalist | Niels Claes (ventures-sales-executor) | Ilse Coene |
| 2 | Controleur (gedeeld) | Ilse Coene (ventures-controller) | Idris Hermans |
| 3 | Manager aanbestedingsradar | Idris Hermans (ventures-sales-manager) | eigenaar |

In de zijbalk staat "Aanbestedingsradar": het team en wat het vond. Per gevonden opdracht kiest de eigenaar een onderneming en klikt op "Doorgeven"; het B2B-team van die onderneming krijgt dan één opdracht om uit te zoeken of ze meedoet (go of no-go, vereisten, deadline). Indienen doet altijd de eigenaar.

Ilse Coene is de gedeelde controleur voor PunchSite, IronDeal, YouTube en de radar en blijft supervisor in de PunchSite-studio.

## De Lille Ventures (opgeheven op 30 november)

Staat niet meer bij Ondernemingen en de aparte Ventures-omgeving staat niet meer in het menu. De gegevens en de geschiedenis blijven bewaard. Elena Maes (directeur) heeft geen team meer en staat gepauzeerd (rol reserve, terug te zetten).
## Merken (KeukensVoordeel, BadkamerVoordeel, Ramen en Deuren Voordeel, BinnendeurenVoordeel, SteigerDirect)

Volledig merk: marketing = website-analist, Google Ads-analist, social media, marketingmanager; B2B = opspoorder, benaderingsonderzoeker, closer, B2B-manager. Slank merk: marketeer en marketingmanager; opspoorder, closer en B2B-manager.

Wat de eigenaar pauzeerde (rol reserve) valt uit de keten: het werk gaat dan rechtstreeks naar de volgende actieve collega (bv. opspoorder naar closer als de benaderingsonderzoeker gepauzeerd is). Pleisterwerken blijft stil tot de naam en het aanbod gekozen zijn.

## Gevonden gaten en dubbels, en wat eraan gedaan is

| Bevinding | Oplossing |
|---|---|
| PunchSite: de copywriter liep vóór de klantvraag (id eindigt op -executor, telde als vinder) | Vaste volgorde: klanten en verkoop, copywriter, sociale media |
| PunchSite: sectorbouwers konden rondewerk krijgen naast de copywriter (dubbel) | Bouwers alleen voor betaalde bestellingen |
| GevelZorg: adrescontrole en kwalificatie konden rondewerk krijgen naast opspoorder en manager (dubbel) | Hulpfuncties zonder rondewerk |
| Google Ads en social media stonden gelijk, social kon vóór de Ads-analyse | Ads-analyse eerst, social bouwt erop voort |
| PunchSite en IronDeal hadden geen eigen onderneming | Eigen onderneming, eigen bedrijfsleider, rapporteert aan de hoofddirecteur |
| Merkmarketing kreeg nooit een eigen ronde (alleen B2B) | Elke actieve manager, ook marketing, plant zelf rondes |
| Rondes konden draaien zonder nieuwe gegevens | Invoer-vingerafdruk per manager (zie hieronder) |

## Geen ronde zonder nieuwe gegevens

Voor elke automatische ronde berekent de agency een vingerafdruk van wat het team gebruikt: leads, leadgebeurtenissen, binnengekomen mail van de onderneming, doelen van de manager, metingen (Google Ads, GA4, Search Console) en afgerond werk buiten rondes. Is die gelijk aan de vorige ronde, dan slaat de manager de ronde over, zonder kosten, met één melding per dag ("geen nieuwe gegevens"). Na zeven dagen mag er één verversingsronde komen. De eigenaar kan altijd zelf een ronde starten.

## Rondes per onderneming en kosten

GevelZorg: de twee managers zoals voorheen. Alle andere ondernemingen: elke actieve manager plant zelf een ronde, wie het langst wacht eerst, PunchSite en IronDeal eerst bij gelijke stand. Samen hoogstens 4 rondes per dag van elk hoogstens USD 0,25, vanaf 10.00. Dat is hoogstens USD 1,00 per dag (ongeveer USD 30 per maand), hetzelfde deel als voordien (Ventures 0,40 en merken 2 keer 0,30), binnen de AI-maandlimiet van USD 100 (besluit eigenaar 29 november). Een manager zonder nieuwe gegevens neemt geen plaats in.

## Wat dit niet doet

Niets wordt verstuurd, gepubliceerd, gekocht of betaald. Mailboxen zijn verplaatst, niet gekoppeld: verbinden blijft een handeling van de eigenaar.
