# Google Ads-invoerblad GevelZorg — Oost-Vlaanderen

> **Vervangen, 23 november 2026 ±19.30.** Bij het koppelen via Supermetrics bleek in account 454-222-2174 al een actieve, completere campagne te lopen: `GevelZorg | Oost-Vlaanderen | Zoeken | CONCEPT` (id 24466270293).
> - Ze heeft 3 advertentiegroepen, de juiste dienstpagina's en goedgekeurde advertenties.
> - Het totaalbudget is EUR 300 voor 17 november tot 16 december.
>
> Dit invoerblad is daarom **niet** ingevoerd: een tweede campagne zou het plafond van EUR 300 overschrijden. Zie `migration/RESULTAAT_CLAUDE.md` §11.

Stand: 23 november 2026. Bron: concept van het marketingteam ("GevelZorg — één Google Ads-zoekcampagne als invoerconcept"), gecontroleerd door Claude.

- **Budget:** goedgekeurd door de eigenaar, maximaal EUR 300 per maand.
- **Landingspagina's:** op 23 november live gecontroleerd. Elke pagina gaf HTTP 200 en heeft een offerteknop.
- **Tekenlimieten:** nagerekend. Koppen hoogstens 27 tekens (limiet 30), beschrijvingen hoogstens 50 (limiet 90), geen dubbele koppen.

**Status: nog niet ingevoerd en niet live.** Er is nog geen schrijfkoppeling met Google Ads.

## 1. Campagne-instellingen

| Instelling | Waarde |
|---|---|
| Campagnenaam | `GevelZorg · Oost-Vlaanderen · Zoeken · NL` |
| Doel | Leads (of "Campagne maken zonder doel" als er nog geen betrouwbare conversie bestaat) |
| Type | Zoeken |
| Netwerken | Google Zoeken **aan**; Zoekpartners **uit**; Displaynetwerk **uit** |
| Locatie | Oost-Vlaanderen (provincie, België) |
| Locatieoptie | **Aanwezigheid**: mensen in of regelmatig in Oost-Vlaanderen (niet "interesse") |
| Taal | Nederlands |
| AI Max / uitbreiding definitieve URL | **Uit**, zodat advertenties alleen naar de gekozen pagina's gaan |
| Dagbudget | **EUR 9,50** voor de hele campagne. Google rekent per maand hoogstens 30,4 × het dagbudget = EUR 288,80 |
| Bieden | Klikken maximaliseren. Zet de maximale CPC-limiet aan; mijn voorstel is EUR 2,50, de eigenaar beslist |
| B2B | Niet in deze start; een B2B-campagne valt later binnen dezelfde EUR 300 |

**Campagnebrede uitsluitingszoekwoorden** (brede zoektype): `vacature`, `vacatures`, `job`, `jobs`, `opleiding`, `cursus`, `doe het zelf`, `diy`, `tweedehands`. Sluit "gratis" niet uit: daarmee verlies je ook zoekopdrachten als "gratis offerte".

## 2. Advertentiegroep 1 — Gevelrenovatie en voegwerk

- **Definitieve URL:** `https://www.gevelzorg.be/gevelrenovatie` (pagina "Gevelrenovatie, restauratie en herstel"). Voor voegwerk staat er een aparte pagina op `/diensten/uitslijpen-hervoegen`; die kan later een eigen advertentiegroep krijgen.
- **Weergavepad:** `gevelrenovatie` / `oost-vlaanderen`
- **Zoekwoorden:** `[gevelrenovatie]` (exact), `"gevel renoveren"`, `"gevel laten renoveren"`, `"gevel hervoegen"`, `"voegen uitslijpen"` (woordgroep)
- **Uitsluitingen in de groep:** `zelf doen`
- **Koppen (15):** Gevelrenovatie · Gevel laten renoveren · Gevel herstellen · Voegwerk herstellen · Gevel en voegen · Renovatie van uw gevel · Herstel voor uw gevel · Gevelwerken in uw buurt · Renovatie en herstel · Uw gevel laten herstellen · Bekijk gevelrenovatie · Vraag een gevelofferte · Bespreek uw gevelplan · Herstel van geveldetails · Een aanpak voor uw gevel
- **Beschrijvingen (4):**
  1. Bespreek uw gevelrenovatie met GevelZorg.
  2. Gevelrenovatie met aandacht voor uw gebouw.
  3. Ontdek opties voor voegwerk en betonherstel.
  4. Bespreek uw plannen met GevelZorg.

## 3. Advertentiegroep 2 — Gevelreiniging

- **Definitieve URL:** `https://www.gevelzorg.be/diensten/gevelreiniging-impregnatie` (pagina "Professionele gevelreiniging")
- **Weergavepad:** `gevelreiniging` / `oost-vlaanderen`
- **Zoekwoorden:** `[gevelreiniging]` (exact), `"gevel reinigen"`, `"gevel laten reinigen"`, `"gevelreiniging oost vlaanderen"` (woordgroep)
- **Uitsluitingen in de groep:** `dakreiniging`, `opritreiniging`, `terrasreiniging`
- **Koppen (15):** Gevelreiniging · Gevel laten reinigen · Uw gevel laten reinigen · Professionele reiniging · Reiniging voor uw gevel · Gevel zorgvuldig reinigen · Bekijk gevelreiniging · Bespreek uw gevelvraag · Een frisse gevel · Reiniging van gevels · Wat heeft uw gevel nodig? · Gevelzorg voor uw gebouw · Ontdek de mogelijkheden · Vraag een gevelofferte · Aandacht voor steen en voeg
- **Beschrijvingen (4):**
  1. Bespreek gevelreiniging voor uw gebouw.
  2. GevelZorg bekijkt wat uw gevel nodig heeft.
  3. Ontdek een aanpak met aandacht voor steen en voeg.
  4. Vertel ons wat u aan uw gevel wilt aanpakken.

## 4. Extensies (campagneniveau)

Alle extensies zijn feitelijk en verwijzen naar bestaande pagina's, zonder prijzen, garanties of keurmerken.

- **Sitelinks:**
  - Offerte aanvragen → `https://www.gevelzorg.be/offerte`
  - Oost-Vlaanderen → `https://www.gevelzorg.be/regios/oost-vlaanderen`
  - Onze werkwijze → `https://www.gevelzorg.be/werkwijze`
  - Projecten bekijken → `https://www.gevelzorg.be/projecten`
- **Highlights:** Reiniging en renovatie · Voegwerk en betonherstel · Offerte op aanvraag
- **Gestructureerd fragment** (kop "Service catalog" / "Diensten"): Gevelreiniging, Gevelrenovatie, Hervoegen, Betonherstel, Gevelcoatings
- **Oproepextensie:** +32 470 98 70 76. Controleer eerst of dit nummer tijdens de advertentie-uren bereikbaar is.

## 5. Meting (vóór het live zetten)

1. Kijk in Google Ads bij *Doelen → Conversies* welke conversieacties al bestaan.
2. Maak, of controleer, één primaire conversie: **een verzonden offerteformulier** op `/offerte`. Alleen een geslaagde verzending telt, één per aanvraag.
3. Voeg eventueel oproepen vanuit advertenties toe, met een minimale gespreksduur, bijvoorbeeld 60 seconden.
4. Doe één testaanvraag en controleer dat ze precies één keer meetelt.

## 6. Kostenbewaking (harde grens EUR 300 per maand)

- Er loopt geen andere Google Ads-campagne tegelijk; de bestaande, onderbroken campagne blijft gepauzeerd.
- Controleer de kosten van de lopende maand wekelijks. Vanaf EUR 280: pauzeer de campagne en beslis opnieuw.
- Pas het dagbudget niet aan zonder nieuw eigenaarsbesluit.

## 7. Invoervolgorde in Google Ads

1. *Nieuwe campagne* → doel → **Zoeken**, en vul de instellingen uit §1 in.
2. Advertentiegroep 1 en 2: zoekwoorden, daarna een responsieve zoekadvertentie met koppen, beschrijvingen, definitieve URL en weergavepad.
3. Voeg de uitsluitingen (§1 en per groep) en de extensies (§4) toe.
4. Bekijk de samenvatting: Oost-Vlaanderen, Nederlands, alleen Zoeken, EUR 9,50 per dag.
5. **Publiceren en direct pauzeren** (of een startdatum kiezen). Zet de campagne pas aan na de eindcontrole van de eigenaar en de meting uit §5.
