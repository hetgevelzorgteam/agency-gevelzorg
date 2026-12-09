# DNS omzetting en herstel van GevelZorg

Actuele status: 15 november 2026. De webverwijzing is daadwerkelijk naar Vercel omgezet. [www.gevelzorg.be](https://www.gevelzorg.be/) is publiek bereikbaar zonder Vercel aanmelding; het hoofddomein verwijst met een permanente 308 naar www. De afzonderlijke testpreviews blijven beschermd.

## Vastgelegde providerbackup en uitgevoerde wijzigingen

Vóór de wijziging is de volledige zichtbare DNS configuratie in het geautoriseerde JouwWeb domeinbeheer bewaard: **elf records** in [dns-provider-voor-livegang.json](../artifacts/dns-provider-voor-livegang.json). De concrete herstelbasis staat tevens in [dns-livegang-herstel.txt](../artifacts/dns-livegang-herstel.txt). Deze providerbackup bevat de daadwerkelijk zichtbare records en ingestelde TTL; zij gaat voor de oudere, alleen publiek opgevraagde momentopname onderaan dit document.

| Naam             | Uitgevoerde wijziging                                                 | TTL                        |
| ---------------- | --------------------------------------------------------------------- | -------------------------- |
| gevelzorg.be     | Apex A gewijzigd van `35.204.150.5` naar `216.150.1.1`                | Van 3600 naar 900 seconden |
| www.gevelzorg.be | Expliciet CNAME toegevoegd naar `2708ef989d4e62c4.vercel-dns-017.com` | 900 seconden               |

De bestaande wildcard naar JouwWeb is behouden. MX, SPF, drie DKIM instellingen, autodiscover, autoconfig, mail en SRV zijn niet gewijzigd. De Openprovider nameservers zijn behouden. Er is geen nameserververhuizing of zakelijke mailmigratie uitgevoerd. Het JouwWeb abonnement en de bestaande site blijven beschikbaar.

De [publieke eindcontrole](../artifacts/livegang-publieke-eindcontrole-15-november-2026.json) bevestigt de nieuwe webrecords bij Google en Cloudflare, de publieke Vercel website, HTTPS en de omleiding van apex naar www. Zij bevestigt ook dat de opnieuw gecontroleerde oude Preview links zonder aanmelding naar Vercel blijven verwijzen. Een geaccepteerde providerwijziging is op zichzelf geen bewijs van wereldwijde propagatie; de vastgelegde resolverantwoorden zijn de waargenomen controle.

## Herstel van de webbestemming

Bij een kritisch bereikbaarheids-, HTTPS- of formulierprobleem stopt de verdere wijziging. Gebruik hetzelfde bevoegde JouwWeb domeinbeheer en de bewaarde providerconfiguratie. Herstel uitsluitend de webbestemming:

1. Zet apex A terug naar `35.204.150.5` met TTL 3600.
2. Zet het bij deze overstap toegevoegde expliciete www CNAME naar `website-rendering.jouwweb.nl` met TTL 3600, volgens het bewaarde herstelbestand. De oorspronkelijke wildcard blijft ongewijzigd. Hiermee gaat het www verkeer terug naar JouwWeb zonder aanpassingen aan mail of nameservers.
3. Gebruik niet de knop om alle providerstandaardwaarden te herstellen. Vergelijk MX, SPF, DKIM en de overige bestaande records exact met de providerbackup; verander ze niet als er geen afwijking is.
4. Houd JouwWeb en Vercel beschikbaar terwijl resolvercaches verlopen. Verwijder de Vercel domeinkoppeling niet voortijdig: bezoekers met een gecachte nieuwe bestemming moeten HTTPS blijven krijgen.
5. Controleer de providerwaarden, onafhankelijke publieke resolvers, HTTPS en de oude JouwWeb homepage. Noteer de werkelijk waargenomen terugkeer. Er is geen onmiddellijke wereldwijde propagatie gegarandeerd.

De terugzetprocedure is voorbereid; een daadwerkelijke terugzettest is **niet uitgevoerd of geclaimd**. De actuele publieke website en de na omzetting uitgevoerde formuliercontroles staan in [de publicatiecontrole](PUBLICATIECONTROLE-15-NOVEMBER-2026.md).

## Historisch document van vóór de webomzetting

Het onderstaande gedeelte is de bewaarde publieke DNS en HTTPS momentopname van vóór toegang tot het providerbeheer en vóór de livegang. Uitspraken zoals “niet gewijzigd”, “geen volledige zonebackup” en “niet uitgevoerd” beschrijven uitsluitend dat eerdere tijdstip. De actuele providerbackup, wijzigingen en herstelstappen hierboven zijn nu leidend.

## Historische DNS opname vóór de omzetting

Controle uitgevoerd op 15 november 2026 om 18:51 uur, Europe/Brussels. Dit document bevat een werkelijk uitgevoerde publieke DNS en HTTPS controle en een uitvoerbaar herstelproces. Er zijn geen DNS records, nameservers, domeinkoppelingen, mailboxinstellingen of bestaande websitebestanden gewijzigd. Er zijn via deze controle geen formulieren verzonden.

## Vastgelegd bewijs

Het ruwe [DNS en HTTPS snapshot](../artifacts/publicatie-15-november-2026/dns-https-snapshot.json) bevat de afzonderlijke antwoorden, tijdstippen, DNS status, gevonden records, TTL waarden, DNSSEC velden, HTTP omleidingsketens en publieke certificaatgegevens. Het [leesscript](../artifacts/publicatie-15-november-2026/dns-https-snapshot.mjs) gebruikt Google Public DNS via HTTPS en normale HTTP GET verzoeken naar uitsluitend de twee genoemde websitehosts. Tokens, mailboxwachtwoorden en andere geheime instellingen zijn hiervoor niet gebruikt of gelezen.

De uitgelezen recordtypes zijn NS, SOA, A, AAAA, CNAME, MX, TXT en CAA voor `gevelzorg.be` en `www.gevelzorg.be`, plus TXT voor `_dmarc.gevelzorg.be`. Alle zeventien DNS verzoeken kregen HTTP 200 en DNS status 0. Een antwoord met alleen een CNAME is geen record van het opgevraagde type.

| Naam                         | Type                  | Werkelijk antwoord                                                                                                  | Geobserveerde TTL in seconden |
| ---------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| gevelzorg.be                 | NS                    | ns1.openprovider.nl, ns2.openprovider.be, ns3.openprovider.eu                                                       | 3600                          |
| gevelzorg.be                 | SOA                   | ns1.openprovider.nl, dns.openprovider.eu, serial 2025101103, refresh 10800, retry 3600, expire 604800, minimum 3600 | 21600                         |
| gevelzorg.be                 | A                     | 35.204.150.5                                                                                                        | 3600                          |
| www.gevelzorg.be             | CNAME                 | website-rendering.jouwweb.nl                                                                                        | 3600                          |
| website-rendering.jouwweb.nl | A, gevolgd via www    | 35.204.150.5                                                                                                        | 15729                         |
| gevelzorg.be                 | MX                    | Prioriteit 0, mail.jouwweb.nl                                                                                       | 3600                          |
| gevelzorg.be                 | TXT                   | v=spf1 include:_spf.jouwweb.nl ~all                                                                                 | 3600                          |
| _dmarc.gevelzorg.be          | Antwoord op TXT vraag | CNAME naar website-rendering.jouwweb.nl, geen DMARC TXT in het antwoord                                             | 3600                          |

Voor het hoofddomein kwamen geen AAAA, CNAME of CAA records in het antwoord terug. Voor www volgen andere opgevraagde types de CNAME. Dit bewijst niet dat de volledige zone geen aanvullende records heeft. Het CNAME antwoord voor `_dmarc` kan door een wildcard ontstaan; alleen toegang tot de daadwerkelijke zone kan de inrichting daarvan bevestigen. Er zijn geen DKIM selectors geraden of records verwijderd.

De TTL waarden komen van een recursieve resolver. Ze kunnen de resterende cacheduur aangeven en zijn niet automatisch de ingestelde TTL in het beheeraccount. Het SOA record is daarom ook ongewijzigd met de volledige ruwe respons bewaard. Deze opname is **geen volledige zonebackup**: onbekende subdomeinen, DKIM selectors, wildcards, providerinstellingen en recordidentificaties zijn hiermee niet geïnventariseerd.

## Huidige website en HTTPS

| Verzoek                   | Waargenomen keten                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------- |
| http://gevelzorg.be/      | 301 naar https://gevelzorg.be/, daarna 301 naar https://www.gevelzorg.be/, daarna 200 |
| http://www.gevelzorg.be/  | 301 naar https://www.gevelzorg.be/, daarna 200                                        |
| https://gevelzorg.be/     | 301 naar https://www.gevelzorg.be/, daarna 200                                        |
| https://www.gevelzorg.be/ | 200, HTML, server nginx                                                               |

Alle gecontroleerde verbindingen bereikten `35.204.150.5`. Het certificaat is door de TLS client gevalideerd met TLS 1.3, uitgegeven door Let's Encrypt YR1, met beide namen `gevelzorg.be` en `www.gevelzorg.be` in de SAN lijst. Geldigheid: 16 oktober 2026 om 06:41:10 UTC tot 14 januari 2027 om 06:41:09 UTC. De SHA256 vingerafdruk staat in het snapshot. Dit is een momentopname, geen uitspraak over de automatische verlenging of de inrichting van een toekomstige Vercel certificaatuitgifte.

## Wat nog ontbreekt vóór een DNS wijziging

De publieke opname toont externe nameservers van Openprovider en een websiteverwijzing naar JouwWeb. Ze geeft geen beheertoegang. De namens de hoofdtaak uitgevoerde Vercel domeincontrole heeft het domein niet in het verbonden team gevonden. Daarmee is geen volledige zone export, provideraccount, wijzigingsrecht of hersteltoegang aangetoond.

Voor een werkelijke overstap moeten deze voorwaarden eerst controleerbaar voldaan zijn:

1. Open het bevoegde DNS beheeraccount en exporteer de **hele** zone, inclusief recordnamen, typen, waarden, prioriteiten, ingestelde TTL, wildcards, DKIM, SPF, DMARC en eventuele DNSSEC instellingen. Bewaar de export beveiligd en leg vast wie records kan terugzetten. De nameservernaam bewijst niet via welke reseller de eigenaar moet aanmelden.
2. Vergelijk de export met het publieke snapshot. Noteer de werkelijke recordidentificaties en oude TTL van uitsluitend de webrecords die zullen veranderen. Lees direct vóór de wijziging opnieuw; gebruik geen verouderd snapshot als definitieve bron.
3. Behoud JouwWeb hosting, domeinregistratie en zakelijke mailbox tijdens de overgang. Bewaar waar beschikbaar een export van de bestaande site en controleer dat die site via de bestaande provider hersteld kan worden. Zeg geen abonnement of mailbox op.
4. Laat alle kritieke productiecontroles slagen: echte productieontvangst, duurzame private opslag, spamcontrole, mail en opvolging, beheer, definitieve privacyinformatie, indexeringsconfiguratie en mobiele werking. Een werkende testmail in de Preview bevestigt de afzonderlijke productieopslag niet.
5. Bereid de definitieve Vercel productiepublicatie en domeinverificatie voor. Vraag de **actuele, projectspecifieke** DNS doelen en eventuele eigendomsverificatie op. Er is hier geen universeel Vercel IP of CNAME ingevuld. Verplaats of forceer geen domein dat onverwacht bij een ander project hoort.
6. Controleer dat de publieke productiehost zonder Vercel aanmelding bereikbaar zal zijn, terwijl testpreviews beschermd blijven. Verifieer beide situaties afzonderlijk met een onaangemeld verzoek. Wijzig niet op goed geluk de bescherming van alle deployments.

Zonder providerexport en hersteltoegang is het herstelproces hieronder voorbereid, maar nog niet uitvoerbaar bewezen. Er mag dan geen DNS wijziging plaatsvinden.

## Beperkte overstap zodra alle voorwaarden slagen

Gebruik uitsluitend de webrecords die de gecontroleerde Vercel domeinconfiguratie werkelijk vereist. Nameservers, MX, bestaande mailgerelateerde TXT en CNAME records en mailboxconfiguratie blijven behouden. Verlaag alleen indien nodig de TTL van de betreffende webrecords in het bestaande beheeraccount en wacht de vooraf ingestelde oude TTL af voordat de webbestemming wordt omgezet. Dit document voert ook die verlaging niet uit.

Leg per wijziging vast: tijdstip, providerrecordidentificatie, naam, type, volledige oude waarde, oude ingestelde TTL, nieuwe waarde en de verantwoordelijke uitvoerder. Pas records één voor één toe en controleer daarna het providerantwoord, publieke resolvers, eigendomsverificatie, HTTPS, bereikbaarheid, omleidingen, canonical host, robots, sitemap en formuliergedrag. Een geaccepteerde DNS wijziging is nog geen bewijs van propagatie of een geldig certificaat.

Behoud bestaande omleidingen voor waardevolle oude URL’s op de nieuwe website. Controleer meteen opnieuw dat de MX en SPF gegevens exact gelijk gebleven zijn. Er is geen zakelijke mailmigratie nodig voor een websiteverhuizing.

## Concreet herstel bij problemen

Herstel is nodig bij bijvoorbeeld een certificaatfout, onbereikbare homepage, onverwachte Vercel aanmelding op www, kritieke formulieruitval of een onbedoelde mailrecordwijziging. Stop verdere wijzigingen zodra zo’n fout zichtbaar wordt.

1. Als de DNS nog niet is gewijzigd: laat de bestaande JouwWeb verwijzing staan. Er is dan geen DNS terugzetactie nodig. Herstel eerst de fout op de afgeschermde nieuwe omgeving.
2. Als de webrecords al zijn gewijzigd: zet in **hetzelfde bevoegde provideraccount** uitsluitend de gewijzigde webrecords terug naar de direct vooraf geëxporteerde waarden en TTL. De huidige publiek geobserveerde terugkeerbasis is `gevelzorg.be A 35.204.150.5` en `www.gevelzorg.be CNAME website-rendering.jouwweb.nl`. Bevestig die basis opnieuw in de zone export vóór een toekomstige overstap. De resolver TTL van 3600 is geen vervanging voor de echte oude provider TTL.
3. Verwijder alleen eventueel nieuw aangemaakte conflicterende webrecords die in het wijzigingslog aan deze overstap zijn gekoppeld en niet in de oorspronkelijke export stonden. Wis geen hele zone, verander geen nameservers en herstel mailrecords uitsluitend bij een werkelijk vastgestelde afwijking met de oorspronkelijke export als bron.
4. Houd beide hostingomgevingen en geldige certificaten in stand terwijl caches verlopen. Verwijder een Vercel domeinkoppeling niet voortijdig: bezoekers met een nog gecachte nieuwe bestemming kunnen die nog bereiken. Beperk tussentijds geen publieke productiehost met aanmelding zolang daar nog bedoeld openbaar verkeer kan aankomen.
5. Controleer opnieuw bij de provider en via publieke DNS: apex A, www CNAME, MX, SPF, nameservers en de HTTP naar HTTPS naar www keten. De oude JouwWeb homepage moet opnieuw HTTP 200 geven met een geldig certificaat. Vergelijk de mailrecords exact met de beveiligde export.
6. Noteer begin, terugzetmoment, daadwerkelijk waargenomen propagatie en resterende fouten. Garandeer geen onmiddellijke wereldwijde terugkeer; resolvercaches en eerder uitgegeven TTL kunnen de overgang verlengen. Houd de oude JouwWeb omgeving beschikbaar totdat de controle werkelijk slaagt.

## Status van deze taak

| Onderdeel                                       | Status                                       |
| ----------------------------------------------- | -------------------------------------------- |
| Publieke DNS opname met ruwe antwoorden en TTL  | GESLAAGD                                     |
| HTTP omleidingen en bestaande HTTPS validatie   | GESLAAGD                                     |
| Schriftelijk beperkt herstelplan                | GESLAAGD                                     |
| Volledige zone export en providerhersteltoegang | NOG NIET MOGELIJK met de beschikbare toegang |
| Werkelijke DNS wijziging of domeinmigratie      | NIET UITGEVOERD                              |
| Uitgevoerde terugzettest in het provideraccount | NIET UITGEVOERD                              |

Bronnen voor de gebruikte controlemethode: [Google Public DNS JSON API](https://developers.google.com/speed/public-dns/docs/doh/json), [Vercel domeinconfiguratie](https://vercel.com/docs/domains/working-with-domains/add-a-domain). De concrete GevelZorg waarden zijn afkomstig uit het lokaal opgeslagen live snapshot, niet uit algemene documentatie.
