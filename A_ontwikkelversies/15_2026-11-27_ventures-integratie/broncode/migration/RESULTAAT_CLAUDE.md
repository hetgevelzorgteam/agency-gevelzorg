# Resultaat Claude-overbouw — 23 november 2026

Tak `codex/claude-agency-rebuild-009`. Alles hieronder is lokaal uitgevoerd en gecontroleerd. Er is niets naar productie uitgerold, geen productiedatabase benaderd, geen mail of bericht verstuurd, geen DNS gewijzigd en niets aangekocht. Er zijn geen Anthropic API-kosten gemaakt.

## Kort

- **Online storing (hoogste prioriteit):** een databasequotumfout geeft nu een begrijpelijk storingsscherm in plaats van HTTP 500. De app stopt tien minuten met databaseverzoeken (stroomonderbreker) in plaats van de database steeds opnieuw wakker te maken. Het verbruik dat de storing waarschijnlijk veroorzaakte, is sterk verlaagd.
- **Lokale herstel-database:** de gedateerde historie van 16 november is via een gevalideerde, herhaalbare import in een eigen lege lokale database ingelezen. Planning, verzending en verbindingen staan daarbij uit.
- **Nieuwe startpagina:** een echt werkoverzicht met organigram (alle 23 profielen). Het toont wie wat doet, wat loopt, wie waarop wacht, wat is opgeleverd, uw beslissingen, kosten, CRM, postvak en kanalen. Daarbij staan het laatste opslagmoment en de volgende geplande uitvoering.
- **Controles:** typecontrole geslaagd, 48 van 48 tests geslaagd (één bestand tegelijk), productiebuild geslaagd en de bestaande Playwright-stroom geslaagd. Browsercontrole op desktop en telefoon gedaan, plus een storingssimulatie tegen de productiebuild.
- **Lokale werkdag (vervolg, zie §7):** de AI-medewerkers kunnen vandaag lokaal echt werken. Eén knop op de startpagina zet de bestaande dagplanning aan, alleen voor intern werk en binnen USD 2 per dag. Er is nog één handeling van de eigenaar nodig: de OpenAI-sleutel lokaal invullen.

## 1. Online storing: oorzaak, herstel en duurzame route

### Wat er gebeurde
Productie gaf op 23 november SQLSTATE 53000 ("exceeded the quota") bij aanmelden en in `/api/cron/commercial`. De gratis Neon-limiet geldt voor rekentijd en voor dataoverdracht. De foutmelding zegt niet welke van de twee bereikt is. In de Neon-console (Usage) kan de eigenaar dat zien; ik had daar geen toegang toe.

### Gevonden verbruiksoorzaken (uit de broncode, gemeten op de herstelkopie)
| Oorzaak | Vroeger | Nu |
|---|---|---|
| Startpagina ververst de volledige snapshot | elke **5 s**, ook in een verborgen tabblad | elke **30 s** en alleen als het tabblad zichtbaar is; bij een storing wacht hij 10 min |
| Grootte van één snapshot | ≈ 290 KB plus ≈ 268 KB resultaatteksten ≈ **0,56 MB** | ≈ **0,29 MB** (resultaattekst wordt pas geladen als u een resultaat opent) |
| Extra pollers (gesprek 4 s, opdrachten 7 s, CRM 7 s, directiekamer 10 s, postvak 15 s) | liepen naast de snapshot | 10–60 s en alleen bij een zichtbaar tabblad |
| Schemamigratie bij elke koude serverstart | enkele honderden DDL-opdrachten onder slot | één leesquery (vingerafdruk), alleen bij een gewijzigd schema de migratie |
| Vercel-cron | elke 30 min, bovenop de 30-minutentik van de workflow | elke **60 min** als waakhond; de begrensde 30-minutenplanning loopt via de duurzame workflow |

Rekenvoorbeeld: één open dashboardtabblad deed vroeger ≈ 12 snapshots per minuut × 0,56 MB ≈ **400 MB per uur**. Zo'n tabblad hield de database bovendien permanent wakker. Nu is dat ≈ 35 MB per uur zolang het tabblad zichtbaar is, en 0 als het verborgen is. Dat de storing door het open tabblad kwam, is waarschijnlijk maar niet bewezen.

### Foutafhandeling (gecontroleerd)
- `src/lib/db-health.ts` herkent een quotumfout (53000) en een onbereikbare database. De stroomonderbreker blokkeert daarna 10 min nieuwe verbindingen (1 min bij een korte verbindingsfout). Die pauze geldt **per serverproces**. Andere serverinstanties stellen hun eigen pauze in zodra zij dezelfde fout zien; het is geen garantie dat de hele agency stilstaat. Het storingsscherm zegt dat ook zo.
- Start-, aanmeld-, installatie- en kantoorpagina tonen een storingsscherm (`src/components/outage-screen.tsx`). De API geeft 503 met `Retry-After`; de cron geeft 503 zonder opnieuw te proberen.
- **Simulatie tegen de productiebuild** met een nep-Postgres die precies de Neon-quotumfout teruggeeft:
  - `/`, `/login`, `/setup` en `/office` gaven 200 met het storingsscherm;
  - `/api/agency/snapshot` en `/api/cron/commercial` gaven 503;
  - over alle verzoeken samen is **1 databaseverbinding** gemaakt.

### Duurzame route binnen het bestaande budget (zonder betaalde upgrade)
1. Laat de huidige online agency staan; niets is gewist of overschreven.
2. Wacht tot Neon de gratis maandlimiet herstelt; de datum staat in de Neon-console. Bestel geen upgrade.
3. Zodra de database weer leesbaar is, maakt u eerst met de bestaande `pnpm backup` een versleutelde export van de **recentste productiegegevens**. Vergelijk die met de herstelkopie van 16 november. De productie blijft de bron.
4. Laat deze tak beoordelen en controleer hem eerst op een preview met een afzonderlijke testdatabase; neem daar geen productieverbinding over. Zet hem pas na uw expliciete goedkeuring op productie. Het lagere verbruik kan helpen binnen de gratis laag te blijven, maar duurzame 24/7-werking is nog niet bewezen: controleer eerst het werkelijke Neon-verbruik, de compute-instellingen, de resetdatum en de resterende marge. De bronmetingen vervangen geen providergebruikscontrole.
5. Wilt u extra marge tot de reset? Zet de dagwerking online uit. Dat is een eigenaarsbeslissing; ik heb het niet gedaan.
6. Terugvalroute: de lokale app met de herstelkopie, om alleen te bekijken. Dat is geen 24/7-hosting.

## 2. Lokale herstel-database
- Database: `.agency-data/claude-lokaal/postgres` (PGlite, genegeerd door Git); de configuratie staat in `.env.local` (genegeerd door Git, met nieuw gegenereerde lokale geheimen).
- Import: `tsx --env-file=.env.local scripts/import-history.ts --apply-to-empty`, met de logica in `src/lib/recovery-import.ts`. De import doet het volgende:
  - SHA-256 controleren tegen `DATA_MANIFEST.json` (4dbc6695…034e) en het aantal rijen per tabel vergelijken;
  - authenticatie-, sessie- en uitvoeringstabellen weigeren;
  - weigeren als `DATABASE_URL` is ingesteld;
  - weigeren in een niet-lege database; een tweede import is daarmee aantoonbaar geweigerd;
  - oorspronkelijke ID's en tijdstippen behouden; nieuwe standaardwaarden uit het schema blijven aangevuld.
- Ingelezen: 1 onderneming, 2 afdelingen, 23 medewerkers, 33 opdrachten, 288 activiteiten, 41 resultaten, 61 reserveringen, 59 kostenregels, 8 prospects, 39 bronnen, 29 lessen, 23 werkprotocollen, 4 overdrachten, 2 dagrapporten en 2 open meldingen.
- Uitgeschakeld bij het inlezen: dagelijkse kantoorwerking, dagelijkse commerciële controle, communicatie en verwerking (gepauzeerd). De herstelstatus staat bovenaan de startpagina.
- Extra beveiliging: in een herstelkopie weigert de app dagwerking, B2B 24/7, mailboxkoppeling, testmail en goedkeuring van verzending (409 "lokale herstelkopie"). Handmatige opdrachten blijven mogelijk.
- **Belangrijk:** dit is een momentopname van 16 november 2026, 15.48 UTC. Het is **niet** de actuele productie. Gegevens na 16 november zitten alleen in de (geblokkeerde) online database.

### Lokale aanmelding
Volgens `migration/LOKALE_AANMELDING.md` is na mijn import (om 02.06) uw bestaande eigenaarsaccount met pincode in deze lokale database hersteld. Dat deed niet Claude, maar de begeleidende Codex-sessie. De lokale app op http://localhost:3100 toont daarom het aanmeldscherm met pincode. Ik heb uw aanmeldgegevens niet gebruikt of ingezien. Uw eigen aanmelding op die database heb ik dus niet zelf gecontroleerd; dat doet u door uw pincode in te voeren.

De begeleidende Codex-sessie heeft daarna de bestaande lokale aanmelding afzonderlijk gecontroleerd, zonder aanmeldgegevens aan Claude door te geven. De eigenaren-API, volledige resultaattekst, rapportdownload en volledige operationele export slaagden. Een afzonderlijke browsercontrole met de echte lokale eigenaar slaagde op 1440×1000 en 390×844, zonder horizontale overloop of browserfouten. Bewijs: `CONTROLE_EIGENAAR_2026-11-23.json`. Dit blijft de gedateerde herstelkopie; geen actuele productie-export of echte providerverbinding wordt hiermee bewezen.

## 3. Zichtbaarder kantoor
- `src/components/owner-overview.tsx` en `owner-overview.css`:
  - vier statuskaarten: nu aan het werk (alleen echte uitvoeringslease), wacht/geblokkeerd, opgeleverd en uw beslissingen;
  - laatste opslag, laatste servercontrole en volgende geplande uitvoering;
  - wat loopt, wie wacht waarop (met redenen) en recent opgeleverd;
  - wat er van u nodig is, kosten en budget (USD 2 per dag, het vastgestelde tegoed van USD 98 met datum, extra hosting maximaal EUR 5), CRM en postvak/kanalen.
- De kanaalstatus volgt de werkelijke configuratie en controles, met dezelfde regel als het Postvak:
  - WhatsApp: alle vier de servervariabelen aanwezig = "Ingesteld · nog te testen"; pas een echt ontvangen bericht = "Bericht ontvangen"; anders "Koppeling nodig";
  - OpenAI, Google Ads en Meta Ads: "Gecontroleerd" alleen na een geslaagde verbindingscontrole; "Ingesteld · nog te testen"; "Controle mislukt"; of "Koppeling nodig";
  - mailboxen: "Gepland · niet verbonden" zolang er geen verbonden mailbox is.
- Organigram: Alexander De Lille → Alexander De Wit → Charlotte De Vos (Marketing Particulieren, 07.30–19.30, alleen leads) en Mathieu De Bruyne (B2B Sales & Syndici, 24/7 begrensd) → 19 specialisten.
  - Elke tegel toont de status in tekst én kleur: "Werkt nu", "Ingepland · wacht op uitvoering", "Gepauzeerd", "Koppeling nodig" of "Geen open werk". Ingepland of slapend telt nooit als actief.
  - Daarnaast de laatste opdracht, het aantal afgeronde opdrachten en resultaten, en een link naar de werkruimte.
- Statuslabels met hoger contrast, grotere tekst en een telefoonweergave zonder horizontaal schuiven (gemeten op 375 px).
- Alle bestaande schermen blijven bereikbaar: opdrachten, resultatenarchief, gesprekken, CRM, postvak, bedrijfsdocumenten met revisies, dagrapporten, financiën, goedkeuringen, integraties en instellingen.

## 4. Controles (werkelijke uitkomsten van 23 november)
| Controle | Uitkomst |
|---|---|
| Typecontrole (`tsc6 --noEmit`) | geslaagd |
| Tests, één bestand tegelijk | **48 geslaagd, 0 mislukt** (42 bestaand + 6 nieuw in `tests/claude-rebuild.test.ts`) |
| Productiebuild `next build` | geslaagd |
| Playwright `tests/e2e/office.spec.ts` (eigen lege database, testaccount) | 1 geslaagd (1,2 min) |
| Storingssimulatie (zie §1) | geslaagd |

Browsercontrole in een **aparte verificatiedatabase** (`.agency-data/claude-verificatie`): een kopie van de historie met een testaccount, los van uw herstel-database.
- Aanmelden → werkoverzicht → opdracht aangemaakt en opgeslagen → status "Koppeling nodig" (geen OpenAI-sleutel; geen verzonnen resultaat) → herladen.
- Stoppen is definitief: pauzeren daarna gaf 409.
- Alles pauzeren werkt.
- Volledige export: 34 opdrachten en 41 resultaten, geen accounttabel, geen geheimen.
- Resultaat openen laadt de tekst pas op aanvraag.
- CRM-status wijzigen werkt.
- Documentrevisies: versie 1 → 2 → herstel als versie 3.
- CRM, postvak en directiekamer zijn op desktop en telefoon geladen.

Bewijs (lokaal, genegeerd door Git): `.agency-data/claude-controle/` met de testlogboeken (`tests-final.log`), `build.log`, `e2e.log` en `screenshots/`.

### Aanvullende ronde (23 november, na de eindreview)
- `vercel.json`: automatische Git-uitrol staat uit voor `codex/claude-agency-rebuild-009`. Een latere privé-review start dus geen preview met productiegegevens.
- Uitgevoerd met de bestaande Node 24.22.3 en Git uit `migration/LOKALE_HULPMIDDELEN.json`; niets extra geïnstalleerd.
- De storingsmelding belooft geen globale stop meer. De kanaalstatus is afhankelijk van configuratie en controles (zie §3). Bovenaan de README staat nu een korte actuele status.
- Opnieuw gecontroleerd:
  - typecontrole geslaagd;
  - 48 van 48 tests geslaagd;
  - productiebuild geslaagd;
  - Playwright 1 geslaagd (34,7 s);
  - storingssimulatie: alle pagina's tonen het storingsscherm met de proceslokale melding, API en cron geven 503, 1 verbinding;
  - verificatie-instantie op desktop en telefoon: 23 tegels in het organigram, kanalen correct, geen zijwaarts schuiven.
- De echte lokale preview draait op http://localhost:3100 met uw herstel-database en toont het aanmeldscherm met pincode. Ik heb geen tweede account gemaakt en niets gereset.

## 5. Nog nodig van de eigenaar (concreet)
1. **Online database:** na de quotumreset eerst een export van de productie (`pnpm backup`). Geen upgrade bestellen.
2. **Beoordeling en uitrol:** deze tak nakijken, daarna een preview-deployment en pas na uw akkoord productie. De cronwijziging (60 min) werkt pas na uitrol.
3. **OpenAI:** een API-sleutel. **Lokaal (vandaag):** maak op platform.openai.com een sleutel aan in het project met het tegoed en voer `.\scripts\lokale-openai-sleutel.ps1` uit. Herstart daarna de lokale app en klik op "Start de werkdag" (zie §7). **Online:** op 16 november liep er echt AI-werk in productie, dus daar was toen een sleutel ingesteld; die is na 16 november niet opnieuw gecontroleerd. Zonder sleutel wachten opdrachten zichtbaar op "Koppeling nodig". Een abonnement is geen API-tegoed.
4. **Verzendidentiteiten voor Victor, Marie en Simon:** kies een gratis provider die de werkelijke verzendregels toestaat, en controleer het account zelf. Momenteel is geen enkele mailbox verbonden. info@gevelzorg.be en MX/DNS blijven ongewijzigd.
5. **WhatsApp (+32470987076):** een officiële Meta Business-koppeling. Er is nu geen verbinding en er wordt niets verstuurd.
6. **Google Ads:** een OAuth-client, een refresh-token en een developer-token voor het bestaande account (alleen lezen). **Meta Ads:** er is nog geen account bevestigd.
7. Een eerste contactpilot en campagnes blijven afzonderlijke beslissingen met exacte ontvangers, tekst en limieten.

## 6. Gewijzigde bestanden
- Nieuw:
  - `src/lib/db-health.ts`, `src/lib/page-guard.ts`, `src/lib/recovery-import.ts`, `src/lib/overview.ts`;
  - `src/components/outage-screen.tsx`, `owner-overview.tsx`, `owner-overview.css`, `use-polling.ts`;
  - `scripts/import-history.ts`, `tests/claude-rebuild.test.ts`.
- Aangepast:
  - `src/lib/db.ts` (stroomonderbreker, vingerafdruk van het schema, `idleTimeout`);
  - `src/lib/security.ts` (503 bij een storing);
  - `src/lib/store.ts` (snapshot zonder resultaatteksten, plus overzicht);
  - `src/lib/archive.ts`, `src/lib/types.ts`;
  - `src/app/{page,login/page,setup/page,office/[[...slug]]/page,error}.tsx`;
  - `src/app/api/cron/commercial/route.ts`, `src/app/api/agency/[...path]/route.ts` (resultaat apart opvragen, blokkade in een herstelkopie);
  - `src/components/{office,commercial,communications,operations}.tsx` (rustiger verversen);
  - `vercel.json` (cron elk uur).
- Niet door Claude gemaakt of gecommit: `migration/CONTROLE_OVERDRACHT.md` (gewijzigd), `migration/LOKALE_AANMELDING.md` en `migration/LOKALE_HULPMIDDELEN.json` (van de Codex-sessie).

## 7. Lokale werkdag: AI-medewerkers vandaag aan het werk (23 november, vervolg)

Opdracht van de eigenaar: de AI-medewerkers echt aan het werk zetten, vandaag. De online database blijft door het quotum geblokkeerd. Daarom werken ze lokaal, op de afzonderlijke herstel-database, met de bestaande dagplanning en kostengrenzen.

### Wat er gebouwd is
- **Eén eigenaarsknop "Start de werkdag"** bovenaan de startpagina (`src/lib/local-work.ts`, route `operations/local-work`). Die knop:
  - is alleen beschikbaar op een lokale herstelkopie, nooit met `DATABASE_URL` of op Vercel;
  - weigert te starten zonder OpenAI-sleutel;
  - zet in één transactie de dagwerking aan en de pauze uit, en begrenst het dagplafond op hoogstens USD 2;
  - zet tegelijk communicatie, doorlopende B2B-werking, automatische overdracht en spraak geforceerd uit;
  - legt de handeling vast in de geschiedenis;
  - geeft werk dat op een ontbrekende of geweigerde sleutel wachtte, bewust opnieuw vrij. Werk dat op budget wacht, gaat pas de volgende Belgische dag verder.
- **Blokkade gesplitst:** op de herstelkopie mag intern werk alleen na die bewuste start. Mailboxkoppeling, communicatiebeleid, testberichten en goedkeuring van verzending blijven altijd geblokkeerd (`assertAutomationAllowed('internal'|'outbound')`).
- **Klok op deze pc** (`src/instrumentation.ts`, `src/lib/local-clock.ts`). Online doet de Vercel-cron dit; lokaal ontbrak elke klok.
  - Elke 10 minuten roept de klok dezelfde dagplanner aan als de online cron. Die plant één keer per dag het werk en vult de wachtrij aan, met hoogstens 2 gelijktijdige hoofdopdrachten.
  - Zonder werkdag leest hij alleen één instelling en doet hij niets.
  - Er is geen 24/7-hosting: de werkdag loopt alleen zolang de pc en de app aanstaan, binnen 07.30–19.30. Na een herstart gaat het werk verder vanaf de bewaarde checkpoints.
- **Bewaarde werkstroomstatus naast de eigen database** (`next.config.ts`). Lokaal bewaarde de werkstroombibliotheek lopende runs in `.next/workflow-data`: een nieuwe build wiste ze en twee lokale servers deelden dezelfde map. Nu staat die opslag in `<AGENCY_DATA_DIR>-workflow`. Een aantoonbaar verdwenen dagplannerrun start lokaal een nieuwe generatie; online blijft een onleesbare status voorzichtig behandeld.
- **Werkdagblok op de startpagina:**
  - status ("Werkdag loopt", "Werkdag staat uit" of "OpenAI-sleutel ontbreekt");
  - opdrachten en medewerkers van vandaag, voortgang en AI-kosten tegenover het plafond;
  - laatste klokslag;
  - "Wie doet vandaag wat": per medewerker de echte opdracht en status;
  - de grenzen in gewone taal, en zonder sleutel de drie stappen om hem in te vullen.
- **Sleutel invullen zonder hem te tonen:** `scripts/lokale-openai-sleutel.ps1` vraagt de sleutel onzichtbaar en vervangt alleen de regel `OPENAI_API_KEY` in `.env.local`. De sleutel komt niet in chat, code, Git of exports.

### Wat de werkdag concreet doet (bestaande dagplanning, ongewijzigd)
- **Louis Janssens (CRM):** dossiercontrole en administratieve opvolging.
- **Sarah Willems (data):** commerciële prestatiecontrole.
- **Arthur Dubois:** een technisch kennisdossier met bronnen; het onderwerp wisselt per dag.
- **Clara Vandenberghe:** openbare project- en aanbestedingskansen; de regio wisselt per dag.
- **De hoofddirecteur:** de dagelijkse commerciële ronde. Daarbij schakelt de bedrijfsdirecteur beide afdelingen in, en iedere B2B-specialist krijgt een eigen deelopdracht: onderzoek, kwalificatie, conceptteksten (nooit verzonden), CRM en kwaliteitscontrole.
  - Marketing werkt alleen opnieuw als de invoer veranderd is (website, accounts, aanvragen). Anders blijft het bestaande plan staan, zonder nieuwe AI-kosten.
- **Rapporten** om 07.30, 12.00, 17.00 en 19.30.

### Werkelijk gecontroleerd
- Typecontrole geslaagd.
- 53 van 53 tests geslaagd, één bestand tegelijk; daarvan 5 nieuw in `tests/local-work.test.ts`. Die nieuwe tests controleren:
  - alleen beschikbaar op een herstelkopie en nooit met `DATABASE_URL`;
  - zonder sleutel geen start;
  - na de start intern werk toegestaan en uitgaand verkeer geblokkeerd;
  - een historisch hoger dagplafond (USD 5) wordt begrensd op USD 2;
  - andere instellingen blijven behouden;
  - werk dat op de sleutel wachtte, wordt opnieuw vrijgegeven;
  - stoppen pauzeert alles en bewaard werk blijft staan.
- Productiebuild en Playwright geslaagd: 1 test, 26,9 s.
- **Ketenproef op een afzonderlijke testkopie,** zonder externe aanvragen of kosten:
  - opzet:
    - de echte historie ingelezen in `.agency-data/claude-werkdag-test`, met een testaccount;
    - een lokale nep-OpenAI op 127.0.0.1:3901 die elke aanvraag weigert, zoals bij een ongeldige sleutel.
  - uitkomst:
    - "Start de werkdag" plantte 5 hoofdopdrachten voor 5 medewerkers: Clara, Arthur, Sarah, Louis en de hoofddirecteur;
    - de wachtrij startte ze allemaal, en elke medewerker deed een echte modelaanvraag (5 aanvragen gelogd);
    - de weigering kwam eerlijk op het scherm als "Koppeling nodig" met de foutmelding, in "Wie doet vandaag wat" en "Wie wacht waarop". De kosten bleven USD 0,00;
    - na een herstart startte de klok op de pc zelf binnen 20 seconden een nieuwe dagplanner. Dit gebeurde nadat de oude run aantoonbaar verdwenen was, in de oude `.next`-opslag;
    - "Werkdag stoppen" en daarna "Start de werkdag" gaf de 5 opdrachten opnieuw vrij (5 nieuwe aanvragen);
    - op een telefoon (375 px) scrolt niets zijwaarts.
- **Echte lokale preview op http://localhost:3100:**
  - het werkdagblok toont "OpenAI-sleutel ontbreekt", met de stappen;
  - de startknop staat uit tot de sleutel er is;
  - op de echte database is niets gestart.

### Grenzen en eerlijke kanttekeningen
- Er is nog geen echte AI-uitvoering gezien, want de echte sleutel ontbreekt lokaal. Of de sleutel en het tegoed werken, blijkt pas bij de eerste start. Een geweigerde sleutel of een leeg tegoed komt zichtbaar als "Koppeling nodig" of "Wacht op budget", zonder betaalde fallback.
- **Tegoed:** de lokale kopie kent het gebruik van na 16 november niet. Productie liep tot ongeveer 20 november, met hoogstens USD 2 per dag. Het plafond van USD 2 per Belgische dag beperkt het lokale gebruik ook dan.
- **Resultaten van de lokale werkdag** blijven in de lokale database. Ze worden niet automatisch met de online productie samengevoegd. Exporteer ze via Instellingen voordat de online database terugkomt.
- **Werkt op oudere gegevens:** CRM-dossiers zijn van 16 november. Conceptteksten worden nooit verzonden. Controleer na de productie-export of een relatie intussen al benaderd is.

## 8. Productie op Vercel: bereikbaarheid, database en statuskoppeling voor Claude (23 november, vervolg)

Opdracht: zelfstandig onderzoeken of Claude de Agency-server kan aanspreken, en de gemelde quotumblokkade controleren. Daarbij geen sleutel maken, geen geheimen tonen, niets versturen en niets uitrollen. De lokale sleutelprompt is ongemoeid gelaten.

### Wat er werkelijk gecontroleerd is (alleen-lezend, zonder aanmelding of geheimen)
- **Vercel-koppeling van deze sessie:**
  - aangemeld als het Hobby-account van info@gevelzorg.be, met team "Het gevelzorg team";
  - dat team bevat geen projecten en geen uitrollen. `agency-de-lille` en uitrol `dpl_351ZbFcxFtpDbUmxFtpQyQ3VcdgN` geven daar 404;
  - het Agency-project staat dus onder een ander Vercel-account of -team. Runtimelogs, uitrolgegevens en omgevingsvariabelen zijn via deze koppeling niet leesbaar.
  - Ik heb daarom niet zelf bevestigd dat de uitrol READY is en dat `OPENAI_API_KEY` als geheim in productie staat; dat zijn uw gegevens.
- **Rechtstreeks op https://agency-de-lille.vercel.app:**
  - `GET /login` → 200, aanmeldscherm. De pagina komt van uitrol `dpl_351ZbFcxFtpDbUmxFtpQyQ3VcdgN`, dezelfde als op 16 november (bron `fd9a544`). Deze tak staat dus niet in productie.
  - `GET /api/bootstrap` (bestaande statusroute, alleen-lezend) → 200 `{"ownerConfigured":true}`.
  - `GET /api/agency/snapshot` zonder sessie → 401; `GET /api/cron/commercial` zonder cron-sleutel → 401. De beveiliging werkt.
  - `GET /api/status` → 404: de nieuwe route is nog niet uitgerold.
- **Databasequotum:** de aanmeldpagina en `/api/bootstrap` lezen in de productiecode de database (`hasOwner()`). Beide antwoordden zonder fout, terwijl ze op 23 november eerder HTTP 500 gaven met SQLSTATE 53000.
  - **Conclusie:** op het moment van deze controle beantwoordt de productiedatabase leesverzoeken weer.
  - Zonder toegang tot de projectlogs en het Neon-verbruik is niet vastgesteld waarom: een reset, een verhoogde limiet of een ander tijdvenster.
  - De productiecode bevat nog de oude 5-secondenpolling. Het quotum kan dus opnieuw volraken zolang deze tak niet is uitgerold.

### Kan Claude de Agency-server aanspreken?
- **Publiek: ja.** Claude bereikt productie en kan aan de bestaande routes zien of server en database antwoorden.
- **Werkstand: nog niet.** Er bestond geen route waarmee Claude taken, kosten of blokkades kan lezen zonder uw eigenaarssessie of de cron-sleutel. Die mag Claude niet gebruiken.

### Voorbereid en lokaal getest (niet uitgerold)
- **`GET /api/status`** (`src/app/api/status/route.ts`, `src/lib/status.ts`):
  - *Zonder token:* alleen dienst, versie, omgeving en databasestand (`ok`, `quota` of `unavailable`). Maximaal één databaseverzoek per minuut per serverproces. Tijdens een bekende storing wordt de database niet aangesproken en volgt 503 met `Retry-After`.
  - *Met `Authorization: Bearer <AGENCY_STATUS_TOKEN>`:* een afzonderlijk, alleen-lezend token van minstens 32 tekens. Het geeft:
    - tellingen per taakstatus, vandaag en in totaal, en medewerkers met actief of geblokkeerd werk;
    - open meldingen, de laatste opslag en servercontrole, en de volgende uitvoering;
    - kosten tegenover het plafond en het tegoed;
    - CRM-tellingen, tellingen voor postvak en WhatsApp, en de status van elke koppeling.
    - **Nooit:** namen van relaties, e-mailadressen, opdrachtteksten, foutteksten of geheimen.
  - *Fout token:* 401 zonder inhoud. Zonder token op de server zijn details altijd uitgeschakeld.
- **`scripts/agency-status.ts`:** leest de status zoals Claude dat zou doen. Het token gaat alleen als header mee en wordt nooit getoond. Naar een niet-lokaal adres verstuurt het script het token alleen via https.
- **Getest:**
  - typecontrole geslaagd;
  - 58 van 58 tests geslaagd, één bestand tegelijk. Daarvan zijn 5 nieuw in `tests/status.test.ts`: token- en lengteregels, publieke velden, 401 zonder inhoud, geen lek van namen, adressen of het token, en 503 zonder databaseverbinding tijdens een quotumstoring;
  - productiebuild geslaagd;
  - echte proef tegen de verificatie-instantie met een testtoken: zonder token 200 met alleen de publieke velden, met het testtoken 200 met de tellingen (23 medewerkers, CRM 8, kosten, koppelingen), met een fout token 401, en http naar een extern adres geweigerd.

### Wat er van de eigenaar nodig is om dit in productie te gebruiken
1. **Vercel-toegang voor Claude:** verbind de Vercel-koppeling met het account of team dat eigenaar is van `agency-de-lille`, of nodig info@gevelzorg.be daar uit. Daarna kan Claude runtimelogs (53000) en uitrollen alleen-lezend controleren.
2. **Statustoken (optioneel, voor de details):** maak zelf een willekeurige waarde van minstens 32 tekens. Zet die als geheim `AGENCY_STATUS_TOKEN` in Vercel en in `.env.local` op deze pc. Claude maakt of ziet die waarde niet.
3. **Uitrol:** deze tak (statusroute, rustiger polling, storingsscherm) staat nog niet in productie. Uitrollen blijft uw beslissing, na een preview zonder productiegegevens. De automatische Git-uitrol voor deze tak staat uit.

## 9. Eerste echte lokale werkdag (23 november, ±08.45 Belgische tijd)
- **Sleutel:** de eigenaar heeft de OpenAI-sleutel zelf via `scripts/lokale-openai-sleutel.ps1` in `.env.local` gezet. Claude heeft de sleutel niet ingevuld, opgeslagen of gelezen.
  - Een eerder in de chat geplakte sleutel is niet gebruikt. Advies: die sleutel (eindigt op …RDgA) intrekken in OpenAI, omdat hij leesbaar in het gesprek staat.
- **Start:** lokale app herstart; de app herkende de sleutel. Daarna is "Start de werkdag" geklikt, op uitdrukkelijke wens van de eigenaar dat de app zelfstandig draait.
- **Eerste minuten, gemeten in de app:**
  - de dagplanner plantte 5 hoofdopdrachten voor 5 medewerkers;
  - 2 waren binnen ongeveer een minuut afgerond, met echte opgeslagen resultaten:
    - Sarah Willems: "Intern controledossier — prestaties en meetlacunes GevelZorg";
    - Louis Janssens: "Intern controledossier CRM — GevelZorg";
  - de hoofddirecteur leverde "GevelZorg — gecoördineerd werkplan voor marketing en B2B" en zette daarmee de commerciële ronde voor beide afdelingen in gang;
  - Arthur werkte aan het kennisdossier gevelreiniging en Clara stond in de wachtrij.
  - Gemeten kostenraming op dat moment: USD 0,04 van het dagplafond van USD 2.
- **Klok op deze pc:** actief, elke 10 minuten ("dagplanner loopt").
- **Grenzen blijven:** alleen zolang deze pc en de app aanstaan, binnen 07.30–19.30. Er wordt niets verstuurd, en de resultaten staan in de lokale database.

## 10. Google Ads en B2B-marketing (23 november, ±08.50–09.10)
- **Opdrachten van de eigenaar,** via "Nieuwe opdracht":
  - "Google Ads-campagne GevelZorg: volledig voorbereid ter goedkeuring" (marketingteam);
  - "B2B-marketing GevelZorg: syndici, vastgoedbeheerders en aannemers" (B2B-team).
  - Beide zijn afgerond, met kwaliteitscontrole, managerrapport en directierapport.
- **Budgetbesluit van de eigenaar:** maximaal **EUR 300 per maand** voor Google Ads, particulier en B2B samen. Vastgelegd op drie plaatsen:
  - als goedgekeurde bedrijfsafspraak in de Directiekamer (versie 1);
  - in de app via de nieuwe eigenaarsroute `advertising/budget`. Het marketingplafond in de beginopzet stond op EUR 500 en is nu EUR 300; de geschiedenis is vastgelegd;
  - in de context van iedere medewerker.
  - Publicatie gebeurt pas na eindcontrole door de eigenaar. De agency heeft geen schrijftoegang tot Google Ads.
- **Toetsing van het Google Ads-voorstel door Claude: nog niet publicatieklaar.**
  - Het voorstel rekende nog met het oude plafond: EUR 14 per dag, ongeveer EUR 434 per maand.
  - Per advertentiegroep ontbreken de exacte landingspagina's.
  - De conversiemeting in het account is niet gecontroleerd.
  - De directie gaf zelf ook "niet klaar voor goedkeuring".
- **Vervolgopdracht gestart:** "Google Ads GevelZorg: definitieve invoerklare campagne binnen EUR 300 per maand". Vereisten:
  - eerst alleen Oost-Vlaanderen en alleen het zoeknetwerk;
  - totaal dagbudget hoogstens EUR 9,50. Google rekent per maand hoogstens 30,4 × het dagbudget, dus EUR 288,80;
  - een stopregel bij EUR 300;
  - een matrix met exacte URL's;
  - stappenlijsten voor conversiemeting en voor invoer in Google Ads.
- **B2B-resultaat:** 14 bewaarde resultaten en 14 CRM-relaties.
  - Het directierapport meldt eerlijk dat nieuwe prospecten nog onderzoekskandidaten zijn, zonder gecontroleerde contactgrondslag.
  - Er is niemand gecontacteerd.
- **Gecontroleerd:**
  - typecontrole geslaagd;
  - 59 van 59 tests geslaagd, één bestand tegelijk; daarvan 1 nieuw in `tests/advertising-budget.test.ts`;
  - productiebuild geslaagd;
  - de herstart gebeurde pas toen er geen AI-aanvraag meer liep, zodat het kostenbeheer niet vastliep.
- **AI-kosten vandaag tot dat moment:** USD 1,11 voor het automatische werk (plafond USD 2). Handmatige opdrachten hebben elk een plafond van USD 1.

## 11. Google Ads gekoppeld via Supermetrics en de lopende campagne (23 november, avond)
- **Lokale app:** rond 10.00 uur afgesloten door de Claude-app en om 19.00 uur opnieuw gestart.
  - De vervolgopdracht voor Google Ads was om 09.02 uur afgerond. Er staan geen open of onzekere kostenreserveringen; de AI-kosten van de dag zijn USD 1,40.
- **Invoerblad:** `docs/google-ads-invoerblad-gevelzorg.md`, gebaseerd op het teamconcept.
  - De landingspagina's zijn door Claude live gecontroleerd en verbeterd: het team had alleen de homepage vastgesteld.
  - De tekenlimieten zijn nagerekend.
- **Supermetrics:** de eigenaar koppelde Google Ads. Zichtbaar is één account, 454-222-2174 ("DeliBo Voegwerken en Gevelrenovatie", EUR).
- **Vastgesteld in het account** (alleen gelezen, niets gewijzigd):
  - Campagne 24466270293 "GevelZorg | Oost-Vlaanderen | Zoeken | CONCEPT" is **actief**:
    - aangemaakt op 16 november door info@gevelzorg.be en aangezet op 16 en 17 november;
    - totaalbudget EUR 300, van 17 november tot 16 december;
    - klikken maximaliseren met een maximale CPC van EUR 1,50; de status is "beperkt door de CPC-limiet";
    - alleen Zoeken, Oost-Vlaanderen op aanwezigheid, AI Max en URL-uitbreiding uit;
    - 3 advertentiegroepen (Gevelreiniging, Voegwerken en gevelherstel, Kalei en gevelafwerking) met goedgekeurde advertenties op de juiste dienstpagina's, plus uitsluitingen, sitelinks, highlights en een fragment.
  - Resultaat over de laatste 30 dagen: EUR 20,64 uitgegeven, 373 vertoningen, 14 klikken (CTR 3,75 %, gemiddelde CPC EUR 1,47) en **0 conversies**.
  - De drie andere campagnes staan gepauzeerd.
  - Conversieacties: onder meer "GevelZorg - bevestigde websiteaanvraag" (één per klik), formulier-, offerte- en belacties, en Google-acties voor paginabezoek. Of de websiteaanvraag echt wordt gemeten, is niet bewezen.
  - "Recommendations Auto-Apply" staat aan: op 19 november verwijderde Google automatisch het exacte zoekwoord "gevel laten reinigen".
- **Besluit:** er komt **geen tweede campagne**, want de bestaande gebruikt het plafond van EUR 300 al. Het teamconcept is zwakker dan de lopende campagne.
- **Voorstellen, die eerst een uitdrukkelijk ja van de eigenaar nodig hebben:**
  1. De CPC-limiet verhogen van EUR 1,50 naar EUR 2,50. Dat geeft meer bereik binnen hetzelfde totaalbudget van EUR 300.
  2. "Recommendations Auto-Apply" uitzetten, in de Google Ads-interface door de eigenaar.
  3. Eén testaanvraag via `/offerte` doen om de conversie te controleren.
  4. Vóór 16 december beslissen over de verlenging.
- **Uitgevoerd (eigenaarsbesluit "Ja, naar EUR 2,50", 23 november ±19.30):**
  - Twee goedkeuringsaanvragen via Supermetrics kwamen niet aan; ze bleven op "in afwachting". Waarschijnlijke oorzaak: een ander Supermetrics-account of -team, of de schrijftoegang voor campagnes staat uit.
  - De eigenaar zette de CPC-limiet daarna zelf in Google Ads op EUR 2,50.
  - Via Supermetrics teruggelezen: `target_spend_cpc_bid_ceiling` 2,5, totaalbudget EUR 300 en einddatum 16 december ongewijzigd, campagne actief.
  - Google toonde vlak na de wijziging nog "beperkt door de CPC-limiet". Die status wordt pas na enige tijd herberekend.

## 12. Lokale app start automatisch (23 november, ±19.35)
- **Aanleiding:** de lokale app draaide als proces van de Claude-app. Die sloot haar om 10.00 uur af, waarna de agency ongeveer 9 uur stillag.
- **Eigenaarsbesluit:** "Ja, automatisch starten", na de algemene toestemming om de computer voor de agency te gebruiken.
- **`scripts/start-agency-lokaal.ps1`** start de app verborgen en los van Claude op http://localhost:3100. Het script:
  - start niets als poort 3100 al bezet is;
  - gebruikt de bestaande Node uit `migration/LOKALE_HULPMIDDELEN.json`. De map WindowsApps is niet te doorzoeken, maar dat pad werkt wel. Er is niets geïnstalleerd;
  - bouwt alleen als er geen productiebuild is;
  - schrijft logs naar `.agency-data/claude-lokaal/logs/` en ruimt serverlogs ouder dan 14 dagen op;
  - toont geen geheimen.
- **Snelkoppeling** "Agency De Lille (lokaal).lnk" in de Windows-opstartmap van de gebruiker (`shell:startup`). Ze voert dat script uit bij het aanmelden.
  - Geen beheerdersrechten, geen geplande taak, geen systeeminstelling.
  - Verwijderen = de snelkoppeling uit die map wissen.
- **Getest:**
  - het script startte de app (proces 31532) en `/api/status` gaf database "ok";
  - een tweede start en de snelkoppeling zelf meldden "Poort 3100 is al in gebruik; niets gestart";
  - de klok op de pc liep mee ("closed", na 19.30 uur);
  - de Claude-preview is aan de lopende app gekoppeld zonder een tweede proces te starten.
- **Grens:** blijft gebonden aan de pc. Staat die uit of in slaap, dan staat de agency stil; na het aanmelden gaat ze verder vanaf de bewaarde checkpoints.

## 13. Eigen mindset, zelfstandige managers en bijsturen via gesprek (23 november, ±20.00)
Opdracht van de eigenaar: elke AI-medewerker een eigen mindset en ruimte voor ontwikkeling; managers voeren zelf opdrachten door voor zoveel mogelijk rendabele particuliere aanvragen en B2B-samenwerkingen; de eigenaar kan vrij met de managers praten om bij te sturen en doelen af te stemmen.

### Wat er gebouwd is
- **Eigen mindset per profiel (alle 23)** — `src/lib/team-growth.ts`, tabellen in `src/lib/growth-schema.ts` (migratie 10, alleen toevoegend):
  - werkhouding, drijfveer en ontwikkelfocus, per profiel bewust verschillend (23 unieke teksten);
  - elke wijziging is een revisie met bron: *startmindset*, *door u aangepast*, *zelf ontwikkeld* of *coaching door manager*;
  - de mindset gaat mee in elke AI-aanvraag van die medewerker, uitdrukkelijk als werkhouding en nooit als bevoegdheid;
  - zelfontwikkeling en coaching die over budget, plafonds, verzending, publicatie, toestemming of sleutels gaan, worden geweigerd.
- **Doelen per manager:** Charlotte en Mathieu krijgen elk een startdoel, gelabeld als "startvoorstel · pas gerust aan". De eigenaar kan doelen toevoegen, pauzeren of afronden. Meting komt uit echte gegevens:
  - B2B-samenwerkingen: CRM-relaties met interesse, afspraak of gewonnen opdracht; gekwalificeerde relaties apart;
  - particuliere aanvragen: alleen handmatig geregistreerde offerteaanvragen. Het websiteformulier en de Google Ads-conversie zijn **niet** gekoppeld; dat staat zo op het scherm.
- **Zelfstandige managerinitiatieven** (nieuwe fase `initiative`):
  - één automatische ronde per manager per Belgische dag, alleen als de werkdag aanstaat. Charlotte alleen 07.30–19.30, Mathieu volgens de B2B-uren;
  - de manager kiest zelf 0 tot 2 acties met de hoogste verwachte opbrengst. Elke actie gaat naar één eigen teamlid. Acties buiten het eigen team worden geweigerd. "Niets zinvols vandaag" mag en kost dan niets extra;
  - daarna volgen de teambijdragen, een kwaliteitscontrole en een managerrapport;
  - binnen het bestaande automatische dagplafond van USD 2, met hoogstens USD 0,40 per ronde. Het goedkope model wordt gebruikt;
  - in dezelfde ronde mag de manager de eigen mindset bijstellen en tot 3 teamleden coachen;
  - harde grenzen ongewijzigd: niets verzenden, publiceren, kopen of aanzetten, en geen account- of budgetwijziging;
  - de eigenaar kan dit met één knop pauzeren ("Zelf initiatief pauzeren") of een ronde meteen starten ("Nu zelf aan de slag").
- **Bijsturen in het gesprek:** de bestaande chat per medewerker is uitgebreid. Bij een manager kunt u vrij praten:
  - een doel noemen ("focus op syndici in Gent, 3 samenwerkingen") → het doel wordt echt vastgelegd met bron "afgesproken in gesprek";
  - feedback op de aanpak → de manager past de eigen ontwikkelfocus aan;
  - "ga nu zelf aan de slag" → er start een initiatiefronde;
  - budgetten en verzendregels veranderen nooit via een gesprek.
- **Zichtbaarheid:**
  - startpagina: nieuw blok "Managers aan het stuur", met mindset, actieve doelen en stand, de laatste eigen initiatieven en knoppen;
  - werkruimte van elke medewerker: tabblad "Mindset" (managers: "Mindset & doelen"), met ontwikkelgeschiedenis.

### Werkelijk gecontroleerd
- Typecontrole geslaagd.
- Tests, één bestand tegelijk: alle bestaande bestanden geslaagd, plus 5 nieuwe in `tests/team-growth.test.ts`. Die controleren:
  - 23 unieke mindsets en idempotent;
  - weigering van een zelfontwikkeling over budget;
  - een volledige initiatiefronde met nepuitvoerder: 2 acties, de actie buiten het team geweigerd, 5 AI-stappen, geen directierapport, geen uitgaande concepten en geen herhaling na afronding;
  - automatische rondes: één per dag, alleen met werkdag en autonomie aan, na 19.30 alleen B2B;
  - een gesprek legt een doel vast en past de ontwikkelfocus aan.
  - Uitzondering: `tests/auto-outreach.test.ts` (1 geslaagd, 5 mislukt) is lopend werk van de parallelle Claude-sessie, niet van deze wijziging.
- Productiebuild geslaagd, in de aparte map `.next-e2e`, zodat de draaiende app op poort 3100 niet geraakt werd.
- Playwright, 2 van 2 geslaagd. Nieuw is `tests/e2e/team-growth.spec.ts`, op een eigen wegwerpdatabase met testaccount:
  - mindset aangepast naar versie 2 en doel vastgelegd;
  - "Nu zelf aan de slag" eindigt zonder OpenAI-sleutel eerlijk op "Koppeling nodig", zonder verzonnen resultaat;
  - een tweede gelijktijdige ronde gaf 409, een vreemde origin 403 en een doel voor een niet-manager 400;
  - op de telefoon (390 px) scrolt niets zijwaarts.

### Nog niet gedaan / grenzen
- **Lokale app op poort 3100:** om 20.07 herbouwd en herstart door de parallelle sessie, met commit 6da1d5d erin. Daarna door Claude alleen-lezend gecontroleerd in de echte preview, met de aangemelde eigenaarssessie:
  - de migratie is uitgevoerd en het blok "Managers aan het stuur" is zichtbaar;
  - 23 unieke mindsets, 2 startdoelen en autonomie aan;
  - echte metingen: 9 gekwalificeerde B2B-relaties, 0 B2B-samenwerkingen en 0 geregistreerde particuliere aanvragen;
  - geen zijwaarts schuiven.
  - Er is nog geen echte AI-initiatiefronde gedraaid: de werkdag was om 19.30 gesloten. De eerste automatische rondes volgen dinsdag 24 november vanaf 07.30, als de pc en de app aanstaan.
- **Particuliere aanvragen zijn niet automatisch meetbaar** zolang het offerteformulier en de Google Ads-conversie niet gekoppeld zijn. "Rendabel" wordt nu beoordeeld op de redenering van de manager en op CRM-feiten, niet op gemeten omzet.
- Niet uitgerold naar productie.

## 14. Google Ads: regio-uitbreiding uitgevoerd (23 november, ±20.15–20.35)
- **Opdracht van de eigenaar:** de ads optimaliseren met de meeste nadruk op Oost-Vlaanderen en Antwerpen, daarna Roeselare, daarna West-Vlaanderen en Brussel. Eerst de website bekijken. Na het voorstel antwoordde de eigenaar: "Ja, voer uit".
- **Uitgevoerd in campagne 24466270293,** via Supermetrics. Teruggelezen: `write_status applied`, wijziging 1353671.
  - **Locaties:**

    | Locatie | Bodaanpassing |
    |---|---|
    | Oost-Vlaanderen | +25 % |
    | Antwerpen | +25 % |
    | Roeselare | +15 % |
    | West-Vlaanderen | 0 % |
    | Brussel | −20 % |

  - **Zoekwoorden:** 10 nieuwe regio-zoekwoorden.
  - **Uitsluitingen:** 7 nieuwe.
  - **Advertenties en callouts:** 3 actieve advertenties en de callouts zijn regioneutraal gemaakt.
  - **Ongewijzigd:** budget EUR 300 (totaal), einddatum 16 december, CPC-limiet EUR 2,50.
  - De bodaanpassingen zijn nog niet in Google zelf bevestigd. Ze worden gecontroleerd in het locatierapport.
  - Details: `docs/google-ads-regio-optimalisatie-2026-11-23.md`.
- **Blokkade opgelost:** in Supermetrics stond het vakje bij het Google Ads-account nooit aan. Daardoor kwamen goedkeuringslinks niet aan.
  - Claude heeft het via de Chrome-extensie aangezet, op verzoek van de eigenaar.
  - Goedkeuringsniveau: "Budget + going live".
- **Nog open (eigenaarshandeling):**
  1. **Conversiemeting.** www.gevelzorg.be laadt geen Google-tag. In de productiehosting staan `NEXT_PUBLIC_MEASUREMENT_ENABLED`, `NEXT_PUBLIC_GOOGLE_ADS_ID` en `NEXT_PUBLIC_ADS_LEAD_LABEL` niet aan. Zonder deze meting zijn leads uit de ads niet aantoonbaar.
  2. **Supermetrics-proefversie.** Die eindigt op 7 december, de campagne loopt tot 16 december.
  3. **Roeselare-pagina.** Een regiopagina voor Roeselare en West-Vlaanderen ontbreekt (404).
- **Correctie (±20.45):** punt 1 hierboven klopte niet. De meting staat wel live:
  - de variabelen staan sinds 16 november in Vercel-project `gevelzorg-visuele-preview`;
  - de bundel bevat AW-16965880856;
  - de toestemmingsbanner verschijnt bij een eerste bezoek;
  - de tag laadt pas na toestemming.

  Nog open: één echte testaanvraag met advertentietoestemming, de controle dat die precies één keer meetelt, en een opschoning van de conversiedoelen in Google Ads.
- **Conversiemeting afgerond (±21.00):**
  - "GevelZorg - bevestigde websiteaanvraag" staat nu **primair**. De oude acties "Offerte aanvragen (/contact/contact)", die elk bezoek aan /contact telde, en "Formulier" (delibogevelrenovatie.be) staan op **secundair**.
  - Een testaanvraag op /offerte met advertentietoestemming vuurde de conversie precies 1× af, en het verzoek bereikte googleadservices.com.
  - Gemarkeerd "TEST Claude - niet opvolgen"; deze aanvraag mag uit de ontvangst verwijderd worden.

## 15. B2B: keten-denken, 1.500 prospecten en 30 %-doel (23 november, ±21.00, sessie mindset/managers)
- **Strategie van de eigenaar:** "GevelZorg geraakt er altijd tussen, op de eerste of de derde rij." Per opdracht wordt gevist bij elke partij in de keten: eigenaar of VME, syndicus, architect, concurrenten en hoofdaannemers, facility-bedrijven. Wint de concurrent, dan gaat GevelZorg in onderaanneming via de winnaar.
- **In de lopende app gezet** (via de eigenaarsroutes, zonder herstart):
  - Mathieu's mindset is herschreven naar dit keten-denken (versie door de eigenaar);
  - doel "1.500 potentiële B2B-klanten in het CRM";
  - doel "30% van de prospecten klant binnen 4 maanden" (450 bij 1.500, tegen eind maart 2027), met de meting B2B-samenwerkingen.
- **Code** (commit e159944, werkt na de volgende herbouw):
  - de onderzoeksopdrachten brengen per kans alle partijen in kaart en registreren concurrenten en hoofdaannemers als onderaannemingspartner;
  - tot 25 prospecten per extractie (was 12);
  - nieuwe meting "Potentiële B2B-klanten in het CRM" (migratie 11), die het 1.500-doel eenmalig omzet;
  - tests: team-growth 6/6, commercial 11/11, operations 8/8, agency 10/10.
- **Eerlijke kanttekeningen:**
  - Tempo: met de huidige grenzen (USD 2 AI per dag en één B2B-onderzoeksronde per dag) groeit het CRM met hooguit enkele tientallen relaties per dag. 1.500 relaties duurt zo naar schatting meerdere maanden.
  - Contact: er wordt nog niemand gecontacteerd. Er is geen geverifieerde verzendmailbox, en de eerste contactpilot vraagt uw goedkeuring van ontvangers, afzender en tekst. Dat valt onder het werk van de parallelle sessie (automatische B2B-mail).
  - 30 % klant binnen 4 maanden ligt ver boven wat gebruikelijk is voor koude B2B-benadering. Het doel staat zoals de eigenaar het wil; de meting toont de werkelijke stand.

## 16. Avondsessie en zelfstandige B2B-mail (23 november, ±20.05–20.55, sessie migratie)
- **Google Ads:** het marketingteam werkte op echte Supermetrics-cijfers. Gelezen: 19 zoekwoorden en 72 zoektermen over 30 dagen.
  - Het team leverde één wijzigingslijst: uitsluitingen voor doe-het-zelf- en producttermen, prijsvragen behouden, offerte-zoekwoorden en nieuwe koppen.
  - Het grootste deel daarvan zat al in de regio-uitbreiding van §14; er is niets dubbel doorgevoerd.
- **B2B-rondes:** twee volledige commerciële rondes.
  - Ronde 1 liep vast op een afgebroken OpenAI-antwoord ("response.incomplete"). Dat liet een onzekere reservering achter, waardoor budget.ts alle betaalde aanvragen blokkeerde.
  - Fix (63882b5): een onvolledig antwoord wordt voorzichtig volledig geboekt in plaats van als "onzeker", en `maxTokens` gaat van 4000 naar 8000. De ene reservering is lokaal afgestemd, waarna ronde 1 opnieuw liep.
  - Contactcontrole (1e1bb24): 8 in plaats van 3 bedrijven per ronde, gekwalificeerde eerst.
  - **Stand ±20.45:** 26 bedrijven, 17 gekwalificeerd, 4 met gecontroleerd algemeen adres en 12 persoonlijke introductieconcepten. AI-kosten op 23 november in totaal ±USD 2,78.
- **Zelfstandige B2B-mail** (641e679, d18c406):
  - vanaf info@gevelzorg.be, hoogstens 10 per werkdag, alleen ma–vr 08.30–17.30;
  - alleen rechtspersonen (BV, NV, CV, CommV, VZW, SRL/SA, VME) met een algemeen adres dat op hun eigen website gepubliceerd is; VOF en eenmanszaak nooit;
  - met afmeldzin en de vermelding "AI-assistent namens Brecht"; hoogstens één opvolgmail;
  - stop bij antwoord, bezwaar of overname; concrete interesse gaat naar de eigenaar;
  - antwoorden op agency-mail in info@ blijven B2B; particuliere aanvragen blijven bij de eigenaar.
  - Een fout bij het vastleggen na verzending vanaf info@ (lege actor) is met een test ontdekt en hersteld.
- **Eigenaarsbesluiten (in de app vastgelegd):**
  - verzending vanaf de lokale herstelkopie is toegestaan, omkeerbaar. Reden: productie had na 16 november geen verbonden mailbox;
  - inbox- en verzendcontrole staan aan;
  - concrete interesse wordt automatisch aan Brecht overgedragen.
- **Tests:** typecontrole geslaagd; local-work 6, auto-outreach 6, communications 13, claude-rebuild 6, commercial 11, budget-reconcile 1 en team-growth 5 geslaagd.
- **Nog nodig van de eigenaar:** het wachtwoord van info@gevelzorg.be invullen in Postvak → Mailboxen & WhatsApp. Daarna zet Claude "Zelfstandig mailen" aan (10/dag). De eerste verzending kan dan op dinsdag 24 november vanaf 08.30.

## 17. Totaalcontrole en online stand (23 november, ±21.35)
- **Lokaal (http://localhost:3100):** draait met de build van 21.01, dus met de laatste commit 25cdda5. `/api/status` database "ok". Echte preview in Claude geopend. Werkdag gesloten (na 19.30); hervat di 24/11 07.30 als de pc aanstaat.
- **Typecontrole:** opnieuw geslaagd.
- **GitHub:** de 20 lokale commits stonden nog niet online; nu gepusht naar `origin/codex/claude-agency-rebuild-009` (0 verschil). Automatische Vercel-uitrol voor deze tak blijft uit.
- **Productie (https://agency-de-lille.vercel.app):** bereikbaar. `/login` 200, `/api/bootstrap` 200 (database leest), maar nog steeds uitrol `dpl_351ZbFcxFtpDbUmxFtpQyQ3VcdgN` van 16 november; `/api/status` 404. De nieuwe versie staat dus **niet** online.
- **Waarom niet uitgerold:** de Vercel-koppeling van Claude (MCP en de CLI op deze pc) is aangemeld op team "Het gevelzorg team", dat 0 projecten bevat. Het project `agency-de-lille` staat onder een ander Vercel-account. Claude kan daar niet uitrollen. Daarnaast vereist uitrol eerst een preview met een afzonderlijke testdatabase en het uitdrukkelijke akkoord van de eigenaar.
- **Kostenweergave:** "AI-kosten vandaag USD 3,16 van maximaal USD 2,00". Het automatische werk stopt bij USD 2 (budget.ts telt alle kosten van de dag mee); het deel daarboven komt van handmatige eigenaarsopdrachten (elk max USD 1). Het label "daarna wacht het werk tot morgen" maakt dat onderscheid niet; aanpassing voorgesteld, nog niet gedaan.
