# Definitieve afwerking en lanceringsrapport

Dit is het eerdere afwerkingsverslag van 15 november. Het [actuele publicatieverslag](PUBLICATIECONTROLE-15-NOVEMBER-2026.md) gaat voor: SMTP is inmiddels echt getest en de eigenaar bevestigt tien ontvangen testberichten. De correctie van ontbrekende mailbijlagen en de nog ontbrekende Production voorwaarden staan in dat actuele verslag. Onderstaande eerdere statussen zijn historisch.

Datum: 15 november 2026. Deze opdracht verfijnt het bestaande ontwerp. www.gevelzorg.be, de bestaande hosting, DNS, domeinkoppelingen en zakelijke mailbox zijn niet aangepast. Er zijn geen advertenties gestart.

**Opgeleverd:** [beschermde Vercel functietest](https://gevelzorg-visuele-preview-20vw0oocb-het-gevelzorg-team.vercel.app/). Aanmelden met het GevelZorg Vercel account is vereist, ook bij oudere previewlinks. De website is bruikbaar voor gecontroleerde functietests, maar nog niet klaar voor publieke lancering. Werkelijke mailbezorging en online CMS aanmelding ontbreken nog.

## Ontwerp en beelden

De warme witte, zandkleurige en blauwe vormgeving en het originele huislogo zijn behouden. De homepage opent nu met een lichte Belgische residentie in Leuven: `public/images/sfeer/residentie-leuven.webp`, Bernard Hermant, [originele bron](https://unsplash.com/photos/white-painted-building-under-blue-sky-d4J2kkJmuGI), Unsplash License. Dit is een architectuurreferentie, geen GevelZorg realisatie.

De hoofdrubriek Gevelafwerking en isolatie gebruikt nu frisse lichte gevels in Brugge: `public/images/rubrieken/afwerking-resultaat.webp`, Morgan Koh, [originele bron](https://unsplash.com/photos/a-row-of-white-houses-with-hedges-in-front-of-them-3ibSvJ5fCsY), Unsplash License. De wijziging geldt zowel voor de homepage als de rubriekpagina. Er is geen specifiek coatingsysteem aan deze foto toegeschreven.

Decoratieve fotolabels zijn uit de homepage, ingangen, dienstpreviews en dienstenpresentatie verwijderd. Hoofdbeelden hebben een rustige verwijzing naar hun exacte bronvermelding. De beeldverantwoording koppelt elke maker, titel, bron, licentie, bewerking en onderwerp aan het gebruikte bestand. Het bestaande rechtenregister blijft behouden. Creative Commons voorwaarden voor afgeleide beelden blijven gelden. De keuze voor een gekoppelde creditsvermelding is gebaseerd op de redelijke vermelding naar medium en context uit de betreffende licenties. Een afwijkende, specifieke attributievoorwaarde blijft leidend.

Het op eerder verzoek gebruikte Vandersanden leveranciersbeeld blijft als zodanig geregistreerd. Schriftelijke leveranciersrechten zijn nog niet aangeleverd en blijven een voorwaarde vóór publieke lancering. Het is geen eigen project. De persoonlijke Google Foto’s export en de afzonderlijke foto manager zijn niet geopend of geüpload.

## Landingspagina’s en contact

Alle achttien diensten hebben een gedeeld kort formulier op dezelfde pagina, na voldoende inhoudelijke uitleg. De dienst is zichtbaar, correct vooraf ingevuld en wijzigbaar. De keuze gaat mee naar de uitgebreide aanvraag, ook na wijziging in het korte formulier. Bestaande `/offerte?dienst=...` links blijven werken.

Naam, mailadres, optionele telefoon, gemeente of postcode, dienst en korte projectomschrijving volstaan. Foto’s zijn optioneel. Er worden geen verplichte volledige adressen of oppervlaktes aan de korte route toegevoegd. Regio en gebouwtypes staan nu direct op elke dienst. Bellen en mailen zijn zichtbaar in de contactstrook en footer; de dienstzijbalk geeft eveneens direct contact. De mobiele balk bevat offerte en bellen.

De zoekfunctie herkent onder meer kalei, betonrot, voegen vernieuwen en gevel verven. Gewone woorden worden gekoppeld aan passende specialisaties. Er zijn geen extra dunne SEO pagina’s gemaakt. De achttien bestaande slugs blijven behouden.

## Afgeschermde functietest

De eigenaar heeft expliciet toestemming gegeven voor Vercel Authentication op **alle deployments van uitsluitend `gevelzorg-visuele-preview`**, inclusief oudere previewlinks. De instelling staat op `all`. Zowel de huidige als een oudere testlink geeft zonder aanmelding een omleiding naar Vercel. De geauthenticeerde controle geeft 200. Het bevestigde teamlid info@gevelzorg.be heeft rol OWNER.

De functietest gebruikt afzonderlijke private Blob opslag in Parijs, alleen gekoppeld aan Preview. Het officiële SDK schrijft met `access: private`. Bijlagen krijgen servergegenereerde namen; persoonsgegevens komen niet in bestandsnamen of logs. Testdossiers en bijlagen hebben zeven dagen TTL en worden op de eerstvolgende dagelijkse opruimronde verwijderd. Mislukte bijlagepogingen worden direct opgeruimd waar de verbinding dit toelaat. Dit is geen productiearchief.

De testmodus vereist expliciet `ENQUIRY_MODE=test`, Vercel Preview, bevestigde toegangsbeveiliging, een sterke ondertekeningssleutel, private store en het goedgekeurde testadres. Ze werkt niet op Vercel Production. Alleen info@gevelzorg.be mag als ontvanger worden gebruikt. Testaanvragen mogen uitsluitend verzonnen projecten bevatten.

De ontvangen aanvraag wordt werkelijk opgeslagen voordat de server een ontvangst bevestigt. Mailacceptatie is een afzonderlijke uitkomst. Het JouwWeb mailboxwachtwoord wordt op verzoek van de eigenaar later ingesteld. **Een opgeslagen testaanvraag bewijst dus geen geslaagde e mailbezorging.** De daarvoor vereiste werkelijke mailtest blijft NOG NIET MOGELIJK. Er wordt geen ongeteste bezorging als geslaagd weergegeven.

De anti spamketen gebruikt in deze geïsoleerde test officiële Cloudflare Turnstile testinstellingen. Het testantwoord wordt echt door de verificatie API gecontroleerd, maar vormt geen bewijs van productie botdetectie. Ondertekende sessies, herkomstcontrole, honeypot, requestlimieten, gedeelde opslaglimieten en locks blijven actief. Een verlopen sessie kan een nieuw token verkrijgen zonder het ingevulde formulier leeg te maken. Dubbelklikken wordt direct geblokkeerd.

## Foto’s en documenten

Maximaal vier JPG, PNG of WebP foto’s. Een oorspronkelijke foto tot 20 MB wordt indien nodig op het apparaat verkleind tot maximaal 1 MiB, zonder externe beeldverwerking. Het resulterende beeld blijft maximaal 1800 pixels aan de langste zijde. De server decodeert opnieuw, weigert onveilige of beschadigde bestanden, begrenst tot 25 megapixel en schrijft een nieuwe WebP zonder EXIF en GPS. HEIC vraagt vooraf omzetting naar JPG. Alle bijlagen samen blijven onder 4 MiB plus beperkte formulieroverhead, passend binnen de hostinglimiet.

De uitgebreide route accepteert één optionele PDF tot 1 MiB. De PDF blijft een private opaque bijlage met afzonderlijke reviewstatus. Er is geen automatische voorvertoning, AI analyse, openbare download of mailbijlage. Handtekeningcontrole is geen virusscan; veilige inspectie of een scanner blijft een productievoorwaarde.

## Functionele controles en bewijs

De onderstaande status onderscheidt technische checks van menselijke gebruikerstests. Er zijn geen tests met echte klanten uitgevoerd.

| Controle                                 | Status            | Bewijs of beperking                                                                              |
| ---------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------ |
| Productiebuild en TypeScript             | GESLAAGD          | Lokale Next build, inclusief de nieuwe routes                                                    |
| Lint en inhoudsschema’s                  | GESLAAGD          | ESLint, 34 inhoudspagina’s en alle bronregistraties                                              |
| Browsercontrole desktop en smartphone    | GESLAAGD          | 38 lokale controles, inclusief alle 22 foto-ingangen                                             |
| Formulierselectie alle 18 diensten       | GESLAAGD          | Afzonderlijk gecontroleerd op desktop en mobiel; artifacts/afwerking/formulieren bestanden       |
| Zoekwoorden van klanten                  | GESLAAGD          | Kalei, betonrot, voegen vernieuwen, gevel verven                                                 |
| Veldfouten en privacybevestiging         | GESLAAGD          | Browser en zelfstandige servervalidatie                                                          |
| Bestandsgrenzen, hercodering en metadata | GESLAAGD          | Echte foto van 4.388.728 bytes verkleind, verzonden en privé opgeslagen; daarnaast unitcontroles |
| Geïsoleerde testmodus                    | GESLAAGD          | Technisch uitgesloten op Vercel Production                                                       |
| JouwWeb transportlogica                  | GESLAAGD          | Nagebootste SMTP verbinding met TLS en foutafhandeling; geen bewijs van echte bezorging          |
| Echte private ontvangst met bijlagen     | GESLAAGD          | Kalei, betonherstel en uitgebreide syndicusaanvragen; echte opslag met foto en PDF               |
| Duplicaten en gedeelde aanvraaglimiet    | GESLAAGD          | Zelfde token geeft hetzelfde dossier; zesde poging binnen het venster geeft 429                  |
| Herkomst, honeypot en testontvanger      | GESLAAGD          | Werkelijke API antwoorden 403, 400 en 422 voor ongeldige verzoeken                               |
| Verwijderen van gebruikte testdossiers   | GESLAAGD          | Vijf dossiers verwijderd; elk vervolgens met 404 gecontroleerd                                   |
| Online browser en toegankelijkheid       | GESLAAGD          | 18 aanvullende browsercontroles: dienstselecties, foutpaden, foto’s, origineel logo en axe       |
| Werkelijke JouwWeb mailbezorging         | NOG NIET MOGELIJK | Mailboxwachtwoord door eigenaar uitgesteld                                                       |
| Spamdetectie voor echte bezoekers        | NOG NIET MOGELIJK | Productie Turnstile account, host en keys ontbreken                                              |
| Lokale Keystatic editor                  | GESLAAGD          | Op 15 november opnieuw geopend; bestaande dienst en inleiding correct geladen                    |
| Online Keystatic publiceren              | NOG NIET MOGELIJK | GitHub App aanmelding en veilige CMS credentials nog niet ingericht                              |
| GitHub privé en eigenaar                 | GESLAAGD          | Connector bevestigt private en admin voor hetgevelzorgteam                                       |
| GitHub volledige broncode                | NOG NIET MOGELIJK | Repository privé en eigendom bevestigd; upload wacht op Git-clientaanmelding                     |
| Bronbackup en Git geschiedenis           | GESLAAGD          | Bronzip en volledige websitebranches in Git bundle, zonder secrets of andere projecten           |
| Herstel vanuit de bronzip                | GESLAAGD          | Nieuwe map, 579 dependencies offline geïnstalleerd met lockfile; volledige build zonder secrets  |
| Menselijke gebruikerstest                | NOG NIET MOGELIJK | Nog geen echte deelnemers getest                                                                 |
| Google accountmeting                     | NOG NIET MOGELIJK | Geen Search Console, GA4 of Ads IDs en accounttoegang aangeleverd                                |

De 25 unitcontroles behandelen onder meer validatie, tokens, MIME en grootte, echte beelddecodering, private opslagcontrole, PDF review, mailuitval, duplicaten, SMTP TLS, zoekintentie en uitsluiting van gevoelige meetvelden. Fouten die tijdens de ontwikkeling gevonden zijn, zijn gecorrigeerd voordat de lokale suite slaagde.

De browserfouten voor een onderbroken verbinding en een verlopen sessie zijn bewust nagebootst om de invoer en foutmeldingen te controleren. Ze zijn geen bewijs van echte mailontvangst. De afzonderlijke opslagtests hieronder hebben de echte Preview API en private Blob dienst gebruikt. De officiële Turnstile testinstelling heeft via Cloudflare geantwoord. Er zijn geen echte klantgegevens gebruikt en geen mails verzonden.

Bewijsbestanden blijven lokaal onder `artifacts/afwerking/`: `echte-ontvangst.json`, `uitgebreid-en-duplicaat.json`, `serverbeveiliging-en-opruimen.json`, `formulieren-desktop.json`, `formulieren-mobiel.json` en `definitieve-preview-controle.json`. Ze bevatten alleen verzonnen tests, niet de veilige toegangstokens. Screenshots van homepage en mobiel kaleiformulier staan in dezelfde map. De Google Foto’s export en afzonderlijke foto manager zijn hiervan uitgesloten.

## Vijf klantensituaties

| Situatie       | Waargenomen bezoekersreis                                                                                                       | Nog afzonderlijk te bevestigen                                           |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| A, kalei       | Mobiel formulier op kalei, juiste voorselectie; echte foto verkleind en opgeslagen; ontvangst met referentie bevestigd          | Werkelijke mailbezorging en beoordeling door een echte deelnemer         |
| B, betonrot    | Zoekterm betonrot leidt naar betonherstel; korte aanvraag werkelijk ontvangen met dienst betonherstel                           | Werkelijke mailbezorging en menselijk oordeel                            |
| C, syndicus    | Uitgebreide aanvraag met Syndicus / VME, appartementsgebouw, foto en PDF werkelijk ontvangen; duplicaat geeft hetzelfde dossier | Werkelijke mailbezorging en veilige menselijke PDF inspectie             |
| D, particulier | Vier begrijpelijke ingangen en zoeken zonder voorafgaande techniekkeuze                                                         | Menselijk oordeel met echte deelnemer                                    |
| E, mobiel      | Direct aanklikbaar telefoonnummer, compacte offertebalk, formulier zonder horizontale overflow                                  | Geen echt telefoongesprek gestart; linkgedrag is technisch gecontroleerd |

## Technische SEO en migratie

De bestaande publieke website is uitsluitend met GET verzoeken gelezen. Zes inhoudsroutes, robots en sitemap zijn bereikbaar. De inventaris staat lokaal in artifacts/afwerking/live-urls.json. De vier gewijzigde oude inhoudsURL’s hebben in de nieuwe code een permanente 308 omleiding: renovatieprojecten, kalei, gevelreiniging en dakreiniging. Homepage en contact behouden hun route. Dit verandert niets aan de bestaande JouwWeb site.

Unieke metadata, één H1, canonicals, altteksten, interne links, organisatiegegevens, Service en breadcrumbs blijven gecontroleerd. Het bevestigde telefoonnummer is aan Organization data toegevoegd, zonder fictief adres of vestiging. De preview heeft noindex en robotsblokkade en geeft een lege sitemap. Voor productie moet indexering pas na expliciete lancering worden geactiveerd en de sitemap via het echte eigenaaraccount ingediend.

Oost Vlaanderen heeft prioriteit. De zes bestaande regio’s blijven behouden. Een Franstalige uitbreiding voor Brussel en Henegouwen vraagt echte vertaling en bevestigde opvolgcapaciteit. Er zijn geen zoekvolumes, rankings of nieuwe gemeentepagina’s verzonnen.

Core Web Vitals worden alleen met daadwerkelijke labmetingen gerapporteerd. Er is geen CrUX velddata of geldige INP meting voor deze afgeschermde preview. Het actuele meetbestand en de voorwaarden worden bij de eindcontrole vastgelegd.

De werkelijke Preview steekproef van 15 november geeft bij 390 pixels LCP 488 ms, CLS 0 en TTFB 107 ms; bij 1440 pixels LCP 452 ms, CLS 0 en TTFB 118 ms. Chromium met nieuwe context, deviceScaleFactor 1, zonder netwerk of CPU beperking, één meting per scherm. Dit zijn geen representatieve mobiele veldmetingen of Lighthouse scores. Dezelfde controle bevestigt de vier 308 omleidingen, robotsblokkade, lege sitemap, previewcanonical, noindex en nul Google trackingverzoeken.

## Metingen en bestaande bedrijfsapp

De nieuwe meetstructuur onderscheidt dienstbezoek, belklik, mailklik, formulierstart en werkelijk ontvangen lead. De dienst en toegestane landingsroute kunnen worden doorgegeven. Volledige URL’s, namen, telefoonnummers, mailadressen en vrije projecttekst worden niet in het meetschema opgenomen. Testontvangst krijgt een aparte eventnaam en telt niet als commerciële conversie.

GA4 laadt alleen na een geldig account ID, bewuste activering en toestemming. De standaard is geweigerd voor analytics en advertenties. Er is een afzonderlijke keuze voor statistieken en advertentiemeting en een mogelijkheid om toestemming in te trekken. Zonder accounts en toestemming laadt geen Google code. Advertenties en budgetten zijn niet geactiveerd. Werkelijke campagneherkomst en apparaatrapporten moeten na accountinrichting worden gecontroleerd; er is geen resultaat verzonnen.

De aanvraagreferentie is het overdrachtspunt voor de bestaande GevelZorg bedrijfsapp. Mogelijke statussen: ontvangen, gekwalificeerd, offerte opgesteld, offerte verzonden, gewonnen en verloren. Er is geen tweede CRM of onbekende webhook gebouwd. Een echte appkoppeling vereist endpoint, authenticatie en veldmapping van de bestaande app. Zie BEDRIJFSAPP.md.

## Lancering en terugkeer

Blijf op de bestaande JouwWeb hosting tot alle harde voorwaarden geslaagd zijn en de eigenaar de domeinmigratie afzonderlijk goedkeurt. Controleer vóór een eventuele overstap de werkelijke DNS zone, TTL en MX records in het eigenaaraccount. De openbare website toont JouwWeb; het bevestigde zakelijke mailkanaal moet behouden blijven.

Bewaar voor lancering de bestaande site-export waar JouwWeb dit ondersteunt, DNS configuratie uit het echte eigenaaraccount, bronzip, Git bundle en afzonderlijk beveiligde credentials. Een oud deploymentadres en de vorige DNS waarden vormen de terugkeerbasis; zonder een gevalideerde zone-export mag geen concrete rollbackwijziging worden geïmproviseerd.

Harde open punten: werkelijke mailbezorging, productie anti spam en privacygegevens, online CMS aanmelding, Google accountinrichting, formele leveranciersbeeldrechten en expliciete lanceringstoestemming. De eigenaar beheert de accounts. De website blijft overdraagbaar en onafhankelijk van Codex.

## Definitieve preview en backups

De [nieuwe Preview](https://gevelzorg-visuele-preview-20vw0oocb-het-gevelzorg-team.vercel.app/) is READY, omgeving Preview, deployment `dpl_AfzAd9LyGPs5ZK5bpcDT3RUgCvNs`. De functionele broncode is commit `88054b231637a018f7b56e2ac15232ab5ab18f03` op `codex/gevelzorg-definitieve-afwerking`. De afrondende commit voegt uitsluitend gecontroleerde testbestanden en documentatie toe. Er is geen nieuwe productiepublicatie gemaakt.

Op uitdrukkelijk verzoek van de eigenaar is **eerst de lokale backup bewaard**, vóór verdere GitHub aanmelding. De Git apparaataanmelding is gestopt. De GitHub connector bevestigt `hetgevelzorgteam/gevelzorg` als privé met de eigenaar als admin. De externe repository is nog leeg; er wordt geen broncodeoverdracht geclaimd zolang de Git-clientaanmelding en push niet zijn afgerond.

De definitieve lokale kopieën staan onder `artifacts/backups/`:

1. `gevelzorg-broncode-15-november-2026.zip`: uitsluitend getrackte broncode, inhoud, lokale websitebeelden, lockfile en documentatie.
2. `gevelzorg-volledige-geschiedenis-15-november-2026.bundle`: alle zeven websitebranches en HEAD. Interne Codex checkpointrefs zijn uitgesloten. `git bundle verify` bevestigt de volledige geschiedenis.
3. `backup-controle-15-november-2026.json`: exacte laatste broncommit, bestandsgroottes, SHA256 waarden en controles van de uiteindelijke bestanden.

De bronzip van de functionele commit is apart uitgepakt en opnieuw gebouwd vanuit een verse dependencyinstallatie, zonder secrets. De definitieve kopieën bevatten ook de laatste documentatie en testbestanden; de functionele code is gelijk. De backups bevatten geen persoonlijke foto-export, foto manager, geheime env bestanden, ontvangen aanvragen, node_modules of Vercel credentials. Een backup van credentials moet afzonderlijk door de eigenaar worden beheerd.

Na veilige SMTP configuratie: Preview opnieuw publiceren, één goedgekeurde testaanvraag aan info@gevelzorg.be uitvoeren, transportacceptatie én feitelijke ontvangst in de mailbox controleren, inclusief eventuele bezoekerbevestiging. Pas daarna mail als geslaagd markeren. Rond daarnaast online CMS, privacy en productie anti spam af en toets de leveranciersrechten. Google accounts en domeinmigratie volgen alleen met de daarvoor vereiste toegang en afzonderlijke toestemming. [Negentig dagen plan](PLAN-90-DAGEN.md).
