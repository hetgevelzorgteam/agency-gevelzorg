# Premium redesign

De bestaande Next.js en TypeScript website is doorontwikkeld op `codex/gevelzorg-premium-redesign`. Het afzonderlijke Vercel project blijft `gevelzorg-visuele-preview`. Er zijn geen wijzigingen uitgevoerd aan de bestaande website, DNS, domeinkoppelingen of hosting.

## Ontwerp en inhoud

Een nieuwe witte en blauwe visuele identiteit met lokaal gehoste Manrope en Inter lettertypes, een fotografische homepage, vier visuele dienstenrubrieken en een uitgebreid dienstenmenu. Op mobiel zijn er een inklapbare navigatie en een vaste offerteknop. De composities wisselen tussen fotografie, compacte uitleg, specialisaties, projectstappen, doelgroepen en probleemgerichte informatie. Afgeronde kaartstapels, bedrijfsstatistieken en de gevelillustratie als hoofdbeeld zijn verwijderd.

Het aanbod is uitgebreid van acht naar achttien inhoudelijke dienstenpagina’s. De vier hoofdrubrieken hebben eigen overzichtsroutes en een zoekbare dienstenlijst. Alle bevestigde werkzaamheden hebben een plaats, met gecombineerde pagina’s waar onderwerpen sterk samenhangen. Bestaande dienst-, doelgroep-, regio- en kennisbankroutes blijven beschikbaar. Er zijn geen onnodige duplicaatpagina’s of nieuwe gemeentepagina’s gemaakt.

De teksten richten zich op de gevelvraag van de klant. Prominente claims over ploegen, jaren, materieel en personen zijn verwijderd. Een bescheiden toelichting staat alleen op Over ons. De inhoudscontrole weigert liggende streepjes in zichtbare inhoud en controleert op interne bedrijfsinformatie buiten die pagina.

Steenstrips op isolatie worden uitsluitend als Vandersanden E Board beschreven, met toegelaten systeemcomponenten en de actuele plaatsingsvoorschriften als uitgangspunt. Traditionele minerale kalei en moderne kaleiachtige coatings zijn afzonderlijk uitgelegd. De bevestigde merken worden zonder certificeringsclaims genoemd. Bij reiniging, betonherstel en afbraak staat geschiktheid en technische beoordeling centraal. Er zijn geen prijzen, prestatiegaranties of referentieprojecten verzonnen.

De sfeerbeelden zijn expliciet als inspiratie gelabeld. Herkomst en licenties staan in [FOTOGRAFIE.md](FOTOGRAFIE.md). Eigen referentieprojecten worden pas toegevoegd na bevestiging van informatie, rechten en toestemming.

## Aanvragen en SEO

Beide aanvraagroutes behouden onafhankelijke servervalidatie, spambeveiliging, begrensde uploads, inhoudelijke beeldcontrole, verwijderen van metadata en private opslag. De uitgebreide route bevat projectadres, omvang, timing, foto’s en aanvullende opmerkingen. Alle nieuwe diensten kunnen worden aangevraagd. Een servervalideerde actuele CMS-keuze wordt ook geaccepteerd. Het ontvangstrecord bevat nu een versie en een stabiel overdrachtscontract voor de bedrijfsapp, beschreven in [BEDRIJFSAPP.md](BEDRIJFSAPP.md).

Voor echte verzending ontbreken nog bevestigde bedrijfsgegevens, ontvangstadres, afzender en providerconfiguratie. Zie [FORMULIEREN.md](FORMULIEREN.md) en `.env.example`. Er is geen succesmelding zonder duurzame ontvangst. In de preview staan verzending en uploads uit; de interface vertelt dat voordat gegevens worden gedeeld. Er zijn geen echte S3, Redis, Turnstile of Resend accounttests uitgevoerd zonder die instellingen.

Unieke titels, beschrijvingen, interne links, canonicals, Service en Organization structured data, sitemap en Open Graph zijn behouden of uitgebreid. Testomgevingen geven noindex via headers, metadata en robots. De previewsitemap is leeg. Er is geen actieve advertentie- of analysetracking. Er zijn geen AI diensten in de website ingebouwd.

## Controle en publicatie

Build, lint, TypeScriptcontrole, 18 formulier- en beveiligingstests en de inhoudscontrole van 34 pagina’s zijn geslaagd. De nieuwe lintconfiguratie gebruikt de [officiële TypeScript compatibiliteitsoplossing](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-6.0) om TypeScript 7 naast de compiler API voor ESLint te behouden.

De browsertests controleren metadata, hoofdtitels, horizontale overflow, navigatie met toetsenbord, beide formulieren, eerlijke foutafhandeling, dienstvoorselectie, zoeken, het dienstenmenu, FAQ, 404, robots, CMS-afscherming en alle openbare navigatielinks. Visuele controles gebruiken breedtes van 320, 390, 768, 1024, 1440 en 1920 pixels. Screenshots staan lokaal in `artifacts`. De automatische toegankelijkheidscontrole gebruikt de WCAG A en AA regels van axe. Dit vervangt geen volledige handmatige toegankelijkheidsaudit.

De 24 lokale browsercontroles zijn geslaagd, verdeeld over de volledige ronde en een gerichte mobiele vervolgronde. Een lokale geheugenfout bij een lange screenshot is opgelost door screenshots op éénmaal de schermresolutie te maken en lokaal één worker te gebruiken. De CSS schermformaten blijven gelijk. Beide toegankelijkheidscontroles zijn groen na verbetering van contrast en tekstanimatie.

De aanvullende lokale CMS-test is eveneens geslaagd: de beheerinterface leest de bestaande dienstinhoud. De onderbroken eerste poging gaf geen eindresultaat en is na het vernieuwen van de lokale runtime rechtstreeks met de reeds geïnstalleerde testtools afgerond.

De [bevestigde openbare Vercel preview](https://gevelzorg-visuele-preview-5rc2gwm67-het-gevelzorg-team.vercel.app) heeft status `READY`, deployment `dpl_7rGCKY6q43mRKXSUwaMUhAySay9N`, broncodecommit `4694566`, omgeving Preview. Veertien publieke pagina’s, hun canonicals en noindex, structured data, robots, lege sitemap, 404, Open Graph en de bewust uitgeschakelde aanvraag-API zijn gecontroleerd. Zeven online browsercontroles zijn geslaagd. De screenshotreferenties in `artifacts` bevatten nu ook de werkelijke Vercel versie.

GitHub was bij de laatste controle openbaar. Upload van broncode blijft daarom uit totdat de private status bevestigd is. De GitHub koppeling kan de zichtbaarheid niet veranderen; browserbediening kon de Chrome URL niet betrouwbaar vaststellen en werd gestopt. Het lokale ontwikkelwerk en de Vercel preview blijven beschikbaar.
