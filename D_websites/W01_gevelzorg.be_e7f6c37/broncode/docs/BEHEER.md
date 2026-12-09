# Inhoud beheren

## Lokaal beheer

1. Installeer de dependencies en kopieer `.env.example` naar `.env.local`.
2. Zet `NEXT_PUBLIC_CMS_MODE=local` in `.env.local`.
3. Start `pnpm dev` en open `http://127.0.0.1:3000/keystatic`.
4. Kies Homepage, Diensten, Bedrijf en doelgroepen, Regio’s, Kennisbank of Echte projecten.
5. Bewaar de aanpassing, controleer de website en voer `pnpm content:check` uit vóór een commit.

Lokaal beheer vereist geen account en werkt alleen in development buiten Vercel. Het is bedoeld voor een ontwikkelaar of een vertrouwde eigen computer, op loopback. In productie is `local` altijd geblokkeerd. De standaardwaarde is `disabled`.

## Beveiligd online beheer

Er is nog **geen werkende online login**. Daarvoor ontbreken een GitHub App, installatie en geheimen. Dit onderdeel is op uitdrukkelijk verzoek bij de livegang niet verder uitgebreid. De publieke beheerpagina en beheer-API blijven uitgeschakeld. De broncode is op 15 november 2026 daadwerkelijk naar de bestaande privé-repository geüpload.

1. Houd de repository privé en werk in een afzonderlijke preview-omgeving.
2. Richt volgens de [officiële Keystatic GitHub-handleiding](https://keystatic.com/docs/github-mode) een app in die alleen toegang heeft tot `hetgevelzorgteam/gevelzorg`.
3. Gebruik uitsluitend repositorytoegang die voor inhoudsbeheer nodig is. Nodig beheerders afzonderlijk uit; geef geen publieke toegang.
4. Stel `NEXT_PUBLIC_CMS_MODE=github`, `KEYSTATIC_GITHUB_CLIENT_ID`, `KEYSTATIC_GITHUB_CLIENT_SECRET`, `KEYSTATIC_SECRET` en `NEXT_PUBLIC_KEYSTATIC_GITHUB_APP_SLUG` in. De secret moet willekeurig en sterk zijn.
5. Gebruik de exacte callback-URL die Keystatic bij de inrichting toont; gebruik een stabiele beheerpreview-URL, geen verzonnen callback. Test aanmelden én afmelden.
6. Het ingestelde `branchPrefix: codex/` beperkt de aangeboden beheerbranches. Kies een inhoudsbranch, nooit een productietak. De app schrijft naar Git; een wijziging wordt pas op de website zichtbaar na een nieuwe previewbuild.
7. Test toegestane én niet-toegestane GitHub-accounts vóór ingebruikname. De browser-CSP staat GitHub API-verkeer toe. Controleer tijdens de echte login eventuele aanvullende, specifiek benodigde herkomsten in het netwerkverslag; maak de CSP niet generiek open.

De beheerpagina en API blijven uit zolang de verplichte gegevens ontbreken. GitHub-authenticatie is de toegangslaag van Keystatic; onze configuratie vervangt die niet door eigen schijnauthenticatie.

## Teksten en URL’s

Inleidingen, SEO-beschrijvingen, tekstonderdelen, FAQ’s en gerelateerde links worden vanuit JSON weergegeven. De bestandsnaam is de URL-slug. Houd bestaande slugs bij een tekstwijziging gelijk om gebroken links te voorkomen. Een nieuwe dienst komt na de vaste commerciële prioriteiten. Nieuwe artikelen en goedgekeurde projecten verschijnen automatisch in hun overzicht.

De belangrijkste homepagekoppen en inleidingen zijn bewerkbaar. Vaste navigatielabels, interfacezinnen, processtappen en het logo worden als herbruikbare componenten onderhouden. Dit is bewust een begrensd inhoudsmodel, geen vrije paginabouwer.

## Foto’s en projecten

Gebruik alleen eigen of aantoonbaar gelicentieerde beelden met publicatietoestemming. CMS-foto’s worden onder `public/images/content/` in Git bewaard en zijn bestemd voor publieke publicatie. Verklein en optimaliseer ze vooraf. Voeg een alttekst en een eerlijk bijschrift toe. Vermijd herkenbare personen, klantadressen en nummerplaten.

Een project bestaat uit titel, inleiding, beschrijving, inhoudsonderdelen, foto en optionele FAQ’s. De optie **Publiceren** staat standaard uit. Alleen projecten met `published: true` krijgen een publiek overzichtsitem en een werkende detailpagina. Ongepubliceerde project-URL’s geven 404. Bewaar ook in ongepubliceerde repositorycontent geen klantgegevens.

Aanvraagfoto’s staan volledig los van CMS-foto’s. Ze komen nooit in Git of `public/` terecht. Foto’s uit aanvragen mogen nooit automatisch worden hergebruikt als projectbeeld.

## Huisstijl

De kleuren, lay-out en responsive regels staan in `src/app/globals.css` en de aanvullende stijlsheets in dezelfde map. Header en footer gebruiken het originele, door de eigenaar aangeleverde huislogo; het favicon bevat het daarvan afgeleide huisje. Het logo is niet opnieuw getekend of ingekleurd. De oude gevelillustratie vormt niet meer het hoofdbeeld. Deze versie is op 15 november 2026 met toestemming gepubliceerd op https://www.gevelzorg.be. De oude JouwWeb omgeving blijft beschikbaar als herstelmogelijkheid.

Op 15 november 2026 is de lokale editor opnieuw in Chromium gecontroleerd: Diensten opent, de bestaande dienst kan worden geselecteerd en de opgeslagen inleiding wordt correct geladen. Deze leescontrole bewijst geen online aanmelding of publicatierechten. Online beheer blijft uit zolang de hierboven genoemde appinrichting ontbreekt.
