# Een afzonderlijke Vercel-preview

Bij de eerste oplevering was er geen bestaande Vercel-koppeling. Op 13 november 2026 is na aanmelding een afzonderlijk testproject aangemaakt in de werkruimte **Het gevelzorg team**.

## Actuele beschermde preview, 15 november 2026

De [definitieve functietest](https://gevelzorg-visuele-preview-20vw0oocb-het-gevelzorg-team.vercel.app/) is READY in Preview. Deployment `dpl_AfzAd9LyGPs5ZK5bpcDT3RUgCvNs`, functionele broncode `88054b231637a018f7b56e2ac15232ab5ab18f03` op `codex/gevelzorg-definitieve-afwerking`. Latere lokale wijzigingen betreffen uitsluitend testdocumentatie en het eindrapport.

Na expliciete toestemming van de eigenaar beschermt Vercel Authentication **alle** deployments van uitsluitend dit project, inclusief de oude links hieronder. Zonder aanmelding volgt HTTP 302 naar Vercel. info@gevelzorg.be behoudt de bevestigde rol OWNER. Voor geautoriseerde automatische Preview controles wordt een kortlevend token voor hetzelfde project gebruikt; de beveiliging wordt daarvoor niet uitgezet.

De afgeschermde test heeft echte private aanvraagopslag en uploads. Ze gebruikt afzonderlijke Preview instellingen, officiële Turnstile testinstellingen en uitsluitend verzonnen gegevens voor info@gevelzorg.be. Korte en uitgebreide ontvangst, fotoverkleining, PDF review, duplicaatgedrag en opruimen zijn werkelijk gecontroleerd. Mailbezorging blijft **NOG NIET MOGELIJK**, omdat de eigenaar het mailboxwachtwoord later instelt. Productie en online CMS blijven gesloten. Zie [actuele resultaten en instelvoorwaarden](DEFINITIEVE-AFWERKING.md).

De onderstaande oude beschrijvingen en algemene instelstappen zijn historische informatie. Gebruik de huidige testconfiguratie uit het actuele rapport. Maak de preview niet openbaar, zet aanvragen niet met oude uitgeschakelde flags terug en wijzig geen domeinen, DNS of www.gevelzorg.be.

## Vorige preview, 14 november 2026

De [ontwerpverfijning met het originele huisjeslogo](https://gevelzorg-visuele-preview-dfrrvaajq-het-gevelzorg-team.vercel.app) is READY in hetzelfde testproject, omgeving Preview. Deployment `dpl_FDsisdVgGypPxXvujkP6w7vYgwZH`, broncodecommit `2a468d7` op `codex/gevelzorg-huisstijl-verfijning`. De lokale productiebuild doorstaat alle 28 browserchecks. Zes aanvullende controles op de online versie zijn geslaagd, inclusief de negen gevraagde schermen op desktop en smartphone, automatische toegankelijkheid en zes schermbreedtes. Veertien publieke pagina's, canonicals, noindex, robots, sitemap, structured data, 404, Open Graph en de uitgeschakelde API zijn opnieuw bevestigd. Het online logo en de in de favicon ingebedde afbeelding hebben exact dezelfde SHA256 als het aangeleverde origineel. Zie [Merk en ontwerp](MERK-EN-ONTWERP.md).

## Vorige preview, beeldaudit van 14 november 2026

De [visuele herwerking en beeldaudit](https://gevelzorg-visuele-preview-klkywud6m-het-gevelzorg-team.vercel.app) is READY in dezelfde Preview omgeving. Deployment `dpl_2kVbuDZMotWfX4XuSDr8TPey6Vft`, broncodecommit `6eec1c7` op `codex/gevelzorg-beeldaudit`. Alle 26 browsercontroles zijn ook op deze publieke versie geslaagd. Zie het [opleververslag](VISUELE-HERWERKING.md) voor beelden, screenshots, tests en open punten. Indexering, formulierverzending, uploads en online CMS blijven uitgeschakeld.

## Vorige preview, 13 november 2026

- Project: `gevelzorg-visuele-preview` (`prj_gWBxXIeAi3uYmasUZbMUcDyDSC1t`).
- Openbare testlink: [GevelZorg Premium Redesign](https://gevelzorg-visuele-preview-5rc2gwm67-het-gevelzorg-team.vercel.app).
- Deployment: `dpl_7rGCKY6q43mRKXSUwaMUhAySay9N`, status `READY`, omgeving `preview`.
- Node.js 24, indexering uit, formulierverzending uit en online CMS-beheer uit. Geen Vercel-login nodig om de preview te bezoeken.
- Broncodecommit: `4694566` op `codex/gevelzorg-premium-redesign`; upload rechtstreeks vanuit de checkout. De GitHub-repository is niet gepusht of aan Vercel gekoppeld.
- Geen eigen domein, DNS-wijziging of koppeling met de bestaande live website.

Vercel vereiste voor dit volledig nieuwe project eerst een deployment met het label `Production`. De gebruiker heeft die expliciet goedgekeurd, uitsluitend voor dit afzonderlijke testproject. Daarbij is `--skip-domain` gebruikt, met noindex en aanvragen uit. Daarna is de hierboven genoemde echte Preview gemaakt. Deze uitzondering geeft geen toestemming om de bestaande website of productiehosting te wijzigen.

De deployment-URL is gekoppeld aan deze vastgelegde versie en is onafhankelijk van de lokale computer. Een latere upload krijgt een eigen URL; bewaar deze link voor de beoordeling van deze versie.

Controle na publicatie: veertien publieke pagina’s gaven HTTP 200 met noindex en de juiste canonical. Robots, lege sitemap, structured data, 404, Open Graph en de uitgeschakelde aanvraag-API zijn bevestigd. Zeven gerichte browsercontroles op de online versie slaagden, inclusief navigatie, beide aanvraagroutes, dienstkeuze, FAQ, zoeken, het dienstenmenu en screenshots. Lokaal zijn daarnaast 24 browsercontroles, 18 formulier- en beveiligingstests en de CMS-controle geslaagd.

De [vorige testversie](https://gevelzorg-visuele-preview-ekkvasl6n-het-gevelzorg-team.vercel.app) blijft beschikbaar ter vergelijking. De nieuwe link hierboven bevat het premium redesign.

## Veilige instelstappen

1. Controleer dat `hetgevelzorgteam/gevelzorg` privé is vóór een Git-upload. Gebruik de ontwikkelbranch. Push geen websitecode naar `main`.
2. Meld u bij Vercel aan met het bedoelde bedrijfsaccount. Gebruik een **nieuw, afzonderlijk project** voor deze preview. Selecteer geen bestaande productieomgeving.
3. Controleer vanuit de projectmap met `pnpm dlx vercel@65.15.0 project inspect --non-interactive --scope het-gevelzorg-team` dat de context exact `gevelzorg-visuele-preview` is. Maak geen nieuwe koppeling als deze context al klopt.
4. Houd voor **Preview** `SITE_INDEXING=false` en `NEXT_PUBLIC_CMS_MODE=disabled`. Zonder ontvangstconfiguratie blijft `ENQUIRIES_ENABLED=false`. De huidige, uitdrukkelijk geautoriseerde functietest gebruikt juist de afzonderlijke afgeschermde testmodus met private opslag; volg daarvoor het actuele rapport en `FORMULIEREN.md`. Laat `NEXT_PUBLIC_SITE_URL` in de preview leeg: de configuratie gebruikt automatisch de eigen `VERCEL_URL` als origin. Laat niet-ingerichte secrets leeg.
5. `vercel.json` heeft `git.deploymentEnabled=false`: automatische Git-deployments zijn uitgeschakeld. Behoud dat tijdens de review. Het instellen van een Git-integratie mag geen initiële productiebuild starten. Gebruik daarom eerst de CLI-previewroute.
6. Voer `pnpm dlx vercel@65.15.0 deploy --environment preview --scope het-gevelzorg-team` uit. Gebruik voor vervolguploads geen `--prod`. De eenmalige eerste publicatie is hierboven vastgelegd. Koppel geen eigen domein. Behoud de geautoriseerde Vercel Authentication op alle deployments van dit project.
7. Noteer uitsluitend de werkelijk teruggegeven deployment-URL. Controleer de bouwstatus en open deze URL. Controleer dat de canonical naar de eigen preview-origin verwijst.
8. Controleer homepage, mobiele navigatie, een dienst, beide formulieren, 404, `/robots.txt`, lege previewsitemap en `X-Robots-Tag`. De preview moet `noindex, nofollow, noarchive` blijven teruggeven.

De code geeft ook bij `SITE_INDEXING=true` alleen indexeerbare metadata als `VERCEL_ENV=production`. Een preview kan daardoor niet per ongeluk concurreren met de huidige website. Noindex is geen toegangsbeveiliging; gebruik Vercel Deployment Protection voor een afgeschermde review.

## GitHub-review bij een lege repository

De oorspronkelijke repository bevatte geen commits of branches. Een draft-PR vereist een bestaande basisgeschiedenis. Het lokale voorstel bestaat daarom uit een lege eerste commit en vervolgens de implementatie op `codex/gevelzorg-website`. `codex/gevelzorg-base` kan naar de lege eerste commit wijzen en als reviewbasis dienen. Een eerste push van die lege basis mag geen websitecode of deployment bevatten.

Open de draft-PR naar deze basisbranch. Dit is een review van de nieuwe site, geen productie-PR. Maak of gebruik later een productiebranch pas na expliciete afstemming over hosting en deployment. Er is geen automatische merge geconfigureerd.

## Vóór een latere productiepublicatie

- Bevestig het woordmerk, bedrijfs- en contactgegevens en alle commerciële feiten opnieuw.
- Lever echte, goedgekeurde projectbeelden aan. Controleer altteksten, rechten en toestemming.
- Rond privacy, cookies, bewaartermijnen, verwerkers en eventuele doorgiften af; vervang de conceptteksten. De huidige conceptpagina’s blijven eerlijk zichtbaar als concept.
- Richt eventuele aanvraagontvangst in volgens `FORMULIEREN.md` en voer echte integratietests uit.
- Richt CMS-login en beheerdersrechten in en test onbevoegde toegang.
- Controleer de redirectmapping met de actuele sitemap en zoekdata. Activeer geen redirects op de bestaande site tijdens previewwerk.
- Bepaal apart een productie-origin, hostingplan, rollback en migratiemoment. Bevestig `NEXT_PUBLIC_SITE_URL` en alleen dan eventueel `SITE_INDEXING=true`.
- Controleer canonical, Open Graph, gestructureerde gegevens, sitemap, robots, headers en mobiele weergave op de gekozen origin.
- De CSP beperkt bronnen maar gebruikt voor Next.js inline-hydratatie `unsafe-inline`. Voor een striktere nonce-CSP is dynamische rendering met per-request nonces nodig; dat is geen reeds geïmplementeerde garantie. Evalueer die afweging bij productiebeveiliging.
- HTTPS/HSTS, hostingtoegang en eventueel rate limiting aan de edge moeten op de uiteindelijke host gecontroleerd worden. De code claimt geen gerealiseerde hostinginstellingen.

Officiële referenties: [Vercel deploy CLI](https://vercel.com/docs/cli/deploy), [Next.js installatie](https://nextjs.org/docs/app/getting-started/installation), [Next.js CSP](https://nextjs.org/docs/app/guides/content-security-policy), [Keystatic-integratie](https://keystatic.com/docs/installation-next-js).
