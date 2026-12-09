# Eindrapport 24-uursacceptatie De Lille Ventures

**Geslaagd op 17 november 2026.** De afgeschermde Vercel-preview verwerkte gedurende 24 uur en 34,870 seconden zelfstandig synthetische onderzoeksopdrachten in een eigen PostgreSQL-database. Alle tien vooraf ingestelde acceptatiecriteria zijn gehaald. Het bevroren eindoordeel staat in PostgreSQL. De bijgevoegde meting bevat alle profielen, bronresponsen, overdrachten, incidenttijden, rapportregels en de tien afzonderlijke toetsuitslagen. [Volledige meting](acceptatie-007-meting.json) · [Afgeschermd serverrapport](https://de-lille-ventures-acceptatie-007-qjbjyayhw-het-gevelzorg-team.vercel.app/api/report)

## Uitvoering

| Meting | Uitkomst |
| --- | --- |
| Eerste meting, Belgische tijd | 16 november 2026, 17.08.29,198 |
| Laatste meting, Belgische tijd | 17 november 2026, 17.09.04,068 |
| Gemeten minuten | 1.442, vereist minimaal 1.400 |
| Grootste tijd tussen twee metingen | 62,607 seconden, toegestaan maximaal 150 |
| Wachtrij bij afloop | 111 afgerond, 0 open |
| Onderzoek | 17 geslaagde bronscans, 30 opgeslagen synthetische bronobservaties, 94 interne analyses |
| Samenwerking | 61 vanuit een andere afdeling ontvangen dossiers |
| Herstel | 1 gecontroleerd incident opgelost, 1 verlopen taakuitvoering overgenomen, 0 open incidenten |
| Directierapporten | 2 volledig opgeslagen, met tien afdelingen per rapport |

Vercel startte en hervatte de werker in Frankfurt. De wachttijden liepen op de server. Het starten van de werker, de klokplanning en de opslag van het oordeel vereisten na de eenmalige start geen desktopproces, browser of open chat. De fysieke aan-uitstand van de pc is niet gemeten.

Het testproject was `de-lille-ventures-acceptatie-007`, het afzonderlijke Neon-project `restless-cloud-42134964`, en de uitvoering `wrun_41M7JHVVSM50S57WE55FCTAWQE`. De proef controleerde beide projectidentiteiten, de testdatabasehost en de lege uitgangssituatie vóór installatie. Alleen de beveiligde preview beschikte over de testdatabase en de startsleutel. Vercel Authentication schermt het rapport af. Het testproject kreeg volgens de afzonderlijke eigenaarstoestemming één statische openingspagina op zijn eerste publicatie. [Serveruitvoering](https://vercel.com/het-gevelzorg-team/de-lille-ventures-acceptatie-007/EB6B5YzEwEPz8h7UQfVVdy9Prgdc) · [Overdracht](BEDRIJFSVOERING-007.md)

## Afdelingen en profielen

| Afdeling | Afgeronde analyses | Ontvangen overdrachten |
| --- | ---: | ---: |
| Prijsvergelijking en Affiliate | 7 | 6 |
| Zakelijke Bemiddeling | 15 | 5 |
| Digitale Producten | 10 | 10 |
| Dropshipping | 2 | 0 |
| Online Opdrachten | 10 | 10 |
| B2B Verkoopdiensten | 15 | 15 |
| Bedrijfsadministratie | 10 | 10 |
| Softwareontwikkeling | 10 | 0 |
| Handelsvoorraden en Overstock | 5 | 5 |
| Internationale Handel | 10 | 0 |
| **Totaal** | **94** | **61** |

De proef controleerde voor alle 72 Ventures-profielen de rol, de leidinggevende en de aanwezigheid van werkinstructies. Elke manager had zes specialistprofielen. De gebeurtenisregistratie bevatte 376 handelingen van 22 verschillende profielen. Beide divisiedirecteurs, alle tien managers en tien specialisten registreerden werk. Voor de overige vijftig specialisten is in deze proef alleen de profielcontrole aangetoond. De JSON-bijlage vermeldt per profiel de vastgelegde handelingen.

## Bronstoring en herstart

De testbron gaf driemaal bewust HTTP 503 terug. De werker hield andere opdrachten beschikbaar en registreerde de storing op 16 november om 17.15.03,486. Na het gesimuleerde bronherstel zette het testharnas de getroffen taak opnieuw in de wachtrij. De werker verwerkte de taak en sloot het incident om 17.16.03,475, circa zestig seconden na registratie. Een afzonderlijke taak met een verlopen lease werd door een nieuwe uitvoering overgenomen. De normale eigenaarsfunctie voor opnieuw proberen, de leasecontrole en de begrensde herhalingen staan beschreven in de overdracht.

## Directierapporten

| Rapport, Belgische tijd | In PostgreSQL opgeslagen | Gerapporteerde analyses in het 24-uursvenster |
| --- | --- | ---: |
| 16 november, 20.00 uur | 20.00.03,373 | 38 |
| 17 november, 08.00 uur | 08.00.03,444 | 76 |

De twee rapporten kijken elk 24 uur terug. Hun tijdvensters overlappen. Het etmaaltotaal van 94 analyses komt rechtstreeks uit de afgeronde opdrachten.

## Kosten en commerciële status

De financiële proef gebruikte een gesimuleerde maandlimiet van 100 eurocent voor Ventures en 50 eurocent voor Dropshipping. Nadat 50 eurocent was gereserveerd, werd een extra aanvraag van één eurocent geweigerd. De definitieve testboeking bedroeg 30 eurocent. Er waren nul geregistreerde betaalde providerregels en nul toegerekende betalingen. De 24-uursproef gebruikte een ingebouwde testbron. Aanvragen, gunningen en dossiers uit deze proef hebben geen commerciële waarde.

Vercel toonde na afloop **USD 0,23** aan dit afzonderlijke testproject toegerekend infrastructuurverbruik, inclusief de builds, vóór verrekening met teamtegoed. Daarvan was USD 0,14 toegerekend aan workflowgebeurtenissen en USD 0,04 aan de build. De meting is een gebruiksstand van 17 november en kan nog worden bijgewerkt bij facturatie. Het inbegrepen tegoed van het gehele team was USD 19,79 vóór de proef en USD 19,39 bij de eindcontrole. In die teamstand zit ook verbruik van andere projecten. De testdatabase gebruikte het gratis Neon-plan. De proef deed geen betaalde modeloproepen.

## Overdracht en reikwijdte

De TypeScript-controle, de geoptimaliseerde build, 26 lokale tests en beide Chrome-scenario’s slaagden. De private GitHub-controle draaide ook de hervatting van opgeslagen werk in een afzonderlijk proces. De eerdere lokale TED-proef leverde 33 echte bronobservaties op. Die zijn buiten de cijfers van deze gesimuleerde serverproef gehouden. [GitHub-controle van de geteste programmaversie](https://github.com/hetgevelzorgteam/agency-de-lille/actions/runs/43904472463)

De hoofdontwikkelaar kan nu de migratie, centrale navigatie en definitieve serverplanning beoordelen. De financiële verantwoordelijke moet de officiële live boekhoud- en handelskanalen aansluiten voordat operationele winst, ontvangen betalingen of verkoopresultaten kunnen worden gerapporteerd. De acceptatie dekt één etmaal op staging. Permanente productieactivering en externe commerciële handelingen vereisen de afgesproken afzonderlijke vrijgave. [Private PR #4](https://github.com/hetgevelzorgteam/agency-de-lille/pull/4)
