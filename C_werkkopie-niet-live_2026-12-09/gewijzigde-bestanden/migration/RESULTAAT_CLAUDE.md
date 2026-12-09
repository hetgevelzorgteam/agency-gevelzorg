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

## 18. Ochtendscherm en organigram (24 november, sessie mindset/managers)

Op vraag van de eigenaar, naar het voorbeeld van twee video's ("0 employees, 48 AI agents" en "Every AI agent a construction company needs"), staat bovenaan het Werkoverzicht nu:

- **Vandaag: N beslissingen.** Elke open beslissing als kaart: budgetvoorstellen (Goedkeuren/Afwijzen), berichten die op goedkeuring wachten (Goedkeuren/Afwijzen via de bestaande postvakroutes, met ontvanger) en B2B-dossiers met concrete interesse (naar Postvak). Geen beslissing = "Geen beslissingen."; er wordt nooit "alles is gedaan" beweerd.
- **Eén regel per afdeling** met wat vandaag (Belgische dag) echt gebeurde: opdrachten afgerond, resultaten, nieuwe CRM-relaties, verstuurde B2B-mails, wat bezig is of wacht, en de gemeten AI-kosten van die afdeling.
- **Agentlog vandaag**: de laatste 8 echte gebeurtenissen met tijd, medewerker en status (klaar/wacht).
- **Compact organigram**: U (de enige mens) → hoofddirecteur → GevelZorg → afdelingen met alle 23 profielen, met een gekleurde stip plus tekst (werkt nu, ingepland, wacht, geen open werk). Het uitgebreide organigram met huidige opdracht staat inklapbaar onderaan.

Gegevens: `src/lib/today-brief.ts` (alleen lezen, in de snapshot als `today`). Controles: typecheck; `tests/today-brief.test.ts` (2/2: alleen vandaag telt, testberichten zijn geen beslissing, beslissing verdwijnt na besluit); Playwright `office`, `team-growth` en `today-screen` (3/3) op een wegwerpdatabase, inclusief goedkeuren in één klik en geen horizontale overloop op 375 px. Niet gecontroleerd op de lopende app 3100: die moet nog herbouwd worden met deze commit, en de browser-pane was niet aangemeld.

Uit de tweede video bleven open (bewust niet gebouwd, geen opdracht): bedrijfsafdelingen voor het uitvoerende bouwwerk zelf (calculatie/offertes, onderaannemers, planning, werfopvolging, vorderingsstaten, meerwerk). Die raken echte klantdossiers en prijzen; daarvoor ontbreken nog de goedgekeurde prijslijst en werfdocumenten.

## 19. Nieuw ontwerp gevelzorg.be live (24 november, ±22.10)

Op uitdrukkelijk "Nagekeken, zet live" van de eigenaar staat het nieuwe ontwerp op www.gevelzorg.be (Vercel-project `gevelzorg-visuele-preview`, deployment `AmPr5Aw5MpqL12UcCMQyq8o8BQe5`). Terugzetpunt: vorige productie `dpl_DZRVTdQqReS8drRkotdBkngrWHfA` (16 nov).

- **Bron**: websiterepo `hetgevelzorgteam/gevelzorg`, branch `claude/nieuw-ontwerp` (commit `a3ac694`), lokale werkmap `Documents/ChatGPT/GevelZorg - nieuw ontwerp`, vertrokken van `origin/main` = vorige live `7202926`. Op 24 nov met akkoord eigenaar gepusht en als fast-forward in `main` samengevoegd (`7202926..a3ac694`); main = productie.
- **Aanpak**: 44 pagina's van de goedgekeurde preview als vaste HTML in de Next.js-site (`src/design`), zodat `/api/aanvraag`, BotID, cookiekeuze en Google Ads-meting (AW-16965880856, `generate_lead` na toestemming) ongewijzigd blijven. Teksten: Femke beantwoordt mails, bellen gaat naar de zaakvoerder; btw BE 0799.832.009 en info@gevelzorg.be op elke pagina; geen adres (eigenaarskeuze).
- **Gecontroleerd live**: 17 routes (200/308/307/404 zoals bedoeld), sitemap 44 URL's, `index, follow`, canonical www.gevelzorg.be, geen testbalk, 21/21 foto's, geen console-fouten, geen horizontale overloop op 375 px, formuliersessie via BotID `200`, cookiekeuze zichtbaar, Ads-tag laadt na toestemming, `form_start`-event correct. Vooraf: typecheck, lint, 56/56 tests, build op Vercel.
- **Niet gecontroleerd**: een echte aanvraag op productie (zou in de echte mailbox landen; eigenaar testte op het testadres). Bij de controle werd per ongeluk één keer "Advertentiemeting toestaan" aangeklikt in de ingebouwde browser; alleen de tag-configuratie laadde, geen conversie; meteen ingetrokken ("Alleen noodzakelijk", geen _gcl-cookies meer).
- **Bewuste beperkingen**: `/offerte/uitgebreid` (PDF voor syndici) verwijst tijdelijk naar `/offerte`; de 4 dienstgroeppagina's verwijzen naar `/diensten#…`; pagina-inhoud staat vast in code, niet meer via Keystatic. Vandersanden-foto (steenstrips): leveranciersrechten nog te bevestigen door de eigenaar.
- **Gsm-verbetering (24 nov, ±22.40, op "Ja, zet live")**: deployment `4c3PbNwGUsaYyLgfJH6LttgDKa63`, commit `e5aac1b` (gepusht, main = productie). Eerste scherm op 375 px: logo + slogan "Uw gevel, onze zorg." (overal u-vorm), foto voor/na vanaf 77 px, knoppen tot 622 px; etalage en voor/na als veegrij, diensten zonder grote foto's, voettekst 2 kolommen; homepage 17.070 → 12.271 px. Live nagekeken: geen kapotte foto's, geen console-fouten, geen horizontale overloop. Computerversie ongewijzigd.
- **Alleen Belgische foto's (24 nov, ±23.05, op "Ja, zet live")**: deployment `CES5xWAa7HbRYprtnY1U3fMsZ5PN`, commit `0bf1a6c` (gepusht, main = productie). 11 buitenlandse beelden (VS, VK, Brazilië, Canada, Duitsland, Estland, onbekend) vervangen door eigen werffoto's (dak, hervoegen, decaperen, elastisch voegwerk) en Belgisch erfgoed uit het bestaande, gelicentieerde fotoregister (Brugge, Leuven, Oostende). Alt-teksten aangepast; fotobronnenpagina toont alleen nog 17 gebruikte, Belgische bronnen. Live gecontroleerd (beeldbestanden identiek aan bron, pagina's 200). Zwak punt: betonherstel en industriële reiniging hebben geen eigen werffoto; eigenaar kan echte foto's aanleveren.

## 20. Slank team en KBO-bedrijvenregister (25 november, ±11.25, sessie migratie)

Opdracht eigenaar: één marketingmanager met Google Ads-analist, social media en website-analist; B2B met opspoorder, benaderingsonderzoeker, een manager die goedkeurt of bijstuurt, en een closer. Doel: in elke werkregio iedere aannemer, syndicus en vastgoedbeheerder bereiken. Eigenaar akkoord met KBO en regionaal zoeken, vraagt een apart mailadres voor meer volume, en wil dat Ads en social echt werken.

- **Team** (`src/lib/lean-team.ts`, eenmalig toegepast, terug te zetten met `undoLeanTeam`):
  - de kernfuncties krijgen een nieuwe titel, vaste opdracht en mindsetrevisie;
  - 9 profielen gaan op rol `reserve` (geen automatisch werk); namen en geschiedenis blijven bewaard;
  - adrescontrole, kwalificatie, antwoorden en opvolging blijven hulpfuncties;
  - het organigram toont 14 actieve AI-medewerkers.
- **KBO-register** (`src/lib/kbo.ts`, migratie 14):
  - inlading volgens het officiële Cookbook KBO Open Data R018.00: alleen actieve rechtspersonen in normale toestand met een vennootschaps- of VZW/VME-vorm;
  - hoofdactiviteit bouw, renovatie, syndicus/vastgoedbeheer, architect, facility of schoonmaak; zetel of vestiging in Oost-Vlaanderen, Antwerpen, West-Vlaanderen, Brussel of Henegouwen;
  - geen eenmanszaken of VOF;
  - KBO-mail en -telefoon worden niet gelezen of bewaard, omdat de licentie hergebruik van persoonsgegevens voor direct marketing verbiedt;
  - de NACE-2025-indeling is voorlopig; per code staan de aantallen in `kbo_imports.counts` ter controle.
- **Opspoorder zonder AI-kosten**:
  - leest tussen 07.00 en 21.00 per postvakcontrole tot 30 eigen websites (robots.txt gerespecteerd, alleen het eigen HTTPS-domein);
  - een gepubliceerd algemeen adres geeft een gekwalificeerde CRM-relatie, met bron en de KBO-link;
  - de KBO-rechtsvorm telt als bewijs voor de contactgrondslag; het adres zelf moet op de eigen website staan;
  - het bestaande dagelijkse maximum van 25 nieuwe contacten blijft gelden.
- **Gecontroleerd**:
  - typecheck;
  - tests: kbo 4/4, lean-team 1/1, auto-outreach 7/7, team-growth 7/7, communications 13/13, commercial 11/11, operations 8/8, agency 10/10, local-work 6/6;
  - browsertest office + ochtendscherm 2/2 op een wegwerpdatabase;
  - build; lokale agency herstart, `/api/status` database ok.
  - Twee bestaande tests zijn aangepast aan het nieuwe team (19 → 8 specialisten).
- **Nog niet gebeurd / blokkades**:
  - **KBO-account**: de eigenaar registreert zich gratis op kbopub.economie.fgov.be/kbo-open-data. Daarna wordt het volledige bestand gedownload en uitgepakt in `.agency-data/kbo/`, en volgt "Register inlezen" op de startpagina. Tot dan is het register leeg.
  - **Apart verzenddomein**:
    - vrij volgens de Vercel-registercontrole: gevelzorgpartners.be, gevelzorg-partners.be, gevelzorgpro.be en gevelzorg.eu (gevelzorg.com is bezet);
    - Vercel verkoopt geen .be/.eu (gevelzorg-partners.com kost USD 12,03 per jaar);
    - een mailbox is een aparte aankoop; niets gekocht;
    - de EUR 55/jaar-toestemming wordt niet gebruikt.
  - **Ads en social**:
    - de agency heeft zelf nog geen leestoegang tot Google Ads (developer-token en OAuth), GA4/Search Console of Meta/TikTok;
    - de analisten werken tot dan zonder echte cijfers, en dat staat in hun opdracht;
    - TikTok kan zonder goedgekeurde app niet automatisch publiceren.
  - **Closer**: Victor schrijft per B2B-ronde tot 12 concepten (agent-engine, sessie mindset/managers). Bij veel nieuwe adressen kan dat onder 25 per dag blijven.
  - **Commit**: wacht tot de open merge van `claude/ventures-integratie` in deze werkmap (andere sessie) is afgerond.

## 21. Ventures samengevoegd en AI-dagplafond USD 4 (27 november, sessie mindset/managers)

- **Ventures in de agency**:
  - commit e4bb821 voegt `claude/ventures-integratie` (f09a030) samen: 74 bestanden, zonder conflicten;
  - het eigen schema `ventures`, de werkruimte `/ventures` (alleen voor de eigenaar), noodstop, back-up/herstel en kwartier-cron (uit tenzij `VENTURES_SCHEDULE=on`);
  - de open merge is daarmee afgerond; de migratiesessie kan haar eigen bestanden committen.
- **AI-dagplafond**:
  - eigenaar 27-11: "verhoog het ai budget naar een haalbaar bedrag", eerder genoemd: 4 of 10;
  - gekozen: **USD 4 per Belgische dag** (`MAX_DAILY_AI_MICRO_USD` in `src/lib/local-work.ts`); bij het starten van de werkdag wordt het plafond op USD 4 gezet;
  - waarom niet USD 10: het tegoed van USD 98 vervalt op 15-12. Tot dan is USD 4 x 19 dagen = USD 76 haalbaar, USD 10 per dag niet;
  - de tegoedcontrole in `budget.ts` blijft gelden: er wordt nooit meer gebruikt dan wat van het tegoed overblijft;
  - geen betaalde fallback;
  - Ventures heeft eigen maandlimieten in eurocenten per afdeling (standaard 0), die de eigenaar instelt in `/ventures/operations`.
- **Gecontroleerd**:
  - typecheck;
  - tests: local-work 6/6, ventures/module 5/5, ventures-control 3/3.
  - **Niet gelukt**: de volledige testrun en een nieuwe build. De pc had minder dan 150 MB vrij werkgeheugen (6 GB totaal), waardoor node crashte (out of memory).
- **Nog niet gebeurd / blokkades**:
  - De lokale app op 3100 draait nog de oude build. Het nieuwe plafond werkt pas na een nieuwe build, een herstart en opnieuw "werkdag starten".
  - Ventures kan nog niemand contacteren: er is geen verzendfunctie en geen Ventures-mailbox.
    - Nodig van de eigenaar: een eigen mailbox voor de Kosovaarse onderneming, met de naam en het registratienummer van die onderneming.
    - Daarna zijn concrete grenzen af te spreken: hoeveel contacten per dag, welke landen en sectoren, en een afmeldzin in elk bericht.
  - Of de Kosovaarse onderneming actief is, is niet geverifieerd.
  - Of een geldige OpenAI-sleutel lokaal is ingesteld, is niet gecontroleerd. Zonder sleutel werkt geen medewerker, ongeacht het plafond.

## 22. Voordeel-merken: websites, agency-teams en pleisterwerk (28 november, sessie migratie)

Opdracht van de eigenaar: de nieuwe bedrijven opzetten, elk met marketing (Ads, social, website) en B2B, ondergebracht bij De Lille en Tali Group Sh.p.K. Na meerdere naamrondes koos de eigenaar KeukensVoordeel, BadkamerVoordeel, Ramen & Deuren Voordeel en BinnendeurenVoordeel (binnendeuren.be is bezet).

- **Websites** (bron `Documents/ChatGPT/Zorg-merken`, eigen git, commit `4786b29`):
  - 25 statische pagina's per merk: diensten, 4 B2B-segmenten, 5 regio's, kennisbank, offerte (mailto, bellen, WhatsApp), privacy;
  - geen cookies, geen nepfoto's, referenties of prijzen;
  - op Vercel (team het-gevelzorg-team, Pro) als `<merk>.vercel.app`;
  - noindex via meta en header, tot ondernemingsgegevens en domein bevestigd zijn;
  - groepslijn onderaan: "… is onderdeel van Agency De Lille en Tali Group Sh.p.K." (constante `GROUP_NAME`);
  - gecontroleerd: 11/11 routes 200 per site, 404 correct, noindex actief, gsm 375 px zonder overloop.
  - De oude test raamzorg.vercel.app staat nog online (noindex); verwijderen na akkoord.
- **Domeincontrole**: de Vercel-API geeft voor .be valse "bezet"-antwoorden; beschikbaarheid is gecontroleerd via whois.dns.be. Niets gekocht.
- **Agency** (`src/lib/brands.ts`, eenmalig bij de eerste snapshot):
  - 4 ondernemingen, elk met directeur, marketingmanager + Google Ads/social/website en B2B-manager + opspoorder/benaderingsonderzoeker/closer;
  - 36 AI-medewerkers met unieke namen;
  - advertentieplafond 0 en geen automatische dagplanning; opdrachten van de eigenaar werken wel;
  - GevelZorg ongewijzigd.
- **Pleisterwerk** (repo GevelZorg-website, branch `claude/nieuw-ontwerp`, commit `7416cb6`, niet gepusht):
  - nieuwe pagina `/diensten/pleisterwerken`, in het menu van 45 pagina's;
  - voorbeeldversie `gevelzorg-visuele-preview-hor26ckr9…` (afgeschermd) gecontroleerd via `vercel curl`;
  - **niet live**: wacht op "zet pleisterwerk live".
- **Gecontroleerd**:
  - typecheck;
  - tests: brands 1/1, lean-team 1/1, operations 8/8, agency 10/10, team-growth 7/7, commercial 11/11;
  - browsertest office + ochtendscherm 2/2 (organigram toont de 4 merken, 50 actieve medewerkers);
  - build; lokale agency herstart, database ok.
  - De pc heeft te weinig geheugen. De eigenaar sloot ChatGPT, en de agency werd telkens kort gestopt voor tests en build (zaterdag, geen lopend werk).
- **Blokkades (eigenaar)**: zie `docs/voordeel-merken-opzet.md`:
  1. domeinen kopen, met nameservers op Vercel;
  2. één mailaccount met aliassen per merk; wachtwoord zelf invullen;
  3. onderneming en ondernemingsnummer per merk;
  4. budget per merk (Ads en AI);
  5. uitvoerende partner per product.

## 23. KeukensVoordeel actief in de agency, SteigerDirect afgewerkt (28 november, avond, sessie migratie)

- **Websites** (repo `Zorg-merken`):
  - KeukensVoordeel krijgt een showroomopbouw: fotoschuif, stijlkeuze, gratis ontwerp, productpagina's met fotobanner en een formulier "Gratis keukenontwerp aanvragen".
  - SteigerDirect wordt een webwinkel: bovenbalk, prijszoeker, pakkettabellen, productpagina's, bestelformulier, 34 leveranciersfoto's zonder naam of watermerk, leveringsband en magazijnmozaïek.
  - Logo-stijlen per merk; lettertypes zelf gehost.
  - Alleen goedgekeurde merknamen als zustermerk.
  - Eigenaar keurde KeukensVoordeel goed; PleisterwerkVoordeel, OndernemersVoordeel en HandelsVoordeel zijn niet goedgekeurd en worden niet verder uitgewerkt.
- **Agency** (`src/lib/brands.ts`, `applyBrandFocus`, eenmalig, terug te zetten via `previous_role`):
  - KeukensVoordeel is actief met 6 AI-medewerkers: bedrijfsleider, marketingmanager, marketeer (Google Ads, social media en website), B2B-manager, opspoorder en closer.
  - Social, website en onderzoek staan op pauze.
  - BadkamerVoordeel, Ramen & Deuren Voordeel en BinnendeurenVoordeel staan volledig op pauze tot vrijgave; het organigram toont ze als één regel.
- **Gecontroleerd**:
  - typecheck;
  - tests: brands 1/1, lean-team 1/1, operations 8/8, agency 10/10, team-growth 7/7;
  - browsertest office + ochtendscherm 2/2, ook gsm 375 px;
  - build; lokale agency herstart, database ok.
- **Gerepareerd**: het KBO-mappad veroorzaakte horizontaal schuiven op gsm.
- **Nog open**:
  - de domeinen (eigenaar koopt ze);
  - een mailbox per merk;
  - een Google Ads-budget voor KeukensVoordeel;
  - de B2B-mailstroom van de agency werkt nog alleen voor GevelZorg; het KeukensVoordeel-team werkt via opdrachten tot een eigen mailbox en een regel per merk er zijn.

## 24. SteigerDirect actief in de agency (28 november, avond, sessie migratie)

- **Besluit eigenaar**: "Ja, SteigerDirect ook".
- **Agency** (`src/lib/brands.ts`):
  - nieuwe stap `ensureLaterBrands`, eenmalig per merk met een eigen vlag (`brand_added_<id>`); raakt bestaande gegevens niet;
  - SteigerDirect is een eigen onderneming met een slank team van 6: bedrijfsleider, marketingmanager, marketeer (Google Ads, social media en website), B2B-manager, opspoorder en closer;
  - de opspoorder zoekt aannemers, dakwerkers, schilders, gevelbedrijven en steigerverhuurders;
  - de opdrachten bevatten de standaardprijzen van de eigenaar (staal €2.400, aluminium €6.200, rozet €3.395 per 100 m², excl. btw); grotere afnames gaan naar de eigenaar voor een prijs op maat;
  - de leverancier wordt nergens genoemd;
  - geen advertentiebudget (0) en geen automatisch AI-werk tot de eigenaar dat vrijgeeft.
- **Gecontroleerd**:
  - typecheck;
  - tests: brands 2/2, lean-team 1/1, agency 10/10, operations 8/8, team-growth 7/7, kbo 4/4;
  - browsertests 3/3 op een wegwerpdatabase (organigram: drie closers, twee marketeers, SteigerDirect actief, de drie andere merken op pauze);
  - build; lokale agency herstart, database ok.
- **Niet gecontroleerd**: het organigram op de echte lokale database. Daarvoor moet de eigenaar zich aanmelden. Het team wordt aangemaakt bij de eerste aanmelding.
- **Nog op pauze**: Ramen & Deuren Voordeel, BadkamerVoordeel en BinnendeurenVoordeel. Ramen & Deuren heeft een live voorlopige website; het team gaat pas aan na een besluit van de eigenaar.
- **Nog open voor SteigerDirect**:
  - het domein steigerdirect.be: volgens DNS Belgium nog vrij, dus nog niet geregistreerd op naam van de eigenaar;
  - een mailbox;
  - een Google Ads-budget.

## 25. Ramen & Deuren Voordeel vrijgegeven in de agency (28 november, avond, sessie migratie)

- **Besluit eigenaar**: "Ja, ramen en deuren".
- **Agency** (`src/lib/brands.ts`): nieuwe stap `releaseBrands`, eenmalig per merk (`brand_released_<id>`) en terug te zetten via `previous_role`.
  - Er werken 6 medewerkers: Stijn Van Damme (bedrijfsleider), Laura Mertens (marketingmanager), Arne Jacobs (marketeer voor Google Ads, sociale media en website), Leen Van den Broeck (B2B-manager), Nick Hendrickx (opspoorder) en Glenn Michiels (closer).
  - Social, website en onderzoek blijven op pauze, met hun geschiedenis bewaard.
- **Rechtgezet**: de agency beschreef het merk met houten en volledig aluminium ramen. Dat aanbod bestaat niet. Bedrijfsomschrijving en opdrachten volgen nu de website:
  - pvc-ramen van 76 en 88 mm;
  - pvc-ramen met een aluminium buitenkant;
  - hef-schuifdeuren, voor- en achterdeuren;
  - geen showroom, de fabriek wordt niet genoemd en er zijn geen verzonnen prijzen of garanties.
- **Gecontroleerd**:
  - typecheck;
  - tests: brands 2/2, lean-team 1/1, agency 10/10, operations 8/8, team-growth 7/7;
  - browsertests 3/3 op een wegwerpdatabase: vier closers en drie marketeers; Keukens, Steiger en Ramen & Deuren actief; Badkamer en Binnendeuren op pauze;
  - build; lokale agency herstart, database ok.
- **Niet gecontroleerd**: het organigram op de echte lokale database. Dat wordt bijgewerkt bij de eerste aanmelding van de eigenaar.
- **Nog open**:
  - het domein ramen-en-deurenvoordeel.be;
  - een mailbox;
  - een Google Ads-budget;
  - de vier open vragen van de websitesessie voor Ramen & Deuren.

## 26. Alle 9 ondernemingen in de agency, hulpchats per post (28 november, avond, sessie migratie)

- **Opdracht eigenaar**: "laat ons nu alle 9 partijen onderbrengen in de agency … stel meerdere chats aan per post onder jou", later aangevuld met online diensten (websites, copywriting), online verdienmodellen en de koophandel met import en export.
- **In de agency** (`src/lib/brands.ts`, `src/components/today-screen.tsx`):
  - BadkamerVoordeel en BinnendeurenVoordeel zijn vrijgegeven, elk met 6 medewerkers. Ze beloven geen termijnen, merken of prijzen zolang er geen vaste plaatser of leverancier is.
  - Pleisterwerken is erbij als 7e onderneming, met een werknaam (de eigenaar kiest de naam nog) en 6 medewerkers. Elke gevelaanvraag wordt afgestemd met GevelZorg.
  - De closer stelt per merk zijn eigen vraag: de steigervraag blijft bij SteigerDirect.
  - Online diensten en de handel met import en export bestonden al als **De Lille Ventures** (005): 2 divisies, 10 afdelingen, ±70 profielen. Ze zijn niet dubbel gebouwd. Het organigram toont ze nu als blok, met een link naar `/ventures`.
  - De lokale klok draait voortaan ook de Ventures-ronde (`src/lib/local-clock.ts`, op vraag van de Ventures-chat). Na nalezing: alleen de gratis TED-bron, maximaal 8 taken per 10 minuten, alleen op de lokale database, geen betaald model en geen contact.
- **Hulpchats onder deze chat**:
  - `sites-bad-binnen`: sectorsites voor badkamers en binnendeuren;
  - `marketing-start`: per merk een Google Ads-plan (op pauze) en socialeplanning met budgetvoorstel;
  - `online-handel`: welke Ventures-afdelingen eerst, plus naam- en sitevoorstellen;
  - `ventures-005`: Ventures laten werken in de agency;
  - `ramen-deuren` (bestaand).
- **Voor de eigenaar**:
  - `docs/DOMEINEN-TE-KOPEN.md`: afvinklijst, 5 domeinen nu te kopen, 3 namen nog te kiezen;
  - `docs/MAILBOX-DRAAIBOEK.md`: wat de eigenaar doet en wat Claude daarna doet;
  - plan: `migration/PLAN_ALLES_DRAAIEND_2026-11-28.md`.
- **Gecontroleerd**:
  - typecheck;
  - tests: brands 2/2, lean-team 1/1, operations 8/8, team-growth 7/7; agency 10/10 bij de tweede poging (de eerste poging liep vast op geheugentekort, ±1 GB vrij);
  - browsertests 3/3 bij de tweede poging (de eerste crashte de browser bij 370 MB vrij geheugen);
  - build; agency herstart, database ok.
- **Incident**: een halfafgewerkt testbestand van de Ventures-chat brak de build. Daardoor stond de agency ±1 minuut uit. Het autostartscript heeft zelf opnieuw gebouwd; de Ventures-chat herstelde de fout (43bd71e).
- **Nog open**:
  - het Postvak werkt alleen voor GevelZorg; mailboxen per merk bouwen is de volgende stap;
  - de domeinen, de namen voor pleisterwerken en handel/diensten, het advertentiebudget per merk en de ondernemingsgegevens: allemaal van de eigenaar;
  - het organigram op de echte database is nog niet bekeken (aanmelding van de eigenaar nodig).

## 27. De Lille Ventures als werkende AI-onderneming in de agency (28 november, ±19.00, sessie Groeiplan)

- **Opdracht eigenaar**: "Ja, bouwen" op `migration/GROEIPLAN_2026-11-24.md` §5c. Volgens die paragraaf wordt 005 een samenwerkende AI-onderneming, niet "Claude doet alles in de chat".
- **Vastgesteld vóór het bouwen**: de Ventures-module (`/ventures`, 72 profielen, TED, kasboek) zat al in de agency (§21). Ze voerde wel alleen vaste software uit, zonder AI-model (zie `docs/online-handel/businessmodel.md`). Daarom is er niets dubbel gebouwd. Ventures krijgt nu echte AI-medewerkers in de bestaande agency-motor.
- **Gebouwd** (`src/lib/ventures-company.ts`):
  - onderneming `de-lille-ventures` met 12 AI-medewerkers, eenmalig aangemaakt (instelling `ventures_company_v1`):
    - directeur Elena Maes;
    - controleur en compliance Ilse Coene;
    - vijf teams van één manager en één uitvoerder:

      | Team | Manager | Uitvoerder |
      | --- | --- | --- |
      | Online opdrachten en copywriting | Elias Van Hove | Simon Goossens |
      | Dropshipping | Nora Bos | Lina Verhelst |
      | Handel tussen landen | Mira De Sutter | Niels Bekaert |
      | YouTube (nieuw) | Lotte Van Rompaey | Jasper Nys |
      | Aanbestedingsradar | Idris Hermans | Niels Claes |

  - per team staan het verdienmodel, de stopregel ("test geslaagd = …") en wat de eigenaar moet regelen in de instructies;
  - harde regels in elk profiel:
    - de AI verstuurt, publiceert, koopt, betaalt, tekent of meldt niets aan;
    - handel: elke betaling keurt de eigenaar goed in de bankapp; eerst komt het voorschot van de koper binnen, dan de keuring, pas dan het voorschot aan de verkoper;
    - YouTube: niets kopiëren of herposten en geen reeks extra kanalen;
    - dropshipping: alleen producten met EU-documenten;
  - advertentieplafond 0 voor alle 6 afdelingen.
- **Samenwerking en sturing**:
  - de bestaande managerinitiatieven (`team-growth.ts`) werken nu per onderneming: het bedrijf en de titel volgen de manager;
  - Ventures-managers kunnen naast hun eigen uitvoerder ook de gedeelde controleur inzetten;
  - Ventures-medewerkers krijgen een startmindset.
- **Dagritme** (`office-operations.ts`):
  - hoogstens één Ventures-ronde per Belgische dag, alleen tijdens de kantooruren en als de algemene managerautonomie aanstaat;
  - de vijf teams komen om beurten aan bod, dus elk team één keer per vijf dagen;
  - per ronde hoogstens USD 0,40, via de bestaande reservering in `budget.ts` en binnen het dagplafond van USD 4 van de hele agency;
  - **staat standaard UIT**: de eigen Ventures-limieten staan op EUR 0 en het AI-budget voor 005 is een besluit van de eigenaar (§5c). Aanzetten (instelling `ventures_autonomy`, `setVenturesAutonomy(true)`) gebeurt pas na zijn ja. Gesprekken met en opdrachten aan de Ventures-medewerkers werken nu al.
  - De lokale TED-planning van Ventures (elke 10 minuten, gratis, zonder AI) blijft ongewijzigd en loopt hier los van.
- **Zichtbaar**: het organigram toont Ventures als onderneming, met de live status per medewerker. Het bestaande Ventures-blok met de twee catalogusdivisies blijft ongewijzigd, zodat de e2e-test geldig blijft.
- **Koppeling met de catalogus**: Online, Market, Trading en Sales gebruiken de managers en een rol uit `src/ventures/catalogue.ts`, onder dezelfde naam. Alleen Media (YouTube) is nieuw. Het schema `ventures` is niet aangeraakt.
- **Gecontroleerd**:
  - typecheck geslaagd;
  - tests, één bestand tegelijk:
    - nieuw: `tests/ventures-company.test.ts` 3/3 (12 medewerkers, eenmalig, unieke namen, ronde ≤ USD 0,40, één per dag, team plus controleur, pauze werkt);
    - bestaand: brands 2/2, team-growth 7/7, today-brief 2/2, lean-team 1/1, operations 8/8, agency 10/10;
    - in team-growth is de verwachting voor het aantal mindsets aangepast van 23 naar 35 (23 plus 12 Ventures).
- **Niet zelf gedaan**: `next build`, de browsertest en de herstart van 3100. Die doet de migratiesessie, op haar vraag, omdat de pc maar 6 GB geheugen heeft. Een eigen proefbuild in `.next-e2e` is gestopt voor ze klaar was.
- **Nog nodig van de eigenaar**: een ja op "Ventures-rondes aan, hoogstens USD 0,40 per dag binnen de USD 4". Daarnaast per spoor de accounts: freelanceplatform, Shopify, YouTube-kanaal, een verzendmailbox voor de radar en de factuurentiteit. Tot dan werken de teams alleen intern.

### §27 aanvulling: eigenaarsbesluiten 28 november ±19.10
- **"Ja, zet aan"**: de Ventures-rondes staan aan (instelling `ventures_autonomy`). `applyVenturesDecisions` legt dat eenmalig vast (`ventures_decisions_v1`), zodat een latere pauze van de eigenaar nooit overschreven wordt. De grens blijft: één ronde per dag, om beurten, hoogstens USD 0,40, binnen de USD 4. De algemene knop "Zelf initiatief pauzeren" stopt ook Ventures.
- **"Dropshippen eruit halen"**: het dropshippingteam is uit de Ventures-onderneming gehaald.
  - Er blijven 10 AI-medewerkers: de directeur, de controleur en vier teams (online opdrachten, handel, YouTube en de aanbestedingsradar).
  - Wie de teams al in een database had, houdt het dropshippingteam omkeerbaar gepauzeerd (`reserve`).
  - De Dropshipping-afdeling in de 005-catalogus blijft als archief bestaan.
- **Opnieuw gecontroleerd**: typecheck; ventures-company 3/3, team-growth 7/7 (mindsets 23 + 10), brands 2/2.
- **Nog niet live**: de lokale app draait de build van 18.14. Na de herbouw door de migratiesessie maakt de eerste snapshot de onderneming aan en zet de besluiten. De eerste ronde volgt in de eerstvolgende kantooruren (07.30–19.30) waarin de werkdag en de managerautonomie aanstaan.

### §27 aanvulling: IronDeal en PunchSite (28 november, avond)
- **Eigenaarsbesluit** (via de sessie Online handel): handel heet **IronDeal**, websites en teksten heet **PunchSite**. Zet ze actief, zodat alleen nog het gekochte domein en het mailadres ontbreken.
- **In de agency** (`applyVenturesBrands`, eenmalig, ook voor bestaande installaties; instelling `ventures_brands_v2`):
  - afdelingen "IronDeal · Handel tussen landen" en "PunchSite · Websites en teksten"; nergens nog "De Lille" als publieke teamnaam;
  - de regels uit `docs/online-handel/team.md` zitten in de profielen:
    - schriftelijke vraag of mandaat vóór zoekwerk;
    - hoogstens drie kandidaten, alle kosten apart;
    - geen grondstoffen, hout, hooi of schroot;
    - geen geld of goederen op naam van de onderneming;
    - vaste pakketten, en elke oplevering eerst naar de eigenaar;
    - geen nepbeoordelingen of overgenomen teksten;
  - drie extra rollen uit de catalogus:
    - Simon Bekaert (leverancierscontrole IronDeal);
    - Jules Bekaert (klanten en deals IronDeal);
    - Jules Goossens (klanten en verkoop PunchSite);
  - Ventures heeft nu **13 AI-medewerkers**.
- **Voorrang:** de rondes volgen een cyclus van zes dagen. IronDeal en PunchSite krijgen elk 2 rondes, YouTube en de aanbestedingsradar elk 1. Het blijft één ronde per dag, hoogstens USD 0,40.
- **Gecontroleerd:** typecheck; ventures-company 3/3, team-growth 7/7 (mindsets 23 + 13), brands 2/2. Het aantal mindsets in de e2e-test `tests/e2e/team-growth.spec.ts` (een aanpassing van de migratiesessie) staat nu op 23 + 13.
- **Nog nodig van de eigenaar:** de domeinen en de mailboxen. Tot die er zijn, wordt niets verzonden of gepubliceerd.

## 28. Alle 7 merksites live op eigen domein met eigen mailadres (29 november, sessie migratie)

- **Domeinen:** OVH-bestelling (7 domeinen, één betaling door de eigenaar). Nameservers staan op Vercel; DNSSEC is uitgezet bij OVH zodat de overstap kon. Omdat provider- en gsm-caches nog naar de OVH-parkeerpagina wezen, verwijst ook de OVH-zone van elk domein nu naar Vercel (A 76.76.21.21, www CNAME cname.vercel-dns.com, MX smtp.google.com, SPF Google). Oude cache-antwoorden verlopen binnen een uur.
- **Gecontroleerd (29 november):** OVH, Google DNS en Cloudflare geven voor alle 7 Vercel-adressen. Elk van de 14 adressen (met en zonder www) geeft https 200 en toont `info@<eigen domein>`: steigerdirect.be, keukensvoordeel.be, ramen-en-deurenvoordeel.be, badkamervoordeel.be, binnendeurenvoordeel.be, punchsite.be, irondeal.eu. Voor irondeal.eu is het certificaat bij Vercel apart aangevraagd.
- **Google Workspace:** alle 7 domeinen geverifieerd als secundair domein, Gmail geactiveerd. info@ en algemeen@ van de 6 .be-domeinen staan als alias op info@gevelzorg.be (gecontroleerd). Ook info@ en algemeen@irondeal.eu staan erop (na herladen gecontroleerd): 14 aliassen. Blijft een site op de eigen pc of gsm nog de OVH-pagina tonen, dan komt dat door een oude kopie bij de provider (Telenet: nog tot ±45 min op 29 november); www.<domein> werkte meteen.
- **Nog nodig van de eigenaar:** (1) app-wachtwoord voor info@gevelzorg.be maken en `Zorg-merken/scripts/zet-mailwachtwoord.ps1` uitvoeren, anders mailen de contactformulieren nog niet; (2) automatische verlenging van de domeinen aanzetten bij OVH. Sites blijven noindex tot de ondernemingsgegevens ingevuld zijn.
- **Zichtbaar op Google (eigenaar 29 november: "dit moet nu direct online en zichtbaar zijn"):** alle 7 sites staan nu op indexeerbaar, met als ondernemingsgegevens Gevelzorg bv, BE 0799.832.009 (zoals op gevelzorg.be; de merken zijn handelsnamen). Zorg-merken commit 1243cf3, tests 21/21, live gecontroleerd: geen noindex, robots.txt laat alles toe met sitemap, canonical op het domein zonder www. In Google Search Console zijn alle 7 als domein toegevoegd (automatisch geverifieerd) en is de sitemap ingediend: keukens 27, steigerdirect 25, ramen 32, badkamer 27, binnendeuren 26, punchsite 8 pagina's gelezen. irondeal.eu gaf eerst "kan niet ophalen" (oud OVH-adres in Googles cache); Google probeert opnieuw. Opnemen in de zoekresultaten duurt bij Google meestal enkele dagen.
- **Domeinen naar Vercel verhuizen (vraag eigenaar 29 november):** niet mogelijk. Vercel ondersteunt .be en .eu niet als registrar (gecontroleerd in Vercels eigen lijst van ondersteunde extensies). Ook niet nodig: de DNS van alle 7 draait al volledig bij Vercel; OVH is alleen de registratie. Wat nog naar OVH wijst, is een oude kopie bij Telenet. www.<domein> werkt overal.
- **Telenet-controle (29 november, 02.15 tot 02.20, eigen pc op Telenet-wifi, lokale cache gewist):**
  - Delegatie: de 6 .be-domeinen staan bij DNS Belgium op ns1/ns2.vercel-dns.com. irondeal.eu staat bij EURid nog op dns17/ns17.ovh.net (correctie op hierboven: die DNS draait dus bij OVH). Geen van de 7 heeft nog een DNSSEC-sleutel (DS) bij het register.
  - Rechtstreeks gevraagd geven dns17.ovh.net en ns17.ovh.net voor alle 7 A 76.76.21.21 (TTL 300); ns1/ns2.vercel-dns.com geven Vercel-adressen. De OVH-zonewijziging is dus echt toegepast; geen IPv6-adres (AAAA) dat nog naar OVH wijst. MX van alle 7 is smtp.google.com.
  - Oorzaak van 213.186.33.5: Telenet werkt met een groep resolvers met elk een eigen cache. Sommige hadden de oude OVH-parkeerpagina nog bewaard van vóór de zonewijziging. Die laatste oude antwoorden (punchsite.be, steigerdirect.be, irondeal.eu, TTL 1 tot 13 s) verliepen om 02.15.50 en kwamen meteen terug als 76.76.21.21. Telenet-resolvers die de oude .be-delegatie nog kennen (geldig tot 24 uur), vragen OVH; die geeft nu ook het juiste adres. Daarom de OVH-zones minstens tot 1 december zo laten staan, niet wissen.
  - Daarna 420 vragen aan 195.130.130.5 en 195.130.131.5 (14 adressen × 15 rondes): 0 keer 213.186.33.5.
  - Alle 14 adressen via Telenet: https 200 met `info@<eigen domein>` in de pagina, ook rechtstreeks via 76.76.21.21; http geeft 308 naar https.
  - irondeal.eu naar ns1/ns2.vercel-dns.com zetten kan nu (geen DS meer), maar is bewust niet gedaan: de OVH-zone werkt, en een nieuwe overstap geeft opnieuw een periode met gemengde caches.
  - Ziet de eigenaar op gsm of pc nog de OVH-pagina, dan is dat een kopie in het toestel of de browser: tabblad sluiten, vliegtuigmodus aan en uit, of een privévenster.

## 29. Postvak via Google Workspace (29 november, sessie migratie)

- **Gebouwd (commit 166a4f0):** derde mailprovider `google` naast JouwWeb en Zoho: vaste servers imap.gmail.com 993 en smtp.gmail.com 465, aanmelden als info@gevelzorg.be (de Workspace-gebruiker met alle merkaliassen), versturen alleen als het eigen merkadres. Nooit verbonden Zoho-rijen gaan vanzelf naar Google; GevelZorg zelf blijft op JouwWeb. Eén app-wachtwoord verbindt in één keer alle merkmailboxen (eerste aanmelding wordt eerst gecontroleerd, dus een fout wachtwoord wordt één keer geprobeerd). Websiteaanvragen (onderwerp "Offerteaanvraag …", van ons eigen verzendadres, klant in Reply-To) komen nu binnen met de klant als afzender, bij het juiste merk, voor Brecht; vroeger werden ze als eigen mail stil opzijgezet.
- **Gecontroleerd:** typecheck; company-mail 10/10, communications 13/13, irondeal-sourcing 7/7, auto-outreach 7/7, brands 2/2, security-origin 2/2. Lokale agency herbouwd en herstart (er draaide nog een oud proces op 3100); Postvak toont per merk "Google Workspace · Nog te verbinden" met het nieuwe formulier. Er is niets verstuurd en niets echt verbonden.
- **Nog nodig van de eigenaar:** (1) app-wachtwoord van info@gevelzorg.be maken; hetzelfde wachtwoord in het Postvak ("Mailbox verbinden" bij een merk) en in `Zorg-merken/scripts/zet-mailwachtwoord.ps1` voor de websiteformulieren; (2) in Gmail (info@gevelzorg.be), Instellingen, Accounts, "Mail sturen als": de 7 info@-merkadressen toevoegen, anders vertrekt merkmail als info@gevelzorg.be. Het Gmail-venster daarvoor opent buiten Claudes tabbladen. (3) Na de overstap van maandag 06.30 de mailboxen in de online agency verbinden en een testmail laten klaarzetten.

## 30. Overstap online voorbereid (29 november, ±02.45 tot 03.05, sessie overstap)

- **Rolverdeling:** deze sessie voert de Claude-stappen van het draaiboek (HOSTING-PLAN §9) uit; de sessie online-hosten doet geen uitrol en geen env-wijziging op `agency-de-lille` (schriftelijk afgesproken). Productie-uitrol alleen na het letterlijke "eindcontrole akkoord" van de eigenaar.
- **Gecontroleerd:**
  - Vercel `agency-de-lille`: alle 16 databasevariabelen staan nog op alleen Production (`vc env ls`). Ontbrekend in productie: `VENTURES_WORKER_SECRET`, `VENTURES_CONTROL_SECRET`, `VENTURES_SCHEDULE`, `AGENCY_STATUS_TOKEN`, `BETTER_AUTH_URL`.
  - Build en typecheck **remote** op `agency-de-lille-staging` (preview, zonder variabelen): eerst de werkmap, daarna een schone `git archive` van commit 522acce. Beide READY, TypeScript zonder fouten (de typecheck dekt ook `scripts/` en `tests/`). Dit is meteen de proef van de uitrolwerkwijze voor maandag: altijd vanuit een schone export van één commit, nooit vanuit de gedeelde werkmap (daar staat ander, onaf werk van parallelle sessies).
  - Tests: hosting-reconcile 8/8, hosting-merge 4/4.
  - Lokale agency op 3100: `/api/status` database `ok`, `/login` 200. Draait de build van 01.59 (zonder de PunchSite-prijzen van af471c4; die komen online mee met de uitrol). Niet herbouwd: lokaal bouwen kan niet met het vrije geheugen.
- **Niet gelukt:** lokale typecheck en de andere testbestanden. Node crashte op geheugentekort (250 tot 350 MB vrij, door de vele open Claude-sessies). Dat zijn geen codefouten; de remote build dekt de typecheck.
- **Gevonden en hersteld (commit 522acce):**
  - `settings` ging nooit mee bij het samenvoegen. Daardoor zouden de eenmalige stappen (merken, slank team, Ventures, IronDeal, PunchSite-prijzen) online opnieuw lopen. `releaseBrands` plakt dan de instructies een tweede keer achter de opdracht van elke merkmedewerker: langere prompts, meer AI-kosten. Nu gaan die "al gedaan"-vlaggen vanzelf mee als ze online ontbreken.
  - Eigenaarsbesluiten in `settings` (Ventures aan, managerautonomie, mailregels per merk, adressen voor overdracht) kunnen nu mee met `-Instellingen <lijst>`, alleen bij naam en na het ja van de eigenaar.
  - Volgorde in het draaiboek: de schemastap maakt online standaardinstellingen aan en past `manager_goals` aan. Na de telling zou dat een driftstop geven. Nu komt eerst het schema, dan de telling.
- **Let op voor de eigenaar:** online geldt het AI-dagplafond dat in de productiedatabase staat (standaard USD 2). Lokaal staat USD 4 sinds 27 november. `office_policy` gaat niet vanzelf mee; de eigenaar kiest.
- **Ingepland:** voorcontrole maandag 06.15 door de sessie online-hosten (alleen lezen, eindigt met "Klaar voor 06.30: JA/NEE"); nacontrole van de dagplanning 07.42 door deze sessie. Beide werken alleen zolang de Claude-app open blijft.
- **Opnieuw geprobeerd (29 november, later):** lokale typecheck en tests niet gestart: 174 MB vrij, een poging zou crashen. De remote typecheck van 522acce blijft het bewijs.

## 31. AI-kwaliteit: menselijker, eigen rol, gedeeld geheugen, zelfcontrole (29 november, ±02.40 tot 03.30, sessie AI-kwaliteit)

- **Vraag eigenaar:** zitten de juiste AI erachter, kunnen ze menselijker en slimmer. Volledig rapport met prijzen en beslissingen: `docs/ai-kwaliteit-2026-11-29.md`.
- **Gemeten (lokale kopie, 278 resultaten, alleen GevelZorg tot 28 november):** mediaan 5,3 voorbehoudwoorden per 100 woorden, kwaliteitsscore gemiddeld 65/100; 273 van 278 rapporten zonder bron door een te strikte bronvergelijking; geheugen gaf vooral blokkadelijsten door; elke medewerker kreeg de identiteit van de hoofddirecteur; introductiemails zonder haakje en zonder vraag. Kosten 16 tot 28 november USD 6,53 (80 procent gpt-6-sol), USD 0,36 tot 0,80 per werkdag.
- **Gratis verbeterd:** `src/lib/ai-quality.ts` (eigen naam en rol, werkstijl, merkstem, zelfcontrole, kwaliteitsmeter, nuttige lessen, bronvergelijking op URL, klantteksten zonder streepjes), gekoppeld in `src/lib/agent-engine.ts`; initiatiefprompt in `src/lib/team-growth.ts` laat managers niet meer stilzitten bij ontbrekende toegang. Opgeslagen instructies en promptversies in de database zijn ongewijzigd. Geen ander model, geen andere provider, geen extra aanvragen.
- **Getest:** `tests/ai-quality.test.ts` 8/8; agency 10/10, team-growth 7/7, commercial 11/11, operations 8/8, irondeal-sourcing 7/7, communications 13/13 (team-growth en agency pas bij de tweede poging: de eerste crashte op geheugentekort, 44 MB vrij); lokale typecheck zonder fouten. Niet in de preview getoond: het effect is pas zichtbaar na echte AI-rondes, en poort 3100 wordt voor de overstap niet herbouwd.
- **Besluit eigenaar 29 november ±03.15: A, B en C ja, ingebouwd en getest (ai-quality.ts improveReport en thinkingLevel, web-research.ts searchLimit; tests 12/12 plus motortests en typecheck).** Voorstellen: A herschrijfronde zwakke rapporten ± USD 0,01/dag; B 6 in plaats van 3 zoekopdrachten ± USD 0,15 tot 0,25/dag; C denkniveau midden voor planning en controle ± USD 0,08 tot 0,16/dag; D gpt-6-astra voor het eindrapport ± USD 0,45/dag (advies: nee). Prijzen: developers.openai.com/api/docs/pricing, gelezen 29 november 2026.
- **Uitrolkandidaat bijgewerkt (29 november, sessie overstap):** HEAD 50d628e, met 7e7d030 (AI-kwaliteit) en 50d628e (Postvak: gedeelde Google-inbox per merk). Schone `git archive` remote gebouwd op staging: READY, TypeScript zonder fouten.
- **Mailboxen (afspraak met de sessie Postvak):** de lokale `AGENCY_COMMUNICATION_KEY` is niet die van productie. Lokaal versleutelde mailboxgegevens zijn online dus niet te openen. Daarom: **vóór de overstap lokaal geen mailbox verbinden**; na 06.30 verbindt de eigenaar online met een nieuw app-wachtwoord ("Mailbox verbinden" bij een merk). Bij de nacontrole kijkt Claude in het online Postvak of de GevelZorg-mailbox nog te openen is; anders opnieuw verbinden.

## 32. Merkpost echt laten werken: voorbereid, wacht op de eigenaar (29 november, ±02.40 tot 03.40, sessie Postvak)

- **Gecontroleerd:** MX (smtp.google.com) en SPF (Google) staan goed op alle 7 merkdomeinen. In Gmail van info@gevelzorg.be (Chrome, account u/1) staat bij "Mail sturen als" alleen info@gevelzorg.be en een gmail-adres, dus nog geen merkadres. Verificatie in 2 stappen staat aan, dus app-wachtwoorden kunnen; de pagina vraagt eerst het wachtwoord van de eigenaar.
- **Overstap en mailboxen:** de productiesleutel `AGENCY_COMMUNICATION_KEY` staat in Vercel als verborgen geheim (sinds 17 november, niet uit te lezen); de lokale sleutel is op 23 november apart gemaakt. Lokaal verbonden mailboxen zijn online dus niet te openen. Daarom: niet lokaal verbinden, maar maandag na 06.30 in de online agency. Doorgegeven aan de sessie overstap (die het in §30 opnam).
- **Verbeterd in de agency (commit 50d628e):** alle merkrijen lezen dezelfde Google-inbox (nu 23.713 ongelezen), en een scan nam hoogstens 10 berichten. Bij drukke post zou een merk steeds verder achterop raken. Nu zoekt de server per merk alleen mail aan het eigen adres (Gmail: deliveredto, to of cc). Tests: company-mail 11/11 (1 nieuw), communications, irondeal-sourcing en auto-outreach 27/27, typecheck zonder fouten.
- **Gerepareerd in Zorg-merken (commit ffa1e8e), `scripts/zet-mailwachtwoord.ps1`:** het oude script zou (1) in Windows PowerShell 5.1 al bij de eerste site stoppen, omdat de Vercel-tool altijd naar stderr schrijft; (2) een BOM-teken vóór het wachtwoord zetten, waardoor Gmail elke aanmelding zou weigeren (gemeten: ef bb bf vooraan, nu 16 van 16 bytes exact); (3) elke site opnieuw uploaden uit `dist` en zo een nieuwere versie van een andere sessie kunnen overschrijven. Nu bouwt het de live versie opnieuw op (`vc redeploy <domein>`), dus ook PunchSite blijft zoals de sessie online handel ze zette. Droog getest zonder iets te wijzigen.
- **Nieuw (Zorg-merken commit 6a29305):** `scripts/zet-dkim-dmarc.ps1`. Zonder DKIM is de technische afzender van merkmail info@gevelzorg.be, en de SPF van gevelzorg.be laat alleen JouwWeb toe: merkmail komt dan makkelijk in de spam. DKIM per merkdomein lost dat op zonder gevelzorg.be te wijzigen. Zelf DNS zetten mocht Claude niet (geweigerd door de toestemmingscontrole); de eigenaar voert het script uit.
- **Nog nodig van de eigenaar, in deze volgorde:**
  1. Gmail (Chrome, info@gevelzorg.be), Instellingen, Accounts, "Mail sturen als", "Nog een e-mailadres toevoegen": de 7 info@-adressen, telkens met de merknaam en "Als alias behandelen" aangevinkt.
  2. App-wachtwoord "Merksites" maken op myaccount.google.com/u/1/apppasswords en `Zorg-merken\scripts\zet-mailwachtwoord.ps1` uitvoeren.
  3. DKIM: in Google Admin per domein een sleutel maken, `zet-dkim-dmarc.ps1` uitvoeren, daarna "Verificatie starten". Voor irondeal.eu dezelfde twee TXT-records in de OVH-zone.
  4. Maandag na 06.30: een tweede app-wachtwoord "Agency" maken en in de online agency bij één merk "Mailbox verbinden" (verbindt alle 7). Twee aparte app-wachtwoorden kunnen elk apart ingetrokken worden.
- **Nog niet gecontroleerd (kan pas na die stappen):** formulier per site, inbox-scan per merk, testmail per merk met de juiste afzender. Let bij de testmail op: mail van een merk naar info@gevelzorg.be blijft binnen Google Workspace en komt dus niet in de JouwWeb-mailbox. Een testmail naar een extern adres van de eigenaar toont ook of SPF en DKIM slagen. Ook te controleren: of Gmail een formulieraanvraag (verstuurd als info@gevelzorg.be naar een eigen alias) in de Inbox zet en niet alleen in Verzonden.
- **Uitrolkandidaat opnieuw bijgewerkt (29 november, sessie overstap):** HEAD 2ac98f9, met AI-kwaliteit B en C (besluit eigenaar: 6 webzoekopdrachten voor de opspoorders, denkniveau "midden" voor planning en controle, extra ±USD 0,25 tot 0,40 per dag binnen het plafond). Schone `git archive` remote gebouwd op staging: READY, TypeScript zonder fouten. Geen schema- of `vercel.json`-wijziging sinds 50d628e. Ai-slimmer commit niets meer tot de uitrol klaar is.
- **Besluiten eigenaar (29 november ±03.30):** AI-dagplafond online USD 2 per dag; de voorgestelde instellingen gaan mee bij het samenvoegen; Claude mocht de sleutels nu al zetten. Gedaan: `VENTURES_WORKER_SECRET`, `VENTURES_CONTROL_SECRET`, `AGENCY_STATUS_TOKEN` (willekeurig, nooit getoond; de statussleutel staat lokaal in `.agency-data/geheim`, buiten Git en buiten de uitrol) en `BETTER_AUTH_URL` = https://agency-de-lille.vercel.app, alle vier alleen op Production. Gecontroleerd met `vc env ls`; databasevariabelen nog steeds alleen op Production. Er is niets uitgerold: de huidige productie (16 november) kent `/api/status` nog niet (404) en gebruikt de nieuwe variabelen pas na de uitrol.
- **Uitrolkandidaat definitief (29 november ±03.35, sessie overstap):** HEAD 3a5d15f, met AI-kwaliteit A (besluit eigenaar: een rapport met score onder 50 wordt één keer herschreven door gpt-6-luna, ±USD 0,002; de herschrijving loopt via dezelfde budgetreservering en blijft dus binnen USD 2 per dag). Schone `git archive` remote gebouwd op staging: READY, TypeScript zonder fouten. Geen schema- of `vercel.json`-wijziging. Ai-slimmer commit niets meer tot de uitrol klaar is.

### PunchSite: bestellingen automatisch in de agency (29 november)
- Nieuwe geplande mailbox `bestellingen@punchsite.be` naast `info@punchsite.be` (nog niet verbonden; het adres moet als alias in Google Workspace bestaan).
- `src/lib/punchsite-orders.ts`: bestelmail van de website, hoogstens USD 0,40 per bestelling en 5 per dag; Jules Goossens neemt door, Simon Goossens maakt de eerste opbouw; dossier en antwoordconcept wachten op de eigenaar. Alleen betaalde bestellingen starten vanzelf (`startDecision`, besluit eigenaar 29 november).
- Gecontroleerd: gerichte mailtests en typecheck slagen, met nepmail en nep-AI. Niet gebouwd, niet uitgerold, niet met echte mail getest.

### PunchSite: advertentiekant uitgewerkt (29 november, ±17.00, sessie advertenties PunchSite)
- Plan: `docs/online-handel/advertenties-punchsite.md` (stand, rekensom, voorwaarden, meting, campagne, gratis kanalen, beslissingen).
- Gecontroleerd: punchsite.be live met publieke prijzen; `/bestellen` en `/api/bestel` geven live 404 (bestellen staat uit, `PUNCH_BESTELLEN`); geen advertentiemeting op de site; zoekvolumes en biedingen uit Google Keyword Planner (België, Nederlands): "website laten maken" 1.000/maand, bod €4,68 tot €12,14.
- Oordeel: één bestelling via advertenties kost naar schatting €130 à €270 aan klikken, tegenover €175 voor Basic. Geen advertentie-euro vóór bestellen live, meting, apart budget van de eigenaar en een vaste opvolging.
- Niets aangemaakt of gewijzigd in Google Ads, niets uitgegeven, niets op de site gewijzigd.

## 31. Adres van de agency (29 november, sessie migratie)

- agencydelille.be stond sinds 15 november als naam in Vercel (op het project, www), maar is nooit geregistreerd: DNS Belgium geeft "AVAILABLE".
- agencydelille.com: op uitdrukkelijk ja van de eigenaar besteld bij Vercel (USD 6,99, automatisch verlengen aan), bestelling 01M8M0MKHS4EGWMJNRNCA5358D. Mislukt met "payment-failed" op de kaart van het team; niets aangerekend en niet opnieuw geprobeerd.
- Keuze eigenaar daarna: gratis subdomein. agency.gevelzorg-b2b.com staat op het project agency-de-lille (gevelzorg-b2b.com is al van de eigenaar bij Vercel) als 307-doorverwijzing naar https://agency-de-lille.vercel.app. Gecontroleerd: komt uit op /login met status 200. Bewust een doorverwijzing: de aanmelding (Better Auth) aanvaardt alleen de eigen hoofdoorsprong (BETTER_AUTH_URL), dus aanmelden rechtstreeks op een tweede adres zou mislukken. Geen code gewijzigd, geen deploy.
- **Regel voor de uitrol (29 november ±17.20, sessie overstap):** productie komt alleen uit een schone `git archive` van één vaste commit, nooit uit de werkmap. Niet-vastgelegd werk (dashboard, Postvak-scherm, organigram, factuurhaak `invoice-orders.ts` en de wijzigingen in `office.tsx`, `layout.tsx`, `route.ts`, `agent-engine.ts`) gaat dus niet mee. De sessie overstap is niet de eigenaar van dat werk.
  - Laatste remote build: 21c130b (met de PunchSite-bestellingen en -facturen van online-handel): READY, TypeScript zonder fouten. Kandidaat is de laatste commit van vóór 06.15 die zo gebouwd is. Komt er later nog een commit bij, dan bouwt Claude die eerst opnieuw remote, of rolt de vorige gecontroleerde commit uit.
  - Schema: het niet-vastgelegde werk bevat geen schemawijziging; de schemastap vanuit de werkmap is dus gelijk aan de commit. De nieuwe tabel `sales_invoices` (556206a) maakt de app pas bij gebruik aan. Lokaal bestaat ze nog niet (3100 draait de build van 01.59), dus het samenvoegen loopt er niet op vast. **3100 niet herbouwen vóór de overstap.**
- **Besluit eigenaar (29 november, avond): advertentiebudget PunchSite.** €0 tot de eerste betaalde bestelling; daarna per maand hoogstens 50% van de betaalde PunchSite-omzet excl. btw van de vorige maand, met als bovengrens €150/maand (€5/dag). Stopregel: €100 zonder bestelling = pauzeren; kost per bestelling boven de gemiddelde orderwaarde = budget halveren. Los van de €300/maand, die alleen voor GevelZorg geldt. Een campagne starten blijft pas na de eindcontrole van de eigenaar.

## 33. AI-medewerkers als team per onderneming (29 november, avond, sessie teamwerking)

Opdracht eigenaar: per onderneming de hele medewerkersflow nazien, menselijker en communicatiever maken, en de medewerkers echt als team laten samenwerken voor resultaat.

**Wat in de code fout zat.** Bij een initiatiefronde of gewone opdracht werkten de specialisten na elkaar, maar ze zagen elkaars werk niet. Alleen de volledige GevelZorg-activering gaf teambijdragen door. De closer schreef dus mails zonder de lijst van de opspoorder te zien. De volgorde hing af van GevelZorg-namen, waardoor bij IronDeal de controleur vóór de aanbodscanner kon komen en bij de merken de closer en de onderzoeker op gelijke voet stonden. Niemand wist bij naam wie zijn collega's waren of aan wie hij overdroeg. De manager vatte alles nog eens samen: een rapport over rapporten.

**Wat nu werkt (zonder extra AI-aanvragen).**
1. Vaste werkketen voor elke onderneming (`src/lib/team-flow.ts`): eerst zoeken, dan uitzoeken, controleren, schrijven, en als laatste toetsen. Voorbeelden: GevelZorg doet opspoorder, benaderingsonderzoeker, closer. De merken doen opspoorder, closer. IronDeal doet aanbodscanner, leverancierscontrole, deals, controleur. Bij marketing komen de websitecijfers vóór Ads en social.
2. Elke medewerker kent zijn team bij naam: leidinggevende, wie hij aanstuurt en zijn directe collega's, binnen zijn eigen onderneming. Gepauzeerde profielen tellen niet mee.
3. Elke specialist krijgt het werk van wie vóór hem kwam (zonder de bronnenlijst nog eens te herhalen), plus de berichten die aan hem gericht zijn, en hoort wie na hem komt.
4. Elk resultaat sluit af met een kort overdrachtsbericht (`teamNote`, hoogstens 400 tekens) aan de volgende collega. De laatste in de rij richt het aan de manager, en de manager aan de bedrijfsdirecteur. Het bericht staat in het resultaat onder "Overdracht aan …" en wordt opgeslagen als activiteit `team_message`.
5. Manager: geen samenvatting meer van de bijdragen. Alleen besluiten (wat gaat door, wat stopt, wat de eigenaar beslist), per persoon bij naam wat goed was, wat beter moet en de volgende actie met een tastbaar resultaat, plus één teamafspraak (`lesson`). Die afspraak komt via het gedeelde teamgeheugen bij de hele afdeling terecht. Specialisten moeten een tastbaar resultaat opleveren (lijst, concepten, cijfers met besluit), geen beschouwing. Afgestemd met de dashboardsessie.
6. Initiatiefronde: de manager plant de acties als één ketting voor hetzelfde resultaat en zet bij naam in elke opdracht van wie de input komt.
7. Zichtbaar: het nieuwe paneel **Teamoverleg per onderneming** onder "Managers aan het stuur" toont de echte overdrachtsberichten, gegroepeerd per onderneming. Zonder rondes staat er eerlijk "nog geen overdrachtsberichten".

**Ongewijzigd.** Budgetten (USD 2 automatisch per Belgische dag, plafond per ronde), verzendregels, bevoegdheden en provider (OpenAI) blijven zoals ze waren. Berichten tussen medewerkers zijn gegevens, nooit instructies. Er wordt niets verzonden of gepubliceerd.

**Controle.** `tsc --noEmit` slaagt. De teamtests (team-flow, team-growth, ai-quality, brand-rounds, ventures-company, lean-team) slagen: 30 van 30. De volledige reeks telt 155 tests. Twaalf daarvan (agency, brand-rounds, company-mail) vielen eerst uit omdat PGlite geen geheugen kreeg ("Array buffer allocation failed") terwijl acht sessies tegelijk draaiden. Apart opnieuw gedraaid slagen ze alle drie. De nieuwe test `tests/team-flow.test.ts` bewijst drie dingen in een echte lokale database met een nep-AI. De opspoorder gaat vóór de closer, ook als de manager andersom plande. De closer ziet Sofie's werk en haar bericht. De overdracht staat per onderneming in het teamoverleg.

**Open.**
* Het paneel is niet in de browser bekeken. De lokale agency op poort 3100 luistert niet meer sinds ±17.20, en een nieuwe build zou de `.next`-map delen met andere sessies die nu bezig zijn.
* De eerste echte overdrachtsberichten verschijnen pas na de eerstvolgende ronde met AI-tegoed.
* "Geen nieuw rapport zonder nieuwe gegevens" per rol staat bewust nog niet in deze wijziging; voor marketing in de commerciële ronde bestaat het al.

## 33. Nieuw uiterlijk: commandocentrum, piramide per onderneming, ingebouwde mailbox (29 november, ±17.00 tot 17.45, sessie dashboard-redesign)

- **Vraag eigenaar:** alleen het uiterlijk moderner, futuristischer en overzichtelijker; per onderneming een piramide (wie staat waar, wie communiceert met wie); een complete mailbox per afdeling en adres; een all-in dashboard met financiën en activiteit; AI-medewerkers op resultaat, geen rapport over rapport.
- **Gebouwd (structuur ongewijzigd, geen schema-, motor- of providerwijziging):**
  - `src/app/future.css`: donker commandodek (zijbalk), glasvlakken, kleurverlopen. Weglaten geeft de oude look terug.
  - `src/components/command-dashboard.tsx` + `src/lib/dashboard.ts` + leesroute `GET /api/agency/dashboard`: nu de startpagina. Inkomsten (agency-facturen), uitgaven (advertenties, hosting), AI-kosten (USD, niet omgerekend), wie nu werkt, lopende opdrachten, resultaten, blokkades, Postvak, en per onderneming lopend/klaar/resultaten/blokkades. Herstelkopie wordt als zodanig gemeld. Het oude overzicht staat onder "Werkdag & bediening" (`/office/overview`).
  - `src/components/org-pyramid.tsx`: op elke ondernemingspagina. Agency-directeur, bedrijfsdirecteur, managers, en elk team als blok onder zijn manager; reserve grijs. Lijnen komen uit opgeslagen opdrachten (opdrachtgever naar uitvoerder), dikte is aantal, een bewegende bol is een opdracht die nu loopt.
  - `src/components/mail-center.tsx`: "Mailbox" in het menu. Onderneming, afdeling, adres, met mappen Ontvangen, Verzonden, Concepten, Wachtrij, Spam & automatisch, Gestopt; goedkeuren, stoppen en overdragen via de bestaande acties. Het oude Postvak (verbinden, regels, WhatsApp) staat onder "Verbindingen & regels".
- **Gecontroleerd:** eigen devserver op poort 3300 met lege testdatabase (`.agency-data/claude-ontwerp`, testeigenaar uit de e2e-fixture): dashboard, piramide GevelZorg (2 managers, 19 medewerkers in 2 teamblokken), mailbox (12 adressen, alle "Koppeling nodig"), oud Postvak en Werkdag-pagina renderen. Gevonden en hersteld: PGlite weigert de kolomnaam `month` (nu `ym`). Typecheck: geen fouten in deze bestanden; `tests/dashboard.test.ts` 2/2.
- **Niet gecontroleerd:** bewegende bollen met echte opdrachten (de testdatabase heeft geen deelopdrachten zonder AI-sleutel); de echte lokale gegevens (poort 3100 luisterde rond 17.20 niet meer, niet door deze sessie herstart); geen productiebuild (te weinig vrij geheugen, 30 tot 300 MB). Niets gecommit, niets uitgerold, niets verstuurd.
- **AI op resultaat:** afgestemd met de sessie "AI medewerkersflow humanisering" (die `agent-engine.ts` bewerkt): managers vatten bijdragen niet meer samen maar geven besluiten en de volgende actie per persoon; specialisten leveren een tastbaar resultaat. Nog open: geen nieuw rapport zonder nieuwe gegevens (vraagt een invoer-vingerafdruk per rol).
- **Mailboxen "on point":** de schermen zijn klaar, maar elk adres blijft "Koppeling nodig" tot de eigenaarstappen uit §32 gedaan zijn (Gmail "Mail sturen als", app-wachtwoord, DKIM, na de overstap verbinden in de online agency).

## 34. PunchSite-studio: AI-team dat betaalde websitebestellingen bouwt (29 november, avond, sessie PunchSite-studio)

- **Opdracht eigenaar:** elke betaalde PunchSite-bestelling automatisch verwerken: factuur, bedankje en bevestiging naar de klant; een algemene AI verdeelt per sector over eigen websitebouwers; drie supervisors keuren; de klant krijgt een testview; na akkoord live op het domein; daarna een Google-review met 10% kortingsbon.
- **Gebouwd:**
  - `src/lib/punchsite-studio.ts`: de productielijn. Jules Goossens (algemene AI) kiest sector en bouwer; zes nieuwe sectorbouwers bij PunchSite (Wout Claeys bouw, Fien Desmet horeca en hotels, Ruth Vermeulen zorg en medisch, Jonas Lievens winkels en ambacht, Lore Van Acker vrije beroepen, Yana Michiels beauty en sport) plus Simon Goossens voor overige sectoren. Supervisors: Elias Van Hove (klantwens en inhoud), Ilse Coene (verzonnen feiten en sectorregels, bv. geen medische claims, 112/1733 bij zorg) en een automatische technische controle (pakketlimiet, prijzen die niet in de bestelling staan, beloftes, links, streepjes; geen AI-kosten). Eén herwerking; daarna beslist Brecht. Bestaande 23 profielen en alle andere medewerkers ongewijzigd; de nieuwe zes worden eenmalig toegevoegd.
  - `src/lib/punchsite-render.ts`: zet de AI-inhoud om in een echte statische website met een thema per sector (alles ge-escaped, geen scripts), plus ZIP-export voor de hosting.
  - Klantpagina's zonder login: `/site/<link>` (testview met knoppen "Akkoord, zet online" en "Ik wil iets anders") en `/site/<link>/review`. Alleen de hash van de link wordt bewaard; na live zetten is de oude testviewlink ongeldig.
  - Klantmails met vaste teksten (geen AI-tekst): bevestiging met factuur-PDF als bijlage, testview, live met reviewvraag, kortingsbon. Ze vertrekken alleen vanuit bestellingen@punchsite.be en alleen zolang de studioregel "automatisch" aan staat (uit te zetten in het scherm; dan worden het concepten). De AI-vraag om ontbrekende gegevens (logo, foto's) blijft een concept voor Brecht.
  - Scherm **PunchSite-studio** in het menu: wie wat doet (wie bouwt nu), stappen per bestelling, oordeel van elke supervisor, stand van elke klantmail, blokkades, en de eigenaarsacties "Bekijk site", "Download bestanden", "Staat live", "Review gezien: stuur 10%-bon".
- **Gecontroleerd:** typecheck zonder fouten; volledige testreeks 167/167; nieuwe test volgt één bestelling van onbetaald tot kortingsbon met nep-Mollie, nep-AI en nep-mailserver (factuur PS-2026-0001 als PDF-bijlage, revisieronde na afkeuring, testviewlink, akkoord, live, review, code PS10-…). Echte preview op een eigen testserver (poort 3310, testdatabase `.agency-data/claude-studio-test`, twee bestellingen gemarkeerd "testdata", gemaakt met `scripts/punchsite-studio-demo.ts`): testview op desktop en gsm, akkoord van de klant, studioscherm, "Staat live", reviewlink invullen, ZIP-download.
- **Nog niet werkend (concreet):**
  1. Mailbox bestellingen@punchsite.be verbinden (eigenaarshandeling, zie §32); tot dan wachten alle klantmails in de wachtrij.
  2. `AGENCY_PUBLIC_URL` (of de publieke agency-URL) op de online agency; lokaal kan een klant de testview niet openen, de lijn zegt dat ook.
  3. Google-reviewlink van PunchSite invullen in het studioscherm.
  4. `MOLLIE_API_KEY` op de server voor de factuur (anders: "factuur volgt apart").
  5. Live zetten op het domein van de klant doet Brecht (geen hostingkoppeling); de kortingscode wordt pas aanvaard als punchsite.be codes van de agency kan controleren. Een Google-review kan zonder Google Business Profile-koppeling niet automatisch gecontroleerd worden: Brecht klikt "review gezien".
  6. WhatsApp voor de testview: Koppeling nodig.
- **Kosten:** per bestelling 4 tot 7 korte AI-stappen met gpt-6-luna binnen het bestaande opdrachtplafond (USD 0,40) en dagmaximum van 5 automatische bestellingen; technische controle kost niets. Niets gecommit, niets uitgerold, niets echt verstuurd.
- **Sociale-media-AI in het PunchSite-team (eigenaar 29 november, avond).** Noor Peeters (`ventures-online-social`, onder Elias Van Hove) houdt Facebook, Instagram en TikTok elke dag actief: per ronde de planning voor 7 dagen (beeld of video uit het eigen materiaal, bijschrift, hashtags, tijdstip) en hoogstens één advertentievoorstel per kanaal binnen de budgetregel. Eenmalige stap `applyPunchSiteSocial` (vlag `ventures_punchsite_social_v1`, ook in de overstapvlaggen). Publiceren gebeurt via de planner van het platform; automatisch uploaden vanuit de agency staat op 'Koppeling nodig' (Meta Graph API en TikTok Content Posting API vragen elk een koppeling met de eigenaar als beheerder). Tests: ventures-company 5/5, hosting-reconcile 8/8. Niet gedaan: volledige typecheck (21 MB vrij geheugen tijdens de overstap). Niet gecommit wegens de freeze.
- **Sociale media (sessies punch-video, punch-facebook, punch-instagram, punch-tiktok):** Facebookpagina PunchSite bestaat (page_id 1560847593771207, portfolio DeliBo). 9 Instagram-beelden en de teksten voor alle kanalen staan klaar; de video's worden gemaakt met Piper (Vlaamse stem rdh, gratis). Het browserwerk wacht op vrij geheugen en op de eigen stappen van de eigenaar: aanmelden bij TikTok, en per kanaal één ja om te publiceren.

## 35. Nieuw uiterlijk live (29 november, ±20.50, sessie dashboard-redesign)

- **Opdracht eigenaar:** de nieuwe agency die hij lokaal zag nu online; de lopende overstap stoppen. Letterlijk akkoord: "eindcontrole akkoord".
- **Uitgerold:** commit `dab847a` (nieuw uiterlijk `ec3f7c2` bovenop `1b1f12a`, plus: de online schemastap maakt ook `sales_invoices` aan) met `scripts/hosting/uitrol.ps1`: schone `git archive`, eerst staging READY, dan productie READY. Alleen eigen hunks gecommit; niet-vastgelegd werk van andere sessies (PunchSite-studio, task-flow, mailbox, teamwerking) is niet mee.
- **Gecontroleerd:** `/api/status` productie `database: ok`; https://agency.gevelzorg-b2b.com/login 200 met pincodeveld; nieuw thema geladen. Niet ingelogd getest (pincode is van de eigenaar).
- **Bewust niet gedaan:** schema-stap, telling en samenvoegen van de lokale gegevens. Online staan de gegevens tot 16 november; de lokale gegevens (en de reservekopie `C:\Users\delil\AgencyBackup\voor-overstap-2026-11-29`) blijven onaangeroerd en kunnen later met `overstap.ps1` mee. Kantoorwerking en `VENTURES_SCHEDULE` niet aangezet.
- **Terugdraaien:** vorige productie-uitrol herstellen in Vercel (Instant Rollback), binnen een minuut.

## 36. Postvak doorgelicht: mail echt binnen, echt buiten, leesbaar voor de AI (29 november, avond, sessie mailbox-optimalisatie)

- **Gevonden en hersteld:**
  - Een klantmail groter dan 256 KB (gewoon bij een foto van een gevel) werd als "automatisch bericht" gemarkeerd zonder tekst; niemand zag hem. Nu leest de agency via IMAP alleen het tekstdeel; bijlagen worden nooit gedownload of geopend, wel vermeld ("2 bijlage(n) niet geopend").
  - Een mail met alleen HTML (veel websiteformulieren) gaf geen leesbare tekst. Nu platte tekst, zonder scripts, beelden of linkadressen.
  - Een verzendfout bij aanmelden, verbinding, afzender of ontvanger kwam op "onzeker" en bleef hangen. Nu: zeker niet verstuurd, dan terug naar concept met de reden, en de mailbox toont wat er mis is. Een fout nadat de tekst vertrokken is blijft "onzeker" en wordt nooit vanzelf opnieuw verstuurd.
  - Een mislukte inboxcontrole gaf altijd dezelfde melding. Nu met de oorzaak: app-wachtwoord geweigerd, sleutel van deze server past niet (lokaal verbonden, online geopend), server onbereikbaar of sleutel ontbreekt.
  - Sneller: één IMAP-vraag voor de hele reeks in plaats van twee per bericht; 25 in plaats van 10 berichten per ronde; de cursor slaat mail van andere merkaliassen over; vier merkmailboxen per ronde in plaats van twee. "Mailbox verbinden" bij Google meldt nu één keer aan voor alle aliassen in plaats van een keer per merk (minder kans op een Google-blokkade).
  - PunchSite (info@ en bestellingen@) gaat niet mee in de Google-stap en de server weigert verbinden tot de bestelverwerking hersteld en uitgerold is (afspraak met de sessie Postvak); het scherm toont "Wacht op herstel bestelverwerking".
- **AI-medewerkers lezen hun mail:** elke medewerker met een mailbox (Victor, Marie, Simon bij GevelZorg; de B2B-afsluiter per merk) krijgt bij zijn werk de mail van de laatste 14 dagen op zijn eigen adres als invoer: hoogstens 8 berichten, alleen de nieuwe tekst, links vervangen door "[link niet geopend]", gemarkeerd als onbetrouwbare gegevens. Mail die Brecht opvolgt staat erbij als "niet zelf beantwoorden". Een merk ziet nooit de mail van een ander merk.
- **Per adres zichtbaar** in Postvak, Mailbox: "Werkt", "Werkt deels" of "Koppeling nodig", met wat de agency zelf controleerde en de concrete stap die nog ontbreekt.
- **Gecontroleerd:** typecheck zonder fouten. Nieuwe `tests/mail-transport.test.ts` met een nep-IMAP- en nep-SMTP-server die de echte scan- en verzendcode doorloopt: 7/7. `tests/company-mail.test.ts` 10/12 met een nieuwe ketentest (binnenkomst, toewijzing, invoer voor de AI, gereedheid, verzendfout). Er is niets echt verbonden en niets echt verstuurd.
- **Niet groen, niet van deze sessie:** 2 tests in company-mail, 7 in irondeal-sourcing en 1 in communications (kantoortijden). Oorzaak: de niet-vastgelegde `src/lib/split-companies.ts` verhuist de afdelingen ventures-online en ventures-trading naar de nieuwe ondernemingen punchsite en irondeal, terwijl `plannedCompanyMailboxes` die mailboxen nog onder De Lille Ventures plant. Die splitsing moet de mailboxen mee verhuizen voordat ze wordt uitgerold. De kantoortijdtest (`officeTaskGate`) hoort bij een andere wijziging.
- **Niet vastgelegd:** wacht op akkoord van de eigenaar (andere sessies werken in dezelfde bestanden).

### Per adres: werkt, of werkt pas na eigenaarsstap

Nu werkt nog geen enkel adres echt: geen mailbox is verbonden. Wat de code nu doet is getest met de nep-server, niet met echte mail.

| Adres | Werkt pas na |
|---|---|
| info@keukensvoordeel.be, info@badkamervoordeel.be, info@ramen-en-deurenvoordeel.be, info@binnendeurenvoordeel.be, info@steigerdirect.be, info@irondeal.eu en de overige Google-merkadressen | (1) online overstap; (2) app-wachtwoord voor info@gevelzorg.be en "Mailbox verbinden" in de online agency (verbindt alle merken in één keer); (3) in Gmail "Mail sturen als" voor dat adres, anders vertrekt de mail als info@gevelzorg.be; (4) DKIM voor dat domein (`zet-dkim-dmarc.ps1`); (5) testmail klaarzetten, goedkeuren en de afzender bij ontvangst controleren |
| info@punchsite.be, bestellingen@punchsite.be | herstel van de PunchSite-bestelverwerking (F1/F2/F3/F8) en de uitrol daarvan; voor bestellingen@ eerst de alias aanmaken in Google Admin; daarna dezelfde stappen 2 tot 5, apart per rij |
| info@gevelzorg.be (JouwWeb) | wachtwoord van info@gevelzorg.be invullen bij "Mailbox verbinden" in de online agency, daarna testmail |
| victor@, marie@, simon@gevelzorg.be (JouwWeb) | eerst controleren of die mailboxen bij JouwWeb echt bestaan (een alias kan niet verzenden); dan wachtwoord per mailbox en testmail |
| pleisterwerken | eerst een domein en een adres |

## 36. AI-team 24/7 en nieuwe zijbalk live (29 november, avond, sessie dashboard-redesign)

- **Besluit eigenaar:** alle AI 24/7, geen werkuren meer; zijbalk overzichtelijker en soepeler.
- **Gebouwd (commit `3068c43`):** `officeOpen()` is altijd waar (intern werk, planning, rondes, inbox lezen dag en nacht); nieuw `customerHoursOpen()` (07.30–19.30) bewaakt alleen het versturen naar klanten. Dagplafond ongewijzigd (USD 2). Zijbalk is één doorlopende kolom met dunne scrollbalk.
- **Getest:** schone kopie van HEAD met alleen deze wijziging: operations, communications, team-growth, dashboard 30/30; staging READY.
- **Uitgerold** na letterlijk "eindcontrole akkoord": productie READY, `/api/status` database ok, `/login` 200, nieuwe zijbalkstijl geladen.

## 37. E-mailkoppelingen: stand per adres en eigenaarsstappen (29 november, ±21.30, sessie e-mailkoppelingen)

- **Echt gecontroleerd (DNS via 8.8.8.8):** MX en SPF van Google staan goed op keukensvoordeel.be, badkamervoordeel.be, ramen-en-deurenvoordeel.be, binnendeurenvoordeel.be, steigerdirect.be, irondeal.eu en punchsite.be. Op geen enkel merkdomein staat al DKIM (`google._domainkey`) of DMARC. gevelzorg.be: MX en SPF van JouwWeb, geen DKIM of DMARC.
- **Code (nep-IMAP/SMTP):** mail-transport, company-mail en communications samen 30/32. De 2 fouten (bestellingen@punchsite.be en info@irondeal.eu niet gepland in de test) komen van de nog lopende verhuizing van de Ventures-afdelingen naar PunchSite en IronDeal (`split-companies.ts`); de mailbox-sessie werkt in die bestanden en lost dat daar op. Deze sessie wijzigde geen code. Niets verbonden, niets verstuurd.

| Adres | Onderneming, afdeling | AI-medewerker | Provider | Ontbreekt |
|---|---|---|---|---|
| info@gevelzorg.be | GevelZorg, marketing | Brecht (opvolging) | JouwWeb | stap E |
| victor@ / marie@ / simon@gevelzorg.be | GevelZorg, B2B | Victor, Marie, Simon | JouwWeb | stap F, dan E per adres |
| info@ van de 4 Voordeel-merken, SteigerDirect, IronDeal | merk, marketing | B2B-afsluiter van dat merk | Google (alias van info@gevelzorg.be) | stappen A tot D |
| info@punchsite.be, bestellingen@punchsite.be | PunchSite, online | Jules (bestellingen) | Google | eerst herstel bestelverwerking en uitrol; bestellingen@ als alias in Google Admin; dan A tot D |
| pleisterwerken | Pleisterwerken | | geen | eerst naam en domein |

**Eigenaarsstappen, in deze volgorde (Claude controleert na elke stap):**

- **A. Mail sturen als.** Gmail van info@gevelzorg.be, Instellingen, Accounts, "Mail sturen als", "Nog een e-mailadres toevoegen": elk info@-merkadres met de merknaam, "Als alias behandelen" aan. Controle: de lijst toont alle 6 (PunchSite later).
- **B. DKIM.** Google Admin, Apps, Gmail, E-mail verifiëren: per merkdomein "Nieuw record genereren", dan `Zorg-merken\scripts\zet-dkim-dmarc.ps1` uitvoeren (irondeal.eu: TXT in OVH), daarna "Verificatie starten". Controle: `google._domainkey` en `_dmarc` gevonden per domein.
- **C. App-wachtwoord "Agency".** myaccount.google.com/apppasswords bij info@gevelzorg.be. Zelf plakken, nooit in de chat.
- **D. Verbinden online.** https://agency.gevelzorg-b2b.com, Postvak, bij één merk "Mailbox verbinden", app-wachtwoord van C. Controle: elk merk "Verbonden", inbox-scan zonder fout, één testmail per merk naar een eigen extern adres klaarzetten, goedkeuren, en bij ontvangst afzender en SPF/DKIM "PASS" nakijken.
- **E. JouwWeb.** Bij info@gevelzorg.be "Mailbox verbinden" met het JouwWeb-wachtwoord van dat adres; daarna testmail.
- **F. JouwWeb-mailboxen.** Nakijken of victor@, marie@ en simon@ echte mailboxen zijn (geen doorsturing); zo niet, eerst aanmaken (gratis binnen het pakket, anders niet doen), daarna E per adres.

Er gaat geen mail naar klanten zonder akkoord van de eigenaar. Geen DNS gewijzigd door Claude.
- **VENTURES_SCHEDULE=on** op Production gezet (29 november, op ja van de eigenaar). Werkt vanaf de volgende productie-uitrol.
- **Aanvulling (±22.00):** mailcode vastgelegd in 35c4155 (mailbox-sessie; op een schone kopie typecheck schoon, 46/46 tests). Nog niet vastgelegd en zonder eigenaar sinds de studiosessie stopte: de PunchSite/IronDeal-splitsing (`split-companies.ts` samen met de bijbehorende regels in `communications.ts`). Zonder die twee samen krijgen info@irondeal.eu, info@punchsite.be en bestellingen@punchsite.be geen mailbox; vóór een uitrol vastleggen of terugdraaien.
- **Uitgerold (29 november, na letterlijk "eindcontrole akkoord"):** commit `35c4155` (mailcode) met `scripts/hosting/uitrol.ps1` uit een schone `git archive`: staging READY, productie READY, `/api/status` 200, `agency.gevelzorg-b2b.com/login` 200. De splitsing en ander niet-vastgelegd werk zijn niet mee. Nog steeds geen mailbox verbonden: dat vraagt stap C (app-wachtwoord) en D (verbinden in Postvak) van de eigenaar, daarna A en B.
- **Verbonden (29 november, 23.43):** de eigenaar plakte zelf het app-wachtwoord bij KeukensVoordeel. Online gecontroleerd: KeukensVoordeel en SteigerDirect tonen "Aanmelding inkomend en uitgaand gecontroleerd", "Werkt deels". KeukensVoordeel inbox gelezen om 23.44 zonder fout. Ramen & Deuren, Badkamer en Binnendeuren tonen hun adres (zelfde aanmelding); hun eerste inboxscan volgt in de servercontrole. Niet verbonden: info@gevelzorg.be en victor@/marie@/simon@ (JouwWeb, eigen wachtwoord), bestellingen@punchsite.be (agency weigert tot herstel bestelverwerking). info@irondeal.eu is ook verbonden (status `connected` via `/api/agency/communications`, onder De Lille Ventures). Eerder hier gemeld als ontbrekend: fout, het Ventures-tabblad in "Verbindingen & regels" toont maar één adres (bestellingen@punchsite.be), de andere Ventures-adressen staan er niet bij.
- **Eerste echte ontvangst (29 november, 23.50):** testmail van de eigenaar naar info@steigerdirect.be kwam binnen (`received` 1) bij de tweede inboxronde. Eerst leek hij weg: per ronde gaan maar vier merkmailboxen, SteigerDirect was nog niet aan de beurt. Alle 6 verbonden adressen gelezen zonder fout. **Bezwaar eigenaar:** alle merkmail valt als alias ook in info@gevelzorg.be, dus op zijn gsm; hij wil elk merk los daarvan. Keuze ligt bij de eigenaar (gratis filter + agency leest "Alle e-mail", of betaalde aparte Workspace-gebruikers).
- **30 november, nacht:** `7b2b2e8` Gmail-aliassen lezen "Alle e-mail" (special-use \All). Google Admin: alias bestellingen@punchsite.be toegevoegd bij info@gevelzorg.be; Gmail "Mail sturen als" door de eigenaar bevestigd, alle merkadressen geverifieerd met merknaam. `2fe6e56`: PunchSite-blokkade weg op uitdrukkelijk verzoek van de eigenaar (de PunchSite-sessie legde haar herstel vast als `5285660`); een nieuwe Google-alias kan verbinden met het al verzegelde app-wachtwoord (opnieuw gecontroleerd bij Google, nooit teruggegeven). Schone kopie: typecheck schoon, 51/51 mail- en PunchSite-tests. Volledige reeks eerder 176/181: 5 oude budget- en werkuurtests (van `0c70151` en `3068c43`) moeten nog bijgewerkt worden. Staging READY `2fe6e56`; productie wacht op "eindcontrole akkoord".
- **Uitgerold (30 november, ±01.20–01.28, na "eindcontrole akkoord"):** productie READY `2fe6e56`, `/api/status` 200, login 200. Twee sessies rolden tegelijk dezelfde commit uit; ze delen `%TEMP%\agency-uitrol\<commit>`, waardoor één run faalde ("Could not find"), zonder gevolg voor productie. Online: PunchSite en IronDeal eigen ondernemingen; info@ en bestellingen@punchsite.be verbonden om 01.30 via "Verbinden met bestaande Google-aanmelding" (aanmelding inkomend en uitgaand gecontroleerd). Eerste inboxscan van PunchSite nog niet gezien: handmatige controle mag maar om de 5 minuten en daarna viel de Chrome-extensie weg; de servercontrole neemt nooit-gecontroleerde mailboxen eerst. Nog open: DKIM (geen enkel domein), testmail per adres, MOLLIE_API_KEY en AGENCY_PUBLIC_URL in Vercel nakijken, 5 oude budget-/werkuurtests bijwerken, uitrolscript per run een eigen tijdelijke map geven. Nog geen testmail verstuurd; DKIM nog op geen enkel domein.

## Team per onderneming, PunchSite en IronDeal apart (29 november 2026)

Gedaan: PunchSite en IronDeal zijn eigen ondernemingen in de agency (eigen kaart bij Ondernemingen, eigen bedrijfsleider die aan de hoofddirecteur rapporteert). Afdelingen, medewerkers, mailboxen (info@punchsite.be, bestellingen@punchsite.be, info@irondeal.eu) en hun geschiedenis zijn eenmalig verplaatst, niet gekopieerd of gewist; de id's blijven gelijk (`src/lib/split-companies.ts`). De Lille Ventures blijft één keer bestaan met YouTube, de aanbestedingsradar en de controleur.

Per onderneming staat in `docs/team-per-onderneming.md` welke functie wie doet, in welke volgorde, en aan wie het resultaat gaat. `src/lib/team-roles.ts` controleert dat in de test: geen gaten, geen dubbels, juiste volgorde en doorgifte. Hulpfuncties en de PunchSite-sectorbouwers krijgen geen rondewerk meer (geen dubbel werk). Een automatische ronde start alleen met nieuwe gegevens (invoer-vingerafdruk per manager, verversing na zeven dagen).

Elke actieve manager buiten GevelZorg (ook merkmarketing) plant zelf rondes (`src/lib/company-rounds.ts`): hoogstens 4 per dag van USD 0,25, wie het langst wacht eerst, PunchSite en IronDeal voorrang. Samen hoogstens USD 1,00 per dag (ongeveer USD 30 per maand), hetzelfde deel als voordien, binnen de maandlimiet van USD 100 die de eigenaar op 29 november vastlegde.

Gecontroleerd op een schone kopie: typecheck, `team-roles` (6), `team-flow`, `brand-rounds`, `ventures-company`, `company-mail`, `communications` en `auto-outreach` slagen. Niet in productie: wacht op het "eindcontrole akkoord" van de eigenaar. Mailboxen zijn verplaatst, niet gekoppeld.
- **Stap A klaar (±23.05, sessie mailbox-optimalisatie, in opdracht van de eigenaar):** in Gmail van info@gevelzorg.be staan bij "Mail sturen als" alle 7 merkadressen als alias, zonder openstaande verificatie: badkamervoordeel.be, binnendeurenvoordeel.be, irondeal.eu, keukensvoordeel.be (naam "De Lille Brecht", nog aan te passen naar KeukensVoordeel), punchsite.be, ramen-en-deurenvoordeel.be, steigerdirect.be. Volgende stap B (DKIM): admin.google.com vraagt het wachtwoord van de eigenaar; dat doet de eigenaar zelf.

### 34b. PunchSite-studio: betaalbewijs, aparte klantenmailbox, late factuurgegevens en nieuwe extra's (29 november, avond)

- **Betaalbewijs (eigenaar):** een mail "Betaalde bestelling PS…" bewijst niets. `verifyPaidOrder` (invoice-orders.ts) vraagt Mollie zelf: status betaald, betaaldatum, merk en referentie, euro, niet terugbetaald. Zonder dat bewijs start er niets (geen studio, bevestiging, AI of factuur) en gaat het dossier met de reden naar Brecht. Een testbetaling telt alleen als de agency een Mollie-testsleutel heeft, en geeft nooit een factuur.
- **Mailboxen (eigenaar):** bestellingen@punchsite.be ontvangt alleen. Klantmails vertrekken uit de klantenmailbox (studiobeleid, standaard info@punchsite.be). De verzending blokkeert hard elke klantmail uit de bestelmailbox. De AI-vraag om ontbrekende gegevens blijft altijd een concept.
- **Kort bestelformulier:** de studio start zonder adres. De factuur volgt na de mail "Gegevens PS…" van de eigen website. Die vult alleen lege velden aan; bij tegenstrijdige adressen kiest Brecht. De factuur gaat eenmaal als bijlage mee.
- **Extra's (eigenaar):** 3D EUR 50 (Ultra inbegrepen), film EUR 49, Ads EUR 179, spoed EUR 39, extra pagina EUR 19 per stuk, Google Bedrijfsprofiel EUR 39, extra taal EUR 49 per taal. Wijkt het factuurtotaal af van wat Mollie inde, dan komt er geen factuur. Spoed gaat voor het dagmaximum. Extra pagina's worden meegebouwd. Talen en Google Bedrijfsprofiel staan als taak per bestelling (vertaling nog niet automatisch; verificatie door de klant). De bevestiging noemt de levertijd (2 werkdagen, met spoed 1). De prijstekst voor het team is vervangen via een eenmalige stap (`ventures_punchsite_prices_v2`, ook in setupMarkers).
- **Gecontroleerd:** typecheck schoon; punchsite-orders 7/7 (met de test voor een vervalste betaalde bestelling), invoice-orders 4/4, hosting-reconcile 8/8, ventures-company 4/5. De ene rode test (gedeelde controleur ontbreekt in het PunchSite-rondeteam) komt van de splitsing in ondernemingen en is gemeld aan die sessie. Niets vastgelegd (freeze).
- **Besluit eigenaar (29 nov):** geen korting meer in ruil voor een review (Google verbiedt dat). Elke klant krijgt de kortingsbon van 10% voor een volgende bestelling als bedankje in de mail "uw website staat online". In dezelfde mail staat, los daarvan en vrijblijvend, een vraag om een eerlijke Google-review, zodra de reviewlink is ingevuld. De meldpagina voor een review en de knop "review gezien" zijn weg. Studiotests 7/7, typecheck schoon.

## 38. AI-budgetcontrole volledig weg (29 november 2026, eigenaarsbesluit "alles weg")

- **Besluit eigenaar:** geen budgetcontrole meer op het API-tegoed. Dit vervangt het eerdere dagplafond (USD 2, later USD 4 per Belgische dag) en de stop op het gecontroleerde tegoed van USD 98. Vooraf gezegd: zonder grens kan het tegoed in een à twee dagen op zijn, en met automatisch bijladen bij OpenAI wordt dat echt geld zonder bovengrens.
- **Weg uit `reserveBudget` (src/lib/budget.ts):** dagplafond, limiet per opdracht en opdrachtboom, controle op resterend tegoed, vervaldatum van het tegoed, en de stop op onzeker providergebruik. Alleen OpenAI zelf kan nog weigeren (dan "Koppeling nodig").
- **Blijft:** de pauzeknop van de eigenaar, gestopte of gepauzeerde opdrachten, kantoor aan/uit. Reserveringen en verbruik worden nog steeds geboekt, dus de kostenweergave blijft echt.
- **Vastgelopen werk:** alle opdrachten met de oude status "Budgetcontrole" vertrekken opnieuw bij de volgende dagplanning en bij het starten van de lokale werkdag.
- **Schermen:** commandocentrum en eigenaarsoverzicht tonen de AI-kosten van vandaag met "geen dagplafond" in plaats van een balk tegen het plafond.
- **Gecontroleerd:** typecheck schoon (met 6 GB Node-geheugen; standaard crasht tsc op deze pc). Budgettests 63 van 64 groen; de tests verwachten nu dat er niets wordt tegengehouden. De ene rode test (`local-work.test.ts:72`, tijdstip volgende uitvoering) gaat over werkuren en komt van de 24/7-wijziging, niet van deze. Lokale app gestart op poort 3100. Schermcontrole niet gedaan: de app vraagt om in te loggen en dat doet de eigenaar zelf.
- **Nog niet online:** deze wijziging staat alleen lokaal en is niet vastgelegd of uitgerold.
- **PunchSite live, 30 november.** `/api/bestel` geeft `actief:true, mail:true, test:false` (nagekeken door de coördinerende sessie). Testbestelling PS5DC13A1E slaagde via Mollie-test (Bancontact) met 3 mails. Daarna zette de eigenaar zelf het mailwachtwoord en de live Mollie-sleutel. Op de site: levertijd 2 werkdagen (met spoed 1), kort bestelformulier (zaak, naam, e-mail), extra's bij elk pakket (film €49, 3D €50, spoed €39, extra pagina €19, Google Bedrijfsprofiel €39, extra taal €49) en bewegende voorbeeldsites. Nog niet bewezen: de eerste echte betaling en de factuur in de agency. Agency: betaalbewijs via Mollie, klantmail uit info@punchsite.be en de nieuwe prijzen zijn gebouwd en getest (12/12), maar niet gecommit wegens de freeze. Sociale media: Facebook met 6 geplande posts, Instagram @punchsite.be aangemaakt (koppeling wacht op de aanmelding van de eigenaar), TikTok wacht op het account in de app.

## 37. Live: maandlimiet, PunchSite en IronDeal apart, rondes per onderneming (30 november, sessie dashboard-redesign)

- **Uitgerold** na letterlijk "eindcontrole akkoord": productie = `2c3f6cd` (bevat `0c70151` maandlimiet USD 100, `35c4155`/`7b2b2e8` postvak, `2c3f6cd` PunchSite en IronDeal als eigen ondernemingen met rondes per onderneming). Staging eerst READY, daarna productie READY; `/api/status` database ok, `/login` 200. `VENTURES_SCHEDULE=on` werkt vanaf deze uitrol.
- **Eenmalig bij de eerste snapshot online:** afdelingen, medewerkers, mailboxen en geschiedenis van PunchSite en IronDeal worden naar hun eigen onderneming verplaatst (`split-companies.ts`). Terugdraaien in Vercel draait alleen de code terug, niet die verplaatsing.
- **Niet mee:** niet-vastgelegd werk (o.a. PunchSite-studio, invoice-month).

## 39. Blokkades opgezocht en weggewerkt (30 november 2026, ±01.00, sessie blokkades)

Opdracht eigenaar: "zoek wat deze blokkades zijn en werk ze weg". Alleen gelezen op productie; niets verstuurd, uitgerold of vastgelegd.

**Gevonden**
- **Productie** (`agency.gevelzorg-b2b.com`, uitrol `2c3f6cd`): `/api/status` database ok. Vercel-logs 48 uur: alleen 6 afgebroken databaseverbindingen op 28 november (cron en workflow), daarna geen fouten. De opdrachten en blokkades in de online database zijn niet leesbaar zonder pincode of `AGENCY_STATUS_TOKEN`; die heeft Claude niet.
- **Lokale herstelkopie** (`.agency-data/claude-lokaal`, gemeten op een kopie): 2 vastgelopen Ventures-startopdrachten van 28 november (media- en onlinemanager), fout "De manager selecteerde geen unieke, toegestane medewerkers". Verder 2 oude eigenaarsmeldingen (Google Ads-API-toegang, zakelijke documenten).
- **Oorzaak van die 2 opdrachten** is in de werkkopie al hersteld (`usablePlan` in `agent-engine.ts`: ongeldige of dubbele planregels worden overgeslagen, wie ontbreekt krijgt de hoofdopdracht). **Die herstelling staat niet in productie** (niet vastgelegd). Kleine afdelingen (PunchSite, IronDeal, Ventures) kunnen online dus nog op dezelfde fout vastlopen.
- **Tests:** volledige reeks 191 van 198 groen, 7 rood. Alle 7 kwamen van eigenaarsbesluiten waar tests of code nog niet op afgestemd waren.

**Weggewerkt**
- `src/lib/invoice-month.ts`: de maandmail met de PunchSite-facturen vertrekt alleen nog uit info@punchsite.be, nooit uit bestellingen@ (eigenaar 29 nov: dat adres ontvangt alleen; de agency houdt die mailbox ook bewust dicht). Test aangepast: bestellingen@ alleen verstuurt niets.
- `src/lib/overview.ts`: label "Lokale werkdag … (07.30–19.30)" vervangen door 24/7 (eigenaar 29 nov). Tests `local-work` en `claude-rebuild` verwachten nu ook 's avonds de volgende controle.
- `tests/team-growth.test.ts`: 23 + 14 profielen (Noor Peeters, PunchSite-social, 29 nov) en een nieuwe testrelatie als nieuwe invoer, omdat rondes sinds 29 november alleen met nieuwe gegevens starten.
- **Gecontroleerd:** typecheck schoon; invoice-month 4/4, local-work 6/6, claude-rebuild 6/6, hosting-merge 4/4 (eerder geheugencrash), team-growth 7/7. Schermcontrole niet gedaan: het gewijzigde label staat achter de aanmelding.

**Blijft open (eigenaar)**
1. **Uitrol van het niet-vastgelegde werk** (o.a. planherstel, PunchSite-studio, betaalbewijs Mollie, invoice-month): vastleggen en uitrollen na "eindcontrole akkoord". Tot dan blijven PunchSite-mailboxen dicht en kan de planfout online terugkomen.
2. **Statustoken** `AGENCY_STATUS_TOKEN` (zelf maken, in Vercel en `.env.local`), zodat Claude de online blokkades zonder pincode kan lezen.
3. Lopende eigenaarsstappen uit hoofdstuk 37: DKIM (stap B), JouwWeb-mailboxen (E, F), KBO-account, Google Ads-API-toegang.
4. De 2 lokale startopdrachten van 28 november zijn achterhaald door de splitsing in ondernemingen; niet opnieuw gestart (zou AI-kosten maken zonder nut).
- **Tweede volledige testrun (±01.20) niet bruikbaar:** tijdens de run wijzigden vier andere sessies tegelijk bestanden in deze werkmap (o.a. nieuwe `ai-limits.ts` met USD 200/maand en USD 5/uur, `budget.ts`, `communications.ts`, `legal-form.ts`, `company-workplace.tsx`). Daardoor faalden budget- en teamtests die in de eerste run groen waren. Een betrouwbare eindrun kan pas als de andere sessies klaar zijn. Gestopt; niets van die sessies aangeraakt.
- **30 november:** productie = `2fe6e56` (PunchSite-studio `5285660` + postvakherstel), na letterlijk "eindcontrole akkoord"; staging en productie READY, database ok. AI-limiet online nog USD 100 (USD 200 + uurrem nog niet vastgelegd).
- **30 november:** `AGENCY_PUBLIC_URL` = https://agency.gevelzorg-b2b.com op Production; `2fe6e56` opnieuw uitgerold (READY), na letterlijk "eindcontrole akkoord".

## 39. Werkplek per onderneming en AI-limiet USD 200 (30 november, sessie uitbreiding)

- **Opdracht eigenaar:** per onderneming echt kunnen werken en bijsturen vanuit de agency, met chat die het team aanstuurt; volle bak leads en sales, ook zonder de eigenaar. AI-budget: USD 200 per maand, "valt hij stil, schakelen we rap bij". Plan: `docs/masterplan-autonome-agency-2026-11-30.md`.
- **Gebouwd (commit `fc731e8` op `2fe6e56`):**
  - Werkplek bovenaan elke ondernemingspagina (`company-workplace.tsx`, `company-workspace.ts`): gesprek met de bedrijfsleider, "wie doet wat" live (werkt nu, wachtrij, zit vast met reden), "Wacht op u" (goedkeuringen, mailconcepten, vastgelopen opdrachten), verkooptrechter per onderneming (gevonden, gekwalificeerd, benaderd, antwoord, afspraak, gewonnen, nieuw deze week), teamoverleg en de knop "Zet iedereen aan het werk" met optionele focus: één ronde per manager, nooit dubbel.
  - Gesprek met de bedrijfsleider: zet het hele team aan het werk (kickoff), legt ontwikkelvragen klaar onder Ontwikkeling. Elke manager van elk merk neemt doelen aan en start rondes (voorheen alleen GevelZorg).
  - AI: maandlimiet USD 200, melding bij USD 150, noodrem USD 5 per uur (`ai-limits.ts`); dashboard toont de limiet.
  - Rondes: elke actieve manager van elke onderneming dagelijks een ronde (voorheen 4 per dag in totaal).
- **Gecontroleerd:** schone kopie van `2fe6e56` met alleen deze wijziging: typecheck schoon; operations 8, communications 13, commercial 12, budget-reconcile 1, company-workplace 5, team-roles 6, brand-rounds 2, ventures-company 5 groen. team-growth (2) en agency (1) zijn ook op `2fe6e56` zonder deze wijziging rood (profieltelling, oude opdrachtlimiet). Browser op een eigen testserver (poort 3320, testdatabase): werkplek KeukensVoordeel, knop startte 2 managerrondes die eerlijk op "OpenAI niet geconfigureerd" eindigen (geen sleutel lokaal), bericht aan de bedrijfsleider bewaard, gsm 375 px zonder zijwaarts schuiven.
- **Niet gecontroleerd:** een echt AI-antwoord in het gesprek (geen sleutel lokaal); dat kan pas online. Niet uitgerold: de sessie dashboard-redesign bouwt `fc731e8` op staging en vraagt dan het letterlijke "eindcontrole akkoord".
- **Blijft nodig voor echte verkoop (eigenaar):** DKIM per merkdomein, JouwWeb-wachtwoord info@gevelzorg.be, verzendlimieten per merk (lopend werk van een andere sessie in `auto-outreach.ts`), en voor advertenties schrijftoegang tot Google Ads en een Meta-koppeling.
- **30 november:** productie = `fc731e8` (werkplek per onderneming, AI-limiet USD 200 per maand met noodrem USD 5 per uur, dagelijkse rondes per onderneming), na letterlijk "eindcontrole akkoord"; staging en productie READY.

## 40. Agency liep online vast op "wacht op budget" (30 november, sessie uitbreiding)

- **Gemeten online** (`/api/status` met het statustoken, alleen lezen, 13.04): 20 opdrachten op "wacht op budget" (11 van vandaag), vandaag USD 0 AI-verbruik, maand USD 7,52 van USD 200, 3 medewerkers met werk en 20 met een blokkade. CRM: 23 bedrijven, 0 met gecontroleerd contact, geen enkel benaderd. Mailboxen: 8 van 12 verbonden. Google Ads, Meta, GA4 en Search Console niet gekoppeld.
- **Oorzaak:** één onzekere AI-reservering liet `reserveBudget` elke volgende AI-aanvraag van de hele agency weigeren. Geparkeerd werk werd maar één keer per dag opnieuw geprobeerd en liep dan opnieuw vast.
- **Hersteld (commit `1895355` op `fc731e8`):** die stop is weg (de reservering telt mee als vastgehouden geld in de maandlimiet). De kantoortik (elke 30 min) boekt onzeker verbruik aan het volle bedrag en laat tot 6 geparkeerde opdrachten opnieuw vertrekken, zolang maandlimiet en noodrem ruimte laten. Status toont maandlimiet en noodrem in plaats van het oude dagplafond. Verouderde tests bijgewerkt naar de besluiten van 29/30 november; nieuwe `tests/budget-resume.test.ts`.
- **Gecontroleerd:** schone kopie van `fc731e8`: typecheck schoon, volledige testreeks groen (bestand per bestand, alle bestanden). In de gedeelde werkmap: `resumeBudgetWaits` en de kantoortik toegevoegd zonder het werk van andere sessies te overschrijven; typecheck schoon.
- **Niet online:** de staging-proef met `scripts/hosting/uitrol.ps1` werd door de toestemmingscontrole van deze sessie geweigerd. Uitrol vraagt het letterlijke "eindcontrole akkoord" van de eigenaar en een sessie die het script mag draaien.
- **Blijft voor volledige autonomie (eigenaar):** DKIM per merkdomein en het JouwWeb-wachtwoord van info@gevelzorg.be (geen enkel bedrijf benaderd zonder verbonden afzender); Google Ads-schrijftoegang en een Meta-koppeling voor advertenties.
- **Uitgerold (30 november ±14.25 Belgische tijd, na letterlijk "eindcontrole akkoord"):** `1895355` met `scripts/hosting/uitrol.ps1` uit een schone `git archive`: staging en productie READY, `/api/status` 200, https://agency.gevelzorg-b2b.com/login 200. De status toont de nieuwe velden (maandlimiet USD 200, noodrem USD 5), dus de nieuwe code draait.
- **30 november:** productie = `5cc8023` (GevelZorg-medewerkers op gevelzorg-b2b.com via Google, info@gevelzorg.be bewust niet verbonden; budgetwachten stopt het werk niet meer, `1895355`), na letterlijk "eindcontrole akkoord"; staging en productie READY.

## 41. PunchSite: wat nog nodig is voor bestellingen, bron per bestelling en raming advertenties (30 november, avond)

- **Nagekeken:** punchsite.be `/api/bestel` geeft `actief:true, mail:true, test:false`. In Vercel-productie `agency-de-lille` staan `MOLLIE_API_KEY` en `AGENCY_PUBLIC_URL` (alleen de namen gelezen, geen waarden). De studiocode staat sinds `2fe6e56` online. De review vraagt geen beloning meer (code al in orde).
- **Gebouwd (Zorg-merken, `online-merken/bestel.js`, `server/bestel-kern.js`, test in `bestel.test.mjs`):** elke bestelling krijgt een bron mee (gclid/utm/fbclid/verwijzende site/direct), zonder cookie. Die staat in de bestelmail, de betaalde mail en de Mollie-metadata; de klant ziet ze niet; de bron verandert de referentie en de betaling niet. Tests: bestel 28/28, site en chat 13/13. Browser (eigen proefserver poort 4197, nagebootste `/api/bestel`): `?gclid=…&utm_campaign=punchsite-zoeken` geeft `google-ads.punchsite-zoeken`, zonder parameters `direct`.
- **Niet gedaan:** niet gecommit en niet uitgerold. In dezelfde map werkt een andere sessie aan sectorpagina's (`sectoren.mjs`, `merken.mjs`, `showreel.mjs`, en dezelfde testfile); uitrol van punchsite.be samen met dat werk na "eindcontrole akkoord". Niet nagekeken: of de eigen betaling van ±€217 als bestelling, factuur en mail in de agency verscheen (de agency vraagt de pincode van de eigenaar).
- **Raming:** `docs/online-handel/advertenties-punchsite.md` §8: advies €600 over 8 weken Google Zoeken, verwacht 3 à 5 bestellingen; stopregels erbij. Wacht op een uitdrukkelijk bedrag van de eigenaar.
- **Eigenaarsstappen:** aanmelden in de agency zodat de €217-bestelling nagekeken kan worden; DKIM voor punchsite.be in Google Admin; Google Bedrijfsprofiel PunchSite (servicegebied, geen adres) en de reviewlink; Instagram koppelen en TikTok-account; "eindcontrole akkoord" voor de uitrol van punchsite.be; budgetbesluit.
- **DKIM klaar op alle 7 merkdomeinen (30 november, ±14.45):** de 6 .be-domeinen hadden al DKIM en DMARC (`p=none`) en stonden in Google Admin al op "E-mail verifiëren met DKIM". irondeal.eu miste beide. De sleutel was al aangemaakt in Google Admin; Claude zette `google._domainkey` en `_dmarc` (`v=DMARC1; p=none`) in Vercel-DNS (irondeal.eu staat nu op ns1/ns2.vercel-dns.com), controleerde ze via Google- en Cloudflare-DNS en klikte "Verificatie starten": status "E-mail verifiëren met DKIM". gevelzorg.be (JouwWeb) bewust niet aangeraakt.
- **Google Ads:** de API-pagina opent in Chrome onder een ander Google-account (een gmail-adres) met een aanmeldscherm voor een nieuw Ads-account. Daar is niets aangemaakt of aanvaard.
- **Opvolging uitrol:** de servercontrole van 13.30 UTC hervatte niets, omdat de werkdag-workflow van vandaag de code van vóór de uitrol draait. De uurlijkse cron roept de kantoortik aan op de nieuwe versie; die controle volgt.
- **Werkt online (30 november, 14.00 tot 14.01 UTC, gemeten via `/api/status`):** de uurlijkse cron draaide de kantoortik op de nieuwe code. De onzekere reservering is geboekt (vastgehouden geld USD 0,0103 naar 0), 6 opdrachten zijn hervat; om 14.01 liepen er 2, stonden er 27 afgerond (was 24) en was er USD 0,027 AI-verbruik (was 0). Nog 15 op "wacht op budget": de cron haalt er elk uur 6 terug, en vanaf de werkdag-workflow van morgen gebeurt dat elk half uur.
- **Advertenties, stand (30 november, ±16.00, alleen bekeken in Chrome):**
  - Google Ads opent in Chrome altijd onder een gmail-account (authuser=0), ook via de accountkiezer met info@gevelzorg.be. Onder dat gmail-account staat een half aangemaakt nieuw Ads-account 810-145-9141 ("Uw eerste campagne maken"); daar is niets ingevuld of bevestigd. Het echte account 454-222-2174 (campagne 24466270293) is alleen via Supermetrics bereikbaar.
  - Meta: portfolio DeliBo (business 106530572436343) heeft één advertentieaccount "Gevelzorg Advertentieaccount" (1 persoon, 1 partner), geen systeemgebruikers en geen apps. Een agency-koppeling vraagt een nieuwe app plus systeemgebruiker met een toegangssleutel; aanmaken en de sleutel invullen in Vercel zijn eigenaarsstappen.
  - Budget: alleen GevelZorg heeft een goedgekeurd advertentiebudget (EUR 300/maand, Google, campagne loopt). Voor Meta en de andere merken is geen budget goedgekeurd.
- **Eigenaar 30 nov:** Google Ads GevelZorg niet wijzigen; wel mag de lopende Ads aan de agency gekoppeld worden om te lezen. Via `ads.google.com/nav/selectaccount?authuser=1` opent info@gevelzorg.be correct: één account, 454-222-2174, geen beheerdersaccount (MCC). Een developer-token voor de leeskoppeling (`provider-readers.ts`: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN, GOOGLE_ADS_DEVELOPER_TOKEN, GOOGLE_ADS_CUSTOMER_ID) vraagt eerst een gratis beheerdersaccount met koppeling naar 454-222-2174, een aanvraag in het API-centrum met aanvaarding van de API-voorwaarden, en een OAuth-client in Google Cloud. Niets aangemaakt: wacht op ja van de eigenaar.

## De Lille Ventures opgeheven, YouTube apart, aanbestedingsradar gedeeld (30 november 2026)

Opdracht eigenaar: "verwijder ventures dan maar en breng het youtube gedeelte en de aanbestedingsradar apart". YouTube is een eigen onderneming (bedrijfsleider Lotte Van Rompaey). De aanbestedingsradar en de controleur Ilse Coene zijn een gedeelde dienst ("Gedeelde diensten", geen kaart bij Ondernemingen) met een eigen item "Aanbestedingsradar" in de zijbalk: per gevonden opdracht kan de eigenaar ze doorgeven aan een onderneming, waarvan het B2B-team dan uitzoekt of ze meedoet. De Lille Ventures staat niet meer bij Ondernemingen en de Ventures-link is uit het menu; gegevens en geschiedenis blijven bewaard en Elena Maes staat gepauzeerd (terug te zetten). Eenmalige verhuizing zonder wissen of kopiëren: `applyVenturesRetirement` in `src/lib/split-companies.ts`. Niet uitgerold: wacht op het "eindcontrole akkoord" van de eigenaar.
- **30 november:** productie = `f94c649` (Ventures opgeheven, YouTube eigen onderneming, aanbestedingsradar in de zijbalk; bevat ook `78dd9b2` PunchSite-werving met versturen uit), na letterlijk "eindcontrole akkoord"; staging en productie READY.


## 30 november 2026 (avond): startoverzicht

Eerlijk overzicht van wat aan en uit staat bij PunchSite en GevelZorg, met de schakelaars die alleen de eigenaar kan omzetten: [docs/startoverzicht-2026-11-30.md](../docs/startoverzicht-2026-11-30.md). Niets verstuurd, betaald of gepubliceerd. GevelZorg-formulier technisch bereikbaar; aankomst in info@ nog niet getest.

**Controle 30 nov ±19.55 (deze sessie):** typecontrole groen na herstel van `scripts/punchsite-dossiers.ts` (impliciet any-type). Testreeks 342 tests: 339 groen, 3 verouderd en aangepast (PunchSite-mailboxen zijn niet langer vastgehouden; nieuwe social-keten heeft bewust te bouwen stappen), daarna groen. Nieuw bestand `tests/whatsapp-inbox.test.ts` van een andere actieve sessie geeft nog 1 typefout; niet aangeraakt. Online agency https://agency-de-lille.vercel.app: `/api/status` 200, database ok. Niets vastgelegd in Git (meerdere sessies werken tegelijk in deze map), niets uitgerold, niets verstuurd.
- **30 november:** productie = `7f8c208` (noodrem op echt verbruik, contactcontrole los van introducties, redenen in statusoverzicht; plus PunchSite `87ad37f`..`b6cd7f5`), na letterlijk "eindcontrole akkoord".

**Proefaanvraag GevelZorg 30 nov ±20.05 (met ja van de eigenaar):** verstuurd via het echte formulier op gevelzorg.be als "TEST eigenaar" (oriënterend, weet nog niet), met info@gevelzorg.be als e-mail. Server: POST /api/aanvraag 200, `ok:true`, referentie b36cc7c9f4d27fdbe8f65cf053fdf0a7, bedankscherm getoond. `ownerNotified` en `receiptSent` zijn `null` omdat de mails na het antwoord worden verstuurd (uitgestelde verzending in enquiry-blob-store.ts); de uitkomst staat in mailstatus.json in de Blob-opslag. Of de mail in info@ aankwam, moet de eigenaar in zijn postvak nakijken: verwacht 2 mails (melding + ontvangstbevestiging).

**Bevestigd door de eigenaar (30 nov, avond):** beide mails van de proefaanvraag kwamen aan in info@gevelzorg.be (melding "aanvraag postcode 2000" en de bedankmail). Het GevelZorg-formulier werkt van begin tot eind. De 0 aanvragen uit Google Ads komen dus niet door een kapot formulier.

**Google Ads 30 nov (avond):** uitsluitingslijst met 35 woorden aan beide actieve GevelZorg-campagnes gekoppeld; details in docs/google-ads-controle-2026-11-27.md.
- **3 december:** productie = `b831fd2` (Masterprompt `4c25281`, Facebook-automaat en budgetregel, PunchSite-video's), na letterlijk "eindcontrole akkoord"; 54/54 tests op schone kopie (PunchSite-coördinatie), staging en productie READY.
- **8 december:** productie = `71aa5a1` (PunchSite-socialautomaat, media uit de agency) en `PUNCHSITE_MEDIA_BASE`=https://punchsite-media.vercel.app op Production, na letterlijk "eindcontrole akkoord". Automaat blijft uit zonder Meta-sleutel en PUNCHSITE_SOCIAL_AUTOPILOT.
- **8 december:** productie = `ec842a3` (status per onderneming: mail in/uit, merkaanvragen, leads, introductieschakelaar, PunchSite-betalingen), na letterlijk "eindcontrole akkoord".
- **8 december:** productie = `ae5f0aa` (merken zoeken zelf leads met webonderzoek; plus `87516af` socialautomaat 132 posts, uit), na letterlijk "eindcontrole akkoord".
- **9 december:** productie = `764bd7c` (dagritme managers 07.30/18.00, doelgroeplijsten per onderneming, gedeelde lijsten met 45 dagen voorrang, SteigerDirect-weekdeal max 10%, DGworks, Pleisterwerken on hold; bevat ook PunchSite-import `a132671`), na letterlijk "eindcontrole akkoord"; staging en productie READY, /api/status en /login 200.

## YouTube-afdeling als contentfabriek (8 en 9 december 2026)

Opdracht eigenaar: zelfstandige no-face shorts voor YouTube, TikTok, Instagram en Facebook, verzonnen verhaalreeksen, generieke kindervideo's (route A), clippen alleen bij streamers die het toelaten of betalen, geen nepviews. Code in `src/lib/youtube/`, scherm "YouTube-studio" in de werkplek, uitleg in `docs/youtube-afdeling.md`. Lokaal gemaakt en getest, niet vastgelegd in Git en niet uitgerold.
- **Werkt (gecontroleerd):** 5 echte video's door de poort (USD 4,26), dagritme tot USD 2 per dag, nalevingspoort en kinderpoort, Twitch-chat live lezen en momenten scoren (drempel 60 na meting), 38 tests en typecheck groen.
- **Koppeling nodig:** YouTube (OAuth en audit voor openbaar posten), TikTok Content Posting, Meta (Instagram en Facebook-pagina), Content Rewards-account voor betaalde clipcampagnes, een altijd-aan server voor 24/7.
- **9 december (middag):** productie = `3f0a83b` (vaste merkintroductie zonder AI-schrijver voor gecontroleerde leads, merkleads van eigen opspoorder gekwalificeerd, handtekening 'Namens De Lille Brecht'; bevat `5148810` PunchSite-posts), na letterlijk "eindcontrole akkoord"; 14/14 company-mail, 9/9 auto-outreach, 6/6 day-rhythm; staging en productie READY. Gemeten vóór de uitrol: PunchSite 6 verstuurd, GevelZorg en merken 0 door ontbrekende concepten.
- **9 december (middag):** productie = `036d75d` (YouTube-studio `a9ad394`: verhaal-shorts, kindervideo's, cliplijn, publisher 4 platformen, campagnekandidaten; GevelZorg-B2B-ronde niet meer geblokkeerd door een mislukte ronde), na letterlijk "eindcontrole akkoord"; staging en productie READY, /api/status en /login 200.
- **9 december:** vastgelegd als `a9ad394` (alleen YouTube-bestanden en de YouTube-regels in team-roles en team-flow; werk van andere sessies bleef erbuiten). Op een schone `git archive`: typecheck foutloos, 46 tests groen (per bestand gedraaid). Wout Claes (campagnescout), Fien Maes (streamwatcher) en Robbe Peeters (publisher) staan zichtbaar in het YouTube-team, met een vaste taak en zonder AI-rondes. Staging READY: https://agency-de-lille-staging-3mewxlid1-het-gevelzorg-team.vercel.app. Productie niet aangeraakt; wacht op het letterlijke "eindcontrole akkoord". `a9ad394` bevat ook `5148810` en `3f0a83b` van andere sessies.
- **9 december:** productie = `a9ad394` (YouTube-studio, YouTube-team met Wout, Fien en Robbe; bevat ook `5148810` en `3f0a83b`), na letterlijk "eindcontrole akkoord"; staging en productie READY, `/api/status` 200, https://agency.gevelzorg-b2b.com/login 200.
