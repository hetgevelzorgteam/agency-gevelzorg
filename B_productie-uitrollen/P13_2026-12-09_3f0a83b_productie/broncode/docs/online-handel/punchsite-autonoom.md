# PunchSite autonoom: wat echt nodig is (29 november 2026, avond)

Gemaakt door code lezen en punchsite.be openen. Er is niets gebouwd, getest, verstuurd of gewijzigd (behalve dit bestand). De studiocode is vannacht werk in uitvoering van een andere chat: regelnummers kunnen verschuiven.

## Kort

1. **Een bestelling komt vandaag niet vanzelf binnen.** `punchsite.be/api/bestel` geeft `mail: false` en `actief: false` (live gecontroleerd). De klant moet zelf mailen, en die mail herkent de agency niet als bestelling.
2. **De AI-lijn start alleen na een Mollie-betaling.** Er is geen Mollie-account en geen knop in de agency om een overschrijving als betaald te markeren.
3. **De studio staat alleen op deze pc**, niet vastgelegd in Git. Volgens de coördinatiesessie gaat de agency op 29 november 's avonds online met commit ae82486: de studio zit daar niet in. F2 en F8 (deel 1) zitten er wel al in, en F1 gedeeltelijk (de AI start op het mailonderwerp; nog zonder klantmail).
4. **De studio levert nog niet wat de site belooft** (menselijke controle, contactformulier, foto's, correctierondes, 35 pagina's).
5. **Kortste weg naar de eerste euro is met de hand:** mailwachtwoord, eigen netwerk aanschrijven, factuur in Billit, overschrijving. Daarvoor hoeft niets groots gebouwd te worden.
6. **AI is niet de kostenpost** (centen per bestelling). Jouw uren, klantcontact en advertenties zijn dat wel. Het AI-tegoed vervalt op **15 december 2026**.

## 1. Eerst herstellen: fouten die uit de code blijken

Gevonden door lezen, niet door uitvoeren. Elke fout verdient een test vóór de herstelling.

| # | Wat er misgaat | Gevolg | Waar |
| --- | --- | --- | --- |
| F1 | "Betaald" wordt afgeleid uit het **onderwerp van de mail**. Ook als de Mollie-controle faalt of het een testbetaling is, vertrekt "We hebben uw betaling goed ontvangen" en start de AI. Alleen de factuur wordt tegengehouden | gratis werk en klantmails op een vervalste mail of testbestelling (of vervalsing de inbox haalt, is niet nagekeken) | [punchsite-orders.ts](../../src/lib/punchsite-orders.ts) regels 47 tot 54 |
| F2 | Staat automatische overdracht aan, dan kan een **nog niet betaalde** bestelmail aan jou worden overgedragen. Daarna geldt die klant als "door Brecht overgenomen" en wordt de latere betaalmelding genegeerd: geen factuur, geen studio | betaalde klant verdwijnt uit de lijn | [communications.ts](../../src/lib/communications.ts) regels 262, 379, 495 |
| F3 | Antwoordt de klant (vragen, foto's), dan gaat dat niet naar de studio. Met overdracht aan worden daarna ook testview, live-mail en bon geannuleerd | lijn stopt bij normaal klantgedrag | communications.ts regels 249, 495, 525 |
| F4 | Mail groter dan 256 kB wordt niet gelezen en als "automatisch" weggezet; bijlagen worden nooit bewaard | foto's en logo komen nooit binnen | [mail-transport.ts](../../src/lib/mail-transport.ts) regels 91 tot 99 |
| F5 | "Foto van de klant [nog aan te leveren]" staat altijd op de startpagina, **ook in de bestanden voor de live site**. De controle houdt open plekken niet tegen | onaffe site kan online | [punchsite-render.ts](../../src/lib/punchsite-render.ts) regel 43 |
| F6 | "Ik wil iets anders" van de klant, of tweemaal afgekeurd: status "wacht op Brecht", en het scherm heeft **geen knop** om te herwerken, goed te keuren of opnieuw te sturen | doodlopende bestelling | [punchsite-studio.ts](../../src/lib/punchsite-studio.ts) regels 305 en 341; [route.ts](<../../src/app/api/agency/[...path]/route.ts>) regels 75 tot 81 |
| F7 | De twee AI-controleurs zien alleen de eerste 14.000 tekens van de website | latere pagina's van een grote site worden niet nagekeken | punchsite-studio.ts regels 118 en 124 |
| F8 | Per verzendronde worden alleen de 4 oudste goedgekeurde berichten bekeken. Berichten van een niet verbonden mailbox blijven vooraan staan | vier wachtende studiomails kunnen **alle gewone** uitgaande mail van de agency blokkeren (overdrachten aan jou gaan voor) | communications.ts regels 515 en 542 |

Risico, niet gemeten: een site van 12 pagina's moet in één antwoord van hoogstens 8.000 tokens en binnen 70 seconden. Mislukt dat met onzeker verbruik, dan blokkeert de budgetbewaking **alle** betaalde AI in de agency tot iemand het afstemt ([budget.ts](../../src/lib/budget.ts) regels 31 en 32).

## 2. De klantreis

**Werkt** = live gecontroleerd. **Niet actief** = code bestaat, iets ontbreekt om te draaien. **Ontbreekt** = niet gebouwd.

| Stap | Stand | Wat er precies is of niet is |
| --- | --- | --- |
| Klanten vinden | Ontbreekt | Plan in [advertenties-punchsite.md](advertenties-punchsite.md). Geen meting, advertentiegeld €0 tot de eerste betaalde bestelling |
| Website en prijzen | **Werkt** | punchsite.be: pagina's geven 200, indexeerbaar. €175, €219, €299; 3D €50, film €99, Ads €179, regiopagina €19, excl. btw |
| Bestelformulier | **Werkt**, verzending niet | `/bestellen` live. Zonder mailwachtwoord opent het mailprogramma van de klant, onderwerp "Bestelling [bedrijf]" zonder bestelnummer |
| Bestelling in de agency | Niet actief | Herkent alleen "Bestelling PS…" van een eigen domein. Mailbox niet verbonden. Alias bestellingen@punchsite.be staat niet bij de gemaakte aliassen. Niet getest of Gmail een mail van jezelf aan je eigen alias in de Inbox zet |
| Online betalen | Niet actief | Mollie in de websitecode; geen account of sleutel |
| Overschrijving verwerken | Ontbreekt | Onbetaald = wacht op jou; geen knop "betaald" |
| Bevestiging klant | Niet actief | Vaste tekst klaar. Zie F1. Met Mollie krijgt de klant er twee (website en agency) |
| Factuur (pdf) | Niet actief | Alleen na controle bij Mollie, doorlopende nummers. Mislukt de controle, dan geen automatische nieuwe poging. Geen scherm voor een handmatige factuur, geen creditnota. RPR en IBAN van de verkoper zijn leeg: boekhouder laten nakijken |
| Wettelijke e-factuur (Peppol) | Ontbreekt in de keten | Sinds 1 januari 2026 verplicht tussen Belgische btw-plichtigen ([bron](https://einvoice.belgium.be/en/article/structured-electronic-invoices-between-companies-are-compulsory-2026)). De agency maakt XML maar verstuurt niet via Peppol; de pdf alleen volstaat niet |
| Maandmapje | Niet actief | Code en test bestaan, niet vastgelegd; vraagt verbonden mailbox |
| Intake | Niet actief | Jules kiest sector, lijst "ontbreekt", vraag blijft concept voor jou |
| Inhoud, foto's, logo | **Ontbreekt** | Geen upload, geen opslag, antwoorden komen niet terug (F3, F4) |
| Website bouwen | Niet actief | Teksten als gestructureerde pagina's, vast thema per sector, hoogstens 12 pagina's in de eerste versie |
| Contactformulier (in elk pakket beloofd) | **Ontbreekt** | De gemaakte site heeft geen formulier |
| Basis voor vindbaarheid | Grotendeels ontbreekt | Alleen paginatitel en omschrijving; geen sitemap |
| 3D animatie, film | **Ontbreekt** in de studio | Bestaat op punchsite.be zelf, niet voor klantsites |
| Ultra: 35 pagina's | **Ontbreekt** | Na 12 pagina's is er geen code voor de rest |
| Kwaliteitscontrole | Niet actief | Twee AI-controles en een codecontrole, één herwerking. Let op: "garantie" wordt ook afgekeurd als de klant het zelf aanleverde |
| Menselijke controle | **Ontbreekt, wel publiek beloofd** | Site: "Een mens controleert uw website en teksten vóór u ze krijgt." De studio stuurt de testview vanzelf (jouw vraag van 29 november). Die twee botsen |
| Testview en akkoord | Niet actief | Persoonlijke link; vraagt online agency en mailbox |
| Twee correctierondes | **Ontbreekt** | Eén opmerking mogelijk, daarna F6 |
| Online zetten | Handwerk | Jij downloadt de bestanden, zet ze online en klikt "Staat live" |
| Domein en hosting | Ontbreekt | "Spreken we apart af": geen prijs, geen werkwijze. Je Vercel-team staat op Pro (HOSTING-PLAN); het gratis Hobby-plan mag niet commercieel ([bron](https://vercel.com/legal/terms)) |
| Privacy en bedrijfsgegevens op de klantsite | Ontbreekt | Geen privacypagina, geen ondernemingsnummer. Laten nakijken wat verplicht is |
| Vragen na oplevering | Ontbreekt | Geen supportstroom; onderhoud zit niet in de prijs |
| Review en 10% bon | Niet actief | Reviewlink ontbreekt; jij controleert de review; de website aanvaardt nog geen kortingscodes |
| Google Ads optimalisatie (€179) | **Ontbreekt, wel te koop** | Alleen de vragen op het formulier en de factuurlijn. Vraagt toegang tot het account van de klant |
| SEO regiopagina's (€19) | **Ontbreekt, wel te koop** | Staan op de factuur; de bouwer maakt ze niet apart en de paginagrens van het pakket sluit ze uit |
| Annuleren en terugbetalen (in voorwaarden) | Handwerk | Geen creditnota |
| Boekhouding en btw | Handwerk | Jij en je boekhouder |

Verder: de agency pakt bestelwerk alleen tussen 07.30 en 19.30 op, hoogstens 5 bestellingen per dag; wat daarboven komt, blijft wachten op jou zonder startknop. Alle andere merken delen twee mailboxcontroles per ronde: een bestelling kan uren blijven liggen (niet gemeten).

**Getest volgens de andere chat** (RESULTAAT §34, niet door mij herhaald): typecheck, 167 tests, preview op een testserver, alles met nep-Mollie, nep-AI en nep-mail. **Nooit getest:** echte AI-bouw (kwaliteit, lengte, kost), echte bestelmail, echte Mollie-betaling, echte verzending, Peppol-bestand bij een echte dienst.

## 3. Welke AI-rollen echt nodig zijn

**Geen enkele nieuwe medewerker nodig.** Drie functies; de gaten hierboven zijn code, geen ontbrekende AI.

| Rol | Wie (bestaat al) | Krijgt | Levert | Model | Controle vóór de klant |
| --- | --- | --- | --- | --- | --- |
| **1. Intake en klantcontact** | Jules Goossens | bestelmail, antwoorden van de klant | sector, wensen, wat ontbreekt, vraag of antwoord als concept, correctielijst | gpt-6-luna | filter op prijs, termijn, garantie; vrije AI-tekst verstuur jij |
| **2. Bouwer** | Simon Goossens met de zes sectorprofielen | intake, teksten en foto's van de klant | pagina's, regiopagina's | gpt-6-luna (nu) | codecontrole, dan rol 3 |
| **3. Controleur** | Elias Van Hove (klantwens) en Ilse Coene (feiten, sectorregels) | bestelling en **de hele** site | akkoord of concrete punten | nu luna; advies: één samengevoegde controle op gpt-6-sol | codecontrole en **jouw ja** |

Geen AI maar code: technische controle, opmaak, formulier, foto's, 3D, film, factuur, Peppol, online zetten.

* De zes sectorbouwers heb je zelf gevraagd. Technisch is het één rol met zeven instellingen; ze kosten niets extra, dus niet nu omgooien.
* Waarom een sterker model voor de controle: nu keurt hetzelfde goedkope model dat bouwt. Of sol echt beter keurt, is niet gemeten: vergelijk op drie proefsites. Twee controles op sol passen niet zeker binnen de grens van USD 0,40 per bestelling; verhogen is jouw beslissing. Eén controle past.
* Google Ads optimalisatie: geen AI-rol die dit nu kan uitvoeren. Doe je het zelf met AI-hulp, of haal het tijdelijk van de bestelpagina.
* Openstaande keuze in de code: wanneer een site doorgaat (`combineVerdicts`: nu moeten alle drie akkoord zijn, één herwerking, daarna jij). Dat is een goede regel om te houden.
* De provider blijft OpenAI. Je Claude-abonnement is de werkplaats, geen productie-AI. Een ingestelde `OPENAI_MODEL` zou alle rollen overschrijven; die waarde is niet gelezen.

## 4. Wat nooit (of niet zonder jou) volledig vanzelf gaat

| Soort | Wat | Waarom |
| --- | --- | --- |
| Wet | aansprakelijkheid voor teksten en claims (zeker zorg en vrije beroepen), privacy (klantgegevens gaan naar OpenAI), rechten op foto's, btw en boekhouding | Gevelzorg bv is verantwoordelijk, niet de AI |
| Geld | Mollie-account (identiteitscontrole), bank, terugbetalingen, advertentiebudget, hogere limieten, nieuw AI-tegoed | alleen de eigenaar; AGENTS.md eist je toestemming |
| Accounts | app-wachtwoord, mailaliassen, domein op naam van de klant, DNS, toegang tot Ads, Google Bedrijfsprofiel | wachtwoorden en codes typ je zelf |
| Goedkeuring | akkoord van de klant (voorwaarden), de beloofde menselijke controle, een campagne, productiewijzigingen | beloofd of afgesproken |
| Werkelijkheid | foto's maken, een boze of vage klant bellen, een geschil | mensenwerk |

Wel automatiseerbaar met één vaste regel van jou: bevestigingen, factuur na Mollie, maandmapje, testview (als je de sitebelofte aanpast), later ook online zetten op je eigen Vercel-team.

## 5. AI-kost per bestelling

**Raming, niet gemeten.** Tarieven per miljoen tokens (in / uit): luna USD 0,10 / 0,50; sol USD 2 / 10 ([OpenAI](https://developers.openai.com/api/docs/pricing), opgezocht 29 november). De agency rekent 25% opslag op invoer. Aannames: 4 tekens per token; invoer 3.500 tot 7.500 tokens per aanroep (grenzen uit de code: bestelling 6.000 tekens, site 14.000); uitvoer 1.000 (controle) tot 7.000 (12 pagina's). Bovengrens: elke aanroep 12.000 tokens in en 8.000 uit, het maximum aantal aanroepen.

| Opzet | Eenvoudig (4 pagina's, geen herwerking) | 12 pagina's met herwerking | Bovengrens |
| --- | --- | --- | --- |
| Nu: alles luna (4 tot 7 aanroepen) | ± USD 0,01 | ± USD 0,02 | ± USD 0,04 |
| Advies: luna bouwt, één controle op sol | ± USD 0,04 | ± USD 0,10 | ± USD 0,25 |
| Bouw en twee controles op sol | ± USD 0,10 | ± USD 0,30 | ± USD 0,65, boven de bestelgrens |
| Ultra 35 pagina's in drie delen (nog niet gebouwd), luna | | ± USD 0,05 | ± USD 0,12 |

* **Bestelgrens** USD 0,40 en 5 per dag. **Dagplafond online** USD 2, gedeeld met de hele agency. De rest van de agency wordt op USD 0,60 tot 1,20 per dag geschat ([ai-kwaliteit](../ai-kwaliteit-2026-11-29.md)): 5 bestellingen per dag passen met luna ruim, met de adviesopzet gewoonlijk ook.
* **Tegoed:** USD 98, geldig tot **15 december 2026**; het actuele saldo is onbekend. Daarna werkt geen AI-medewerker en is er bewust geen betaalde terugval.
* Extra klantrondes en support komen erbovenop (met luna centen).

Andere kosten per bestelling:

| Post | Bedrag |
| --- | --- |
| Mollie, Bancontact | €0,39 per betaling op de [Belgische tarievenpagina](https://www.mollie.com/be/pricing) (29 november); andere betaalwijzen verschillen |
| .be-domein, als jij het betaalt | OVH noemt USD 8,49 eerste jaar, USD 8,59 verlenging ([bron](https://www.ovhcloud.com/en/domains/tld/be/)); europrijs niet nagekeken. Zit niet in je pakketprijs |
| Hosting per klantsite | onbekend; de agency-afspraak is hoogstens €5 extra per maand en er is geen klantprijs |
| Billit en Peppol | onbekend |
| Advertenties | geschat €130 tot €270 per bestelling ([berekening](advertenties-punchsite.md), bij 3% conversie als aanname) |

## 6. Volgende stappen, in volgorde

### A. Naar de eerste betaalde bestelling (met de hand, weinig bouwen)

| # | Jij | Claude |
| --- | --- | --- |
| 1 | App-wachtwoord maken, `zet-mailwachtwoord.ps1` uitvoeren; aliassen "Mail sturen als" en DKIM (RESULTAAT §32) | daarna controleren: `mail: true`, echte testbestelling komt aan in je Inbox |
| 2 | Kies: **jij keurt elke testview** (advies) of de zin "Een mens controleert" gaat van de site | gekozen versie bouwen |
| 3 | Kies wat voorlopig van de bestelpagina gaat: Ads, film, 3D, 35 pagina's | tekst aanpassen, publiceren na jouw ja |
| 4 | 5 tot 10 bekende ondernemers persoonlijk de link sturen (gratis, hoogste kans) | berichttekst voorbereiden |
| 5 | Eerste bestelling: bevestigen, factuur in Billit via Peppol, overschrijving ontvangen | site bouwen met de foto's van de klant, testadres; jij zet na akkoord online |

Maak bij stap 5 de factuur op één plaats. Gebruik je Billit voor de nummering, laat de agency er dan geen eigen nummer naast zetten.

### B. De lijn veilig maken (na de uitrol, vóór Mollie)

| # | Claude bouwt | Jij |
| --- | --- | --- |
| 6 | F1, F2, F3 en F8 met tests: betaling bewezen bij Mollie vóór bevestiging en bouw; studioklanten vallen buiten automatische overdracht | |
| 7 | Knoppen: goedkeuren en sturen, herwerken met opmerking (2 rondes), betaald markeren | |
| 8 | F4 en F5: uploadpagina voor logo en foto's, geen open plek meer in een live site | akkoord waar klantbestanden bewaard worden |
| 9 | Contactformulier, sitemap, bedrijfsgegevens en privacypagina op klantsites | juridische tekst laten nakijken |
| 10 | Drie echte proefbouwen (4 en 12 pagina's): kwaliteit, duur, kost; daarna modelkeuze en F7 | akkoord voor die AI-kost (centen tot ongeveer USD 1) |
| 11 | Vastleggen in Git en uitrollen | eindcontrole |

### C. Pas daarna: zo vanzelf mogelijk

| # | Wat | Wie |
| --- | --- | --- |
| 12 | Mollie-account en sleutels op website en agency; eerst testsleutel **met de studiomails uit** | jij, Claude controleert |
| 13 | Nieuw AI-tegoed beslissen, **uiterlijk 11 december** | jij |
| 14 | Factuur automatisch via Billit/Peppol (toegang gevraagd) | Claude |
| 15 | Hosting- en domeinprijs per jaar bepalen, daarna automatisch online zetten | jij beslist, Claude bouwt |
| 16 | Google-reviewprofiel, advertentiemeting, kortingscodes | pas na eerste omzet |

## 7. Eerlijk oordeel

| Pakket | Per pagina | Haalbaarheid |
| --- | --- | --- |
| Basic €175, 4 pagina's | ± €44 | Haalbaar als sjabloonsite met strikte intake, **zonder** betaalde advertenties |
| Professional €219, 7 tot 12 | ± €18 tot €31 | Krap maar mogelijk als de klant teksten en foto's vlot aanlevert |
| Ultra €299, tot 35, met 3D | vanaf ± €8,50 | **Zo niet verkopen** |

Ter vergelijking noemen aanbieders ongeveer €500 tot €1.500 voor één pagina en €1.500 tot €3.500 voor 5 tot 10 pagina's ([websites.md](websites.md), met bronnen).

Jouw uren bepalen alles. **Mijn aanname, niet gemeten:**

| | Jouw tijd | Opbrengst per uur vóór andere kosten |
| --- | --- | --- |
| Basic, vlotte klant | 1 uur | ± €175 |
| Professional, twee rondes | 2,5 uur | ± €90 |
| Ultra 35 pagina's: 3 minuten lezen per pagina, 3 versies, plus intake en online zetten | ± 6 uur | ± €50, vóór klantvragen |

**35 pagina's voor €299:** de AI kan 35 pagina's tekst maken voor centen. Het probleem is dat bijna geen kleine zaak stof heeft voor 35 unieke pagina's. Dan krijg je herhaling en verzinsels, die iemand moet vinden. Google kan veel pagina's zonder meerwaarde (zeker kopieën per gemeente) lager zetten of weglaten ([spambeleid](https://developers.google.com/search/docs/essentials/spam-policies)). Advies: Ultra wordt "tot 12 pagina's met 3D", extra pagina's alleen met eigen inhoud van de klant. Prijs en aanbod beslis jij.

**Wat realistisch is:** binnen enkele weken een lijn waarin AI intake, teksten, opbouw en eerste controle doet, en jij per bestelling een kwartier tot een uur nakijkt, betalingen en online zetten bevestigt. **Volledig zonder mens** is nu niet realistisch en met de huidige belofte op de site niet eerlijk. **De grootste onzekerheid is niet de techniek:** er is nog geen enkele betaalde bestelling. Verkoop er eerst drie met de hand; dan weet je wat klanten echt vragen en wat het automatiseren waard is. Eenmalige prijzen zonder jaarbedrag laten je bovendien hosting en vragen dragen zonder inkomsten.

## Wat ik niet kon nagaan

Waarden van sleutels en instellingen (niet gelezen), de stand van automatische overdracht en van de mailboxen in de database, Vercel-projectinstellingen, aanwezigheid van de alias bij Google, en elk gedrag dat alleen bij uitvoeren blijkt. Geen builds of tests gedraaid. Geen juridisch of fiscaal advies.
