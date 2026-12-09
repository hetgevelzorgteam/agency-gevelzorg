# Hostingplan: de agency 24/7 online (28 november 2026)

Besluit eigenaar: "Nu online hosten". Dit plan brengt de agency veilig tot een gecontroleerde staging en een afvinklijst. **Productie gaat pas live na uw uitdrukkelijke eindcontrole.** Er is niets aangekocht, niets opgewaardeerd, geen account aangemaakt en niets naar productie gezet.

## 0. Correctie (28 november, later op de avond)

`vc integration resource inspect` toont voor **beide** Neon-databases (`agency-de-lille-db` en `ventures-acceptatie-007-db`): **Plan "Launch · subscription · installation"**, bijgewerkt op 16 november om 16.59 uur.
- Productie staat dus **niet** op Neon Free maar op Launch: betalen per gebruik, gefactureerd via de Vercel Marketplace en niet in het gewone Vercel-gebruik.
- Het plan geldt voor de hele Neon-installatie. Een nieuwe database via deze koppeling is daardoor ook betaald. **Er is daarom geen testdatabase gemaakt.**
- Gevolg voor de kosten: 24/7 met 2 keer per uur wakker ≈ 65 CU-uur × USD 0,106 ≈ **USD 7 per maand (≈ €6,5), boven de €5.** Met 4 keer per uur (de oude cron) ≈ USD 10,5.
- Waarom productie op 23 november toch een quotumfout (53000) gaf, is niet bevestigd. Een uitgavenlimiet bij Neon is een mogelijke oorzaak. Het werkelijke Neon-bedrag tot nu toe staat in het Vercel-dashboard onder Integrations, Neon, Billing; daar heb ik geen toegang toe.
- De €0-uitspraken in §1 en §3 gelden alleen als de database naar een gratis plan gaat. Dat is een beslissing van de eigenaar.
- **Besluit eigenaar (29 november): "Yes, €6.50 is fine".** De eigenaar keurt 24/7 online goed voor ongeveer €6,50 per maand op Neon Launch, met de planning van 2 keer per uur. Dat vervangt voor de agency-hosting de eerdere grens van €5 per maand. Het is geen akkoord voor de productie-uitrol zelf: die wacht nog op de eindcontrole (§7). Na 7 dagen online wordt het werkelijke Neon-bedrag nagekeken. Ligt het duidelijk hoger, dan volgt eerst een nieuwe vraag aan de eigenaar.

## 1. Kort

- **Opzet:** Vercel Pro (al betaald) voor de app en de planning, plus de bestaande gratis Neon-database van productie. Er komt geen nieuw betaald abonnement bij.
- **Kosten extra:** naar verwachting **€0 per maand**, mits de planning op 2 keer per uur blijft (zie §3). Bij de huidige productie-instelling (4 keer per uur) loopt de gratis Neon-limiet vol, net zoals op 23 november.
- **Gevaar gevonden en opgelost:** de productiedatabase (`DATABASE_URL` en de andere Neon-variabelen) stond in Vercel ook op **Preview** en **Development**. Elke preview van het productieproject zou dus op de echte database werken. Op 28 november staan ze op alleen Production (§7, stap 1).
- **Gegevens:** sinds 23 november zit al het echte werk in de lokale database. Productie kan werk van 16 tot 23 november hebben dat lokaal ontbreekt. Een vergelijkingsscript (alleen lezen) staat klaar; de echte telling vraagt één handeling van u (§5).

## 2. Opzet

| Onderdeel | Waar | Kost |
|---|---|---|
| App, aanmelden, kantoor, API | Vercel-project `agency-de-lille` (team Het gevelzorg team, Pro), regio `fra1` (Frankfurt) | binnen Pro-tegoed |
| Planning (24/7) | Vercel Cron (2 vaste regels in `vercel.json`) plus de duurzame Vercel Workflow van de kantoordag | binnen Pro-tegoed |
| Database productie | bestaande Neon Free (`agency-de-lille-db`) | €0 |
| Database staging | **nog niet aangemaakt**: een eigen, nieuwe gratis Neon-database (vraag 1) | €0 |
| Terugval | de lokale agency op deze pc, ongewijzigd | €0 |

Wat online anders loopt dan lokaal:
- `src/lib/local-clock.ts`, de lokale werkdag (`local-work.ts`) en de lokale Ventures-tik (`ventures/operations/local.ts`) draaien **niet** online. Ze schakelen zichzelf uit zodra `DATABASE_URL` of `VERCEL` bestaat. Dat is gecontroleerd in de broncode.
- Online doen dit werk: `/api/cron/commercial` (start en bewaakt de kantoordag), de kantoorworkflow (tikt elke 30 minuten, 24 uur per dag, met de communicatieronde en de wachtrij) en `/api/cron/ventures` (Ventures-ronde).
- De grenzen blijven dezelfde: automatisch AI-gebruik maximaal USD 4 per Belgische dag (`MAX_DAILY_AI_MICRO_USD` plus de tegoedcontrole in `budget.ts`), Ventures alleen gratis bronnen, en de Ventures-noodstop en centrale pauze blijven werken. Ventures neemt online nu ook hoogstens 8 taken per ronde, net als lokaal (`LOCAL_MAX_JOBS` in `src/app/api/cron/ventures/route.ts`, commit `d09764d`). De Ventures-cron doet niets zolang `VENTURES_SCHEDULE` niet op `on` staat; dat zet u pas bij de overstap.

## 3. Planning en verbruik

### Cronregels (`vercel.json`)

| Route | Was | Nu | Waarom |
|---|---|---|---|
| `/api/cron/commercial` | elk uur op :00 | elk uur op :00 | waakhond: start de dag en herstelt een vastgelopen run |
| `/api/cron/ventures` | elke 15 min | **op :00 en :30** | valt samen met de 30-minutentik van de kantoorworkflow |

Neon zet de database 5 minuten na de laatste vraag in slaap (vast op Free). Elke keer dat iets hem wakker maakt, kost dat minstens ongeveer 6 minuten rekentijd. De kosten hangen dus vooral af van **hoe vaak per uur** hij wakker wordt, en niet van hoeveel er per keer gebeurt. De kantoorworkflow maakt hem toch al wakker op :00 en :30. Ventures op diezelfde minuten kost dus nauwelijks iets extra. Op :15 en :45 zou het twee extra keren per uur kosten.

### Schatting rekentijd Neon (0,25 CU, 730 uur per maand)

| Post | 4 keer per uur (oude instelling) | **2 keer per uur (nieuw)** |
|---|---:|---:|
| Planning wekt de database (6 min × 0,25 CU) | 73 CU-uur | **37 CU-uur** |
| AI-werk dat langer loopt dan de tik (schatting 2 à 3 uur per dag) | 20 | 20 |
| U kijkt naar het dashboard (1 uur per dag; peiling elke 30 s) | 8 | 8 |
| **Totaal** | **≈ 100: limiet bereikt** | **≈ 65 van 100** |

De gratis limiet is **100 CU-uur per project per maand**. Daarna valt de rekenkracht stil tot de volgende maand. Dat is de fout van 23 november.

Dataoverdracht (gratis 5 GB per maand): het dashboard haalt ongeveer 35 MB per uur zolang het zichtbaar open staat. Bij 1 uur per dag is dat ongeveer 1 GB per maand, en de planning voegt minder dan 1 GB toe. **Laat het dashboard niet urenlang zichtbaar openstaan op telefoon of pc.** Bij 4 uur per dag zit u aan de limiet.

Dit zijn schattingen uit de broncode. Na 7 dagen online staat het echte verbruik in de Neon-console (Usage). Dat getal telt, niet deze tabel.

### Vercel

- Pro omvat **USD 20 gebruikstegoed per maand**. Cronjobs kosten niets extra; elke run telt alleen als functiegebruik. Workflow-events kosten USD 0,02 per 1.000.
- **Gemeten** (Vercel-facturatie, 26 november, hele team, alle 11 projecten): ongeveer USD 0,02 gebruik per dag, waarvan USD 0,005 Workflow. Ik heb alleen het overzichtsdeel van die gegevens gelezen, niet elke afzonderlijke regel.
- De agency 24/7 online voegt naar schatting USD 1 à 4 per maand toe. Dat blijft ruim binnen het tegoed dat u al betaalt.

### Wat als het toch meer wordt?

| Route | Kost per maand | Opmerking |
|---|---|---|
| **Neon Free + 2 keer per uur** (voorstel) | €0 | voorkeur |
| Neon Launch (betalen per gebruik) | 65 CU-uur × USD 0,106 ≈ **USD 7 ≈ €6,5** | **boven de €5.** Alleen met uw ja en een bedrag; nu niet nodig |
| Kantoortik 's nachts elk uur in plaats van elk halfuur | €0 | spaart ongeveer 9 CU-uur; vraagt een kleine broncodewijziging (`continuousSlots`) |
| Supabase Free | €0 | geen limiet op rekenuren, wel 500 MB, 5 GB overdracht en 2 projecten. Vraagt een **nieuw account** en een verhuizing; alleen als Neon Free na meting niet volstaat |

Bronnen (geraadpleegd op 28 november 2026):
- Neon: [prijzen](https://neon.com/pricing) (bijgewerkt 4 november 2026) en [limieten Free](https://neon.com/faqs/free-plan-limits-and-quotas) (bijgewerkt 3 november 2026). Free geeft 100 CU-uur per project, 5 GB overdracht, 1 GB opslag en slaap na 5 minuten. Launch kost USD 0,106 per CU-uur en USD 0,35 per GB-maand, zonder minimum.
- Vercel: [Pro](https://vercel.com/docs/plans/pro-plan) (USD 20 tegoed per maand), [cronjobs](https://vercel.com/docs/cron-jobs/usage-and-pricing) (100 per project, per minuut mogelijk, geen meerprijs) en [Workflow](https://vercel.com/docs/workflows/pricing) (USD 0,02 per 1.000 events; op Pro alles op gebruik).
- Supabase: [prijzen](https://supabase.com/pricing). Free geeft 500 MB, 5 GB overdracht en 2 actieve projecten, en pauzeert na 1 week zonder gebruik.

## 4. Staging (proefomgeving)

Zie §8 voor wat er echt gecontroleerd is.

- Project: `agency-de-lille-staging`, apart van productie. Zijn variabelen gelden alleen voor zijn eigen "Production"-doel; previews krijgen er geen enkele.
- Het project heeft al een `DATABASE_URL` van 23 november. **Ik weet niet naar welke database die wijst** (het is een verborgen geheim) en heb hem daarom niet gebruikt. Voor de volledige proef is een eigen, lege gratis Neon-database nodig (vraag 1). Een Neon-branch van productie mag niet: die bevat productiegegevens en deelt de 100 CU-uur van productie.
- Volgende stap na uw ja:
  1. Claude maakt via de bestaande Vercel-Neon-koppeling een nieuwe gratis database `agency-de-lille-staging-db` en koppelt die alleen aan het stagingproject. Gratis, zonder kaart en zonder nieuw account.
  2. Claude vervangt de staging-`DATABASE_URL` door die nieuwe en zet nieuwe willekeurige `BETTER_AUTH_SECRET`, `CRON_SECRET` en `ADMIN_SETUP_TOKEN`. Die gaan rechtstreeks naar Vercel en worden nergens getoond.
  3. Uitrol naar staging. Daarna controleren: aanmeldscherm, `/api/status` met database `ok`, één echte cronrun in de Vercel-logs (`/api/cron/commercial` met status `activation_required`, want kantoor en AI staan op staging uit) en één Ventures-ronde.
  4. Daarna gaat de staging-planning weer uit, zodat die database niets verbruikt.

## 5. Gegevens samenvoegen (zonder verlies)

**Regel:** niets oud mag stil over iets nieuws heen. We vergelijken drie standen per rij:
- **basis:** de herstelkopie van 16 november, 15.48 UTC, waar beide kanten van vertrokken;
- **online:** de productie;
- **lokaal:** de lokale database op deze pc.

Gereedschap: `scripts/hosting/reconcile.ts` met `scripts/hosting/reconcile-lib.ts`, getest in `tests/hosting-reconcile.test.ts` (6 van 6 geslaagd).
- Het script **leest alleen**. Online gebruikt het één transactie die PostgreSQL zelf als `READ ONLY` afdwingt.
- Lokaal opent het alleen een kopie van de datamap, en het weigert zolang de lokale agency op poort 3100 draait.
- Per rij bewaart het enkel de sleutel, het tijdstip en korte controlesommen per kolom, zonder inhoud. Aanmeldtabellen en sessies zijn altijd uitgesloten.
- De uitvoer staat in `.agency-data/reconcile/` en die map gaat niet naar Git.

### Wat elke rij krijgt

| Uitkomst | Handeling |
|---|---|
| gelijk | niets |
| alleen online nieuw / online gewijzigd | online versie houden |
| alleen lokaal nieuw / lokaal gewijzigd | lokale versie overnemen |
| zelfde volgnummer, ander werk (alleen `activities`) | lokale rij krijgt een nieuw nummer; beide blijven |
| aan beide kanten anders, of aan één kant weg | **u of Claude beoordeelt** per rij. Niets automatisch |
| tabel ontbreekt in een bron | eerst een volledige bron nemen |

Kolommen die alleen nieuw zijn in deze tak, en de run-nummers die de herstelimport zelf herschreef, tellen niet als wijziging.

### Tellingen tot nu toe

| Stand | Tabellen | Rijen | Status |
|---|---:|---:|---|
| basis (16 november) | 37 | **656** | gemeten op 28 november; klopt exact met `migration/DATA_MANIFEST.json` |
| lokaal, eigenaarsexport van 23 november | 35 | 590 | gemeten. Mist `settings` en `reservations`: een export uit Instellingen volstaat dus **niet** als bron |
| lokaal, volledige database nu | – | – | te meten bij de overstap, met de lokale app gestopt |
| online productie | – | – | te meten: vraagt de verbindingsreeks, die alleen u kunt invullen (§7) |

Proefvergelijking (basis, met basis als nep-online en de lokale export van 23 november): 583 gelijk, 7 lokaal gewijzigd (de opdrachten die de herstelimport op gepauzeerd zette) en 73 "tabel ontbreekt in een bron". Er zijn **0 valse verwijderingen**: het script herkent een ontbrekende tabel.

### Samenvoegen zelf (`scripts/hosting/merge.ts`, getest in `tests/hosting-merge.test.ts`, 3 van 3 geslaagd)
Pas na de telling, en alleen met uw akkoord op de cijfers.

**Terugzetpunten**
- Een **Neon-branch** `voor-overstap` van productie, als terugzetpunt. Op Launch kost een branch van een paar dagen hoogstens enkele centen. Verwijder hem na 7 dagen goede werking.
- Een kopie van de lokale datamap buiten de repository.
- Geen `pnpm backup` van productie: dat script start ook het aanmeldsysteem, en daarvoor is het verborgen productiegeheim nodig.

**Wat het script schrijft**
- Alleen "lokaal nieuw", "lokaal gewijzigd" en "zelfde volgnummer" (die laatste met een nieuw nummer).
- Alles in **één transactie**, met de oorspronkelijke ID's en tijdstippen. De teller van `activities` gaat eerst voorbij alle overgenomen nummers.
- Rijen met "beoordelen" schrijft het nooit. Instellingen (`settings`) staan altijd op "beoordelen". Lokale markeringen zoals `recovery_import` en de schemaboekhouding `agency_migrations` gaan nooit mee.
- Tabellen die van elkaar afhangen, probeert het in rondes tot alles past. Lukt dat niet, dan wordt er niets geschreven.

**Vóór het schrijven** controleert het binnen dezelfde transactie of elke betrokken online rij nog precies is zoals bij de telling. Het vergelijkt een vingerafdruk van de hele rij, beperkt tot de kolommen van toen. Veranderde er online iets, bijvoorbeeld door de oude cron, dan stopt het **zonder iets te schrijven** en telt u opnieuw.

**Drie standen:** `controle` (alleen lezen), `--rehearse` (alles in een transactie en dan teruggedraaid) en `--apply`. Schrijven vraagt altijd de exacte databasehost.

## 6. Terugval

- **App:** in Vercel "Instant Rollback" naar de vorige productie-uitrol (die van 16 november bestaat nog). Dat duurt 1 minuut.
- **Database:** de Neon-branch `voor-overstap` herstellen. Free bewaart bovendien 6 uur historie.
- **Werk:** de lokale agency blijft onaangeroerd op deze pc staan, met een kopie van de datamap vóór de overstap. Na de overstap start ze alleen bewust: `scripts/start-agency-lokaal.ps1 -Terugval` (het markeerbestand `OVERGESTAPT-NAAR-ONLINE.txt` houdt elke gewone start tegen). Wordt lokaal weer primair, verwijder dan dat bestand.
- **Noodstop:** Ventures "Alles stoppen" in `/ventures/operations`. De hele agency kan op pauze in de Directiekamer.

## 7. Afvinklijst voor uw eindcontrole (overstap)

Wat alleen u kunt doen staat vetgedrukt.

**Vooraf (geen risico)**
1. ☑ **Productievariabelen alleen op Production**, gedaan op 28 november om ongeveer 20.50 UTC op uw "Yes, do it".
   - Voor alle 16 databasevariabelen (`DATABASE_URL*`, `POSTGRES_*`, `PG*` en `NEON_PROJECT_ID`) is het doel ter plekke gewijzigd. Dezelfde waarden, dezelfde wachtwoorden: er is niets losgekoppeld.
   - Alleen de drie bouwinstellingen voor Corepack staan nog op Preview. Die bevatten geen geheimen.
   - Gecontroleerd na de wijziging: live `/login` 200 en `/api/bootstrap` 200 (`ownerConfigured:true`). Productie leest zijn database dus gewoon.
   - Let op: de Neon-koppeling zelf staat nog geregistreerd voor Production, Preview en Development. Als Neon de variabelen ooit opnieuw synchroniseert, kunnen ze terugkomen op Preview. Controleer dat bij de overstap opnieuw met `vc env ls`.
2. ☐ **Neon-console, project `agency-de-lille-db`, Compute: zet de grootte vast op 0,25 CU (min = max).** Zo kan het automatisch opschalen de 100 uur niet opeten. Lees bij Usage de rekenuren en de overdracht van deze maand en de resetdatum af, en geef ze door.
3. ☐ **Vercel, Settings, Billing, Spend Management: zet een uitgavenlimiet** van bijvoorbeeld USD 25 voor het hele team (Pro-prijs plus €5 marge), met "pause projects" aan. Dat is een instelling, geen aankoop.
4. ☑ Staging-proef geslaagd op 28 november (§8): status `ok`, `/setup` met database en een echte cronroute-run.

**Ontbrekende variabelen in productie** (namen; u vult de waarden zelf in het Vercel-dashboard in, of zegt "Claude mag ze willekeurig maken", dan gaan ze rechtstreeks naar Vercel):
- `VENTURES_WORKER_SECRET` en `VENTURES_CONTROL_SECRET`: willekeurig, minstens 32 tekens. Claude mag ze maken.
- `VENTURES_SCHEDULE` = `on`. Pas zetten na de overstap; zonder deze waarde doet de Ventures-cron niets.
- `AGENCY_STATUS_TOKEN` (optioneel, minstens 32 tekens): dan kan Claude de werkstand online alleen-lezend volgen.
- `BETTER_AUTH_URL` = het productieadres. Zonder deze waarde gebruikt de app het Vercel-productieadres.
- Bestaan al en blijven: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `CRON_SECRET`, `OPENAI_API_KEY`, `OPENAI_ORG_ID`, `OPENAI_PROJECT_ID`, `OWNER_EMAIL`, `AGENCY_PIN_HASH`, `ADMIN_SETUP_TOKEN` en `AGENCY_COMMUNICATION_KEY`. Wijzig `BETTER_AUTH_SECRET` en `AGENCY_COMMUNICATION_KEY` **niet**: dan worden aanmeldingen en opgeslagen mailboxgegevens onleesbaar.
- Mailbox-, WhatsApp- en advertentiesleutels blijven leeg tot die koppelingen echt geverifieerd zijn.

**Overstap (± 1 uur, op een rustig moment)**
5. ☐ Lokale werkdag uit (knop op de startpagina). Daarna de lokale agency stoppen.
6. ☐ Kopie maken van `.agency-data/claude-lokaal/` naar een map buiten de repository (terugvalpunt).
7. ☐ **Telling online:** in een eigen PowerShell-venster de verbindingsreeks van productie in `$env:PROD_DATABASE_URL` zetten, zonder ze te tonen of op te slaan. Daarna:
   `pnpm exec tsx scripts/hosting/reconcile.ts inventory --source=productie --from-db=PROD_DATABASE_URL`
8. ☐ Telling lokaal (Claude mag dit): `... inventory --source=lokaal --from-pglite=.agency-data/claude-lokaal/postgres`. Daarna `... inventory --source=basis --from-file=.agency-data/migration/operationele-historie.json` en `... diff`.
9. ☐ **U bekijkt de tabel met tellingen en zegt ja of nee per groep** ("lokaal overnemen", "beoordelen").
10. ☐ Neon-branch `voor-overstap`. Samenvoegen (§5). Opnieuw tellen: "lokaal nieuw" moet 0 zijn.
11. ☐ **Uitrol naar productie: alleen na uw "eindcontrole akkoord"**, met de Vercel-uitrol vanaf deze gecontroleerde commit.
12. ☐ Controle na de uitrol:
    - aanmelden met uw pincode;
    - `/api/status` geeft database `ok`;
    - in de Vercel-logs staat binnen het uur een geslaagde `/api/cron/commercial` en binnen 30 minuten een geslaagde `/api/cron/ventures`;
    - de startpagina toont "laatste opslag" van vandaag.
13. ☐ Na 24 uur: Neon Usage aflezen (rekenuren per dag maal 30 moet onder 90 blijven). Na 7 dagen opnieuw.

**Stoppen als:** de telling "beoordelen" meer rijen geeft dan u wilt nakijken, de statusroute geen `ok` geeft, of het Neon-verbruik na 24 uur boven 3,3 CU-uur per dag ligt. Dan gaat u terug naar de terugval (§6) en blijft de lokale agency primair.

## 9. Draaiboek overstapdag (± 75 minuten)

**Gekozen moment (eigenaar, 29 november): maandag 30 november 2026 om 06.30 uur.** Dat is vóór de dagplanning van 07.30 uur. De oude online versie draait op :00 en :30 nog een cron. Valt die run tussen de telling en het samenvoegen, dan stopt het samenvoegen vanzelf zonder te schrijven en tellen we meteen opnieuw (5 minuten).

Hulpmiddel voor u: `scripts\hosting\overstap.ps1`. Het vraagt de verbindingsreeks verborgen bij elke stap en wist ze daarna. Waar de database wordt gewijzigd, typt u "JA". Uitvoeren in een eigen PowerShell-venster in de agencymap:
`powershell -ExecutionPolicy Bypass -File scripts\hosting\overstap.ps1 -Stap <stap>`

U vindt de verbindingsreeks in Vercel: Storage, `agency-de-lille-db`, `.env.local`-tab, "Show secret" bij `DATABASE_URL`. Kopieer ze en plak ze alleen in dat venster.

| Tijd | Wie | Stap | Klaar als |
|---|---|---|---|
| 0:00 | u | Lokale werkdag **uit** (knop op de startpagina) | de startpagina toont "gepauzeerd" |
| 0:02 | u, of Claude op uw ja | Lokale agency sluiten (poort 3100) | http://localhost:3100 antwoordt niet meer |
| 0:05 | Claude | Kopie van `.agency-data\claude-lokaal` naar `C:\Users\delil\AgencyBackup\voor-overstap-<datum>` | grootte van de kopie gelijk aan het origineel |
| 0:10 | u | Neon: branch `voor-overstap` maken. Vercel, Storage, `agency-de-lille-db`, "Open in Neon", Branches, Create branch | branch staat in de lijst |
| 0:15 | u | `-Stap schema` (typ JA). Eerst het schema, dan pas tellen (zie hieronder) | `schema: bijgewerkt` |
| 0:18 | u | `-Stap telling` | tabel met tellingen op het scherm |
| 0:25 | **u beslist** | Tellingen nakijken: "lokaal nieuw/gewijzigd" gaat mee, "beoordelen" blijft staan. Per instelling uit de lijst hieronder zegt u ja of nee | uw "ja, samenvoegen" en de lijst instellingen |
| 0:33 | u | `-Stap controle -Instellingen <lijst>`, daarna `-Stap repetitie -Instellingen <lijst>` (typ JA; wordt teruggedraaid) | repetitie toont aantallen, geen fout |
| 0:40 | u | `-Stap samenvoegen -Instellingen <lijst>` (typ JA) | `modus: toegepast` |
| 0:45 | u | `-Stap natelling` | "lokaal nieuw" en "lokaal gewijzigd" zijn 0 |
| 0:47 | Claude | Markeerbestand `.agency-data\claude-lokaal\OVERGESTAPT-NAAR-ONLINE.txt` neerleggen. Vanaf dan start `start-agency-lokaal.ps1` niet meer (ook niet via het bureaublad-icoon of de autostart) en opent het icoon altijd de online versie | autostart-log meldt "Overgestapt naar online" |
| 0:50 | **u: "eindcontrole akkoord"** | Claude rolt de gecontroleerde commit uit naar productie, uit een schone `git archive` (de sleutels staan er al sinds 29 november) | uitrol READY |
| 0:55 | Claude | Controle: `/login`, `/api/status` met `ok`, uw aanmelding met pincode, de startpagina | alles groen |
| 1:00 | u | In de Directiekamer de kantoorwerking aanzetten. Pas daarna `VENTURES_SCHEDULE=on` (Claude op uw ja) | — |
| 1:00 tot 1:30 | Claude | Wachten op de echte crons op :00 en :30; logs nakijken | `/api/cron/commercial` en `/api/cron/ventures` geslaagd |
| daarna | u, of Claude op uw ja | Autostart van de lokale agency uit (snelkoppeling in `shell:startup`). Zo werken er nooit twee kantoren tegelijk | — |

**Waarom eerst het schema (aanpassing 29 november, sessie overstap):** de schemastap maakt online standaardinstellingen aan (`manager_autonomy`, `communication_policy`, `commercial_daily_enabled`, `office_policy`) en past `manager_goals` aan. Na de telling zou de driftcontrole dat zien als "online veranderd" en stoppen. De schemastap is even veilig vóór de telling: ze voegt alleen toe, en de nieuwe app voert bij het opstarten dezelfde update uit. Ze schrijft wel naar productie vóór u de tellingen ziet. **Start ze daarom pas als de Neon-branch `voor-overstap` (0:10) in de lijst staat.**

**Instellingen (aanpassing 29 november):** de tabel `settings` gaat nooit vanzelf mee. Twee uitzonderingen:
- **Vanzelf mee:** de "al gedaan"-vlaggen van de eenmalige stappen (`brand_added_*`, `brand_released_*`, `brand_companies_v1`, `brand_focus_v2`, `lean_team`, `ventures_company_v1`, `ventures_decisions_v1`, `ventures_brands_v2`, `ventures_irondeal_v3`, `ventures_punchsite_prices_v1`), alleen als ze online nog ontbreken. Zonder die vlaggen lopen die stappen online opnieuw en krijgen de merkmedewerkers hun instructies dubbel in hun opdracht (meer AI-kosten).
- **Alleen met uw ja, bij naam:** uw besluiten die lokaal na 16 november zijn genomen. Voorstel om mee te nemen: `ventures_autonomy` (Ventures-rondes aan), `manager_autonomy`, `brand_autonomy`, `auto_outreach_policy` en de `auto_outreach_policy:<merk>`-regels (die versturen online niets zolang geen mailbox verbonden is), `owner_handoff_addresses`, `advertising_budget`, `commercial_account_context`.
- **Niet meenemen, online zelf zetten:** `office_policy` (dagplafond en kantoorwerking: online geldt het bedrag dat al in productie staat, standaard USD 2 per dag; lokaal staat USD 4 sinds 27 november. U kiest), `paused`, `monthly_limit_micro_usd` en `task_limit_micro_usd`.
- Voorbeeld: `-Stap samenvoegen -Instellingen ventures_autonomy,manager_autonomy`. Een naam die niet op "beoordelen" staat, laat het script stoppen zonder te schrijven.

**Besluiten eigenaar (29 november, ±03.30):**
- AI-dagplafond online: **USD 2 per dag**. `office_policy` gaat dus niet mee; na de uitrol controleert Claude dat online 2.000.000 micro-USD staat.
- Instellingen: **de voorgestelde lijst gaat mee**. Claude stelt de exacte `-Instellingen`-regel op uit de telling (alleen sleutels uit de lijst hierboven die echt op "beoordelen" staan).
- Sleutels: `VENTURES_WORKER_SECRET`, `VENTURES_CONTROL_SECRET` en `AGENCY_STATUS_TOKEN` (willekeurig, nooit getoond) en `BETTER_AUTH_URL` = `https://agency-de-lille.vercel.app` staan sinds 29 november ±03.30 in Vercel, alleen op Production. Ze werken pas na de uitrol. `VENTURES_SCHEDULE` staat nog niet: dat zet Claude pas na de kantoorwerking, op uw ja.

**Na 24 uur:** Neon-verbruik aflezen. **Na 7 dagen:** het Neon-bedrag nakijken (rond €6,50 per maand) en de branch `voor-overstap` verwijderen.

**Stoppen kan op elk moment vóór 0:40**, zonder gevolgen. Na 0:40 is de terugweg de Neon-branch (§6).

## 8. Wat er echt gecontroleerd is (28 november)

- Vercel-team `het-gevelzorg-team` staat op **Pro** (`vc teams ls`).
- Productieproject `agency-de-lille`: laatste uitrol 12 dagen oud, Node 24.x, geen Git-koppeling. Neon-koppeling `agency-de-lille-db`. De Neon-variabelen staan op Production, Preview en Development; de rest alleen op Production. Alleen namen gelezen, geen waarden.
- Stagingproject `agency-de-lille-staging`: 10 geheimen, alleen op het Production-doel (onder andere `DATABASE_URL`, `CRON_SECRET` en `VENTURES_SCHEDULE`).
- Broncode: de lokale klok, de lokale werkdag en de lokale Ventures-tik schakelen zich online uit. Ventures online begrensd op 8 taken per ronde (commit `d09764d`; de staging-preview is van die commit gebouwd).
- Typecontrole (`tsc6 --noEmit`): geslaagd met deze wijzigingen.
- Vergelijkingsscript: 6 van 6 tests geslaagd; echte telling van de herstelkopie (656 rijen, klopt met het manifest); de lokale beveiliging weigert terecht zolang poort 3100 draait.
- **Staging-build (remote, op Vercel):** de werkmap van deze tak (commit `d09764d` plus de nog niet vastgelegde wijzigingen van andere sessies), als **preview** op `agency-de-lille-staging`.
  - Uitrol `dpl_AvtJHfMY3K2oehosCFxLA4U3D1RS` is READY, draait in regio `fra1` en is afgeschermd met Vercel-aanmelding.
  - De preview heeft bewust geen variabelen: geen database, geen geheimen, geen crons.
  - Uitkomst:
    - `/api/status`: 503 met `Retry-After: 600` en database `error`, zonder enige databaseverbinding;
    - `/api/cron/commercial` en `/api/cron/ventures` zonder sleutel: 401;
    - `/login` en `/api/bootstrap`: 500 met `AUTH_NOT_CONFIGURED` (runtimelog). Dat is verwacht zonder geheimen, maar het is geen duidelijk scherm. Verbetering voor later: deze configuratiefout ook als storingsscherm "Koppeling nodig" tonen.
- **Volledige staging-proef met eigen testdatabase (28 november, 20.36 tot 20.41 UTC)**, op keuze A van de eigenaar ("A: max USD 1"):
  - Nieuwe Neon-database `agency-staging-test-db` in regio fra1, op het installatieplan Launch. Gekoppeld **alleen aan Preview** van `agency-de-lille-staging`; de bestaande Production-geheimen van staging zijn niet aangeraakt.
  - Nieuwe willekeurige `BETTER_AUTH_SECRET`, `CRON_SECRET` en `ADMIN_SETUP_TOKEN`, rechtstreeks naar Vercel en nooit getoond.
  - Uitrol `agency-de-lille-staging-2wyk4r3tk` (commit `0bb1ed0`) is READY.
  - Uitkomst:
    - `/api/status`: **200, database `ok`**;
    - `/api/bootstrap`: 200 met `ownerConfigured:false`, wat klopt voor een lege database;
    - `/login`: 307 naar `/setup`;
    - `/setup`: 200 met het eigenaarsformulier "Maak het uw kantoor";
    - `/api/cron/commercial` zonder sleutel: 401. **Met de cronsleutel: 200 `activation_required`.** Dit is een echte run tegen de database: het schema werd aangemaakt en de kantoorwerking staat terecht uit, dus er is geen AI-gebruik;
    - `/api/cron/ventures` met de sleutel: 200 `schedule_off`. De beveiliging zonder `VENTURES_SCHEDULE=on` werkt.
  - Runtimelogs: geen fouten. Alleen een waarschuwing van het `pg`-stuurprogramma over `sslmode=require`; later aan te scherpen naar `sslmode=verify-full`.
  - **Opgeruimd om 20.41 UTC:** testdatabase losgekoppeld en verwijderd, de drie testgeheimen verwijderd en de lokale sleutelbestanden gewist. Staging staat terug zoals vóór de proef. De database bestond ongeveer 4,5 minuten; de kost is naar schatting minder dan USD 0,01.
  - **Niet getest:** een door Vercel zelf ingeplande cronrun. Vercel plant crons alleen op het Production-doel van een project. De route en de sleutelcontrole zijn wel echt getest. De ingeplande run controleren we na de overstap in de logs (§7, stap 12).
- **Tip voor de kosten:** `vc integration resource create-threshold` kan een uitgavengrens op de Neon-installatie zetten. Dat is een instelling van de eigenaar.
