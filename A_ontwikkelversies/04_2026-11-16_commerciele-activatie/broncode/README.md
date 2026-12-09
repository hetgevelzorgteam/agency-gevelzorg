# Agency De Lille

Afzonderlijk privé AI-kantoor voor de eigenaar. De bestaande GevelZorg-website en bedrijfsapp worden niet aangepast.

## Eerste versie

- Privé eigenaarsaccount en optionele PIN-aanmelding. PIN-pogingen worden in PostgreSQL begrensd: vijf fouten per adres per kwartier, twintig fouten globaal per uur. De bestaande wachtwoordaanmelding blijft beschikbaar. Sessies zijn acht uur geldig.
- Hoofdkantoor, GevelZorg, Marketing Particulieren en B2B Sales & Syndici; negentien AI-profielen met afzonderlijke instructies en werkgeschiedenis.
- Ondernemingen toevoegen met eigen afdelingen, medewerkers, taken, resultaten en activiteiten.
- Werkelijke OpenAI Agents SDK-uitvoering: manager verdeelt minimaal drie specialisten; daarna kwaliteitscontrole, managerbeoordeling en een eindrapport van de hoofddirecteur.
- PostgreSQL-opslag voor opdrachten, deelopdrachten, controlepunten, rapporten, chatopdrachten, prospecten, gebruik, goedkeuringen en auditlogs. Vercel Workflow verzorgt achtergrondverwerking. Betaalde modelstappen worden niet automatisch opnieuw afgespeeld na een crash.
- Opdrachten pauzeren, hervatten, stoppen en bewust opnieuw proberen. Een lopende providerrequest kan nog afwerken. Bestaande resultaten en het managerplan worden hergebruikt.
- Voorafgaande API-reserveringen, standaard US$10 per maand en US$1 per opdracht. Onzekere providerkosten houden hun reservering vast. Bedragen zijn ramingen, geen providerfactuur. De marketinggrens van €500 en B2B-grens van €0 zijn geen uitgaventoestemming.
- Browsergesprekken via OpenAI Realtime met servercontrole, maximaal 120 seconden en acht antwoorden, plus een duurzame beëindigingsdeadline. Standaard uitgeschakeld.
- Optionele Browserbase-liveweergave voor een echte sessie van maximaal één minuut. Vereist providergegevens en een gecontroleerde kostenreservering. Geen verzonnen sessies of opnames.
- Interne CRM-registratie, ontwikkelvoorstellen, configuratiestatussen, rapportdownloads en eigenaarsexport.

## Grenzen van deze oplevering

De API-sleutel en de twee gekozen modellen zijn met een echte modeltoegangscontrole geverifieerd. De eerste marketingopdracht kreeg een echte `insufficient_quota`-blokkering. Er is daarom nog geen door de agency gegenereerd marketingrapport. De app bewaart de opdracht als `waiting_configuration`; na beschikbaar API-tegoed kan de eigenaar opnieuw proberen.

De verdeling over drie specialisten en alle rapportfasen zijn met een geïnjecteerde testuitvoerder getest, in een aparte database. Dat is een softwaretest en wordt niet als echte AI-uitvoering in het eigenaarskantoor getoond.

Spraak en Browserbase zijn wegens ontbrekend tegoed/provideraccount niet volledig live getest. Algemene internetzoekopdrachten, advertentieaccounts, externe e-mail, Apollo, HubSpot, Linear, PostHog, n8n en ChatGPT Ads zijn nog niet rechtstreeks geïmplementeerd of gekoppeld. De interface vermeldt dit. Codex-connectors geven hun credentials niet automatisch aan deze zelfstandige app door. Er worden geen campagnes, berichten of betalingen automatisch uitgevoerd.

## Lokaal draaien

Node.js 24 en pnpm 11.25.0. Kopieer `.env.example` naar `.env.local`, configureer de vereiste geheimen en voer uit:

```sh
pnpm install --frozen-lockfile
pnpm db:migrate
pnpm dev
```

Open `http://localhost:3100`. Zonder `DATABASE_URL` wordt lokaal echte PostgreSQL via PGlite gebruikt, blijvend onder `.agency-data/postgres`. Open deze database nooit gelijktijdig vanuit twee processen. Vercel vereist een afzonderlijke externe PostgreSQL-database; er bestaat geen vluchtige productiefallback.

De eerste lokale installatie vraagt geen installatiecode op de loopbackhost en controleert dezelfde oorsprong bij de schrijfactie. Buiten loopback is `ADMIN_SETUP_TOKEN` vereist. Publieke accountregistratie is uitgeschakeld. Kies een eigen wachtwoord van minimaal twaalf tekens.

PIN instellen: geef de door de eigenaar gekozen code via `AGENCY_SETUP_PIN` aan `node scripts/configure-pin.mjs`. Alleen de gezouten hash komt in `.env.local`; zet die servervariabele ook in de bedoelde hostingomgeving. Geen PIN, API-sleutel of databasewachtwoord in broncode opslaan.

## Controle

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm verify:live
```

De browsercontrole gebruikt een aparte database en productiebuild, zonder echte API-aanvragen. Bouw eerst met `AGENCY_E2E=1`; voer daarna `pnpm test:e2e` uit. Op een machine met beperkt geheugen helpt `RAYON_NUM_THREADS=2`. De test gebruikt lokaal de geïnstalleerde Chrome en in CI Playwright Chromium.

## Back-up en herstel

Stop eerst een lokaal proces dat PGlite geopend houdt. `pnpm backup` schrijft een AES-256-GCM-versleutelde back-up onder `.agency-data/backups`. Bewaar het oorspronkelijke `BETTER_AUTH_SECRET` afzonderlijk veilig: zonder dit geheim is de back-up niet te ontsleutelen. API-sleutels en sessietokens staan niet in de back-up. Wachtwoordhashes en bedrijfsgegevens zijn wel versleuteld opgenomen.

`scripts/restore.ts <bestand> --apply-to-empty` herstelt uitsluitend naar een nieuwe PostgreSQL-database zonder eigenaar of opdrachten. Het weigert een reeds gebruikt kantoor te vervangen. Lokale Workflow-ID's worden niet overgenomen; onvoltooide lopende opdrachten worden gepauzeerd. Gespreksverslagen blijven bewaard, oude verbindingen worden niet opnieuw gestart.

## Hosting

Het aparte Vercel-project heet `agency-de-lille`, in team `het-gevelzorg-team`, regio Frankfurt. Neon is uitsluitend op `free_v3` geïnstalleerd, zonder betaalkaart, aanvullende auth of realtime. Servergeheimen worden uitsluitend in dit project opgeslagen. Het domein `www.agencydelille.be` is voorbereid maar vereist domeinregistratie en DNS-configuratie voordat het bereikbaar is. Gebruik de werkelijke deployment-URL zolang dat ontbreekt.

Voor productie: stel de servergeheimen en de database in, herstel het bestaande kantoor, controleer de PIN-aanmelding en publiceer de gecontroleerde broncode. De providerfacturen en limieten buiten de app blijven afzonderlijk te controleren. Geen automatische opwaardering of betaald abonnement inschakelen zonder concreet eigenaarsakkoord.
