# IronDeal, piste 4: wat is nodig om dit te draaien en te laten groeien

Onderzoeksdatum: 28 november 2026. **Dit is geen juridisch of fiscaal advies.**

Er is niets ingeschreven, niemand gecontacteerd en geen projectbestand gewijzigd.

**Beperking:** het gedeelde limiet voor webzoekopdrachten raakte op tijdens dit onderzoek. Daarna zijn alleen nog rechtstreekse pagina's opgehaald. EUR-Lex gaf lege pagina's. Leasing, verzekering, bedrijfsregisters en enkele productregels zijn daardoor dun.

**Labels**

| Label | Betekenis |
|---|---|
| [P] | pagina van overheid, wetgever of aanbieder zelf, in deze ronde geopend (samengevat door de ophaaltool; controleer exacte tekst) |
| [S] | secundaire bron of alleen zoekresultaat |
| [N] | niet nagekeken; algemene vakkennis, eerst controleren |
| [J] | laten bevestigen door advocaat, boekhouder of fiscalist |

## 0. Kernconclusie

1. IronDeal kan **licht** starten als het uitsluitend bemiddelt in naam van een ander, **nooit klantengeld bezit of stuurt**, geen goederen in eigen naam koopt en geen transport in eigen naam organiseert.
2. Elk van die vier grenzen overschrijden verandert het regime: betaalvergunning, btw-handelaar, vergunning vervoercommissionair, importeursplichten (CE, CBAM).
3. Zet in België geen "wij regelen het transport" in eigen naam zonder vergunning (borg 12.394,68 euro). Dit botst met het huidige idee "arranged transport" en moet vóór lancering opgelost zijn.
4. DAC7 geldt zeer waarschijnlijk zodra verkopers en kopers via software verbonden worden en IronDeal een vergoeding op de prijs berekent. [J]
5. Grootste bedrijfsrisico is niet de wet maar fraude op één grote deal (vals goed, vervalste IBAN, valse vervoerder).

## 1. Betaling en escrow

IronDeal houdt geen geld vast. De vraag is dus welke derde dat kan.

| Aanbieder | Wat gevonden | Kosten | Limiet / KYC | Oordeel |
|---|---|---|---|---|
| Escrow.com (VS) | Standard en Concierge, euro via overschrijving [P] [fee-calculator](https://www.escrow.com/fee-calculator) | tabel hieronder; uitbetaling per overschrijving 15 euro | geen maximum op de tariefpagina; kaart niet boven 5.000 euro; KYC-eisen onbekend | licentiepagina noemt VS, Australië, Canada, **geen EU-vergunning** [P] [licenties](https://www.escrow.com/escrow-licenses). [J] vóór gebruik |
| Lemonway (FR) | marktplaatsbetalingen [P] [tarieven](https://www.lemonway.com/en/pricing/) | Starter: setup 5.490; support 840/maand; overschrijving in 0,30% + 0,40; uitbetaling 0,50 (Europa), 9 (internationaal); virtuele IBAN 250/maand + 0,15; identificatie rechtspersoon 0,80/maand (euro) | maximum niet vermeld; maatwerk boven 7 miljoen euro jaaromzet | pas bij volume. Eigen rekensom: 15.570 euro vaste kost in jaar 1 |
| Mangopay (LU) | alleen offerte, geen zelfbediening [P] [pricing](https://mangopay.com/pricing) | onbekend | onbekend | offerte vragen in fase 3 |
| Trustap (IE) | geld staat op Stripe-rekening; voorwaarden verwijzen naar Stripe als vergunde instelling [P] [terms](https://www.trustap.com/terms) | vanaf 50/maand + 249 dollar onboarding, 5% + 0,40 dollar (Basic) [P] [pricing](https://www.trustap.com/pricing) | limiet niet vermeld; bedrijfsrekening vraagt ondernemingsnummer en UBO's | te duur bij hoge bedragen, tenzij apart tarief |
| Stripe Connect | **geen escrow**; manuele uitbetaling hoogstens 90 dagen buiten VS en Thailand [P] [docs](https://docs.stripe.com/connect/manual-payouts) | 2 euro per actieve rekening/maand + 0,25% + 0,10 per uitbetaling als platform zelf prijst [P] [pricing](https://www.stripe.com/en-be/connect/pricing) | per-transactielimiet niet nagekeken | niet als escrow voorstellen |
| Online Payment Platform (NL) | noemt escrowfunctie [P] [site](https://onlinepaymentplatform.com/en) | onbekend (tariefpagina niet gevonden) | vergunning en limieten niet bevestigd | navragen |
| Escrow4all | **doet geen geld- of goederenescrow** en waarschuwt voor misbruik van zijn naam [P] [site](https://www.escrow4all.com/) | n.v.t. | n.v.t. | niet bruikbaar |
| Notaris, advocaat (derdenrekening), bank (documentair krediet) | mogelijkheid en voorwaarden niet bevestigd [N] | onbekend | AML-onderzoek door de aanbieder | [J] navragen: mag dit voor roerende goederen van derden? |

Geen enkele in België gevestigde, vergunde escrowdienst voor B2B-voertuigen of machines gevonden. Dat bewijst niet dat die niet bestaat. Controleer elke kandidaat in het NBB-register.

**Escrow.com, eurotarief Standard** [P]; voorbeelden zijn eigen rekensom, aannemend dat het percentage van de schijf op het hele bedrag geldt.

| Bedrag (goed + transport) | Tarief | Minimum | Voorbeeld |
|---|---|---|---|
| tot 5.000 | 2,6% | 50 | |
| 5.000 tot 50.000 | 2,4% | 130 | 25.000: 600 |
| 50.000 tot 200.000 | 1,9% | 1.200 | 100.000: 1.900 |
| 200.000 tot 500.000 | 1,5% | 3.800 | 300.000: 4.500 |
| 500.000 tot 1 mln | 1,2% | 7.500 | |
| 1 tot 3 mln | 1,0% | 12.000 | |

Concierge is ongeveer het dubbele.

**Voorstel voor lancering:** koper betaalt rechtstreeks aan verkoper, in schijven gekoppeld aan keuring, documenten en laadbewijs. Escrow door een derde is optioneel, op kosten van partijen. IronDeal krijgt geen knop om geld vrij te geven. [J] of een vrijgave-instructie als "controle over geld" telt.

## 2. PSD2, PSD3/PSR en de handelsagent

- PSD2 art. 3(b) sluit betalingen uit via een handelsagent die gemachtigd is te onderhandelen of te sluiten voor **alleen** de betaler of **alleen** de begunstigde. [S] [EUR-Lex geconsolideerd](https://eur-lex.europa.eu/eli/dir/2015/2366/2025-01-17/eng/pdf)
- Overweging 11: wie voor beide kanten optreedt, valt alleen buiten de richtlijn als hij **nooit** klantengeld bezit of controleert. [P] [tekst](https://www.legislation.gov.uk/eudr/2015/2366/introduction/adopted)
- PSR (opvolger): politiek akkoord; publicatie in het Publicatieblad **niet bevestigd** op 28 november, bronnen spreken elkaar tegen (toepassing 18 of 21 maanden na inwerkingtreding). [S] [DLA Piper](https://www.dlapiper.com/en/insights/publications/2026/03/psd3-and-psr), [Norton Rose](https://www.nortonrosefulbright.com/en/knowledge/publications/cedd39c6/psd3-and-psr-from-provisional-agreement-to-2026-readiness)
- Verwachte verstrenging: uitsluitend één kant én een echte onderhandelingsmarge voor de principaal; platforms met standaardvoorwaarden voor beide kanten voldoen mogelijk niet. [S] [Mollie](https://www.mollie.com/growth/guide-to-psd3-psr)
- **Gevolg:** bouw niet op de uitzondering. Wie nooit geld aanraakt, heeft haar niet nodig. De eigen succesvergoeding factureren is geen betaaldienst voor derden [N] [J].

## 3. Platformplichten

### DSA (Verordening 2022/2065)

- Micro- en kleine ondernemingen zijn vrijgesteld van de extra platformafdeling (art. 19), behalve art. 24(3). [S, private weergave van de wettekst] [art. 19](https://prighter.com/resources/laws/dsa/articles/article-19)
- Wel te regelen zodra IronDeal inhoud van verkopers host: contactpunten (11, 12), wettelijke vertegenwoordiger voor niet-EU-aanbieders (13), voorwaarden (14), meldprocedure (16), motivering bij verwijderen (17), melding van vermoedens van strafbare feiten (18). Art. 15 (rapportering) kent vermoedelijk een vrijstelling voor kleine ondernemingen [N].
- Art. 30 (traceerbaarheid handelaars) geldt voor platforms waar **consumenten** contracten sluiten. [S] [art. 30](https://prighter.com/resources/laws/dsa/articles/article-30) Bij zuiver B2B niet.
- Rol van het BIPT en Belgische uitvoering niet nagekeken [N].

### P2B (Verordening 2019/1150)

- Definitie vereist dat zakelijke gebruikers aan **consumenten** aanbieden. [P, Britse geconsolideerde versie; art. 2(2) daar ongewijzigd] [art. 2](https://www.legislation.gov.uk/eur/2019/1150/article/2)
- Zuiver B2B valt erbuiten. [S] [Freshfields](https://www.freshfields.de/49bbe2/globalassets/imported/documents/49b9b24e-cabd-4328-a349-6c145998b75c.pdf)
- Voorwaarde: zakelijke status echt controleren (btw- of registratienummer). Particulieren weigeren.

### DAC7 (gegevens van verkopers melden)

- Platform: software waarmee gebruikers en verkopers rechtstreeks of onrechtstreeks verbonden worden; alleen betalen, alleen adverteren of alleen doorverwijzen telt niet. De vergoeding moet bekend of redelijkerwijs kenbaar zijn. [P, Ierse leidraad over dezelfde richtlijn] [Revenue 38-03-31](https://www.revenue.ie/en/tax-professionals/tdm/income-tax-capital-gains-tax-corporation-tax/part-38/38-03-31.pdf)
- Volgens OESO-uitleg is de prijs redelijkerwijs kenbaar bij een commissie, kopersbescherming of doorgeven van betaalvoorwaarden. [S] [BDO](https://www.bdo.nl/en-gb/insights/the-meaning-of-platform-under-dac7) **Een succesvergoeding op de prijs trekt IronDeal dus naar binnen.** [J]
- Vrijgestelde goederenverkoper: minder dan 30 verkopen **en** niet meer dan 2.000 euro per jaar. Bij zware goederen is praktisch elke EU-verkoper meldplichtig, tenzij overheid of beursgenoteerd. [P] zelfde leidraad.
- Te melden verkopers: in een lidstaat gevestigd [P, Ierse leidraad]; andere meldbare rechtsgebieden nakijken in de Belgische lijst.
- België: wet van 21 december 2022, registratie en aangifte via FOD Financiën, uiterlijk 31 januari; verkoper informeren uiterlijk 10 januari [S] [FOD](https://finance.belgium.be/en/E-services/dac7), [Deloitte](https://www.deloitte.com/be/en/services/tax/blogs/updates-to-dac7-reporting-and-registration-obligations-following-belgium-s-new-tax-law.html). Boetes 1.250 tot 12.500 euro en mogelijk verbod: alleen via zoekresultaat (PwC), **niet geverifieerd**.
- Mogelijk geen "platform" als kopers en verkopers elkaar niet via de software bereiken en medewerkers volledig manueel koppelen. Niet op rekenen zonder fiscalist. Vraag vanaf dag 1 de gegevens op (naam, adres, fiscaal en btw-nummer, ondernemingsnummer, rekening).

### GPSR, productregels, AI

| Regel | Stand | Gevolg |
|---|---|---|
| GPSR 2023/988 | gericht op consumentenproducten [N] (officiële pagina niet bereikbaar) | bij zuiver B2B zwaar materieel meestal niet; controleren voor goederen die consumenten ook gebruiken [J] |
| Machineverordening 2023/1230 | geldt vanaf **20 januari 2027**; motorvoertuigen en aanhangwagens uitgesloten [P] [EU-OSHA](https://osha.europa.eu/en/legislation/directive/regulation-20231230eu-machinery) | gebruikte machine van buiten de EU binnenbrengen geldt vermoedelijk als eerste keer op de markt, met CE-plicht voor de importeur [N] [J]. IronDeal mag niet importeur worden |
| CBAM | definitief vanaf 1 januari 2026, o.a. ijzer en staal; toegelaten aangever en certificaten [P] [Commissie](https://taxation-customs.ec.europa.eu/carbon-border-adjustment-mechanism_en) | raakt staalconstructies uit Kosovo of Turkije. Drempel van 50 ton per jaar en welke GN-codes: [N], nakijken in 2023/956 met wijziging 2025/2083 |
| Staalbouw, medisch, gebruikte voertuigen, afval | EN 1090/CE, MDR 2017/745, nieuwe uitvoerregels voor slechte voertuigen, afvaloverbrenging [N] (eerdere links: [FAGG](https://www.afmps.be/en/faq_webportal), [UNEP](https://www.unep.org/en/news-and-stories/technical-highlight/european-parliament-seals-landmark-ban-poor-quality-used), niet opnieuw geopend) | per productgroep een toelatingscontrole; medisch en tankstations (explosieveiligheid, milieu) later |
| AI-verordening | transparantieregels vanaf augustus 2026 [P] [Commissie](https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai) | chat en AI-berichten nu al als AI aankondigen |
| GDPR | niet onderzocht [N] | privacyverklaring, verwerkersovereenkomsten, bewaartermijnen voor ID-documenten |

## 4. Btw: bemiddelen tegenover kopen en verkopen

| Model | Behandeling | Bron |
|---|---|---|
| A. Bemiddelen in naam en voor rekening van een ander (aanbevolen) | dienst. B2B: plaats waar de klant gevestigd is (art. 44) | [P] [art. 44](https://www.legislation.gov.uk/eudr/2006/112/article/44) |
| A bij uitvoer buiten de EU en vergelijkbare vrijgestelde handelingen | bemiddelingsdienst vrijgesteld (art. 153) | [P] [art. 153](https://www.legislation.gov.uk/eudr/2006/112/article/153/adopted) |
| B. Commissionair: eigen naam, rekening van ander | goederen: telt als levering (art. 14(2)(c)); diensten: art. 28, feitelijke rol beslist | [P] [art. 14](https://www.legislation.gov.uk/eudr/2006/112/article/14/adopted); [S] [XYRALITY C-101/24](https://insightplus.bakermckenzie.com/bm/tax/european-union-cjeu-judgment-in-xyrality-c-10124-clarifying-the-scope-of-article-28-of-the-principal-vat-directive) |
| C. Kopen en verkopen, binnen EU | vrijstelling intracommunautaire levering (art. 138) met geldig btw-nummer, opgave en vervoersbewijs (art. 45a Uitv. 282/2011); ketenregel art. 36a | [S] [art. 45a](https://www.legislation.gov.uk/eur/2011/282/chapter/VIII/section/2A) |
| C. Uitvoer | vrijgesteld bij vervoer door verkoper, of door niet-gevestigde koper; uitvoerbewijs nodig | [P] [art. 146](https://www.legislation.gov.uk/eudr/2006/112/article/146/adopted) |

- Praktisch voor model A, te bevestigen [J]: Belgische klant met Belgische btw; EU-onderneming met verlegging en intracommunautaire opgave; niet-EU-onderneming niet in België belast [N voor tarieven en vermeldingen].
- Niet onderzocht: margeregeling tweedehands, nieuwe vervoermiddelen, invoerrechten en preferentiële oorsprong met de Westelijke Balkan, lokale btw daar [N].
- Gestructureerde e-facturatie tussen Belgische btw-plichtigen verplicht sinds 1 januari 2026. [P] [einvoice.belgium.be](https://einvoice.belgium.be/en)
- Contract, factuur en website moeten hetzelfde zeggen. "Wij verkopen" op de site terwijl het contract "bemiddeling" zegt, is een fiscaal en aansprakelijkheidsrisico.

## 5. Aansprakelijkheid en contracten

- Handelsagent in EU-recht: zelfstandige tussenpersoon met **permanente** machtiging om goederenverkoop of -aankoop te onderhandelen. [P] [Richtlijn 86/653 art. 1](https://www.legislation.gov.uk/eudr/1986/653/article/1/adopted) Een vaste agentuur brengt dwingende regels mee (opzeg, uitwinningsvergoeding; Belgisch: WER boek X) [N]. Een losse opdracht per dossier is iets anders. [J]
- Belgische regels over onrechtmatige bedingen tussen ondernemingen, matiging van schadebedingen en buitencontractuele aansprakelijkheid van hulppersonen: [N] [J].

**Minimale inhoud** (twee documenten: opdracht met betaler, deelnamevoorwaarden voor de andere partij) [J]:

1. Rol: bemiddelaar; geen verkoper, koper, vervoerder, keurder, bewaarnemer of betaaldienst.
2. Voor wie IronDeal werkt en wie betaalt; dubbele vergoeding alleen schriftelijk gemeld en aanvaard (liever één betalende kant).
3. Succesvergoeding: grondslag, wanneer verdiend (ondertekening of betaling), bij annulatie, bij vervolgorders.
4. Anti-omzeiling: geïdentificeerde tegenpartij en verbonden ondernemingen; voorstel looptijd 12 tot 24 maanden; forfaitaire vergoeding in verhouding tot de gemiste commissie; bewijs van introductie met tijdstempel; tegenpartij tekent vóór naam en serienummer worden vrijgegeven.
5. Geen garantie op staat, eigendom of conformiteit; welke controles wel gebeurden, met datum.
6. Aansprakelijkheidsplafond (bijvoorbeeld de ontvangen vergoeding), uitsluiting van gevolgschade, geen uitsluiting van opzet.
7. Sanctie-, anti-witwas- en no-Russia-verklaring; recht om te stoppen.
8. Betaalregels: rekening alleen op naam van de contractpartij; wijziging nooit per e-mail alleen.
9. Recht, bevoegde rechter of arbitrage, en uitvoerbaarheid in Balkanlanden.
10. DAC7-gegevensplicht, privacy, geheimhouding.

## 6. Anti-witwas en contant geld

- **Nu, België:** contant hoogstens 3.000 euro, ook bij gespreide en samenhangende betalingen; boete tot 10% van het bedrag, hoogstens 1,8 miljoen (ouder bericht); strengere regels voor o.a. metaal en schroot. [P] [FOD Economie](https://news.economie.fgov.be/164290-paiement-cash-c-est-maximum-3-000-euros/)
- **Vanaf 10 juli 2027** (Verordening 2024/1624): beroepshandelaars in hoogwaardige goederen worden meldingsplichtig, o.a. motorvoertuigen boven 250.000 euro, vaar- en vliegtuigen boven 7,5 miljoen; EU-plafond contant 10.000 euro, lidstaten mogen strenger. [S, advocatenpublicatie] [HLC](https://www.hlc.com/en/publications/antimoney-laundering-rules-and-the-luxury-goods-sector); [wettekst](https://eur-lex.europa.eu/eli/reg/2024/1624/oj/eng) niet leesbaar in deze ronde.
- Tussenpersonen worden in de gevonden bronnen alleen genoemd bij cultuurgoederen en bij vrije zones. Of IronDeal als bemiddelaar eronder valt: [J].
- Beleid: geen contant, geen crypto, geen betaling door derden, UBO vragen, vermoeden vastleggen. Banken en escrowdiensten zullen dit toch vragen.

## 7. Sancties en screening

- Art. 12g van Verordening 833/2014: exportcontracten voor bepaalde gevoelige goederen (o.a. gemeenschappelijke prioritaire goederen, bijlage XL; luchtvaart; vuurwapens) moeten wederuitvoer naar Rusland verbieden, met sancties in het contract. Geldt voor elk niet-EU-land behalve de partnerlanden van bijlage VIII; in de lijst van juni 2024 staat **geen** Westelijk Balkanland. Inbreuk melden aan de nationale overheid. [P] [Commissie FAQ, stand 18 december 2024](https://finance.ec.europa.eu/system/files/2024-02/faqs-sanctions-russia-no-re-export_en.pdf)
- Art. 12gb: risicobeoordeling voor bijlage XL-goederen sinds 26 december 2024. [S] [Maltese leidraad](https://smb.gov.mt/wp-content/uploads/2024/07/NOTICE-ON-ARTICLE-12G-AND-ARTICLE-12GB-OF-COUNCIL-REGULATION-8332014.pdf) Latere wijzigingen controleren.
- Machines vallen ook onder rechtstreekse uitvoerverboden en mogelijk dual-use (2021/821) [N]. Per dossier GN-code toetsen. [J]
- Screening: officiële EU-lijst (gratis, [N]) of OpenSanctions-API: 50 euro per 500 zoekopdrachten (0,10), 400 per 5.000, 2.000 per 30.000, excl. belasting, een jaar geldig. [P] [prijzen](https://www.opensanctions.org/changelog/51/) Controleer ook de [licentievoorwaarden](https://www.opensanctions.org/faq/api/license-cost/).
- Screen onderneming, bestuurders, UBO's, bankland, vervoerder, eindbestemming: bij intake en opnieuw vóór betaling en laden. Btw-nummer via VIES; ondernemingsregisters per land (KBO; Balkanregisters [N]).

## 8. Transport

### Vergunning (beslissend)

- **Vervoercommissionair:** vergunning verplicht voor wie tegen vergoeding op zich neemt **in eigen naam** goederen door derden te laten vervoeren; Belgisch ondernemingsnummer en zetel; borg **12.394,68 euro**; jaarlijkse bijdrage (bedrag niet vermeld); vakbekwaamheidsattest, of 5 jaar praktijk (2 met universitair diploma). Pagina gewijzigd 22 oktober 2026. [P] [FOD Mobiliteit](https://mobilit.belgium.be/fr/route/transport/organisateur-de-transport/licence-de-commissionnaire-de-transport)
- **Vervoermakelaar:** vergunningsplicht volgens de officiële pagina beperkt tot binnenvaart. [P] [FOD](https://mobilit.belgium.be/fr/route/transport/organisateur-de-transport/licence-de-courtier-de-transport)
- **Keuze bij lancering:** IronDeal stelt vergunde vervoerders of een expediteur voor; de klant contracteert en betaalt hen rechtstreeks; geen marge in de vrachtprijs. [J] of die opzet buiten de vergunning blijft, ook bij weg- en zeevervoer.
- Vervoerdersaansprakelijkheid (CMR): 8,33 SDR per kg bij verlies, tenzij hogere waarde aangegeven of opzettelijke fout. [P] [CMR-tekst](https://www.legislation.gov.uk/ukpga/1965/37/schedule) Bij een dure, lichte machine is dat veel te weinig: ladingverzekering op waarde eisen.
- Uitzonderlijk vervoer (vergunningen per land), douane en T1: niet onderzocht [N].

### Vrachtbeurzen

| Dienst | Toegang | Kosten | API |
|---|---|---|---|
| TIMOCOM | alleen ondernemingen; meestal pas na **6 maanden** bestaan; documentcontrole [P] [pagina](https://www.timocom.co.uk/services/freight-forwarders) | offerte; derde partij schat 150 tot 250 euro/maand [S, **niet geverifieerd**] [Spedity](https://www.spedity.com/en/blog/freight-exchange-cost/) | koppelingen bestaan; prijs onbekend [S] [interfaces](https://www.timocom.co.uk/services/interfaces). Voorwaarden: **geen bots of scripts zonder schriftelijke toestemming**; geen garantie op identiteit van gebruikers [P] [GTC](https://www.timocom.co.uk/gtc) |
| Trans.eu | geverifieerde bedrijven, met telefonische afronding [P] [beurs](https://www.trans.eu/en/freight-exchange/) | vanaf 125 euro/maand [P]; beveiligde beurs 299/maand, jaarcontract, 3 maanden proef [P] [CCX](https://www.trans.eu/en/blog/trans-eu-news/certified-carrier-exchange-how-it-works-who-its-for-and-what-makes-it-different/) | integratie gratis met account; softwareleverancier heeft contract nodig [S] [API](https://www.trans.eu/api/general-information/) |
| Teleroute, B2PWeb, Wtransnet, uShip e.a. | niet onderzocht | onbekend | onbekend |

Vrachtbeurzen zijn niet ingericht op elk zwaar of uitzonderlijk transport. Start met offerteaanvragen bij 3 tot 5 gespecialiseerde dieplader-expediteurs. AI-agents mogen niet zomaar op een beurs zoeken.

## 9. Keuring door derden

| Aanbieder | Wat | Gepubliceerde prijs | Dekking |
|---|---|---|---|
| [SECU](https://secuinspect.com/en/) [P] | **personenwagens** | 299 euro (Duitsland), 349 elders + 0,65/km boven 50 km | 13 EU-landen, **geen Balkan** |
| [DAExport](https://daexport.com/en/pre-purchase-car-inspection) [P] | auto's; vrachtwagen, bus, oplegger | auto 278,30 incl. btw; zwaar: **alleen offerte** (1,5 tot 3 uur) | BE, NL, delen FR en DE |
| [Mevas](https://mevas.co.uk/independent-inspectors-available-at-many-auction-sites-in-europe) [P] | bouwmachines op veilingen, vaak snelle visuele keuring | **vanaf 220 euro** per machine | VK en EU-veilinglocaties |
| [AgriVanguard](https://agrivanguardmachinery.co/inspection-services) [S, reclame, niet geverifieerd] | machines | 300 tot 900 euro | claimt EU |
| SGS, Bureau Veritas, TÜV, DEKRA | fabriekslijnen, tankstations, medisch, staal | onbekend | Balkandekking niet geverifieerd |

Niet gevonden: prijzen in de Balkan, voor vliegende keurders, fabriekslijnen, medische apparatuur, staalconstructies. Reken per dossier honorarium plus reis, **door de klant vooraf rechtstreeks te betalen**.

Keurdercontract: onafhankelijkheidsverklaring, geen vergoeding van verkoper, eigen beroepsverzekering, serienummer- en typeplaatfoto's, video met tijd en locatie, proefdraaien, eigendomsdocumenten, wat niet gecontroleerd is.

## 10. Financiering en leasing

| Kandidaat | Gevonden | Voorwaarden/kosten |
|---|---|---|
| [BNP Paribas Leasing Solutions](https://leasingsolutions.bnpparibas.be/) [P] | leasing en partneraanbod voor leveranciers, o.a. bouw en transport; gebruikt materieel niet bevestigd | onbekend |
| [Credendo](https://credendo.com/en) [P] | kredietverzekering voor één transactie of koper, ook bredere dekkingen | onbekend; Balkandekking per land nakijken |
| Banken (documentair krediet), andere lessors, lokale Balkanleasing, factoring | niet onderzocht [N] | onbekend |

Bij lancering alleen doorverwijzen. Vergoeding voor kredietbemiddeling kan gereguleerd zijn [N] [J].

## 11. Verzekering

| Polis | Waarom | Kosten |
|---|---|---|
| Beroepsaansprakelijkheid voor handelsbemiddeling | verkeerde info, gemiste controle | onbekend; offerte via makelaar. Een standaardproduct kan bouw en civiele techniek uitsluiten [P] [Hiscox](https://www.hiscox.be/nl/beroepsaansprakelijkheid): relevant voor staalbouw en tankstations |
| Ladingverzekering op volle waarde (inclusief laden, lossen, demontage) | CMR-plafond te laag | onbekend; per zending, door koper of verkoper |
| Cyber en fraude (ook social engineering) | IBAN-fraude | onbekend; dekking uitdrukkelijk laten bevestigen |
| Rechtsbijstand; productaansprakelijkheid als IronDeal ooit zelf levert of invoert | | onbekend |

## 12. Fraudepatronen en tegenmaatregelen

Patronen zonder bron zijn vakkennis [N].

| Patroon | Tegenmaatregel |
|---|---|
| Goed bestaat niet of foto's gestolen; voorschot gevraagd | keuring vóór elk voorschot; serienummer en eigenaar controleren; live video is geen vervanging |
| Gestolen, gekloond, verpand of dubbel verkocht goed | eigendomsketen, aankoopfactuur, bevestiging van financier/lessor, register- en diefstalcontrole waar beschikbaar, VIN/typeplaat |
| Factuur- en e-mailfraude (IBAN-wissel). FBI: ongeveer 55,5 miljard dollar blootgesteld verlies, okt. 2013 tot dec. 2023 [P] [IC3](https://www.ic3.gov/PSA/2024/PSA240911) | naamcontrole bij overschrijving (verplicht in eurozonebanken sinds 9 oktober 2025 [S] [overzicht](https://legal.pwc.de/en/news/articles/verification-of-payee-requirements-vop-under-the-eus-instant-payments-regulation-ipr)); terugbellen op een vooraf bekend nummer; SPF, DKIM, DMARC; MFA; lijkende domeinen bewaken |
| Valse escrowsite of misbruik van namen | alleen vaste lijst van gecontroleerde aanbieders; vergunning in officieel register; adres zelf intypen |
| Nepvervoerder, gekaapt vrachtbeursaccount, lading verdwijnt | vergunning en CMR-polis bij uitgever navragen; terugbellen; kenteken en chauffeur-ID bij laden; geen wijziging van chauffeur per mail |
| Omgekochte of valse keurder | IronDeal kiest en boekt; rotatie; ruwe beelden met metadata |
| Vervalste certificaten (CE, EN 1090, medisch) | nummer nakijken bij de uitgevende instantie |
| Btw-carrousel, schijnuitvoer | VIES, vervoersbewijs, wantrouwen bij prijs onder markt en onbekende nieuwe handelaar |
| Doorvoer naar Rusland of Belarus | no-Russia-clausule, eindgebruikersverklaring, routecontrole, stoppen bij rode vlaggen |
| Omzeiling van de vergoeding | getrapte vrijgave van identiteit, getekende clausule, vergoeding deels vooraf (zoekvergoeding) |
| Imitatie van IronDeal of van zijn AI | publiceer vaste regel: IronDeal ontvangt nooit aankoopgeld en mailt nooit nieuwe rekeningnummers |

## 13. Minimale opzet voor lancering

| # | Wat | Wie | Kost | [J]? |
|---|---|---|---|---|
| 1 | Beslis welke vennootschap contracteert (EU of niet-EU) en gevolgen voor btw, DAC7, DSA, domein | eigenaar, boekhouder | onbekend | ja |
| 2 | Btw-statuut als bemiddelaar, activiteitencodes, e-facturatie (Peppol) | boekhouder | onbekend | ja |
| 3 | Opdrachtcontract, deelnamevoorwaarden, anti-omzeiling, privacy, DSA-voorwaarden en meldpunt | advocaat | onbekend | ja |
| 4 | Schriftelijke regel: geen geld, geen goederen op eigen naam, geen vervoer in eigen naam, geen import | eigenaar | 0 | toets |
| 5 | KYB, UBO, VIES, sanctiescreening met dossier | operator + AI | 0 tot 50 euro per 500 zoekopdrachten; registeruittreksels onbekend | nee |
| 6 | DAC7-gegevensveld in intake en beslissing registratie | fiscalist, bouwer | onbekend | ja |
| 7 | Keurdersnetwerk: 2 à 3 per eerste productgroep | operator | per keuring, zie 9; betaald door klant | contract |
| 8 | 3 tot 5 vergunde vervoerders of expediteurs, rechtstreeks contracterend | operator | 0 vast; vracht door klant | opzet |
| 9 | Betaalprotocol (rechtstreeks, schijven, VoP, terugbellen) en één geteste escrowroute | operator | escrow per deal, zie 1 | ja |
| 10 | Beroeps- en cyberverzekering | makelaar | onbekend | nee |
| 11 | AI-vermelding in chat en berichten; menselijke goedkeuring vóór elke introductie en uitgaande toezegging | bouwer | 0 | nee |
| 12 | Productfilter: start met één of twee groepen; uitgesloten: medisch, vuurwapens en dual-use, afval, tankstations en fabriekslijnen tot regels getoetst | eigenaar | 0 | per groep |

**Gekende kosten** zijn alleen variabel of van derden. Advocaat, boekhouder, verzekering en registratiekosten zijn **onbekend**; vraag offertes vóór een budget. Vermijden bij start: Lemonway-pakket (rekensom 15.570 euro jaar 1) en vervoercommissionair (borg 12.394,68 euro plus bekwaamheid).

Kleinste volgorde die past bij "alleen investeren uit verdiensten": punten 1 tot 4 eerst, dan één dossier met door de klant betaalde keuring en vracht.

## 14. Wat groei blokkeert, per fase

| Fase | Blokkade | Ontgrendelen |
|---|---|---|
| 0, vóór eerste dossier | geen contract, onduidelijke entiteit, geen verzekering, tekst op de site belooft meer dan het model | punten 1 tot 4, 10 |
| 1, België, eerste betaalde deals | geen vertrouwen of referenties; geen escrowroute; vrachtbeurs vaak pas na 6 maanden; zware keuring alleen op offerte | vaste partners, zoekvergoeding vooraf, 3 goed gedocumenteerde deals |
| 2, meerdere EU-landen | handmatig KYB; DAC7-aangifte; taal en contractrecht; regels koud mailen per land; occasionele diensten in andere landen (transport, keuring) | KYB-dienst, vaste checklists per land, DAC7-export |
| 3, Westelijke Balkan en invoer | douane, oorsprong, lokale registers, keurders ter plaatse, uitvoerbaarheid van vonnissen, no-Russia, CE en CBAM bij staal en machines | lokale douane-expediteur en advocaat per land; eis dat de koper of zijn vertegenwoordiger importeur is |
| 4, hoge waarden en volume | enkel mensen kunnen keuren; escrowlimieten; AMLR vanaf juli 2027; PSR; DSA-vrijstelling vervalt (12 maanden na verlies van status als kleine onderneming); AI-toegang tot beurzen contractueel | betaalpartner met maatwerk, compliance-verantwoordelijke, API-contracten |
| Elk moment | wil IronDeal vrachtmarge of in eigen naam handelen | eerst vergunning, kapitaal, btw- en productaansprakelijkheid |

## 15. Tien risico's die het bedrijf kunnen doden

| # | Risico | Maatregel | Stopsignaal |
|---|---|---|---|
| 1 | Grote deal blijkt fraude, IronDeal wordt aangesproken en verliest reputatie | keuring en eigendomscontrole vóór geld; schriftelijk wat niet gecontroleerd is; verzekering | verkoper weigert keuring of dringt aan op spoed |
| 2 | IBAN-wissel of gekaapte mailbox | protocol uit 12; geen rekeningnummers via IronDeal | elke rekeningwijziging |
| 3 | Toch geld aanraken: vergunningsplichtige betaaldienst | technisch en contractueel onmogelijk maken | klant vraagt "stort het even bij jullie" |
| 4 | Ongewild verkoper, importeur of commissionair: btw, CE, CBAM, garantie | eigen naam nooit op koop, douane of vracht; teksten consequent | factuur voor goederen op IronDeal |
| 5 | Sanctie- of omleidingszaak; bank sluit rekening | screening, GN-toets, clausule, weigeren | onlogische route, betaling uit derde land, nieuwe eindklant |
| 6 | Transport in eigen naam zonder vergunning, of onverzekerde schade | model uit 8; verzekeringsbewijs vóór laden | vrachtfactuur op IronDeal |
| 7 | Geen omzet: partijen omzeilen de vergoeding of deals duren maanden | zoekvergoeding vooraf, mijlpalen, anti-omzeiling; kosten variabel houden | 3 introducties zonder getekende opdracht |
| 8 | Te breed: 83 productlijnen in 9 groepen, geen vakkennis | start smal; per groep checklist, keurder, regeltoets | dossier zonder beschikbare keurder |
| 9 | Afhankelijk van één persoon, AI doet toezeggingen of foute beweringen | menselijke goedkeuring, logboek, vervangprocedure | automatisch bericht met prijs of garantie |
| 10 | Compliance te laat: DAC7, btw-opgaven, privacy, DSA, AMLR | kalender, gegevens vanaf dag 1, jaarlijkse toets (PSR, AMLR) | 31 januari nadert zonder registratiebeslissing |

## 16. Vragen voor advocaat en fiscalist

1. Welke entiteit contracteert, en wat betekent een niet-EU-aandeel voor DSA, DAC7, btw en het .eu-domein?
2. Is IronDeal een DAC7-platform in de geplande vorm, en vanaf wanneer registreren?
3. Blijft het transportmodel buiten de vergunning vervoercommissionair?
4. Telt een vrijgave-instructie bij escrow als controle over geld? Mag een buitenlandse escrowdienst zonder gevonden EU-vergunning aangeboden worden?
5. Handelsagent of losse bemiddeling; gevolgen van WER boek X.
6. Houdbaarheid van anti-omzeiling, aansprakelijkheidsplafond en dubbele vergoeding.
7. Btw per scenario (A, B, C) en Belgische artikelen en factuurvermeldingen.
8. AMLR vanaf 2027 voor bemiddelaar en eventuele voertuighandel boven 250.000 euro.
9. Per productgroep: CE, CBAM, MDR, dual-use, uitvoerverboden, voertuigregels.
10. Rechtskeuze en inning in Balkanlanden.

## 17. Open punten

Niet onderzocht of niet bevestigd: premies van verzekeringen; advocaat- en boekhoudkosten; keuringsprijzen Balkan en zwaar materieel; prijs TIMOCOM; OPP- en Mangopay-tarieven; escrowlimieten en KYC per aanbieder; definitieve PSR-tekst; AMLR- en DAC7-wettekst rechtstreeks; Belgische wettekst handelsagentuur en B2B-bedingen; CBAM-drempel; GPSR; margeregeling; douane Balkan; bedrijfsregisters; mailregels (zie projectdossier).
