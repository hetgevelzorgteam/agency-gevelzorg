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


## 9. Afgestemd op de nieuwe website (24 nov 2026, ±avond, eigenaar: "compleet controleren en afstellen waar nodig")
- **Nieuwe site gecontroleerd.** Alle landingspagina's en sitelinks van de ads geven HTTP 200. `/regios/roeselare` geeft nog 404.
  - De site belooft overal "Gratis plaatsbezoek", "antwoord binnen 1 werkdag" en "eigen vakmensen", en biedt WhatsApp-foto's en een formulier in 3 stappen.
  - **Formulier en meting:** het nieuwe formulier (`site.js`) stuurt na een geslaagde, niet-dubbele en niet-test-aanvraag `generate_lead`. De meetcomponent zet dat bij advertentietoestemming om in de conversie AW-16965880856. Dit is in de live code nagekeken; er is geen nieuwe testaanvraag verstuurd.
- **Prestaties.**
  - 17–24 nov: EUR 39,33 uitgegeven en 22 klikken, 0 conversies.
  - Op 24 nov 155 vertoningen, tegenover ±60 per dag ervoor. Antwerpen: 25 vertoningen en 3 klikken. Brussel en West-Vlaanderen krijgen nu ook vertoningen.
  - Een CPC van EUR 2,83 boven de limiet van EUR 2,50 laat zien dat de bodaanpassingen per regio werken.
- **Uitgevoerd** via Supermetrics, `write_status applied`:
  - **3 actieve advertenties:** nieuwe koppen "Gratis Plaatsbezoek", "Antwoord Binnen 1 Werkdag", "Stuur Een Foto Via WhatsApp", "Prijs Na Gratis Plaatsbezoek", "Eigen Vakmensen" en "Bekijk Onze Voor En Na Foto's", plus 2 nieuwe beschrijvingen over het gratis plaatsbezoek en WhatsApp. De advertenties zijn ter plaatse aangepast en houden hun id.
  - **Sitelinks (6):** Gratis Plaatsbezoek (/offerte), Voor En Na Realisaties (/projecten), Syndici En Bedrijven (/voor-wie), Gevelreiniging, Voegwerken, Minerale Kalei.
  - **Callouts (6):** Gratis Plaatsbezoek, Antwoord Binnen 1 Werkdag, Eigen Vakmensen, Oost-Vl. En Antwerpen, Ook W-Vl. En Brussel, Ook Voor VME En Bedrijf.
  - **Oproepextensie:** +32 470 98 70 76.
  - **Uitsluitingen:** "torbo", "werbrouck" en "neve" erbij (merk- en concurrentiezoekopdrachten).
  - **Ongewijzigd:** budget EUR 300, einddatum 16 december, CPC-limiet EUR 2,50, regio's en bodaanpassingen.
  - De campagne staat nu op "Leert" (instellingswijziging). De nieuwe teksten gaan opnieuw langs de beoordeling van Google.
- **Open punt:** WhatsApp- en telefoonklikken op de site tellen nog niet als conversie in Google Ads. Nu WhatsApp een hoofdknop is, ontbreekt daardoor een deel van de leads in de meting. Oplossing: een extra (secundaire) conversie bij een klik op wa.me of tel:. Daarvoor is een kleine aanpassing en publicatie van de site nodig, met een eigenaarsbesluit.

## 10. Plan: WhatsApp- en belklikken meten als contactconversie (24 nov 2026, voorstel)
**Waarom.** Op de nieuwe site is WhatsApp een hoofdknop ("Stuur een foto, krijg een prijsidee"), samen met bellen. Die contacten zijn nu onzichtbaar in Google Ads. Google ziet alleen het formulier.

**Huidige stand** (broncode `Documents\ChatGPT\GevelZorg - nieuw ontwerp`, branch `claude/nieuw-ontwerp`, Vercel `gevelzorg-visuele-preview`):
- `src/components/measurement.tsx` herkent klikken op `tel:` al als `phone_click`, maar stuurt die alleen naar Google Analytics. GA4 staat niet aan.
- Klikken op `wa.me/` worden helemaal niet herkend.

**Stappen**
1. **Google Ads** (account 454-222-2174): 2 nieuwe conversieacties met handmatige code.
   - Namen: "GevelZorg - klik WhatsApp" en "GevelZorg - klik bellen".
   - Instellingen: categorie Contact, telling **Eén**, geen waarde, doorklikperiode 30 dagen, **secundair**.
   - Secundair, zodat de kolom "Conversies" alleen echte formulieraanvragen blijft tonen. De klikken staan in "Alle conv." en per actie.
   - Resultaat: 2 labels.
2. **Code** (klein, ±20 regels):
   - `src/lib/measurement.ts`: `whatsapp_click` toevoegen aan `MetricEvent`.
   - `src/components/measurement.tsx`:
     - klikken op links met `wa.me/` herkennen als `whatsapp_click`;
     - bij `phone_click` en `whatsapp_click`, **alleen met advertentietoestemming**, `gtag('event','conversion',{send_to: AW-16965880856/<label>})` sturen;
     - geen telefoonnummer, berichttekst of andere persoonsgegevens meesturen.
   - Nieuwe variabelen: `NEXT_PUBLIC_ADS_WHATSAPP_LABEL` en `NEXT_PUBLIC_ADS_CALL_LABEL`. Ontbreekt een label, dan wordt er niets verstuurd.
   - Test: uitbreiding van `tests/search-measurement.test.ts` plus een browsercontrole. Zonder toestemming geen verzoek, met toestemming precies 1 verzoek per klik.
3. **Vercel:** de 2 labels zetten in Production en daarna een **productie-uitrol**. Dat vraagt een uitdrukkelijk ja van de eigenaar.
4. **Controle na uitrol:**
   - live klikken op WhatsApp en bellen in het browserpaneel, met advertentietoestemming;
   - in de netwerkverzoeken precies 1 verzoek naar googleadservices per klik;
   - de formulierconversie blijft ongewijzigd;
   - de tagstatus van beide acties in Google Ads wordt actief.

**Grenzen**
- **Een klik is geen lead.** Een klik betekent alleen een intentie. Tel daarom echte WhatsApp-aanvragen apart bij in het CRM. Na 2–4 weken kan je kiezen om WhatsApp-klikken primair te maken, als blijkt dat ze vaak tot een aanvraag leiden.
- **Geen extra kosten.** Er komt geen nieuwe campagne bij en het budget verandert niet.
- **Bellen vanuit de advertentie zelf.** Die belknop wordt al apart geteld via de bestaande actie "Clicks to call".

**Nodig van de eigenaar:** akkoord op (a) de 2 nieuwe conversieacties als secundair en (b) de codewijziging met productie-uitrol.

### 10b. Uitgevoerd (24 nov 2026, na "Ja, voer uit")
- **Google Ads:** 2 nieuwe conversieacties.
  - "GevelZorg - klik WhatsApp" (7916489511, label `bPS3CKeW8L4dEJiY-5k_`) en "GevelZorg - klik bellen" (7916489514, label `4cYZCKqW8L4dEJiY-5k_`).
  - Instellingen: categorie Contactmoment, telling Eén, 90 dagen.
  - De wizard zette ze primair en maakte "Contactmoment" een standaarddoel. Daarna zijn beide meteen op **secundair** gezet.
  - Teruggelezen: alleen "bevestigde websiteaanvraag" en "Leadformulier - Verzenden" tellen in Conversies.
- **Code:** commit `75aebbc` op `claude/nieuw-ontwerp` (repo `GevelZorg - nieuw ontwerp`).
  - Wijziging: `whatsapp_click` herkennen en bij advertentietoestemming per kliktype één conversie sturen.
  - Controles: typecontrole OK, lint OK, 56/56 tests geslaagd. De consent-browsertest is uitgebreid met `whatsapp_click`.
- **Vercel:** `NEXT_PUBLIC_ADS_WHATSAPP_LABEL` en `NEXT_PUBLIC_ADS_CALL_LABEL` staan in Production. Productie-uitrol `dpl_GWTQjbtUnSg9Wvq6Vt9XELVUg9LH` is READY, met alias www.gevelzorg.be.
- **Live gecontroleerd** in het browserpaneel, met de navigatie geblokkeerd zodat er geen WhatsApp of oproep geopend werd:
  - **met advertentietoestemming:** WhatsApp-klik → 1 verzoek naar googleadservices met label bPS3…; belklik → 1 verzoek met label 4cYZ…; een tweede WhatsApp-klik → 1 extra verzoek. Per klik dus precies één verzoek; Google telt per advertentieklik maar één conversie.
  - **zonder toestemming:** geen Google-tag, geen dataLayer en 0 Google-verzoeken.
- De formulierconversie is ongewijzigd: `site.js` en de label van het formulier zijn niet aangeraakt.

## 11. Formulierfout gevonden en hersteld (25 nov 2026)
- **Gevonden bij het nakijken van de drukte op de site.** Vandaag om 10.57–10.59 UTC deed een bezoeker uit BE (Android) 4 verzendpogingen op /offerte: 2× 422 en daarna 2× 400. Er kwam geen enkele aanvraag binnen sinds de nieuwe site op 24 nov live ging. De laatste geslaagde aanvraag was de test van 23 nov.
- **Oorzaak:** `public/site.js` haalde de antispamtoken pas op bij het verzenden en postte ongeveer 1 s later. `verifyFormToken` weigert tokens jonger dan 2 s, dus elke echte aanvraag kreeg 400 "sessie verlopen".
- **Herstelling:** commit `59f1b34`. De token wordt nu opgehaald zodra iemand het formulier begint in te vullen, en bij het verzenden wordt zo nodig gewacht tot hij minstens 2,6 s oud is. Live gezet om ±12.00 (deployment `8JaTovGScZvpFx6LQTjLs4ZidjM7`). `site.js` heeft `max-age=0, must-revalidate`, dus browsers halen meteen de nieuwe versie.
- **Live gecontroleerd zonder echte verzending** (de verzending werd in de browser onderschept): de token was 2,74 s oud bij verzenden, dus de server zal hem aanvaarden.
- **Nog niet bewezen:** een echte aanvraag van begin tot eind (de BotID-controle en de opslag na de tokencontrole). Daarvoor is één echte testaanvraag nodig.
- **Drukte op 25 nov tot ±12.00:** ±18 echte bezoekers en 63 pagina's (zonder bots), vooral de homepagina; ongeveer de helft op gsm; 2 advertentieklikken (EUR 3,69). Vercel Web Analytics staat niet aan; de cijfers zijn geschat uit de CDN-logs.
- **Echte testaanvraag (25 nov, ±12.10, na "Ja, test het").** Via de gewone formulierstappen op /offerte: "Weet ik nog niet", rijwoning, "ik oriënteer me", naam "TEST Claude - niet opvolgen", 0470987076, 8800, info@gevelzorg.be.
  - Resultaat: `/api/aanvraag` **200**, met de melding "Uw aanvraag is veilig ontvangen. Referentie: de4e2eb08e753df29c153df47da87a71". Het formulier is van begin tot eind hersteld. De aanvraag mag uit de ontvangst verwijderd worden.
  - Aandachtspunt: de verzending duurde **13,5 s** (de knop toont zolang "Bezig met versturen…"). Dat is lang op een gsm. Mogelijke oorzaak: de opslag of de mail na ontvangst. Te onderzoeken als verbetering.

## 12. Bezoekers en aanvragen tot 26 nov 2026 (eigenaar: "nog steeds 0 aanvragen")
- **Google Ads 17–26 nov:** 36 klikken, EUR 62,53, 0 conversies (ook geen WhatsApp- of belklikken).
- **CDN-logs 15–26 nov:** ±242 "bezoekers" en ±3.500 pagina's, zonder herkenbare bots. Daarvan ±54 uit België. Dit is een grove schatting: een bezoeker is hier een unieke browser per land. Onze eigen tests (Claude, Playwright, de eigenaar) tellen mee, en 4 tijdsvensters van 3 uur waren afgekapt op 1.000 regels.
- **Opslag `gevelzorg-productieaanvragen`:** 7 dossiers.
  - 15 nov 3×, 16 nov 1× en 23 nov 1×: tests uit eerdere sessies.
  - 25 nov `de4e2eb0…`: test van Claude.
  - 25 nov `5a3f32b9…` (Android, BE): ingediend om 11.23 UTC, na 6 mislukte pogingen door de tokenfout.
- **Mailstatus van `5a3f32b9`:** owner-mail aanvaard door de mailserver om 11:23:52Z, ontvangstbevestiging aan de aanvrager aanvaard om 11:23:56Z.
  - Ziet de eigenaar die mail niet, kijk dan in de spammap of zoek op de referentie.
  - Het kan ook zijn dat de eigenaar zelf die aanvraag deed vanaf de gsm.
  - De inhoud (persoonsgegevens) is niet geopend.
- **Bevestiging eigenaar (26 nov):** aanvraag `5a3f32b9` (25 nov, Android) kwam van de eigenaar zelf. Dus **0 echte klantaanvragen** tot 26 nov, bij 36 advertentieklikken en EUR 62,53.

## 13. Klikprijs verhoogd en stopregel (26 nov 2026, eigenaar: "ja naar 3.50")
- **CPC-limiet:** EUR 2,50 → **EUR 3,50**, `write_status applied` en teruggelezen (`target_spend_cpc_bid_ceiling` 3.5). Budget EUR 300 LIFETIME en einddatum 16 dec blijven ongewijzigd. De campagne staat op "Leert".
- **Stand bij de wijziging:** 36 klikken, EUR 62,53, 0 echte aanvragen. Er was nog ±EUR 237 over voor 20 dagen.
- **Stopregel:** zijn er bij **100 klikken** of **EUR 200 totaal uitgegeven** nog altijd 0 echte klantaanvragen (formulier, WhatsApp of telefoon volgens de eigenaar), dan pauzeert Claude de campagne niet zelf. Claude stelt de pauze dan uitdrukkelijk voor, met een analyse van aanbod, prijsvragen en regio's.
- **Eigenaar:** vraag elke beller "Hoe heeft u ons gevonden?" en noteer het antwoord.

## 14. Formulier opnieuw stuk en hersteld (30 nov 2026)
- **Oorzaak:** op 28 nov zette een andere sessie de branch `diensten-strip` live. Die was gebouwd op een basis zonder herstelling `59f1b34`, waardoor de tokenfout terugkwam en elke echte aanvraag opnieuw 400 kreeg.
- **Hersteld:** commit `c5746c8` (dezelfde wijziging, bovenop de live `diensten-strip`) staat live sinds 30 nov (deployment `DuBeCCJtcPzETWDvrT53FandZoaP`). Branch `diensten-strip` op GitHub is fast-forward bijgewerkt, zodat latere publicaties de herstelling meenemen.
- **Echte testaanvraag** via "Bel mij gewoon terug": 200, referentie `fa929086e14c800c5108e4c9744cd674`. De verzending duurt nog steeds ±13 s.
- **Campagne:** door een andere sessie omgebouwd op 27 nov (16 advertentiegroepen, alle advertenties goedgekeurd, 20/20 bestemmingspagina's geven 200, budget EUR 730 LIFETIME tot 16 jan) en **gepauzeerd** op 28 nov om 23.51.
  - Resultaat tot de pauze: 56 klikken, EUR 91,49, 0 conversies.
  - Een deel van die klikken kwam op een kapot formulier terecht (24 nov avond tot 25 nov middag, en 28 nov).
- **Voorstel (wacht op het akkoord van de eigenaar; de auto-modus weigerde zonder dat ja):** budget EUR 540 LIFETIME (EUR 91 al uitgegeven, plus EUR 300 voor december en EUR 150 voor 1 tot 16 januari, binnen de EUR 300 per maand) en de campagne weer op ENABLED.
- **Voorstel:** een dagelijkse wachtpost die alleen leest en controleert of de formulierherstelling live staat, zonder testaanvragen. Ook die wacht op het akkoord van de eigenaar.
- **Uitgevoerd (30 nov, na "Ja, zet aan" en goedkeuring via Supermetrics):** campagne **ENABLED**, status ELIGIBLE, budget **EUR 540 LIFETIME** tot 16 jan 2027, teruggelezen. De advertentiegroep "Voegwerken en gevelherstel" blijft gepauzeerd zoals de andere sessie die liet; de 3 oude gepauzeerde advertenties zijn ongewijzigd.

## 15. Optimalisatie particulier + B2B-formulier hersteld + B2B-campagne klaar (30 nov 2026)
**Opdracht van de eigenaar:** particulier maximaal EUR 400 per maand "als de campagne echt werkt"; B2B mag een kleine campagne krijgen van EUR 150 per maand. Neem de tijd en zorg voor echte aanvragen.

- **Analyse 17–30 nov (particulier):**
  - Kalei (18 klikken) en voegwerk (21) leverden 70 % van de klikken.
  - 79 % van de klikken kwam van een gsm (CTR 6,2 %); op een computer is de CTR 1,7 %.
  - Verspillende zoektermen: luchtgommen meubels/trap, thermo kalei, isolatieplaten, betonrot herkennen.
- **Uitgevoerd** (goedkeuring via Supermetrics `apr_36aa…`, applied):
  - advertentiegroep "Voegwerken en gevelherstel" en haar 12 zoekwoorden opnieuw ENABLED;
  - uitsluitingen erbij: meubels, trap, thermo kalei, isolatieplaten, herkennen.
  - Budget blijft EUR 540 LIFETIME tot 16 jan (±EUR 300 per maand). Naar EUR 400 per maand pas na de eerste echte aanvragen.
- **B2B-formulier (gevelzorg-b2b.com) was ook stuk:** `pro.js` haalt de token op en post meteen, waardoor de server 400 gaf.
  - Serverherstelling: commit `752620e` op `diensten-strip`, live (deployment `3fxF6LuN9Qp3RtR4tvwkZLGEnJgj`). De server wacht nu het restant van de 2 s af in plaats van te weigeren. Typecontrole OK, 58/58 tests.
  - Echte B2B-testaanvraag: `/api/pro-aanvraag` 200, referentie `c94d9863671d85c202050c38ea514fb2`. Ook die verzending duurt ±14 s.
  - De B2B-site meldt de formulierconversie (label d_B9…), plus bellen en WhatsApp, aan Google Ads.
- **B2B-campagne (ontwerp, nog niet aangemaakt):** "GevelZorg Pro | Zoeken | B2B".
  - **Budget en bieden:** dagbudget EUR 4,90 (maximaal ±EUR 149 per maand), klikken maximaliseren met CPC-limiet EUR 4.
  - **Bereik:** alleen Zoeken; Oost-Vlaanderen, West-Vlaanderen, Antwerpen en Brussel (aanwezigheid); maandag tot vrijdag 7–19 u.
  - **4 advertentiegroepen** op gevelzorg-b2b.com:
    - VME/syndicus → /gevelrenovatie/vme-syndicus/
    - Bedrijfsgebouwen → /gevelrenovatie/bedrijfsgebouw/
    - Aannemers/onderaanneming → /gevelrenovatie/onderaanneming/
    - Betonrot balkons → /gevelrenovatie/betonrot-balkons/
  - Teksten nagekeken op limieten en op beloftes die op de site staan.
  - **Wacht op:** de verklaring van de eigenaar over EU-politieke advertenties (verplicht door Google) en het akkoord om live te gaan.

### 15b. Correctie: er liepen al nieuwe campagnes (30 nov)
- Op 28 nov maakte een andere sessie twee **nieuwe** campagnes en zette ze aan:
  - "GevelZorg.be | Zoeken | Particulier" (24570801347): EUR 10 per dag, 31 advertentiegroepen, CPC-limiet EUR 3,50;
  - "GevelZorg Pro | Zoeken | B2B" (24577040071): EUR 5 per dag, CPC-limiet EUR 4.
  - De oude campagne 24466270293 werd toen gepauzeerd, omdat de nieuwe ze vervangt.
- **Fout van Claude:** de oude campagne werd op 30 nov opnieuw aangezet (budget EUR 540) zonder eerst de lijst van alle campagnes te bekijken. Daardoor lopen er twee particuliere campagnes tegelijk: ze concurreren op dezelfde zoekwoorden en samen gaat het over de EUR 400 per maand. Ook de voegwerk-optimalisatie kwam op de oude campagne terecht.
- **Gevolg:** de B2B-campagne die Claude wilde aanmaken bestaat al (het platform weigerde de dubbele naam). Er is niets dubbel aangemaakt.
- **Nodig:** de oude campagne 24466270293 opnieuw pauzeren (wacht op het akkoord van de eigenaar). Daarna de optimalisaties op de **nieuwe** campagnes toepassen: een voegwerkgroep (ontbreekt in de nieuwe particuliere campagne) en de uitsluitingen; het B2B-dagbudget op EUR 4,90 (± EUR 149 per maand).
- Alle sitelinks van de nieuwe particuliere campagne geven 200.
- **Uitgevoerd (30 nov, met goedkeuring van de eigenaar):**
  - oude campagne 24466270293 → **PAUSED**;
  - particulier 24570801347: nieuwe groep "Voegwerken en hervoegen" (12 zoekwoorden, 1 RSA naar /diensten/uitslijpen-hervoegen, IN_REVIEW) en 5 uitsluitingen;
  - B2B 24577040071: dagbudget EUR 5 → **EUR 4,90**.
  - Actief zijn nu alleen nog Particulier (EUR 10 per dag, ±EUR 304 per maand) en B2B (EUR 4,90 per dag, ±EUR 149 per maand).
- **Gecontroleerd:**
  - alle B2B-sitelinks geven 200;
  - de beloftes "VCA-gecertificeerd" en "verzekerd in burgerlijke aansprakelijkheid" staan op de B2B-site. De eigenaar moet bevestigen dat ze kloppen.

## 16. Formulier sneller (30 nov 2026, eigenaar: "Ja, maak het sneller" en "Ja, zet live")
- **Oorzaak:** na het opslaan wachtte de server op 2 SMTP-mails via JouwWeb (±3 s en ±4,5 s) voordat de bezoeker "Bedankt" zag. In totaal duurde dat 13 tot 14 s.
- **Herstelling:** commit `5c2c9ac` op `diensten-strip`, live (deployment `3RBs9NpSMkVF5FoxfmrPS9WhbA8U`). De aanvraag wordt eerst duurzaam opgeslagen; de mails en `mailstatus.json` volgen via Next `after()`. Typecontrole, lint en 58/58 tests OK. Geldt voor gevelzorg.be en gevelzorg-b2b.com.
- **Gemeten met een echte testaanvraag** (`b9381a3e47b44e181c038475e4754c37`): `/api/aanvraag` **3,97 s** (was 13,4 s).
- **Mailstatus:** owner aanvaard om 17:50:40Z, ontvangstbevestiging om 17:50:44Z; de mails werden dus wel degelijk op de achtergrond verstuurd.
- **Bevestiging eigenaar (30 nov):** de beloftes "VCA-gecertificeerd" en "verzekerd in burgerlijke aansprakelijkheid" (B2B-site en B2B-advertenties) kloppen. Ze blijven staan.

## 17. Stand 3 dec 2026 (eigenaar: "aanvragen nog steeds 0")
- **Sinds de formulierherstelling (30 nov, avond) tot 3 dec:**
  - Particulier: 17 klikken voor EUR 23,02.
  - B2B: 5 klikken voor EUR 14,27.
  - 0 conversies, ook geen WhatsApp- of belklikken.
- **Formulierverzendingen sinds 30 nov 18.00 UTC:** 1 met code 200, op 30 nov om 19:19Z, vanaf een Windows-desktop in BE, binnen 24 s na het landen op de homepagina. Waarschijnlijk een test; nog na te vragen bij de eigenaar. Op de B2B-site: geen verzendingen.
- **Landingspagina's:** alle 10 gecontroleerde pagina's hebben het formulier, een offerteknop, WhatsApp en bellen. De herstelling van `site.js` staat nog live.
- **Oorzaak van het gebrek aan aanvragen:** een groot deel van de klikken komt van doe-het-zelvers en productzoekers, onder meer "beste muurverf voor buiten", "kaleiverf buitenmuur", "tintelijn kalei", "geisoleerde buitenpanelen", "gevelpanelen met isolatie", "natuursteen strips wandbekleding", "terras klinkers reinigen" en "luchtgommen" (37 vertoningen).
- **Uitgevoerd** (particulier, applied): 12 uitsluitingen erbij: muurverf, kaleiverf, tintelijn, buitenpanelen, gevelpanelen, isolatiepanelen, wandbekleding, natuursteen strips, klinkers, kast, auto, hout. "verf" en "beste" zijn er na controle weer uitgehaald, omdat ze eigen zoekwoorden blokkeren (zoals "verf verwijderen gevel").
- Er bestaat ook een gedeelde uitsluitingslijst "GevelZorg uitsluitingen 30 nov" (34 woorden, 2 campagnes), aangemaakt door een andere sessie.
- **Aanvraag 30 nov 19:19Z (`b36cc7c9…`):** de naam is "TEST eigenaar" (info@gevelzorg.be, postcode 2000). Dit was een test, waarschijnlijk van een andere sessie op deze pc; de eigenaar deed zelf maar 1 test. Dus **0 echte aanvragen** tot 3 dec. Alle 11 dossiers in de opslag zijn tests.
