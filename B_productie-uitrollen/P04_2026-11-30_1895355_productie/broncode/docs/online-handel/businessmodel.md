# Handel en onlinediensten: businessmodel (voorstel, 28 november 2026)

Basis: de bestaande module De Lille Ventures (005). Dit is een voorstel. Er is niets gekocht, niemand gecontacteerd en niets gepubliceerd.

**Bronlabels:** **[G]** pagina zelf gelezen op 28-11 · **[Z]** alleen uit een samenvatting van zoekresultaten · **[C]** code of verslag in deze map · **[A]** mijn aanname of voorstel.

## 1. Kort antwoord

| Vraag | Advies |
| --- | --- |
| Welke 3 van de 10 afdelingen eerst? | 1. **Online Opdrachten** · 2. **Internationale Handel** · 3. **Zakelijke Bemiddeling** (Connect) |
| Handelsmodel | **Bemiddeling op schriftelijke opdracht**: zoekvergoeding vooraf plus commissie bij een gesloten deal. Geen eigen voorraad. |
| Eerste productgroepen | Gebruikte bouwmachines en intern transport; daarna vrachtwagens en bestelwagens. Staalconstructies uit de Balkan als onderzoeksspoor. |
| Niet starten met | Hooi, hout, metaalschroot, dropshipping, affiliate, partijhandel met eigen inkoop |
| Wat mag je verwachten? | De eerste 30 dagen mogelijk **€0 omzet**. Handel duurt eerder maanden dan weken. [A] |

## 2. Eerst eerlijk: "een AI die zelf alles toepast en zelf verkoopt"

### Wat er bij het onderzoek werkelijk was [C]

*Aanvulling 28 november, avond:* intussen hebben IronDeal en PunchSite AI-medewerkers in de agency-motor en staat de dagelijkse ronde aan; zie [START.md](START.md). Verzenden kan nog steeds niet. Onderstaande tabel beschrijft de stand daarvóór.

| Feit | Bron |
| --- | --- |
| Ventures heeft 2 divisies, 10 afdelingen en 72 profielen. | `src/ventures/catalogue.ts`, `docs/ventures/INTEGRATIE.md` |
| De uitvoering is vaste software. In `src/ventures` vond ik geen aanroep van een AI-model. | zoekopdracht in de code, `BEDRIJFSVOERING-007.md` |
| Ventures kan niemand mailen: geen verzendfunctie, geen mailbox. | `migration/RESULTAAT_CLAUDE.md` §21 |
| Op 28-11 stond in de werkmap nieuw, nog niet vastgelegd werk van een andere sessie: een lokale planning om de 10 minuten, alleen openbare bronnen en vaste regels, geen betaald model, geen mail, geen 24/7. Niet door mij getest. | `src/ventures/operations/local.ts` |
| De afdelingslimieten staan op €0. | idem |
| Of de Kosovaarse onderneming actief is, is niet geverifieerd. | idem |
| Resultaat tot nu: 10 onderzoeksdossiers, geen klanten, geen facturen, geen ontvangsten. | `docs/ventures/RESULTATEN.md` |
| De 24-uursproef slaagde met testgegevens; die heeft geen commerciële waarde. | `EINDRAPPORT-007.md` |

### Het AI-budget [C]

- USD 4 per Belgische dag is het plafond voor **de hele agency**, dus voor alle negen bedrijven samen. Gelijk verdeeld is dat ongeveer USD 0,44 per bedrijf per dag.
- Het tegoed van USD 98 vervalt op **15 december 2026**. Daarna is er geen gedekt AI-budget tot je zelf iets regelt. Er is geen betaalde terugval.
- `CLAUDE.md` noemt nog USD 2; op 27 november is het plafond in de code naar USD 4 gezet. Of de draaiende app die nieuwe build al gebruikt, heb ik niet gecontroleerd.

Wat USD 1 ongeveer koopt, met de tarieven uit `src/lib/budget.ts` (niet opnieuw bij de leverancier nagekeken) en aangenomen taakgroottes van 20.000 invoer- en 3.000 uitvoertokens [A]:

| Soort werk | Ongeveer per stuk | Aantal voor USD 1 |
| --- | --- | --- |
| Lichte stap (goedkoop model) | USD 0,004 | ± 250 |
| Zwaardere tekst of analyse (sterk model) | USD 0,08 | ± 12 |
| Webonderzoeksronde | tot USD 0,50 gereserveerd | minstens 2 |

### Wel en niet

| De AI kan, binnen de regels | De AI kan niet of mag niet |
| --- | --- |
| Openbare vraag en aanbod zoeken (zoals TED) | Zelf iets kopen, betalen of een abonnement nemen |
| Prijzen vergelijken met bronvermelding | Een machine of vrachtwagen keuren |
| Advertentie-, website- en offerteteksten schrijven | Contracten sluiten of de onderneming vertegenwoordigen |
| Websites bouwen als concept | Publiceren zonder jouw akkoord |
| Prospectenlijsten en mailconcepten maken | Mensen contacteren zonder regels van jou (aantal, landen, sectoren, afmeldzin) |
| Opvolging plannen en dossiers bijhouden | Garanderen dat er omzet komt |
| Eigen werkwijze voorstellen te verbeteren, met versiegeschiedenis | Zichzelf nieuwe bevoegdheden of budget geven |

**"Alle verdienmodellen tegelijk" raad ik af.** Tien afdelingen op USD 4 per dag, gedeeld met acht andere bedrijven, geeft tien halve onderzoeken en geen verkoop. "Zelf doorontwikkelen" kan als vaste weekronde: meten wat antwoorden of omzet gaf, één wijziging voorstellen, jij keurt goed. "Zelf verkopen" is vandaag niet mogelijk: er is geen mailbox, geen verzendfunctie en geen bevestigde contractpartij.

Verder geldt:
- Wie met een AI praat, moet dat sinds 2 augustus 2026 kunnen weten (EU AI-verordening, artikel 50). [Z] [Goodwin](https://www.goodwinlaw.com/en/insights/publications/2026/08/alerts-technology-dpc-eu-ai-act-transparency-obligations-now-in-force)
- Reclamemail zonder voorafgaande toestemming mag in België naar **onpersoonlijke adressen van rechtspersonen** (zoals info@, als duidelijk is dat het om een rechtspersoon gaat), voor aanbod dat op rechtspersonen gericht is, met een gratis afmeldmogelijkheid. Persoonlijke werkadressen vallen daar niet onder. [G] [KB van 4 april 2003](https://www.ejustice.just.fgov.be/eli/arrete/2003/04/04/2003011238/justel). Voor ontvangers in Albanië of Kosovo gelden andere regels; die heb ik niet onderzocht.
- Automatisch bieden op freelanceplatformen: de regels van Upwork kon ik niet lezen. Aanbieders van biedsoftware schrijven zelf dat versturen zonder menselijke klik verboden is. [Z, niet geverifieerd] [GigUp](https://giguphq.com/blog/upwork-ai-proposals-banned-2026). Ga uit van: een mens verstuurt.

## 3. De drie afdelingen

| | 1. Online Opdrachten | 2. Internationale Handel | 3. Zakelijke Bemiddeling |
| --- | --- | --- | --- |
| Publiek merk | online merk | handelsmerk | handelsmerk |
| Aanbod | websites, teksten; later documentordening | machines en voertuigen zoeken of verkopen, België en Balkan | partner of leverancier zoeken voor een zakelijke vraag in de bouw |
| Verdienmodel [C] | vaste projectprijs | zoekvergoeding plus succesvergoeding | vaste vergoeding per aanvaarde partnerselectie |
| Eigen kapitaal | vrijwel nul | laag, zolang je niet zelf koopt | vrijwel nul |
| Eerste omzet | snelst [A] | traag [A] | middel [A] |
| Wat al klaar is | de agency en de websitesessie bouwen al merksites | Kosovo-gespreksblad, TED-bron, dossiers | KBO-register en bouwkennis van GevelZorg |
| Grootste risico | prijsdruk, klant betaalt niet, eindeloze correcties | fraude, verkeerde goederen, invoerregels, geen echte koper | vergoeding niet afdwingbaar, aansprakelijkheid voor de gekozen partner |
| Maatregel | vaste afbakening, 50% voorschot, max. 2 correctierondes [A] | geen geld door jouw rekening, keuring vóór betaling | schriftelijk mandaat, geen garantie op uitvoering door de partner |

**Waarom die drie.** Online Opdrachten kan zonder voorraad of buitenlandse regels geld opleveren. Internationale Handel is je prioriteit en past bij de samenwerking met Tali Group. Connect gebruikt hetzelfde bewijsdossier als handel (vraag, kandidaat, controle, vergoeding), dus het kost weinig extra.

**Let op bij Connect:** koppel in eerste fase Belgische vraag aan Belgische uitvoerders, of aan **levering van goederen** uit Kosovo. Werknemers van een buitenlandse werkgever in België inzetten vraagt vooraf een Limosa-melding ([Z] [Securex](https://www.securex.be/nl/lex4you/werkgever/themas/verplichtingen-werkgever/limosa/welke-gegevens-moet-de-limosa-bevatten) · [FOD Werkgelegenheid](https://werk.belgie.be/nl/themas/internationaal/detachering/begrip-en-formaliteiten/formaliteiten-die-moeten-worden-vervuld)); voor werknemers uit Kosovo komen mogelijk verblijfs- en arbeidsvergunningen kijken. Dat heb ik niet uitgezocht.

### De zeven die wachten

| Afdeling | Waarom nu niet |
| --- | --- |
| Dropshipping | 25 kandidaten gescreend, nul vrijgegeven [C] |
| Prijsvergelijking / affiliate | verdient pas bij veel bezoekers; die zijn er niet |
| Handelsvoorraden | vraagt inkoopkapitaal en opslag |
| Bedrijfsadministratie | klantgegevens en verwerkersovereenkomst nodig; boekhouding voor derden is gebonden aan erkenning ([Z] [Partena](https://www.partena-professional.be/nl/node/21538), precieze grens laten bevestigen). Documentordening kan later als klein extra aanbod. |
| Softwareontwikkeling | lange doorlooptijd, eerst een betalende klant |
| Digitale producten | één product klaar, koopbereidheid niet getoetst [C] |
| B2B Verkoopdiensten | namens klanten mailen vraagt mailinfrastructuur en regels die er niet zijn |

## 4. Opbrengst per euro

Niemand kan eerlijk zeggen wat een euro AI hier opbrengt: er is nog geen enkele verkoop gemeten. Onderstaande is een **rekenvoorbeeld, geen prognose**. Alle prijzen van ons zijn voorstellen die jij moet vaststellen [A].

Formule: *ontvangen vergoeding zonder btw ÷ (AI-kosten + directe kosten)*. Jouw uren tel je apart.

Aanname: deze drie samen krijgen USD 1 per dag, ongeveer USD 30 per maand.

| Scenario per maand | Ontvangen | AI-kosten | Opmerking |
| --- | ---: | ---: | --- |
| Niets verkocht | €0 | USD 30 | reëel in maand 1 |
| Online: 1 eenvoudige site aan €500 | €500 | USD 30 | €500 is de onderkant van de gevonden marktrange |
| Online: 3 sites aan €500 | €1.500 | USD 30 | vraagt oplevercapaciteit en jouw controle |
| Handel: zoekvergoeding €250, geen deal | €250 | USD 30 | bedrag is een voorstel |
| Handel: €250 plus 5% op een machine van €20.000 | €1.250 | USD 30 | percentage en machineprijs zijn aannames |
| Connect: 2 aanvaarde selecties aan €250 | €500 | USD 30 | bedrag is een voorstel |

Marktprijzen websites in België, van aanbieders zelf en dus gekleurd [Z]: eenvoudige one-pager ongeveer €500 tot €1.500, kmo-site van 5 tot 10 pagina's ongeveer €1.500 tot €3.500 excl. btw. [Publi4U](https://www.publi4u.be/kennisbank/wat-kost-een-website-laten-maken/) · [Dysign](https://dysign.be/wat-kost-een-website-laten-maken/) · [Digimi](https://digimi.be/webontwikkeling/website-laten-maken-prijs/). Voor copywritingtarieven en voor commissies bij machinebemiddeling vond ik **geen bruikbare bron**.

De rem is niet het AI-budget maar het aantal echte klanten en jouw tijd voor controle, keuring en contracten.

## 5. Handel: drie modellen vergeleken [A]

| | Bemiddeling met commissie | Kopen en doorverkopen | Advertentie- of leadplatform |
| --- | --- | --- | --- |
| Marge per deal | laag tot middel | hoger, maar ook verlies mogelijk | zeer klein per advertentie |
| Kapitaal | vrijwel nul | aankoop, transport, btw-voorfinanciering | bouw en verkeer, structureel |
| Risico | niet betaald worden, omzeild worden | schade, fraude, onverkoopbare voorraad, waarborg | geen bezoekers; concurrentie met Mascus e.a. |
| Werk | zoeken, controleren, begeleiden | alles, plus opslag en verkoop | doorlopend aanbod en kopers werven |
| Geschikt om te starten | **ja** | nee, pas na meerdere geslaagde deals met aanbetaling van de koper | nee |

**Zo werkt de bemiddeling**
1. Koper (of verkoper) tekent een zoekopdracht: specificatie, budget, termijn, bestemming.
2. Zoekvergoeding vooraf. Dat filtert vrijblijvende vragers.
3. Maximaal drie kandidaten met bewijsstukken.
4. Commissie schriftelijk: wie betaalt, op welk bedrag, wanneer opeisbaar, wat bij annulering.
5. Koper betaalt de **verkoper** rechtstreeks. Jij factureert alleen je vergoeding.

Bemiddel in naam van de opdrachtgever. Wie in eigen naam koopt en verkoopt voor andermans rekening, wordt voor de btw mogelijk als koper en verkoper behandeld: **laat dit door de boekhouder bevestigen** [A].

Beslis eerst **welke onderneming factureert**: de Belgische of Tali Group Sh.p.K. Dat bepaalt btw, contract, aansprakelijkheid en waar de vergoeding binnenkomt.

## 6. Productgroepen

| Groep | Waarom wel | Voorwaarden en risico |
| --- | --- | --- |
| **1. Bouwmachines en intern transport** (minigravers, graafmachines, heftrucks, hoogwerkers) | herkenbaar met serienummer en draaiuren; hoge stukwaarde draagt transport; voor Albanië en Kosovo vond ik geen leeftijdsgrens voor machines (niet bevestigd) | keuring ter plaatse, eigendomsbewijs, CE-documenten, uitzonderlijk transport |
| **2. Vrachtwagens en bestelwagens** | duidelijke documenten, grote tweedehandsmarkt | emissie- en leeftijdsgrenzen in het bestemmingsland eerst controleren |
| **Onderzoeksspoor: staalconstructies Balkan naar België** | sluit aan op Tali Group en Belgische bouwvraag | pas na één controleerbare fabrikant met EN 1090-certificaat en referentie. Het bestaande Kosovo-dossier noemt [Eurometal](https://eurometal-ks.com/) in Ferizaj als kandidaat, niet geverifieerd [C] |

**Niet starten met grondstoffen**

*Hooi.* Notering 24-11: €180 tot €195 per ton af boerderij. [G] [Landbouwleven](https://www.landbouwleven.be/markten/granen/belgie-hooi). Vrachtvervoer in Europa: ongeveer €1,10 tot €1,90 per km volle lading, vóór brandstoftoeslag en grenskosten (gemiddelden 2025) [Z] [Trans-Road](https://www.trans-road.com/en/freight-rates/cost-per-km-europe). Met een **aangenomen** 2.000 km en 20 ton per vracht is dat €2.200 tot €3.800, dus €110 tot €190 per ton: ongeveer **55 tot 105% van de waarde van het hooi**. Daar komen nog registratie bij het FAVV als diervoederbedrijf (zelf na te vragen) en invoereisen bij. Export naar de Balkan loont op deze cijfers niet.

*Metaalschroot.* Handelaar en makelaar in afvalstoffen moeten zich in Vlaanderen bij OVAM registreren. [G] [Vlaanderen](https://www.vlaanderen.be/registratie-als-inzamelaar-handelaar-of-makelaar-van-afvalstoffen). Contant betalen voor oude metalen is verboden sinds 31 maart 2024, met boetes van €250 tot €225.000 (begrensd op 10% van de verboden betalingen). [G] [Jubel](https://www.jubel.be/einde-aan-cash-for-scrap-geen-contante-uitbetalingen-meer-door-schroothandelaars-sinds-31-maart-2024/). Vanaf 21 mei 2027 gelden strengere regels voor uitvoer van afval naar niet-OESO-landen. [Z] [Europese Commissie](https://environment.ec.europa.eu/topics/waste-and-recycling/waste-shipments_en) · [toelichting Dublin](https://www.dublincity.ie/sites/default/files/2025-09/wsr_2024_1157_briefing_notice.pdf). Wat dat voor Albanië en Kosovo betekent, is niet gevonden.

*Hout.* De EU-ontbossingsverordening geldt vanaf 30 december 2026; voor sommige kleine ondernemingen pas 30 juni 2027, maar niet voor wie met producten onder de oude houtverordening werkt. [Z] [EY](https://taxnews.ey.com/news/2026-0237-eu-deforestation-regulation-application-postponed-to-30-december-2026) · [Europese Commissie](https://trade.ec.europa.eu/access-to-markets/en/news/delay-until-december-2026-and-other-developments-implementation-eudr-regulation)

## 7. Waar aanbod en kopers vandaan komen

| Kanaal | Gebruik | Wat ik over kosten vond |
| --- | --- | --- |
| [Machineseeker](https://www.machineseeker.com/tariffs/) [G] | aanbod zoeken, later adverteren | eenmalige verkoper: €99 per advertentie per maand bij 1 advertentie, looptijd 3 maanden met automatische verlenging. Handelaar: 1 advertentie €79 per maand, 12 maanden. Netto, voor nieuwe klanten. |
| [Mascus](https://www.mascus.de/faq) | aanbod en kopers van machines | volgens zoekresultaat: ook particulieren, betalend, 60 dagen. Pagina zelf gaf geen tekst; prijzen niet gevonden. [Z] |
| [TruckScout24](https://www.truckscout24.com/tariffs) | vrachtwagens | handelaarstarieven €49 tot €3.999 per maand volgens zoekresultaat; prijslijst gaf een fout. Niet geverifieerd. [Z] |
| [Machineryline](https://machineryline.info/conditions.php) | vrachtwagens en machines | losse en PRO-advertenties, geen prijzen gepubliceerd [G] |
| [2dehands](https://www.2dehands.be/) | lokaal aanbod | zakelijke tarieven niet gevonden |
| [Troostwijk](https://service.troostwijkauctions.com/hc/en-us/articles/12076456121756-What-costs-are-added-to-my-bid) | veilingaanbod | opgeld in procenten per land, plus btw en soms vaste kosten; geen percentage op die pagina [G] |
| Ritchie Bros | veilingaanbod | kosten niet gevonden |
| [TED](https://ted.europa.eu/) | openbare aanbestedingen als koopvraag; al ingebouwd [C] | geen kosten geregistreerd |
| [Machineseeker Albanees](https://www.machineseeker.al/) | zichtbaarheid bij Albaneestalige kopers | geen vraagcijfers [Z] |
| Netwerk van Tali Group | **eigenlijke bron van kopers in de Balkan** | nog niet aangetoond |
| KBO-register en B2B-team | Belgische aannemers als koper en verkoper | geen extra datakost bekend |

Over de vraag: machines en elektrisch materiaal waren 13,2% van de Kosovaarse invoer ([Z] [trade.gov](https://www.trade.gov/country-commercial-guides/kosovo-market-overview)); dat cijfer zegt niets over tweedehands. Cijfers over vraag naar gebruikte machines in Albanië of Kosovo heb ik **niet gevonden**. De eerste toets is daarom: **levert Tali Group binnen 30 dagen drie schriftelijke koopvragen met budget?** [A]

Bij zoeken en vergelijken niet automatisch van platformen kopiëren zonder hun voorwaarden te controleren; dat heb ik niet gedaan.

## 8. Recht en praktijk (België en EU)

Controleer elk punt per concreet dossier met boekhouder en douanevertegenwoordiger.

### Btw en facturen
| Onderwerp | Regel |
| --- | --- |
| Margeregeling | keuze per handeling, voor wederverkopers in eigen naam, bij aankoop van een niet-belastingplichtige, iemand zonder aftrekrecht of een andere margehandelaar. Niet voor nieuwe of gerenoveerde goederen. Geen btw apart op de factuur, vaste vermelding, aankoop- en vergelijkingsregister. [G] [FOD Financiën](https://finance.belgium.be/en/node/222) (pagina zonder datum). Niet relevant zolang je alleen bemiddelt. |
| Uitvoer buiten EU | vrijgesteld mits bewijs dat de goederen de EU verlaten hebben (uitvoeraangifte, vervoersdocumenten). [Z] [Unizo](https://www.unizo.be/advies/wat-indien-een-buitenlandse-klantleverancier-geen-btw-hoedanigheid-heeft) |
| Levering binnen EU | bewijs van vervoer, bijvoorbeeld CMR [Z]; controleer daarnaast het btw-nummer in VIES [A] |
| E-facturatie | sinds 1 januari 2026 verplicht tussen Belgische btw-plichtigen [Z] [VLAIO](https://www.vlaio.be/nl/nieuws/verplichte-e-facturatie-voor-bedrijven-vanaf-2026-opleiding-en-softwarepakketten) |

### Voertuigen
- Verkoop van een tweedehands auto of lichte bestelwagen: Car-Pass verplicht, hoogstens 2 maanden oud; niet bij een koper die vakman is. Ook een buitenlandse particulier moet hem krijgen. [G] [Car-Pass](https://www.car-pass.be/nl/faq)
- Tweedehandskeuring bij verkoop binnen België verdwijnt vanaf 1 januari 2027; voor ingevoerde voertuigen blijft ze. [G] [Vlaanderen](https://www.vlaanderen.be/technische-keuring-van-voertuigen/keuring-van-tweedehandsvoertuigen-bij-verkoop-tweedehandskeuring)
- Exportplaat, uitschrijving bij DIV en uitvoeraangifte per voertuig navragen; geen volledig officieel overzicht gevonden.
- Verkoop aan consumenten brengt wettelijke waarborg mee (duur hier niet gecontroleerd). **Advies: alleen zakelijk verhandelen.** [A]

### Bestemmingslanden
| Land | Gevonden | Zekerheid |
| --- | --- | --- |
| Kosovo | personenwagens ouder dan 10 jaar of onder Euro 4 mogen niet binnen; vrachtwagens niet uitdrukkelijk genoemd [G] [Douane Kosovo](https://dogana.rks-gov.net/Individs/Index?individId=1079) | auto's goed, vrachtwagens onbekend |
| Kosovo | btw 18% (8% voor basisgoederen); 10% recht voor landen zonder akkoord; EU-industrietarieven volgens het akkoord volledig afgebouwd in 2026 [G] [trade.gov, 6-2-2026](https://www.trade.gov/country-commercial-guides/kosovo-import-tariffs) | secundair; oorsprongsbewijs laten controleren |
| Albanië | grens van ongeveer 10 jaar voor personenwagens en 15 jaar voor bedrijfsvoertuigen; bronnen spreken elkaar tegen over de Euronorm [Z] [KOHA](https://www.koha.net/en/auto/hyn-ne-fuqi-vendimi-ndalohet-importi-i-automjeteve-me-mbi-10-vjet-perdorim-ne-shqiperi) · [Periskopi](https://www.periskopi.com/en/The-import-of-vehicles-older-than-10-years-is-prohibited.-The-average-age-of-vehicles-in-Albania-is-20-years./) | **onzeker, eerst bij douane bevestigen** |

### Invoer en producteisen
- **Machines:** vanaf 20 januari 2027 geldt Machineverordening 2023/1230 zonder overgangsperiode naast de oude richtlijn. [Z] [Wolters Kluwer](https://www.wolterskluwer.com/nl-be/expert-insights/machinery-regulation). Wie van buiten de EER invoert en onder eigen naam op de markt brengt, draagt fabrikantplichten. [Z] [KVK](https://www.kvk.nl/internationaal/machines-importeren/)
- **Bouwproducten:** een importeur controleert technische documentatie, CE-markering en prestatieverklaring, zet zijn gegevens op product of document en houdt een klachtenregister bij. [G] [FOD Economie](https://economie.fgov.be/en/themes/enterprises/specific-sectors/construction/construction-products/regulation-eu-20243110/economic-operators-obligations). Stalen constructiedelen vragen EN 1090-1 voor CE. [Z] [Kiwa](https://www.kiwa.com/be/nl-be/diensten/certificering/en-1090-1-ce-marking-steel-and-aluminum-constructions/)
- **CBAM:** boven 50 ton CBAM-goederen (onder meer ijzer, staal, aluminium) per invoerder per jaar is een toelating nodig. [G] [Europese Commissie](https://taxation-customs.ec.europa.eu/carbon-border-adjustment-mechanism/cbam-definitive-regime_en). Goederencode laten bevestigen.
- **Ruslandsancties:** voor bepaalde goederen naar derde landen moet het contract wederuitvoer naar Rusland verbieden. Per goederencode controleren. [Z] [EU SME Centre](https://www.eusmecentre.org.cn/publications/eu-sanctions-against-russia-practical-implementation-of-the-no-russia-clause/)

### Transport, keuring, betaling en fraude
Gekende patronen: valse advertenties met abnormaal lage prijzen, vragen om voorschot via geldtransfer, valse betaalbewijzen. [Z] [Federale politie](https://www.fedpol.prd.cms.fgov.be/5388/sites/5388/files/media/file/2025-05/Aankoop%2C%20verkoop%2C%20verhuur%20fraude%20of%20valse%20webshop_NL.pdf) · [AutoScout24](https://www.autoscout24.be/nl/informeren/advies/veiligheid/frauduleuze-advertenties-en-phishing/) · [valse bankschermen](https://www.autoscout24.be/nl/informeren/advies/veiligheid/verkopers-pas-op-nieuwe-soort-fraude)

**Vaste controle vóór elke betaling** [A]
1. Onderneming nagekeken in een officieel register, en teruggebeld op een zelf opgezocht nummer.
2. Serienummer of chassisnummer, eigendomsbewijs en openstaande financiering gecontroleerd.
3. Fysieke keuring door een mens of een erkende keurder, met gedateerde foto's.
4. Rekeningnummer telefonisch bevestigd; wijziging per mail = stoppen.
5. Betaling rechtstreeks van koper naar verkoper; goederen pas weg na ontvangst op de bank, nooit op een schermafbeelding.
6. Vooraf afgesproken: leveringsvoorwaarde (Incoterm met plaats), verzekering, wie laadt, wie de CMR en het uitvoerbewijs bewaart.

Transportprijzen voor een dieplader naar de Balkan vond ik niet; een dieplader zou 50 tot 80% duurder zijn dan een gewone trailer ([Z], één commerciële bron: [Gokay](https://www.gokaytransport.com/en/blogs/uluslararasi-nakliye)). Vraag per dossier een offerte.

## 9. Wie doet wat

| AI-team | Mens (jij, Bledi of een derde) |
| --- | --- |
| aanbod en vraag zoeken, dubbels weren | opdrachtgever en tegenpartij verifiëren |
| prijsvergelijking met bron en datum | keuring ter plaatse |
| advertentie-, offerte- en websiteteksten (NL, EN, concept Albanees) | Albaneestalige controle en gesprekken |
| prospecten en mailconcepten | goedkeuren en (voorlopig) versturen |
| opvolgdatums, ontbrekende documenten opsommen | contracten, btw, douane |
| fraudesignalen markeren | betalen, ontvangen, beslissen |

## 10. Plan voor 30 dagen en stopregels [A]

| Week | Actie |
| --- | --- |
| 1 | jij beslist: factuurpartij, namen, prijzen, mailbox, verzendregels. AI-tegoed na 15-12 regelen of werk stilleggen. |
| 1–2 | online: drie vaste pakketten met afbakening; site als concept. Handel: opdrachtformulier en commissieafspraak op papier. |
| 2–4 | online: aanbod aan bekende contacten (door jou). Handel: Tali verzamelt koopvragen. Connect: één echte Belgische vraag. |

Stoppen of bijsturen na 60 dagen als: geen betalende onlineklant, geen drie schriftelijke koopvragen, of geen enkel ondertekend mandaat.

## 11. Alleen jij kunt dit

1. Factuurpartij en bewijs dat Tali Group actief is.
2. Prijzen, zoekvergoeding, commissie en verdeling met Bledi, **schriftelijk**.
3. Mailbox per merk en concrete verzendregels.
4. AI-tegoed na 15 december en eventuele afdelingslimieten.
5. Boekhouder (btw, margeregeling, bemiddeling) en douanevertegenwoordiger.

## 12. Niet geverifieerd

Tarieven van Mascus, TruckScout24, 2dehands en veilingen; commissies bij machinebemiddeling; vraag in Albanië en Kosovo; Kosovaarse regels voor vrachtwagens; Albanese invoerregels; FAVV-eisen voor hooi-uitvoer; DIV-procedure bij export; beroepsregels voor administratie; arbeidsvergunningen voor Kosovaarse werknemers; platformregels van Upwork en Fiverr.
