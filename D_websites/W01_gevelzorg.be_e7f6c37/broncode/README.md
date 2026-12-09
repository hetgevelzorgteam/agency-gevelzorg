# GevelZorg | Premium ontwerpvoorstel

## Actuele versie: definitieve afwerking

De actuele SMTP en publicatiecontrole van 15 november staat in [PUBLICATIECONTROLE-15-NOVEMBER-2026.md](docs/PUBLICATIECONTROLE-15-NOVEMBER-2026.md). Tien echte testmails zijn door de eigenaar ontvangen. De ontbrekende foto/PDF mailbijlagen zijn daarna in de beschermde test gecorrigeerd en krijgen een afzonderlijke herstelcontrole. De nieuwe publieke lancering is nog niet uitgevoerd: de overige productieaccounts, definitieve privacygegevens, online CMS en DNS hersteltoegang ontbreken nog. Het onderstaande eerste afwerkingsverslag beschrijft de voorafgaande ronde.

De huidige versie bouwt voort op de warme huisstijl, met achttien rechtstreekse dienstformulieren, vooraf ingevulde dienstkeuze, synoniemen bij zoeken, de originele logoafbeelding en centrale contactgegevens: info@gevelzorg.be en 0470 98 70 76.

Alleen het aparte Vercel project `gevelzorg-visuele-preview` is gewijzigd. Vercel Authentication beschermt alle deployments, inclusief oudere previewlinks. info@gevelzorg.be is bevestigd als eigenaar van het team. Preview blijft noindex. www.gevelzorg.be, DNS, hosting en zakelijke mailbox zijn ongewijzigd.

Zie [definitieve afwerking en lanceringsrapport](docs/DEFINITIEVE-AFWERKING.md) en [eerste negentig dagen](docs/PLAN-90-DAGEN.md). De onderstaande eerdere beschrijving en oudere opleververslagen zijn historisch; het actuele rapport gaat voor.

Gebruik Node.js 24 en pnpm 10.28.2. Met een nieuwe bronkopie: `corepack pnpm install --frozen-lockfile`, `corepack pnpm build` en `corepack pnpm start`. Zonder geheime instellingen blijven echte aanvragen en online beheer uit, terwijl alle informatiepagina’s blijven werken. Playwright browserinstallatie voor tests: `corepack pnpm exec playwright install chromium`.

De afzonderlijke functietest gebruikt echte private Vercel Blob opslag in Parijs, officiële Turnstile testinstellingen en uitsluitend het goedgekeurde testadres. Deze testmodus is uitgesloten op Vercel Production. Testopslag bewijst geen mailbezorging. Het JouwWeb mailboxwachtwoord is inmiddels veilig ingesteld; echte SMTP acceptatie en de bevestigde mailboxontvangst zijn afzonderlijk vastgelegd. Productieaanvragen behouden de S3, Redis en Turnstile architectuur en privacyvoorwaarden.

`.env.example` bevat uitsluitend publieke instellingen en lege geheime velden. Bewaar credentials apart en nooit met een NEXT_PUBLIC prefix. Bronbackups bevatten uitsluitend getrackte websitebestanden, zonder persoonlijke foto-export, foto manager, node_modules, geheime env bestanden of klantaanvragen. Bewaar de bronzip en Git bundle met een afzonderlijk beveiligd credentialbeheer.

## Historische eerste versie

Nederlandstalige bedrijfswebsite met Next.js 16.4.6, React 19.3.1 en TypeScript. Broncode en content horen uitsluitend bij [hetgevelzorgteam/gevelzorg](https://github.com/hetgevelzorgteam/gevelzorg).

De huidige website, hosting, domeinen, DNS en productie zijn niet gewijzigd. Deze versie staat standaard op **noindex**. Mail, ontvangst van aanvragen en online CMS-beheer staan standaard uit. Er worden geen fictieve projecten, reviews of bedrijfsgegevens getoond.

## Lokaal starten

Gebruik Node.js 24 en pnpm 10.28.2. De pakketversies en lockfile zijn vastgelegd.

```sh
corepack enable
pnpm install --frozen-lockfile
cp .env.example .env.local
pnpm dev
```

Open de URL die de server toont, standaard `http://127.0.0.1:3000`. Op Windows kan het env-bestand ook met `Copy-Item .env.example .env.local` gekopieerd worden. Deel nooit een echt ingevuld env-bestand.

```sh
pnpm lint
pnpm typecheck
pnpm content:check
pnpm photos:check
pnpm test
pnpm build
pnpm start
```

Start voor de browsertests eerst `pnpm start` in een apart venster. Voer daarna `pnpm exec playwright install chromium` en `pnpm test:e2e` uit. De browserconfiguratie test desktop en mobiel. Screenshots en testverslagen blijven lokaal en worden niet gecommit.

`pnpm test:cms` start tijdelijk een afzonderlijke lokale beheerserver op poort 3001 en controleert of de bestaande dienstinhoud in de editor geladen wordt. `pnpm format` maakt de broncode consistent op.

## Wat is gebouwd?

- Homepage, dienstenoverzicht en achttien verschillende dienstpagina’s in vier hoofdrubrieken; kalei en coatings zijn apart uitgewerkt.
- Gevelrenovatie, drie doelgroepen, over ons en werkwijze.
- Eerlijk leeg projectenoverzicht met werkende structuur voor echte, goedgekeurde projectdetails.
- Zes inhoudelijk verschillende regiopagina’s en drie startartikelen.
- Contact, eenvoudige en uitgebreide aanvraag, privacy- en cookieconcepten, foutpagina’s.
- Mobiele navigatie, zichtbare toetsenbordfocus, breadcrumbs, metadata, Open Graph-beeld, sitemap en robots.
- Keystatic-contentmodellen, lokale contentreader, afgeschermde beheerroute en voorbereide GitHub-login.
- Formulier-API met servervalidatie, beveiligingscontroles, private fotoverwerking en voorbereide opslag en e-mail.

## Inhoud en beheer

Actueel: [origineel logo en ontwerpverfijning](docs/MERK-EN-ONTWERP.md), [Vercel preview](docs/PREVIEW-EN-PUBLICATIE.md), [beeldaudit per dienst](docs/BEELDAUDIT.md) en [afbeeldingenregister](content/photography.json).

JSON-inhoud staat in `content/`. De hoofdtitels en introducties van de homepage staan in `content/home.json`. Diensten, bedrijfspagina’s, regio’s, artikelen en projecten hebben elk een eigen map. Algemene navigatie, knoppen en vaste interfacezinnen staan in `src/components/`. De eigenaar kan de inhoudscollecties via Keystatic aanpassen na de hieronder beschreven inrichting.

[Beheerhandleiding](docs/BEHEER.md) · [Formulieren en veilige ontvangst](docs/FORMULIEREN.md) · [Vercel-preview en publicatie](docs/PREVIEW-EN-PUBLICATIE.md) · [Oplevering en open punten](docs/OPLEVERING.md) · [Redirectvoorstel](docs/redirects.csv) · [Bedrijfsapp](docs/BEDRIJFSAPP.md) · [Redesignverslag](docs/PREMIUM-REDESIGN.md).

## Ontbrekende gegevens

Publicatie voor echte klanten wacht op bevestigde juridische bedrijfsnaam, ondernemingsnummer, adres, contact- en privacyadres, controle van de privacytekst, mailafzender en ontvanger, verwerkersafspraken, veilige accounts en procedures voor aanvragen. Vijf eigen renovatie- en gevelreinigingsfoto's zijn bevestigd en verwerkt. Overige fotowensen staan in de beeldaudit. Het oorspronkelijke bedrijfslogo met het bruine huisje is door de eigenaar aangeleverd en hersteld. Externe fotografie wordt niet als eigen project getoond. Herkomst en licenties staan in [Fotografie](docs/FOTOGRAFIE.md).

## Architectuur

`src/app/(site)/[[...slug]]` koppelt de inhoud aan servergerenderde pagina’s. Het merendeel wordt vooraf opgebouwd. Navigatie, dienstenfilters en aanvraaginteractie gebruiken clientcomponenten. `src/lib` scheidt inhoud, configuratie, validatie, misbruikpreventie en ontvangst. De CMS-API controleert zelf de activeringsvoorwaarden; alleen de beheerinterface verbergen is niet de beveiliging.

Er is geen actieve analyse- of advertentietracking. Voorbereide DOM-events (`offerte_start` en `aanvraag_ontvangen`) bevatten alleen eventnaam en aanvraagtype, zonder netwerkverkeer of persoonsgegevens.

## GitHub-grenzen

Ontwikkelbranch: `codex/gevelzorg-huisstijl-verfijning`. De repository was bij de eerste inspectie leeg en openbaar; de gebruiker koos voor eerst privé maken. Upload is alleen toegestaan na hercontrole van de private status. Er is nog geen bestaande `main`-geschiedenis. Een eventuele eerste draft-PR kan daarom een lege basisbranch `codex/gevelzorg-base` als doel gebruiken. Geen merge, productiebranchpush of publicatie zonder afzonderlijke vervolgstap.

`vercel.json` schakelt automatische Git-deployments uit. De meegeleverde CI doet alleen controles, geen deployment. Er is een afzonderlijk Vercel-testproject ingericht met een openbare Preview; zie de [bevestigde testlink en publicatiegegevens](docs/PREVIEW-EN-PUBLICATIE.md). De bestaande website, hosting en domeinen zijn ongewijzigd.
