# Publicatiecontrole en bewezen livegang van GevelZorg

Actuele status: 15 november 2026, Europe/Brussels. De vernieuwde website staat daadwerkelijk publiek op **[https://www.gevelzorg.be](https://www.gevelzorg.be/)**. Production deployment `dpl_CV1FSLG4cnHM5HHEPR8aHwCzfwjX` gebruikt functionele broncode `b90cb57`. De publieke website vraagt geen Vercel aanmelding. Afzonderlijke oude en nieuwe testpreviews blijven beschermd. Agency De Lille blijft gepauzeerd.

Dit rapport onderscheidt de uitgevoerde publieke controles, de bevestigde berichtenontvangst en de resterende beperkingen. De oudere Preview tabellen onderaan zijn historisch bewijs, geen beschrijving van de huidige productiearchitectuur.

## Uitgevoerde publieke controles

| Controle                              | Status   | Aantoonbaar resultaat                                                                                                              |
| ------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Publieke homepage en HTTPS            | GESLAAGD | Nieuw ontwerp op www, HTTP 200, geldige TLS verbinding, zonder cookies, token of Vercel aanmelding                                 |
| Routes en diensten                    | GESLAAGD | 31 publieke routecontroles, waaronder alle achttien diensten                                                                       |
| Canonicals en metadata                | GESLAAGD | Controles op de publieke www origin; geen Preview canonical op de gecontroleerde pagina’s                                          |
| Sitemap en robots                     | GESLAAGD | Productiesitemap met 49 URL’s; indexeringsinstellingen gecontroleerd na publieke bereikbaarheid                                    |
| Oude inhoudsURL’s                     | GESLAAGD | Vier permanente 308 omleidingen naar de passende nieuwe routes                                                                     |
| Hoofddomein en HTTPS omleiding        | GESLAAGD | gevelzorg.be verwijst permanent met 308 naar https://www.gevelzorg.be/                                                             |
| Preview afscherming                   | GESLAAGD | De drie opnieuw gecontroleerde oude Preview links geven zonder aanmelding 302 naar Vercel                                          |
| Publieke formulierontvangst           | GESLAAGD | Twee echte bezoekersreizen via de publieke website, met foto en PDF, tonen veilige ontvangst met eigen referentie                  |
| Werkelijke productiemail              | GESLAAGD | Eigenaar bevestigt in totaal zes ontvangen e-mails bij drie productietests; details hieronder                                      |
| DNS backup en beperkte omzetting      | GESLAAGD | Elf zichtbare providerrecords bewaard; uitsluitend apex A gewijzigd en een expliciet www CNAME toegevoegd                          |
| Zakelijke mailinfrastructuur behouden | GESLAAGD | Bestaande JouwWeb mailbox, MX, SPF, DKIM, overige mailrecords en nameservers behouden; ontvangen testmails door eigenaar bevestigd |

Het bewijsbestand [publieke eindcontrole](../artifacts/livegang-publieke-eindcontrole-15-november-2026.json) bevat de onafhankelijke publieke GET controles, DNS antwoorden van Google en Cloudflare, HTTPS, metadata, sitemap, omleidingen en Preview blokkering. Die leescontrole verzendt zelf geen formulieren of e-mails. De formulierresultaten hieronder zijn afzonderlijk in de echte browser waargenomen. Er worden geen Google rankings, echte klantproeven of handmatige bijlageninspecties verzonnen.

## Echte productieaanvragen en mailboxbevestiging

| Aanvraag                    | Route en bijlagen                                                       | Referentie                         | Waargenomen resultaat                   |
| --------------------------- | ----------------------------------------------------------------------- | ---------------------------------- | --------------------------------------- |
| TEST GEVELZORG PRODUCTIE 01 | Eerdere productieproef zonder bijlagen                                  | `449dbd661fc5fd319bde664db277eb7a` | Ontvangst eerder gecontroleerd          |
| TEST GEVELZORG LIVE 01      | Korte aanvraag met één foto                                             | `7b4e4fd67c5595ce53652b959229fd39` | Op de publieke website veilig ontvangen |
| TEST GEVELZORG LIVE 02      | Uitgebreide aanvraag voor syndicus en betonherstel, één foto en één PDF | `8a3fc1cb33804c65d3cdf1fdc44a28f7` | Op de publieke website veilig ontvangen |

De eigenaar heeft vervolgens letterlijk gemeld: **“in totaal 6 emails ontvange”**. Dat aantal komt overeen met de drie productietests met ieder een eigenaarbericht en een klantontvangstbevestiging. De berichtontvangst is daarmee bevestigd. Er is geen afzonderlijke handmatige inspectie van iedere foto of PDF gemeld; die wordt niet als extra geslaagd resultaat geclaimd. De zes productieberichten worden niet bij de eerdere zeventien Preview berichten opgeteld als afzonderlijke klantprojecten.

## Actieve Production configuratie

De productieadapter gebruikt een aparte private Vercel Blob store in Parijs, uitsluitend gekoppeld aan Production. Aanvragen en bijlagen hebben 90 dagen retentie via TTL. De gedeelde grenzen zijn 50 aanvragen per dag, 500 per maand en 512 MiB gereserveerde opslag per maand. Voorwaardelijke writes, gedeelde limieten en sessielocks voorkomen onbeperkte of gelijktijdige dubbele verwerking. De reservering is een bovengrens in de applicatie, geen kostenraming of garantie dat facturatie exact gelijk is aan die bytes.

BotID Basic controleert echte publieke bezoekers. De officiële Turnstile testinstellingen blijven beperkt tot de afgescheiden Preview testmodus. De eerdere S3 en Redis voorbereiding is niet de actieve productiearchitectuur. De veilige configuratieopname staat in [livegang-config-15-november-2026.json](../artifacts/livegang-config-15-november-2026.json).

Foto’s worden gehercodeerd en zonder EXIF/GPS privé opgeslagen. De PDF blijft als opaque bestand in private quarantaine met `review: pending`. De eigenaar ontvangt de gevalideerde PDF-buffer ook als bijlage, type `application/octet-stream`, servernaam `projectdocument-1.pdf`. De mail waarschuwt dat de inhoud niet automatisch op veiligheid is gecontroleerd en voorzichtig beoordeeld moet worden. Er is geen openbare link, automatische rendering of malwarescanner. Klantontvangstbevestigingen bevatten geen bijlagen.

De bestaande JouwWeb SMTP verbinding blijft `mail.jouwweb.nl`, poort 587, met verplichte STARTTLS en certificaatcontrole. info@gevelzorg.be blijft gebruiker, afzender en zakelijke ontvanger. Het wachtwoord en de afzonderlijke Production ondertekeningssleutel blijven beveiligde instellingen. Zij staan niet in broncode, chat of bronbackup. Er is geen zakelijke mailmigratie uitgevoerd.

## DNS en herstel

Vóór wijziging is de volledige zichtbare JouwWeb providerconfiguratie met elf records opgeslagen in [dns-provider-voor-livegang.json](../artifacts/dns-provider-voor-livegang.json). De oude apex A `35.204.150.5` met TTL 3600 is gewijzigd naar `216.150.1.1` met TTL 900. Een expliciet www CNAME naar `2708ef989d4e62c4.vercel-dns-017.com` met TTL 900 is toegevoegd. De bestaande wildcard, mailrecords en Openprovider nameservers zijn behouden. JouwWeb is niet opgezegd en de oude site is niet verwijderd.

De concrete terugzetprocedure staat bovenaan [DNS-HERSTELPLAN.md](DNS-HERSTELPLAN.md) en in [dns-livegang-herstel.txt](../artifacts/dns-livegang-herstel.txt). Een daadwerkelijke terugzettest is niet uitgevoerd of geclaimd. Wereldwijde propagatie hangt van resolvercaches af; de eindcontrole vermeldt welke onafhankelijke resolvers de nieuwe waarden werkelijk teruggaven.

## Resterende beperkingen en juridische status

**Online websitebeheer is nog niet operationeel.** De bestaande lokale Keystatic editor blijft beschikbaar; het online beheer staat uit. De eigen GitHub App en gecontroleerde login-, opslag- en publicatietest zijn nog niet voltooid. De voorbereide lokale inrichthulp is geen bewijs dat die externe stappen al zijn uitgevoerd.

De publieke route `/keystatic` geeft alleen een HTTP 200 pagina met de melding Inhoudsbeheer. Dat is geen werkende online login of toegang tot inhoud. De CMS API, testontvangst en teststatus geven 404. Een losse onbevoegde tokenaanvraag wordt met 403 geweigerd.

De juridische exploitant is volgens de gecontroleerde KBO registratie **De Lille, Brecht**, ondernemingsnummer **0799.832.009**, als natuurlijk persoon. De door de eigenaar gebruikte handelsnaam is **Gevelzorg bv**. Daarmee is de rechtsvorm BV niet door KBO bevestigd. Het bedrijfsadres is op uitdrukkelijk verzoek van de eigenaar niet gepubliceerd; er is geen adres toegevoegd of verzonnen. De wettelijke adresvermelding en juridische afronding blijven open. De livegang en technische goedkeuringsinstellingen zijn **geen verklaring van juridische conformiteit**. Zie [KBO](https://kbopub.economie.fgov.be/kbopub/toonondernemingps.html?ondernemingsnummer=0799832009) en de [informatie van FOD Economie over bedrijfswebsites](https://news.economie.fgov.be/203683-deze-info-moet-u-zeker-vermelden-op-uw-bedrijfswebsite/).

Google accounts, zoekmachine-indexering in de praktijk en commerciële resultaten zijn geen aangetoonde uitkomst van deze technische livegang. Er zijn geen advertenties gestart. Mailuitval, private dossiers en quarantaine vereisen bevoegde opvolging; er is geen achtergrondmailwerker of automatische PDF veiligheidsanalyse.

## Broncode, bewijs en backup

De Git-clientaanmelding is afgerond en broncode is naar de bestaande privé GitHub repository `hetgevelzorgteam/gevelzorg` overgedragen. De gepubliceerde functionele versie is hierboven exact vermeld. De afrondende documentatie en gecontroleerde broncodezip/Git bundle worden door de hoofdtaak na deze documentatieronde vastgelegd. Een bronbackup bevat geen secrets, ontvangen klantdossiers, node_modules, persoonlijke foto-export of de afzonderlijke foto manager.

## Historisch bewijs van vóór de publieke overstap

De volgende tabellen en controles beschrijven de afgeschermde Preview fase. De toen nog beschreven JouwWeb webbestemming, lege previewsitemap en ontbrekende productievoorzieningen zijn geen actuele live-status. De tien oorspronkelijke berichten en zeven herstelmails blijven ongewijzigd als historisch bewijs bewaard.

## Historisch: beschermde Preview van vóór de livegang

[GevelZorg bijlagenherstelpreview](https://gevelzorg-visuele-preview-jt5p9zj5c-het-gevelzorg-team.vercel.app/), READY in Preview. Deployment `dpl_Dzr8AQahge5GWrzv5oWt2mRd1zqP`, functionele broncode `246ca3b3002094939f6e3a0f94cd14610583f289`, branch `codex/gevelzorg-definitieve-afwerking`. De afrondende documentatie wordt apart lokaal vastgelegd. Alle deployments van uitsluitend dit project blijven met Vercel Authentication beschermd.

## Historisch: tien werkelijk uitgevoerde Preview aanvragen

Elke aanvraag is door een echte Chromium browser in het websiteformulier ingevuld en met de verzendknop ingediend. Er is geen gesimuleerde SMTP verzending gebruikt. Het ontvangstadres is uitsluitend het goedgekeurde info@gevelzorg.be. Projectgegevens, foto’s en documenten zijn synthetisch; er is geen klant of persoonlijke foto-export gebruikt. De vooraf gekozen dienst, private opslag, SMTP acceptatie en ontvangstmelding zijn gecontroleerd.

| Nummer            | Dienst                  | Route                                         | Privé opgeslagen foto’s | Privé opgeslagen PDF’s | SMTP en mailbox |
| ----------------- | ----------------------- | --------------------------------------------- | ----------------------: | ---------------------: | --------------- |
| TEST GEVELZORG 01 | Kalei                   | Kort op dienstpagina                          |                       0 |                      0 | GESLAAGD        |
| TEST GEVELZORG 02 | Betonherstel            | Kort op dienstpagina, mobiel                  |                       1 |                      0 | GESLAAGD        |
| TEST GEVELZORG 03 | Gevelreiniging          | Kort op dienstpagina                          |                       2 |                      0 | GESLAAGD        |
| TEST GEVELZORG 04 | Elastisch voegwerk      | Kort op dienstpagina, mobiel                  |                       0 |                      0 | GESLAAGD        |
| TEST GEVELZORG 05 | Uitslijpen en hervoegen | Kort op dienstpagina, mobiel; grote foto      |                       1 |                      0 | GESLAAGD        |
| TEST GEVELZORG 06 | Gevelcoatings           | Kort op dienstpagina                          |                       1 |                      0 | GESLAAGD        |
| TEST GEVELZORG 07 | Impregneren             | Kort op dienstpagina, mobiel                  |                       0 |                      0 | GESLAAGD        |
| TEST GEVELZORG 08 | Dak, oprit en terras    | Algemene korte route, mobiel                  |                       1 |                      0 | GESLAAGD        |
| TEST GEVELZORG 09 | E Board                 | Uitgebreid, syndicus en appartementsgebouw    |                       2 |                      1 | GESLAAGD        |
| TEST GEVELZORG 10 | Industriële reiniging   | Uitgebreid, bedrijf en bedrijfsgebouw, mobiel |                       4 |                      1 | GESLAAGD        |

Alle tien API antwoorden zijn HTTP 200, met `stored: true` en `emailAccepted: true` in de afzonderlijke dossiercontrole. De eigenaar heeft **tien werkelijk aangekomen berichten** bevestigd. Bewijs: `artifacts/publicatie-15-november-2026/tien-echte-aanvragen.json` en genummerde browserscreenshots in dezelfde map.

De eerste tien meldingen bevatten alleen de aantallen van de opgeslagen bestanden. De eigenaar meldde terecht dat de bestanden niet als mailbijlagen waren aangekomen. Die eerste ronde is daarom geen geslaagde test van mailbijlagen.

## Historisch: herstel van foto en PDF mailbijlagen

De testmailer is aangepast om echte bestandsbytes mee te geven. Foto’s worden eerst op het apparaat verkleind en op de server opnieuw als WebP zonder EXIF/GPS gecodeerd. De bevestigde synthetische PDF’s gaan met een servergegenereerde naam mee. Er worden geen openbare bestandslinks, persoonlijke bestandsnamen, lokale paden of externe URL’s aan het mailtransport doorgegeven. Verplichte TLS, certificaatcontrole en uitgeschakelde bestands- en URL toegang blijven behouden.

De zeven scenarios met bestanden zijn opnieuw via de website uitgevoerd, met **Bijlagenherstel** in het onderwerp. Er zijn geen extra lege meldingen voor 01, 04 of 07 verstuurd.

| Herstelmail       | Echte fotobijlagen | Echte PDF bijlagen | SMTP acceptatie | Mailbox met alle bijlagen |
| ----------------- | -----------------: | -----------------: | --------------- | ------------------------- |
| TEST GEVELZORG 02 |                  1 |                  0 | GESLAAGD        | GESLAAGD                  |
| TEST GEVELZORG 03 |                  2 |                  0 | GESLAAGD        | GESLAAGD                  |
| TEST GEVELZORG 05 |                  1 |                  0 | GESLAAGD        | GESLAAGD                  |
| TEST GEVELZORG 06 |                  1 |                  0 | GESLAAGD        | GESLAAGD                  |
| TEST GEVELZORG 08 |                  1 |                  0 | GESLAAGD        | GESLAAGD                  |
| TEST GEVELZORG 09 |                  2 |                  1 | GESLAAGD        | GESLAAGD                  |
| TEST GEVELZORG 10 |                  4 |                  1 | GESLAAGD        | GESLAAGD                  |

De eigenaar heeft **zeven ontvangen herstelmails met alle vermelde bijlagen** bevestigd: samen twaalf foto’s en twee PDF’s. Het private mailstatusrecord vermeldt daarnaast per dossier het werkelijke aan het transport doorgegeven `attachmentCount`. Bewijs: `artifacts/publicatie-15-november-2026/zeven-bijlagenherstel.json`. Er zijn dus tien oorspronkelijke testberichten en zeven herstelberichten, geen zeventien verschillende klantprojecten.

Dit bijlagenbewijs betreft de expliciet toegestane synthetische Preview test. Productie PDF’s blijven in de bestaande quarantaineprocedure; een openbare klantupload mag niet zonder de vereiste beoordeling automatisch als veilige PDF worden behandeld. Een mailboxkopie valt onder het toekomstige mailbewaarbeleid en verdwijnt niet door de zeven dagen TTL van de testopslag.

## Historisch: technische controles vóór de overstap

| Controle                                              | Resultaat | Bewijs                                                                                                                                                |
| ----------------------------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vercel Preview build en TypeScript                    | GESLAAGD  | READY deployment hierboven, inclusief strikte typecontrole                                                                                            |
| Lint en unitcontroles                                 | GESLAAGD  | ESLint en 32 tests, waaronder echte byteoverdracht naar het nagebootste SMTP transport                                                                |
| Desktop en mobiel                                     | GESLAAGD  | Vier aanvullende browsercontroles voor origineel logo en axe toegankelijkheid; echte aanvragen op 390 en 1440 pixels                                  |
| Routes en technische SEO                              | GESLAAGD  | 39 leescontroles op de definitieve preview, waaronder alle achttien diensten, canonicals, één H1, robots, lege previewsitemap en vier 308 omleidingen |
| Oude en nieuwe Preview afgeschermd                    | GESLAAGD  | Onaangemeld HTTP 302 naar Vercel, geautoriseerd bereikbaar; bescherming niet uitgezet                                                                 |
| Online CMS veilig gesloten                            | GESLAAGD  | Beheerpagina toont dat online beheer ontbreekt; CMS API geeft 404                                                                                     |
| Bestaande publieke website en HTTPS                   | GESLAAGD  | www HTTP 200, geldig TLS certificaat, bestaande HTTP en apex omleidingen                                                                              |
| Publieke DNS momentopname en schriftelijk herstelplan | GESLAAGD  | Zeventien DNS queries met ruwe antwoorden en TTL; [herstelplan](DNS-HERSTELPLAN.md)                                                                   |

De technische SEO leescontrole staat in `artifacts/publicatie-15-november-2026/preview-seo-beveiliging.json`. De automatische checks vervangen geen echte zoekmachine-indexering of onderzoek met menselijke proefpersonen. Er zijn geen nieuwe Google rankings of conversieresultaten geclaimd.
