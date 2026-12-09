# Welke AI zit achter de agency, en hoe maken we ze beter (29 november 2026)

Vraag van Brecht: zitten daar de juiste AI achter, kunnen ze menselijker en echt slim, zodat ze zelf een machtige agency bouwen?

Kort antwoord: de modellen zijn goed genoeg. Het probleem zat in hoe we ze aanstuurden. Ze schreven als een voorzichtige jurist in plaats van als een collega die verkoopt. Dat is nu verbeterd zonder extra kosten. Een agency die volledig zelf groeit, kan het niet worden: verzenden, publiceren, betalen en koppelingen blijven jouw beslissing, en dat is ook de bedoeling.

## 1. Wat er nu achter zit

| Wie | Model | Prijs per miljoen tokens (in / uit) | Gemiddeld per opdracht |
|---|---|---|---|
| Directeurs, managers, kwaliteitscontrole | gpt-6-sol | USD 2 / USD 10 | ± USD 0,038 |
| Specialisten, mails, kantoorwerk, initiatieven, gesprekken, IronDeal | gpt-6-luna | USD 0,10 / USD 0,50 | ± USD 0,002 tot 0,014 |
| Webonderzoek (hoogstens 3 zoekopdrachten) | gpt-6-luna met web search | plus USD 10 per 1.000 zoekopdrachten | ± USD 0,01 tot 0,04 |
| Spraak | gpt-realtime-2.1-mini | | apart begrensd |

Bron prijzen: OpenAI, developers.openai.com/api/docs/pricing (Standard, gelezen 29 november 2026). Ze komen overeen met de tarieven die de agency al rekent in `src/lib/budget.ts`.

Instellingen: denkniveau (reasoning) "laag" voor iedereen, hoogstens 8.000 uitvoertokens per antwoord, één beurt. Elke ronde krijgt: de bedrijfsgegevens, het advertentieplafond, de eigen werkhouding, de laatste 3 eigen herinneringen, de opdracht, het werk van teamgenoten en de CRM-stand.

Kosten (lokale kopie, 16 tot 28 november): USD 6,53 in totaal, waarvan 80 procent naar gpt-6-sol. Per werkdag tussen USD 0,36 en 0,80. Plafond: USD 2 per Belgische dag. Er is dus ruimte.

## 2. Wat de meting op 278 opgeslagen resultaten toont

De lokale database bevat alleen GevelZorg-resultaten tot 28 november (gedateerde kopie). Merken en Ventures hebben er nog geen resultaten.

1. **Te veel voorbehoud.** Gemiddeld 16 keer "geen" en 13 keer "niet" per rapport. Mediaan 5,3 voorbehoudwoorden per 100 woorden; 271 van 278 rapporten zitten boven het doel van ongeveer 2. Voorbeeld van de B2B-kwaliteitscontrole: "Ik heb geen websites, registers of CRM geraadpleegd en niets geregistreerd of verzonden."
2. **Openen met wat niet gebeurde.** Het eindrapport van de directeur begint met wat het niet bewijst, niet met wat klaar is.
3. **Stilzitten.** De B2B-manager koos in zijn eigen initiatiefronde "geen actie" omdat een volledige CRM-export ontbrak.
4. **Bronnen weg.** 273 van 278 rapporten tonen "geen externe bronverwijzingen", ook wanneer de website wel gelezen was. De AI schreef bronnen als zin ("Officiële website, https://www.gevelzorg.be/ (geraadpleegd ...)") en de controle zocht alleen exacte URL's. In 206 rapporten werden zo bronnen geschrapt.
5. **Geheugen gaf blokkades door.** Het geheugen bewaarde de lijst beperkingen ("Geen juridische of privacybeoordeling uitgevoerd" stond er 6 keer). Elke volgende ronde las dus vooral waarom iets niet kon.
6. **Iedereen dacht de hoofddirecteur te zijn.** Elke medewerker kreeg als eerste zin "Jij bent de algemene AI hoofddirecteur van Agency De Lille", ook de closer van KeukensVoordeel.
7. **Introductiemails zonder haakje en zonder vraag.** Voorbeeld: "Voor renovatie- en residentiële projecten kan gevelwerk een afzonderlijk onderdeel van de uitvoering zijn." Geen verwijzing naar hun eigen werk, geen duidelijke vraag, ondertekend met alleen "GevelZorg".

Kwaliteitsscore van de oude rapporten (nieuwe meter, 0 tot 100): gemiddeld 65; 35 rapporten onder 50.

## 3. Wat nu verbeterd is (geen extra kosten)

1. **Eigen naam en rol.** Elke medewerker spreekt als zichzelf ("Je bent Tom Verhaegen, Closer bij KeukensVoordeel"). Alle harde regels blijven. De AI blijft eerlijk dat hij een AI is.
2. **Werkstijl en merkstem.** Begin met het resultaat, kort en concreet, voorbehoud één keer, geen ambtelijke woorden, geen streepjes in klantteksten. Per merk een eigen toon (GevelZorg: vakman; Voordeel-merken: kwaliteit aan een voordelige prijs; Ventures: rekent alles door).
3. **Zelfcontrole in elke opdracht.** Staat het belangrijkste vooraan, is elke stap concreet, herhaal ik niets, klopt elk feit.
4. **Kwaliteitsmeter.** Elk nieuw resultaat krijgt een score en wordt zichtbaar in de activiteit ("Resultaat opgeslagen: ... (kwaliteit 82/100)").
5. **Gedeeld teamgeheugen van wat werkte.** Elk rapport geeft één les ("wat werkte of wat doe ik volgende keer anders"). Alleen bruikbare lessen worden bewaard en ook aan teamgenoten getoond; blokkadelijsten niet meer.
6. **Bronnen kloppen weer.** Een bron telt als de URL echt gelezen is, ook als de AI hem in een zin schreef. Bronnen die de opdracht echt las, staan er altijd bij.
7. **Betere introductiemails.** Openen met een haakje uit hun eigen werk, één of twee passende diensten, één duidelijke vraag, hoogstens 90 woorden, ondertekend met Brecht, GevelZorg, +32 470 98 70 76, info@gevelzorg.be. Streepjes worden er automatisch uitgehaald.
8. **Controleur en directeur.** De controleur kijkt ook naar bruikbaarheid en geeft per medewerker één verbeterpunt. De directeur begint met wat klaar is en wat jij moet beslissen. Managers kiezen bij ontbrekende toegang ander nuttig werk in plaats van niets.

Getest: 8 nieuwe tests plus de bestaande motortests (agency 10/10, teamgroei 7/7, commercieel 11/11, kantoorwerking 8/8, IronDeal 7/7, postvak 13/13) en de typecontrole. Het echte effect zie je pas na de eerste rondes online: vergelijk dan de kwaliteitsscore met de 65 van nu.

## 4. Wat jij kunt beslissen (kost extra)

Gerekend met de prijzen hierboven en het werkelijke volume van de voorbije week. Alles blijft binnen het plafond van USD 2 per dag.

| Voorstel | Wat het doet | Extra per dag | Mijn advies |
|---|---|---|---|
| A. Herschrijfronde voor zwakke rapporten | Een rapport met score onder 50 laat gpt-6-luna één keer herschrijven | ± USD 0,01 | Ja, beste winst per euro |
| B. Meer bronnen per onderzoek | 6 in plaats van 3 zoekopdrachten voor opspoorder en benaderingsonderzoeker | ± USD 0,15 tot 0,25 | Ja, meer echte bedrijven per ronde |
| C. Dieper nadenken bij planning en controle | Denkniveau "midden" alleen voor managers, controle en directeur (gpt-6-sol) | ± USD 0,08 tot 0,16 | Ja, na een week met de gratis verbeteringen |
| D. Sterkste model voor het eindrapport | gpt-6-astra (5 keer duurder dan sol) alleen voor het eindrapport van de directeur | ± USD 0,45 | Nee, nu niet: het probleem was de aansturing, niet de denkkracht |

A, B en C samen: ± USD 0,25 tot 0,40 per dag extra, dus ongeveer USD 0,60 tot 1,20 per dag in totaal. Geen andere provider, geen opwaardering, geen betaalde fallback. Antwoord gewoon "A", "A en B" of "A, B en C" en het wordt ingebouwd met tests.

Let op: het tegoed van USD 98 is volgens de laatste controle (16 november) geldig tot 15 december 2026.

## 5. Besluit van Brecht (29 november, ±03.15)

A, B en C: ja. Ingebouwd en getest dezelfde nacht, gaat mee bij de overstap van 30 november.

1. **B:** de opspoorder en de benaderingsonderzoeker (GevelZorg en alle merken) doen voortaan hoogstens 6 webzoekopdrachten per onderzoek in plaats van 3, en mogen tot 12 resultaten teruggeven. Andere rollen blijven op 3. De kostencontrole boekt een onbekend aantal voorzichtig als 6.
2. **C:** directeurs, managers en de kwaliteitscontrole denken op niveau "midden" wanneer ze op gpt-6-sol werken. Hun antwoordlimiet ging van 8.000 naar 12.000 tokens, omdat denkwerk meetelt. Alle andere medewerkers blijven op "laag".

3. **A (besluit 29 november ±03.25):** een rapport met een score onder 50 wordt één keer herschreven door gpt-6-luna, zonder geheugen en met dezelfde inhoud. De nieuwe versie blijft alleen als ze beter scoort; bij een fout of het dagplafond blijft het origineel. Zichtbaar in de activiteit als "herschreef een zwak rapport: kwaliteit X naar Y". Kost ongeveer USD 0,002 per herschrijving.
