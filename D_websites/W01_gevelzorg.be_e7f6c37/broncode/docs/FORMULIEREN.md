# Offerteaanvragen op de publieke website

Actuele status: 15 november 2026. [www.gevelzorg.be](https://www.gevelzorg.be/) draait op Vercel Production, deployment `dpl_CV1FSLG4cnHM5HHEPR8aHwCzfwjX`, functionele broncode `b90cb57`. De publieke website vereist geen Vercel aanmelding. De afzonderlijke testpreviews blijven beschermd.

## Werkelijke productieontvangst

Alle achttien diensten hebben hetzelfde korte formulier op de eigen pagina, met de juiste zichtbare en wijzigbare dienstkeuze. De algemene korte route en de uitgebreide aanvraag blijven beschikbaar. Overschakelen naar de uitgebreide route bewaart de dienstkeuze. Er worden geen offertes of prijzen automatisch verstuurd.

De actieve productieadapter gebruikt een afzonderlijke **private Vercel Blob store in Parijs**, uitsluitend voor Production. Dit is niet de Preview store. De retentie is 90 dagen; objecten hebben een TTL en worden volgens de provideropruimronde verwijderd. De beveiligde configuratie en de twee publieke bezoekersreizen zijn vastgelegd in [de publicatiecontrole](PUBLICATIECONTROLE-15-NOVEMBER-2026.md).

De globale ontvangstgrenzen zijn 50 aanvragen per dag, 500 per maand en 512 MiB aan gereserveerde opslag per maand. De bytegrens is een monotone reservering, geen voorspelling van facturatie of exact opslaggebruik. Ook mislukte of onzekere pogingen kunnen reservering verbruiken. Daarnaast gelden vijf pogingen per kwartier per gepseudonimiseerde oorsprong, gedeelde voorwaardelijke writes en sessielocks. Er is geen onbeperkte lokale fallback.

Publieke bezoekers worden met **BotID Basic** gecontroleerd. Een geweigerde, omzeilde of technisch niet verifieerbare uitkomst geeft geen ontvangst. De Preview gebruikt afzonderlijke officiële Turnstile testinstellingen; die zijn geen productiesleutels en vormen geen bewijs van publieke botdetectie. De publieke testaanvragen hebben de echte productiecontrole doorlopen.

## Verwerking en bijlagen

1. De browser haalt een ondertekend sessietoken op. De API controleert onafhankelijk van de browser herkomst, inhoudstype, requestgrootte, velden, honeypot en sessie.
2. De gedeelde limieten en publieke bezoekerscontrole moeten slagen voordat ontvangst mogelijk is.
3. Foto’s worden inhoudelijk gedecodeerd en opnieuw als WebP geschreven, zonder EXIF of GPS. De oorspronkelijke bestandsnaam wordt niet als opslagpad gebruikt.
4. De server schrijft foto’s en documenten met private toegang en servergegenereerde paden. Daarna volgt het duurzame ontvangstrecord. Pas na die write krijgt de bezoeker een ontvangstbevestiging met referentie.
5. De server probeert onafhankelijk een eigenaarbericht en een klantontvangstbevestiging via de bestaande JouwWeb SMTP mailbox te versturen. Private ontvangst, SMTP acceptatie en werkelijke mailboxontvangst zijn afzonderlijke uitkomsten.
6. Het dossier bevat afzonderlijke mailstatussen. Ontbrekende of negatieve status vereist opvolging. Een herhaalde ontvangen sessie maakt geen tweede dossier of extra meldingen.

Maximaal vier JPG, PNG of WebP foto’s. Een oorspronkelijke foto tot 20 MB wordt waar nodig op het apparaat verkleind tot maximaal 1 MiB. De uitgebreide route accepteert één optionele PDF tot 1 MiB. Bijlagen samen blijven onder 4 MiB plus beperkte formulieroverhead. HEIC vereist vooraf omzetting. Er is geen externe AI verwerking.

De PDF ondergaat type-, signatuur- en eindmarkercontrole. Dat is **geen malware- of volledige inhoudscontrole**. De private kopie blijft onder een quarantainepad als `application/octet-stream`, met `review: pending`. Er is geen openbare downloadlink of automatische rendering. De eigenaar krijgt naast de foto’s de gevalideerde PDF-buffer als mailbijlage, met servernaam `projectdocument-1.pdf` en type `application/octet-stream`. Het eigenaarbericht waarschuwt dat de mailkopie niet automatisch op veiligheid is gecontroleerd en voorzichtig moet worden beoordeeld. De klantbevestiging bevat **geen bijlagen**.

Een medewerker moet documenten met passende beveiliging beoordelen, meldingen en ontbrekende mailstatussen opvolgen en toegang intrekken wanneer die niet meer nodig is. Er is geen automatische malwarescanner of achtergrondmailwerker. Een mailboxkopie verdwijnt niet door de TTL van de private opslag; ook daarvoor geldt een passend bewaarbeleid.

## Zakelijke mail en instellingen

Ontvanger en afzender zijn bevestigd als **info@gevelzorg.be**, via de bestaande **JouwWeb webmail**. SMTP gebruikt `mail.jouwweb.nl`, poort 587, verplichte STARTTLS en certificaatcontrole. Bestandstoegang via lokale paden en URL’s staat uit. Het mailboxwachtwoord blijft uitsluitend een Vercel Secret; het is niet in broncode, chat of bronbackup opgenomen. MX, SPF, DKIM, nameservers en mailboxinstellingen zijn voor de websiteverhuizing behouden.

De actieve productiemodus gebruikt onder andere `ENQUIRY_MODE=production`, `ENQUIRY_STORAGE=blob`, een aparte `BLOB_STORE_ID`, `ENQUIRY_RETENTION_DAYS=90`, `ENQUIRY_DAILY_CAP=50`, `ENQUIRY_MONTHLY_CAP=500` en `ENQUIRY_MONTHLY_RESERVED_BYTES=536870912`. `BOT_PROTECTION` en `NEXT_PUBLIC_BOT_PROTECTION` gebruiken `botid-basic`. De sterke ondertekeningssleutel verschilt van Preview. De eerder voorbereide S3 en Redis adapter is niet de actieve productieopslag en hoeft niet alsnog met verzonnen accounts te worden ingevuld.

## Uitgevoerde publieke aanvragen

| Test                        | Route en bijlagen                                         | Referentie                         | Bevestiging                              |
| --------------------------- | --------------------------------------------------------- | ---------------------------------- | ---------------------------------------- |
| TEST GEVELZORG PRODUCTIE 01 | Eerdere productieproef, zonder bijlagen                   | `449dbd661fc5fd319bde664db277eb7a` | Ontvangst eerder gecontroleerd           |
| TEST GEVELZORG LIVE 01      | Korte aanvraag, één foto                                  | `7b4e4fd67c5595ce53652b959229fd39` | Via de publieke website veilig ontvangen |
| TEST GEVELZORG LIVE 02      | Uitgebreid, syndicus en betonherstel, één foto en één PDF | `8a3fc1cb33804c65d3cdf1fdc44a28f7` | Via de publieke website veilig ontvangen |

De eigenaar bevestigt voor deze productietests letterlijk dat er **in totaal zes e-mails** ontvangen zijn. Dat past bij de drie aanvragen met ieder een eigenaarbericht en een klantbevestiging. De bevestiging maakt geen afzonderlijke handmatige inspectie van iedere bijlage aantoonbaar; die wordt daarom niet als extra geslaagd resultaat geclaimd.

## Resterende beperkingen

Online Keystatic beheer staat uit; de bestaande lokale editor blijft beschikbaar. De aparte CMS inrichting is voorbereid, maar niet als operationele online login of publicatieroute aangemerkt.

Juridische exploitant volgens KBO is De Lille, Brecht, ondernemingsnummer 0799.832.009, als natuurlijk persoon. De eigenaar gebruikt de handelsnaam Gevelzorg bv. Dit is geen bevestiging van de rechtsvorm BV. Een bedrijfsadres is op uitdrukkelijk verzoek van de eigenaar niet gepubliceerd. De adresvermelding en de juridische afronding blijven een open punt; de technische activering is **geen verklaring van juridische conformiteit**. Er is geen adres toegevoegd of verzonnen.

## Historische afgeschermde tests

Vóór de livegang zijn tien genummerde Preview aanvragen werkelijk opgeslagen en via SMTP verstuurd. De eigenaar bevestigde tien ontvangen berichten. De eerste meldingen bevatten uitsluitend bijlageaantallen. Daarna zijn zeven gerichte herstelmails verstuurd met samen twaalf foto’s en twee PDF’s; ook daarvan bevestigde de eigenaar ontvangst met de vermelde bijlagen. Deze zeventien berichten zijn historisch Preview bewijs en worden niet als zeventien publieke productieaanvragen geteld.

Die afgeschermde testmodus gebruikt een andere private Blob store, zeven dagen TTL en uitsluitend verzonnen projectgegevens met het goedgekeurde testadres. Zij is uitgesloten op Production. De oorspronkelijke tabellen en bewijsbestanden blijven bewaard in [de publicatiecontrole](PUBLICATIECONTROLE-15-NOVEMBER-2026.md).
