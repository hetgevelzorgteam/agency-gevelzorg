# Visuele herwerking en beeldaudit

Opgeleverd op 14 november 2026. [Open de openbare Vercel preview](https://gevelzorg-visuele-preview-klkywud6m-het-gevelzorg-team.vercel.app).

Project `gevelzorg-visuele-preview`, team `het-gevelzorg-team`, deployment `dpl_2kVbuDZMotWfX4XuSDr8TPey6Vft`, status READY, omgeving Preview. Gepubliceerde broncode: `6eec1c758cec410e70b03e001b078f094380ca43` op `codex/gevelzorg-beeldaudit`. De bestaande website, domeinen en DNS zijn niet gewijzigd.

## Zichtbare veranderingen

De homepage heeft een zachte lichtblauwe hero met een bevestigd eigen gevelbeeld, warm wit, rustigere typografie en grotere relevante fotografie. De vier dienstenrubrieken wisselen brede en smallere beeldvlakken af. Warme neutrale secties, een lichtblauwe werkwijze en een rustig eindblok geven meer ritme aan de pagina. De belangrijkste commerciële teksten, routes en dienstbeschrijvingen zijn behouden.

Diensten gebruiken drie beeldcomposities: naast de introductie, een staand detailbeeld of een breed architectuurbeeld. Aanvullende foto's staan bij de technische uitleg. De automatische terugval op de vier rubriekfoto's is verwijderd. Iedere dienst heeft een expliciete beeldkeuze of een herkenbare tijdelijke beeldplaats. Mobiele uitsneden zijn afzonderlijk instelbaar. Subtiele hovereffecten respecteren verminderde beweging.

Keystatic ondersteunt hoofdbeeld, alttekst, bijschrift, desktopfocus, mobiele focus, compositie en galerij. Beeldverantwoording toont het actuele bronnenregister. Vier ongebruikte generieke sfeerbeelden zijn verwijderd.

## Foto's en rechten

Het [overzicht per dienst en rubriek](BEELDAUDIT.md) bevat alle 22 pagina's en hun exacte beeldbestand. Het [afbeeldingenregister](../content/photography.json) bevat 26 bestanden met bron, maker, licentie, daadwerkelijke inhoud, locatie, classificatie, bewerking, alttekst en toepassing.

Vijf verschillende eigen foto's komen uit de door de eigenaar bevestigde renovatiecollectie en gevelreinigingscollectie. Een daarvan is ook een duidelijk benoemd materiaalbeeld bij terrassen, waardoor er zes eigen beeldbestanden zijn. De overige twintig bestanden zijn gelicentieerde referentiebeelden, techniekbeelden of materiaalbeelden van Wikimedia Commons en Unsplash. Er zijn geen leveranciersbeelden zonder toestemming gebruikt. Er worden geen ongedocumenteerde projectresultaten of locaties toegevoegd.

Er zijn zestien afzonderlijke diensthoofdbeelden en vier afzonderlijke rubriekbeelden. Sommige specialisaties tonen voorlopig een expliciet benoemd materiaalvoorbeeld. Dat bewijst geen specifieke behandeling. De [fotografienotities](FOTOGRAFIE.md) beschrijven dit onderscheid en de licentievoorwaarden.

## Bevestigde controles

| Controle                                                      | Uitkomst                                                                                             |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Productiebuild, inclusief TypeScript                          | Geslaagd, 56 vooraf opgebouwde pagina's                                                              |
| ESLint en Prettier                                            | Geslaagd                                                                                             |
| Contentreader, CMS-schema's, metadata en interne contentlinks | 34 inhoudspagina's geslaagd                                                                          |
| Functionele formulier- en beveiligingstests                   | 18 geslaagd                                                                                          |
| Lokale CMS-browsercontrole                                    | Geslaagd                                                                                             |
| Lokale browserronde                                           | 26 geslaagd                                                                                          |
| Browserronde op de werkelijke Vercel preview                  | 26 geslaagd                                                                                          |
| Beeldaudit in de browser                                      | Alle 18 diensten en vier rubrieken op desktop en smartphone                                          |
| Responsieve homepage                                          | 320, 390, 768, 1024, 1440 en 1920 pixels, geen horizontale overflow                                  |
| Automatische WCAG A en AA controle                            | Geen axe overtredingen op de geteste kernpagina's, desktop en mobiel                                 |
| Publieke HTTP-controle                                        | 14 pagina's, canonicals, noindex, robots, lege sitemap, structured data, 404 en Open Graph bevestigd |
| Aanvraag-API in preview                                       | HTTP 503, geen opslag of misleidende ontvangstbevestiging                                            |

Alle hoofdbeelden en galerijbeelden zijn in de browser geladen en gedecodeerd. Altteksten en horizontale overflow zijn gecontroleerd. De screenshots zijn visueel beoordeeld. Hierbij zijn een foto-oriëntatie, de uitsnede op de pagina over verf verwijderen, een mobiele rubriektitel en het contrast van de previewvermelding gecorrigeerd. Een nieuw bestandsadres voorkomt een oude foto-uitsnede uit de optimalisatiecache.

Automatische toegankelijkheidscontrole vervangt geen volledige handmatige audit. Externe ontvangst, mail en opslag zijn niet met echte provideraccounts getest: die configuratie ontbreekt nog.

## Screenshots van de gepubliceerde versie

- [Homepage desktop](../artifacts/home-desktop.png) en [homepage mobiel](../artifacts/home-mobiel.png).
- [Homepage en verschillende diensten naast elkaar](../artifacts/visuele-preview.png).
- [Erkerrestauratie desktop](../artifacts/beeldaudit/desktop/erker-renovatie-restauratie.png).
- [Kalei desktop](../artifacts/beeldaudit/desktop/kalei.png).
- [Elastisch voegwerk mobiel](../artifacts/beeldaudit/mobiel/elastisch-voegwerk.png).
- [Mobiele diensten en rubrieken](../artifacts/beeldaudit/mobiel-16.png).

Alle 22 pagina's en aanvullende beelden staan afzonderlijk in `artifacts/beeldaudit/desktop/` en `artifacts/beeldaudit/mobiel/`. Deze lokale screenshots worden niet naar GitHub of Vercel geüpload.

## Openstaande beelden en configuratie

Stoomreiniging en Vandersanden E Board hebben nog een tijdelijke beeldplaats. Er is geen geverifieerde stoomfoto of toegestaan E Board systeembeeld geselecteerd. Voor E Board is eigen goedgekeurde fotografie of schriftelijke toestemming van de leverancier nodig.

Aanvullende specifieke uitvoeringsfoto's ontbreken onder meer voor impregnering, minerale wassing, chemische reiniging, luchtgommen, kalei, coatings en betonherstel. De volledige lijst per dienst staat in de beeldaudit. Materialen worden niet als bewijs van deze technieken gebruikt. De bestaande kalei- en dakbeelden zijn niet als eigen werk overgenomen zolang hun oorsprong niet bevestigd is.

Verzending, uploads, indexering en online CMS-beheer blijven uitgeschakeld in de testomgeving. Juridische bedrijfsgegevens, zakelijke ontvangst, afzender, providerconfiguratie en privacygoedkeuring moeten vóór echte ingebruikname worden afgerond. Zie [Formulieren](FORMULIEREN.md).

De GitHub repository is niet geüpload zolang de private status niet is bevestigd. De gebruiker heeft gevraagd eerst de Vercel preview af te ronden. De broncode en geschiedenis zijn lokaal bewaard; Vercel is rechtstreeks vanuit deze checkout gepubliceerd.
