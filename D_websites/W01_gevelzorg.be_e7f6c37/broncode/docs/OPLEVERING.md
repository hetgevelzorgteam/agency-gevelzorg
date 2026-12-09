De actuele redesignoplevering staat in [PREMIUM-REDESIGN.md](PREMIUM-REDESIGN.md). Onderstaand verslag documenteert de eerste versie vóór het premium redesign.

# Oplevering en open punten

## Uitgevoerde inspectie

Op 13 november 2026 bevestigde de GitHub-koppeling eigenaar `hetgevelzorgteam`, repository `gevelzorg`, repository-id `1456878710`, volledige schrijfrechten en zichtbaarheid `public`. De repository en lokale checkout waren leeg: geen commits, gebruikerswijzigingen, bestaande branches, AGENTS.md, deployment-workflows of Vercel-configuratie. De gebruiker koos voor eerst privé maken; er is geen toestemming gegeven om code openbaar te uploaden.

Next.js genereerde later een AGENTS.md met de instructie de meegeleverde actuele frameworkdocumentatie te raadplegen. Die instructies zijn gelezen. De publieke huidige website is uitsluitend read-only bekeken om routes te inventariseren. Er zijn geen klantgegevens, oude aanvragen of foto’s uit bestaande systemen gebruikt.

## Geleverde implementatie

De site heeft 23 afzonderlijk bewerkbare inhoudspagina’s (acht diensten, zes bedrijf-/doelgroeppagina’s, zes regio’s, drie artikelen), plus homepage en de overzichten, contact, twee aanvraagroutes en juridische conceptpagina’s. Projectdetails zijn voorbereid maar er zijn geen fictieve projecten ingevoerd. De prioriteiten, bijna zes jaar ervaring, vier eigen ploegen en nuance over voorschotten zijn behouden.

Het woordmerk is voorlopig en vraagt goedkeuring. De gevelillustratie is expliciet geen projectfoto. Diensten beschrijven grenzen en beoordeling vooraf. De juridische concepten geven ontbrekende gegevens aan en echte aanvraagontvangst staat standaard uit.

## Lokale controles

- Productiebuild met Next.js geslaagd; TypeScript zonder fouten.
- 23 inhoudspagina’s gecontroleerd met de echte Keystatic-reader: geldige schema’s, unieke metadata en bestaande gerelateerde routes.
- 17 gerichte tests voor servervalidatie, misbruikgrenzen, private beeldverwerking, uitval en dubbele ontvangst geslaagd.
- 16 browsercontroles op desktop en mobiel: pagina’s, navigatie, formulieren, FAQ’s, 404, previewsignalering, beheerafscherming en screenshots. De vier geteste kernpagina’s hebben geen automatische WCAG A/AA-overtredingen in axe. Dit is geen volledige toegankelijkheidscertificering.
- Eén aanvullende lokale CMS-browsertest opent de dienstinhoud daadwerkelijk in de editor.
- De Vercel-preview is later daadwerkelijk gepubliceerd en op de openbare host gecontroleerd. Er zijn geen echte integratietests voor mail, opslag, Redis of Turnstile: daarvoor ontbreken de bevestigde instellingen.

## Overdracht

De bron bevat exacte dependencies en lockfile, contentmodellen, beheerintegratie, servervalidatie, private opslagadapter, e-mailadapter, beveiligingsheaders, previewconfiguratie, gerichte tests en documentatie. Geen echte infrastructuur is als werkend voorgesteld.

Zie het uiteindelijke chatbericht en de lokale Git-geschiedenis voor de daadwerkelijk vastgelegde commit en eventuele bevestigde upload/PR. De tekst in deze handleiding is geen bewijs dat een push of deployment plaatsvond.

## Nog te configureren

Repository op privé; online CMS-login; bevestigde bedrijfsgegevens en contactkanalen; privacy/cookiecontrole; opslag, rate limiting, spamcontrole en e-mailprovider; dagelijkse opvolgprocedure; echte projectbeelden. De afzonderlijke Vercel-preview is inmiddels beschikbaar, zie `PREVIEW-EN-PUBLICATIE.md`. De website verwerkt nog geen echte klantaanvragen.

De bestaande live website, productiehosting, DNS en domeininstellingen zijn niet gewijzigd. Er is geen productie-merge uitgevoerd. Uitsluitend in het nieuwe Vercel-testproject is een eenmalige, expliciet goedgekeurde eerste deployment met het label Production gedaan, gevolgd door een echte Preview; beide zonder eigen domein en met noindex.
