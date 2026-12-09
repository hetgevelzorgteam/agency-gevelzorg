# Google Ads GevelZorg — regio-optimalisatie (voorstel, 23 november 2026)

Status: **voorstel, nog niets gewijzigd in Google Ads.** Alle cijfers zijn op 23 november via Supermetrics gelezen (account 454-222-2174, alleen lezen).

## 1. Wat er nu loopt
- **Campagne:** 24466270293 "GevelZorg | Oost-Vlaanderen | Zoeken | CONCEPT", actief.
- **Instellingen:** alleen Zoeken, totaalbudget EUR 300 (17 nov–16 dec), Klikken maximaliseren met een CPC-limiet van EUR 2,50.
- **Locatie:** alleen Oost-Vlaanderen (geo 20056), optie "aanwezigheid".
- **Advertentiegroepen:** Gevelreiniging, Voegwerken en gevelherstel, Kalei en gevelafwerking.

| 17–23 nov | Waarde |
|---|---|
| Vertoningen | 440 |
| Klikken | 16 (CTR 3,6 %) |
| Kosten | EUR 23,93 (gem. CPC EUR 1,50) |
| Gemeten conversies | **0** |
| Zoekvertoningsaandeel | 42 % |
| Verloren door rangschikking | 58 % |
| Verloren door budget | 0 % |

**Conclusie:** het budget is niet de rem. Na 7 van de 30 dagen is pas 8 % uitgegeven. Er blijft ongeveer EUR 276 over voor 23 dagen, ongeveer EUR 12 per dag. Daardoor kan de campagne binnen hetzelfde plafond van EUR 300 uitbreiden naar Antwerpen, Roeselare, West-Vlaanderen en Brussel, zonder tweede campagne en zonder budgetverhoging.

## 2. Grootste blokkade: leads worden niet gemeten
- **In Google Ads:** de conversieactie "GevelZorg - bevestigde websiteaanvraag" (AW-16965880856) bestaat. Ze is secundair en Google meldde al eerder dat de tag niet geïnstalleerd is.
- **Op de live site** (23 nov, ingebouwde browser): er laadt geen gtag of dataLayer en er verschijnt geen toestemmingsbanner. De websitecode (`GevelZorg - conversiemeting/src/components/measurement.tsx`) bevat de meting wel, met toestemming. Die meting staat alleen aan als in productie drie variabelen gezet zijn: `NEXT_PUBLIC_MEASUREMENT_ENABLED=true`, `NEXT_PUBLIC_GOOGLE_ADS_ID` en `NEXT_PUBLIC_ADS_LEAD_LABEL`. Op de live site zijn die variabelen dus niet actief.
- **Het hostingproject is niet zichtbaar** in de gekoppelde Vercel-scope.
- **Gevolg:** Google kan niet leren welke klikken aanvragen opleveren. Pas als dit werkt, kan "resultaat" echt aangetoond worden.
- **Eigenaarshandeling:** de drie variabelen in de productiehosting zetten en opnieuw publiceren, of Claude toegang geven tot het juiste hostingproject. Daarna volgt één testaanvraag, waarmee gecontroleerd wordt dat de conversie precies één keer telt. Daarna wordt de actie primair gezet.

> **Correctie (23 nov ±20.45):** de conclusie in §2 klopte niet. Mijn eerste controle keek te vroeg en vond alleen de knop "Cookievoorkeuren" in de footer. Bij een nieuwe controle bleek:
> - **Live site:** gevelzorg.be draait op Vercel-project `gevelzorg-visuele-preview` (team Het gevelzorg team).
> - **Variabelen:** `NEXT_PUBLIC_MEASUREMENT_ENABLED`, `NEXT_PUBLIC_GOOGLE_ADS_ID` en `NEXT_PUBLIC_ADS_LEAD_LABEL` staan sinds 16 november in Production.
> - **Code:** de live JavaScript-bundel bevat de tag AW-16965880856 en het label.
> - **Banner:** bij een eerste bezoek verschijnt de toestemmingsbanner "Uw cookievoorkeuren", met de keuzes Alleen noodzakelijk, Advertentiemeting toestaan en Sluiten.
> - **Werking:** de Google-tag laadt pas na toestemming. Dat is juist en conform de GDPR.
>
> Er hoeft dus niets opnieuw gepubliceerd te worden. Nog niet bewezen is dat een echte aanvraag met toestemming één conversie in Google Ads oplevert. Daarnaast is de nieuwe conversieactie "secundair" en kunnen er oude JouwWeb-acties primair staan (zie §2b).

## 2b. Conversiemeting gecontroleerd en goedgezet (23 nov ±20.50–21.00, na "Ja, allebei")
- **Conversiedoelen in Google Ads** (via Chrome, account 454-222-2174):
  - "GevelZorg - bevestigde websiteaanvraag" (7905728598): secundair → **primair**.
  - "Offerte aanvragen (Pagina laden /contact/contact)" (7274579496): primair → **secundair**. Deze actie telde elk bezoek aan /contact als aanvraag.
  - "Formulier" (7083991591, delibogevelrenovatie.be): primair → **secundair**.
  - "Leadformulier - Verzenden" is ongemoeid gelaten.
- **Testaanvraag** op https://www.gevelzorg.be/offerte, in het browserpaneel en met advertentietoestemming:
  - ingevuld: naam "TEST Claude - niet opvolgen", info@gevelzorg.be, 8800 Roeselare, dienst "Nog te bepalen";
  - resultaat: "Aanvraag ontvangen";
  - `generate_lead` precies 1×, `gtag('event','conversion',{send_to:'AW-16965880856/d_B9CNaw37kdEJiY-5k_'})` precies 1×;
  - het verzoek naar googleadservices.com/pagead/conversion/16965880856/ is verstuurd.
  - De aanvraag staat als echte aanvraag in de ontvangst van GevelZorg en mag verwijderd worden.
- **Waarom de test niet in de kolom Conversies verschijnt:** de test kwam niet via een advertentieklik (geen gclid). Wel hoort de tagstatus in Google Ads binnen enkele uren naar "actief" te gaan. Echte conversies verschijnen pas na een advertentieklik met toestemming.

## 3. Voorstel regio's (zelfde campagne, zelfde EUR 300)
| Gebied | Google-id | Bodaanpassing | Waarom |
|---|---|---|---|
| Oost-Vlaanderen | 20056 | **+25 %** | Eerste werkgebied, prioriteit |
| Provincie Antwerpen | 20053 | **+25 %** | Gelijke prioriteit met Oost-Vlaanderen |
| Roeselare (stad) | 1001287 | **+15 %** | Uitvalsbasis/werkpost |
| West-Vlaanderen | 20057 | 0 % | Basisbereik vanuit Roeselare |
| Brussel (gewest) | 20052 | **−20 %** | Actief, maar lagere prioriteit |

- De locatieoptie blijft **Aanwezigheid**.
- Vlaams-Brabant en Henegouwen staan op de website, maar blijven buiten de ads. Dat houdt het budget gericht.
- **Controle na 3–4 dagen:** een geo-rapport per provincie en stad. Als Brussel of West-Vlaanderen klikken opeet zonder aanvragen, wordt de bodaanpassing verder verlaagd.

## 4. Advertenties en zoekwoorden
- **Advertentieteksten:** ze noemen nu overal "Oost-Vlaanderen". Voorstel per actieve advertentie: 2 koppen met een regio vervangen door regioneutrale koppen ("Gevelwerken In Uw Regio", "Oost-Vl., Antwerpen En W-Vl."). De callout "Oost-Vlaanderen" wordt "Ook Antwerpen En W-Vlaanderen". De beschrijvingen met "in Oost-Vlaanderen" krijgen een neutrale versie.
- **Prijszoekers:** veel zoekopdrachten zijn prijsvragen ("prijs kaleien per m2", "voegwerken prijs m2"). Voorstel: een kop "Prijs Na Gratis Beoordeling" alleen als dat bedrijfsmatig klopt; anders "Duidelijke Offerte Op Maat". **De eigenaar beslist** of "gratis" klopt.
- **Extra zoekwoorden (woordgroep):**
  - gevelreiniging antwerpen
  - gevel kaleien antwerpen
  - voegwerken antwerpen
  - gevelreiniging roeselare
  - kaleien roeselare
  - voegwerken roeselare
  - gevelrenovatie west-vlaanderen
  - gevelreiniging brussel
- **Extra uitsluitingen:** zelf, doe het zelf, product, hoe voegen, baksteenreiniger, huren, kopen.

## 5. Website
- Regiopagina's voor Oost-Vlaanderen, Antwerpen, West-Vlaanderen en Brussel bestaan (HTTP 200).
- Roeselare komt nergens op de site voor (`/regios/roeselare` geeft 404). Een pagina "Gevelwerken in Roeselare en West-Vlaanderen" zou de Roeselare-advertenties sterker maken. Dat is een wijziging aan de publieke site en vraagt een aparte publicatiebeslissing.

## 6. Uitvoering
- **±20.18 uur:** de eigenaar zei "Ja, voer uit". Het volledige pakket uit §3–4 is via Supermetrics klaargezet. De goedkeuringsreferentie is `apr_a0f23fce844b31ca9906a61425109f01`.
- De samenvatting van Supermetrics kwam exact overeen met dit voorstel.
- **Na "Goedgekeurd" van de eigenaar:**
  - de goedkeuringsstatus bleef op **pending** staan;
  - de campagne zelf was **ongewijzigd** bij teruglezen: alleen geo 20056, de oude callouts en de oude uitsluitingen.
  - Dit is dezelfde storing als op 23 november ±19.30. Supermetrics meldt als blokkade "WRITE_ACCESS_NOT_ENABLED" voor team 1411817. Alleen de persoon die Google Ads aan Supermetrics koppelde kan dat aanzetten, via https://hub.supermetrics.com/write-settings?platform=AW&team_id=1411817.

- **±20.30: opgelost en uitgevoerd.**
  - **Schrijfrechten aangezet:** via de Claude-extensie in Chrome (op uitdrukkelijk verzoek van de eigenaar), in Supermetrics → AI actions → Google Ads. Het vakje "DeliBo Voegwerken en Gevelrenovatie" stond nooit aan. Nu staat het aan, met goedkeuringsniveau **"Budget + going live"**: budgetwijzigingen en het live zetten van nieuwe campagnes of advertentiegroepen vragen nog een goedkeuring van de eigenaar. Daarna Save.
  - **Pakket verstuurd:** `write_status: applied`, Supermetrics-wijziging 1353671 (19.31 UTC).
- **Teruggelezen in het account:**
  - **Locaties:** 20052 Brussel, 20053 Antwerpen, 20056 Oost-Vlaanderen, 20057 West-Vlaanderen, 1001287 Roeselare. Optie: aanwezigheid.
  - **Uitsluitingen:** 14 in totaal (7 bestaande en 7 nieuwe).
  - **Zoekwoorden:** 10 nieuwe woordgroep-zoekwoorden in de 3 advertentiegroepen.
  - **Advertenties:** de 3 actieve advertenties zijn ter plaatse aangepast. Ze houden hun id en hun geschiedenis en blijven "APPROVED".
  - **Callouts:** de nieuwe callouts staan erin.
  - **Ongewijzigd:** budget EUR 300 LIFETIME, einddatum 16 december, CPC-limiet EUR 2,50, alleen Zoeken.
  - **Bodaanpassingen per locatie:** wel verstuurd en zo vastgelegd in de wijzigingsgeschiedenis van Supermetrics. Een lezing van de campagne toont geen bodaanpassingen, dus dit is nog niet in Google zelf bevestigd. Controle volgt in het locatierapport, zodra er vertoningen buiten Oost-Vlaanderen zijn.

## 7. Handmatig invoeren in Google Ads (± 10 minuten; niet meer nodig, uitgevoerd via Supermetrics)
Campagne "GevelZorg | Oost-Vlaanderen | Zoeken | CONCEPT":

1. **Instellingen → Locaties → Bewerken.**
   - Voeg toe: provincie Antwerpen, Roeselare (stad), West-Vlaanderen (provincie), Brussel (gewest).
   - Oost-Vlaanderen blijft staan.
   - Locatieopties blijven op "Aanwezigheid".
2. **Locaties (tabblad) → kolom Bodaanpassing:**

   | Locatie | Bodaanpassing |
   |---|---|
   | Oost-Vlaanderen | +25 % |
   | Antwerpen | +25 % |
   | Roeselare | +15 % |
   | West-Vlaanderen | geen |
   | Brussel | −20 % |

3. **Zoekwoorden → Uitsluitingen → campagne,** woordgroep: `"zelf"`, `"doe het zelf"`, `"product"`, `"hoe voegen"`, `"baksteenreiniger"`, `"huren"`, `"kopen"`.
4. **Zoekwoorden toevoegen** (woordgroep, tussen aanhalingstekens):
   - Gevelreiniging: `"gevelreiniging antwerpen"`, `"gevelreiniging roeselare"`, `"gevelreiniging west vlaanderen"`, `"gevelreiniging brussel"`
   - Voegwerken en gevelherstel: `"voegwerken antwerpen"`, `"hervoegen antwerpen"`, `"voegwerken roeselare"`, `"gevelrenovatie west vlaanderen"`
   - Kalei en gevelafwerking: `"gevel kaleien antwerpen"`, `"kaleien roeselare"`
5. **Advertenties.** Pas per **actieve** advertentie de onderstaande koppen en beschrijving aan:

   | Advertentie | Kop weg | Kop erbij |
   |---|---|---|
   | Gevelreiniging | Gevelreiniging Oost-Vlaanderen | Gevelreiniging In Uw Regio |
   | | Zorg Voor Steen En Voeg | Duidelijke Offerte Op Maat |
   | | Een Aanpak Voor Uw Gevel | Oost-Vl., Antwerpen En W-Vl. |
   | Voegwerken | Voegwerken Oost-Vlaanderen | Voegwerken In Uw Regio |
   | | Herstel Begint Bij Beoordeling | Duidelijke Offerte Op Maat |
   | | Van Uw Vraag Naar Voorstel | Oost-Vl., Antwerpen En W-Vl. |
   | Kalei | Kaleiwerken Oost-Vlaanderen | Kaleiwerken In Uw Regio |
   | | Zorgvuldige Voorbereiding | Duidelijke Offerte Op Maat |
   | | Ontdek De Mogelijkheden | Oost-Vl., Antwerpen En W-Vl. |

   Vervang in elke advertentie ook de beschrijving met "in Oost-Vlaanderen" door de nieuwe beschrijving:
   - **Gevelreiniging:** "Gevelreiniging in Oost-Vlaanderen, Antwerpen en West-Vlaanderen. Deel foto's en uw vraag."
   - **Voegwerken:** "Voegwerken in Oost-Vlaanderen, Antwerpen en West-Vlaanderen. Vraag uw voorstel aan."
   - **Kalei:** "Kaleiwerken in Oost-Vlaanderen, Antwerpen en West-Vlaanderen. Voorbereiding is de basis."
6. **Assets → Highlights:** vervang "Oost-Vlaanderen" door "Oost-Vl. En Antwerpen" en "Ook W-Vl. En Brussel".
7. **Niet aanraken:** budget, einddatum en CPC-limiet.
8. **Melden:** zeg "ingevoerd" tegen Claude. Claude leest alles terug via Supermetrics en legt het hier vast.

## 8. Grenzen die blijven
- Eén campagne. Het totaalbudget blijft EUR 300 en de einddatum blijft 16 december; de CPC-limiet blijft EUR 2,50.
- Geen nieuwe campagne, geen Display, geen Zoekpartners.
- Elke wijziging wordt na uitvoering via Supermetrics teruggelezen en hier vastgelegd.

