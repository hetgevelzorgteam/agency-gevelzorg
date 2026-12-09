# PunchSite chat D: aanbod, marge, hosting en zekerheid (30 november 2026)

Masterprompt delen 4 en 5, doel 100 unieke betalende klanten binnen 14 dagen na de commerciële start. **Alles hieronder is een voorstel. Er is niets geactiveerd, gekocht, verstuurd of aan productie veranderd.** De Vercel-gegevens zijn alleen gelezen.

Rekencode en tests (allemaal groen op 30 nov):

| Bestand | Wat | Tests |
| --- | --- | --- |
| `src/lib/punchsite-consent.ts` | cookietoestemming, meting zonder contactgegevens, interne totalen op Mollie-status | `tests/punchsite-consent.test.ts` 8/8 |
| `src/lib/punchsite-economics.ts` | marge, maximale acquisitiekost, hosting 5/20/100, abonnement, meerwerk, doorverwijzing, simulatie 20 dossiers | `tests/punchsite-economics.test.ts` 7/7 |
| `src/lib/punchsite-restore-proof.ts` + `scripts/punchsite-herstelproef.ts` | herstelproef van één fictief dossier in een aparte map | `tests/punchsite-restore-proof.test.ts` 1/1 |
| `beeldrechtenregister.csv` | register per beeld en tekst (sjabloon met fictieve voorbeeldregels) | n.v.t. |
| `herstelproef-punchsite.json` | bewijs van de herstelproef (aantallen, hashes, tijden; geen inhoud) | n.v.t. |

Bronnen, gelezen op 30 nov 2026: mollie.com/be/pricing, docs.mollie.com/reference/create-refund, vercel.com/pricing, vercel.com/legal/terms, vercel.com/docs/limits, developers.cloudflare.com/pages/platform/limits, gegevensbeschermingsautoriteit.be/burger/thema-s/internet/cookies (update 17/11/2023).

## Beslissingen voor Brecht in één oogopslag

| # | Beslissing | Mijn voorstel | Wat het kost |
| --- | --- | --- | --- |
| 1 | Geld-terug bij afwijzing eerste voorbeeld | ja, 7 kalenderdagen na het eerste voorbeeld, vóór aanvaarding en publicatie, één keer per onderneming | gemiddeld ±€17 tot €30 per verkochte site (10% kans, eerste 5); per terugbetaling ±€53 werk + Mollie-kost die niet terugkomt (tot €4,06) |
| 2 | Bonus eerste 20 betalende klanten | Google Bedrijfsprofiel instellen gratis (lijstprijs €39) | ±20 min werk = ±€13 per klant, max €260 in totaal |
| 3 | Doorverwijzing | €25 per nieuwe betalende klant, uitbetaald na 14 dagen, niet bij terugbetaling | €25 + 0 marketingkost; bij 20% doorverwezen ±€5 per site |
| 4 | Hosting- en onderhoudsabonnement | start met één plan **€9/maand of €99/jaar** (excl. btw); plan **€15/maand** pas vanaf 20 klanten | bij 5 klanten ±€0,29 marge/maand op €9, vanaf 20 klanten ±€3 tot €3,80 |
| 5 | Meting | site blijft **zonder cookies** tot er advertenties lopen; daarna de geteste toestemmingsmodule | €0 |
| 6 | Hosting klantensites | blijven op het bestaande **Vercel Pro**-team, één project per klant | €0 extra tot ongeveer 1 TB verkeer per maand |
| 7 | Logische back-up | `scripts/backup.ts` uitbreiden met de PunchSite-tabellen (zie taak 6) | €0, wel eerst uw ja |
| 8 | Beroepsaansprakelijkheid | drie offertes opvragen met het kader in taak 5 | onbekend tot offerte |

## 1. Terugbetalingsgarantie, bonus en doorverwijzing

**Status:** voorstel, uitgewerkt en (voor de doorverwijsregels) getest. **Bewijs:** `referralPayable` in `punchsite-economics.ts`, test "doorverwijzing". **Volgende actie:** uw ja op tekst en termijn; daarna past chat B/A de bestelpagina en voorwaarden aan (niet mijn bestanden).

### Garantie "Eerste voorbeeld niet goed? Geld terug."

* **Scope:** alleen het eerste voorbeeld (testversie) van een betaalde bestelling. Wordt het afgewezen vóór de klant aanvaardt en vóór publicatie, dan krijgt de klant het volledige bedrag terug, extra's inbegrepen.
* **Termijn:** binnen 7 kalenderdagen nadat de klant de link naar het eerste voorbeeld kreeg. Zonder reactie binnen die termijn vervalt de garantie niet stil: wij sturen op dag 5 een herinnering.
* **Wat niet:** na aanvaarding of publicatie; na een correctieronde (de klant heeft dan al bijgestuurd); een tweede bestelling van dezelfde onderneming (zelfde KBO-nummer of domein); misbruik zoals het voorbeeld zelf al online zetten.
* **Mollie-procedure:** Mollie Dashboard, betaling openen, "Terugbetalen", volledig bedrag. Via de API kan het ook (`POST /v2/payments/{id}/refunds`, gedeeltelijk mag). Er moet saldo op het Mollie-account staan. Mollie weigert een tweede identieke terugbetaling kort na de eerste (409). Terugbetalen blijft een handeling van Brecht (geld bewegen); de agency zet het dossier op "terugbetaling gevraagd" en stopt alle werk.
* **Kosten:** de Mollie-kost van de oorspronkelijke betaling (Bancontact €0,39, kaart €0,25 + 1,8%: €4,06 op €211,75) komt niet terug volgens de gangbare praktijk; de pricingpagina noemt geen terugbetaalkost. **Na te vragen bij Mollie**, het model rekent met het verlies van de transactiekost. Het werk tot het eerste voorbeeld (bouwcontrole + review, ±50 min bij de eerste 5) is verloren: ±€33 bij €40/u.
* **Capaciteit:** een afgewezen dossier stopt meteen en geeft plaats vrij. Bij 10% afwijzing op 100 klanten = 10 terugbetalingen, ±8 uur verloren werk. Het rekenmodel neemt dat mee als verwachte kost (10% van de prijs bij de eerste 5, 5% daarna).
* **Wettelijke rechten apart:** PunchSite verkoopt aan ondernemingen; het herroepingsrecht van 14 dagen (WER boek VI) geldt alleen voor consumenten. Bestelt toch een particulier, dan geldt dat recht bovenop de garantie, tenzij de klant uitdrukkelijk vraagt om meteen te starten en erkent dat het recht vervalt na volledige uitvoering. De garantie moet in de voorwaarden als **extra, commerciële garantie** staan, los van de wettelijke rechten. **Niet juridisch nagelezen**: laat de voorwaardentekst nalezen voor publicatie.

### Bonus voor de eerste 20 betalende klanten

Voorstel: **Google Bedrijfsprofiel instellen of opfrissen, gratis** (lijstprijs €39). Bekende kost: ±20 minuten per klant = ±€13, maximum 20 klanten = **±€260**. Telt op betaalmoment volgens Mollie (ontdubbeld op bestelnummer met `confirmedTotals`), niet op bestelmoment. Een terugbetaalde klant telt niet en schuift de teller niet op. Alternatief met nog lagere kost: één extra pagina gratis (lijstprijs €19, ±15 min).

### €25 per unieke betaalde doorverwijzing

* **Attributie:** een persoonlijke code in de link (`?ref=CODE`); de bestelpagina neemt de bron al zonder cookie mee tot in de Mollie-metadata (bestaand gedrag in `bestel.js`). Geen cookie nodig.
* **Dubbele leads:** telt één keer per nieuwe klant, herkend op domein of KBO-nummer. Twee doorverwijzers voor dezelfde klant: de code in de betaalde bestelling wint. Eigen bestelling van de doorverwijzer telt niet.
* **Refunds:** geen vergoeding bij terugbetaling. Daarom pas betalen **na 15 dagen** (garantietermijn + marge). Getest.
* **Betaalmoment:** maandelijks, door Brecht per overschrijving (geld bewegen blijft zijn handeling). Een onderneming als doorverwijzer stuurt een factuur of creditnota; een particulier: laat de fiscale behandeling bevestigen door de boekhouder.

## 2. Hosting- en onderhoudsabonnement en upsells

**Status:** voorstel met doorgerekende splitsing. **Bewijs:** `planMargin` en `upsellPrice`, tests "abonnement" en "meerwerk". **Volgende actie:** uw keuze van prijs en of terugkerende betaling via Mollie (abonnementen-API, vraagt een eerste betaling als mandaat) of jaarlijks vooraf gebeurt.

| Per klant per maand, excl. btw | €9 bij 5 klanten | €9 bij 20 | €9 bij 100 | €15 bij 5 | €15 bij 20 | €15 bij 100 |
| --- | --- | --- | --- | --- | --- | --- |
| Hosting (aandeel Vercel Pro) | €3,68 | €0,92 | €0,18 | €3,68 | €0,92 | €0,18 |
| Domeinverlenging .be (±€15/jaar) | €1,25 | €1,25 | €1,25 | €1,25 | €1,25 | €1,25 |
| Mollie terugkerend (kaart) | €0,45 | €0,45 | €0,45 | €0,58 | €0,58 | €0,58 |
| Onderhoud en support (helft van de inbegrepen minuten, €40/u) | €3,33 | €3,33 | €3,33 | €10,00 | €10,00 | €10,00 |
| **Marge** | **€0,29** | **€3,05** | **€3,79** | **−€0,51** | **€2,25** | **€2,99** |

Kanttekening: Vercel Pro wordt al betaald voor de merksites en de agency. De echte bijkomende hostingkost per klant is dus bijna nul; de tabel rekent voorzichtig het hele plan toe aan PunchSite.

**Voorstel:** één plan **"Hosting" €9/maand of €99/jaar** (jaarlijks vooraf scheelt 11 betalingen, Mollie-kosten en opvolging). Inbegrepen: hosting met certificaat, domeinverlenging, back-up, beveiligingsupdates, één kleine tekstwijziging per maand (±10 min). "Hosting Plus" €15/maand (30 min wijzigingen, maandelijkse controle, Google-profiel bijwerken) pas aanbieden vanaf 20 klanten.

* **Meerwerk:** per begonnen kwartier aan €40/u = **€10 per kwartier**, vooraf geschat en betaald via een Mollie-link.
* **Opzegging:** maandelijks opzegbaar tegen het einde van de lopende maand (jaarplan: einde jaar, geen terugbetaling van lopende maanden).
* **Domeineigendom:** het domein staat op naam van de **klant** (registrant), PunchSite is technisch contact. Zo is het domein nooit gegijzeld.
* **Overdracht bij vertrek:** gratis: de klant krijgt de transfercode (authcode) en een zip met de statische site; de site blijft nog 30 dagen online voor de overstap. Teksten en eigen beelden zijn van de klant na betaling; stockbeelden volgen hun licentie (zie register).

**Upsells (prijs = tijd x €40/u + werkelijke kost, afgerond op €5):**

| Upsell | Huidige prijs | Geschatte tijd | Rekenprijs | Advies |
| --- | --- | --- | --- | --- |
| Extra pagina | €19 | 15 min met AI | €10 | prijs houden |
| Extra teksten (per pagina, herschrijven) | n.v.t. | 30 min | €20 | nieuw, €20 |
| Google Bedrijfsprofiel | €39 | 60 min | €40 | prijs houden |
| Extra taal | €49 | 60 tot 75 min | €40 tot €50 | prijs houden |
| Google Ads optimalisatie | €179 | 4 u | €160 + advertentiebudget van de klant | pas aanbieden na de eerste eigen campagneresultaten |

## 3. Meting, cookietoestemming en margemodel

**Status:** toestemmingsmodule gebouwd en getest (8/8 groen), **niet op de site gezet**. **Bewijs:** `tests/punchsite-consent.test.ts`. **Volgende actie:** niets zolang er geen pixel of statistiek komt.

Vaststelling: punchsite.be gebruikt vandaag **geen cookies, geen analyse en geen trackers** (voettekst en privacypagina zeggen dat zo; de bron van een bestelling reist mee in de link, zonder cookie). Dat is de eenvoudigste en sterkste positie. De GBA zegt dat analysecookies **in principe niet** onder de uitzondering vallen; zodra er statistiek of een pixel komt, is een banner verplicht.

Wat de module doet en wat getest is:

| Regel (GBA) | In de module | Test |
| --- | --- | --- |
| toestemming vooraf, niets aangevinkt | zonder keuze laadt alleen het bestel- en chatscript | "eerste bezoek" |
| per doel (statistiek, marketing apart) | twee doelen, elk eigen scripts en cookies | "wijzigen" |
| weigeren even makkelijk als aanvaarden | twee knoppen in dezelfde stijl | "eerste bezoek" |
| geen cookiewall | `blocksPage: false`, bestellen werkt altijd | "checkout werkt met en zonder toestemming" |
| intrekken even makkelijk, en echt wissen | ja naar nee zet de cookies van dat doel op Max-Age=0 | "wijzigen" |
| voorkeur in beginsel 6 maanden | 182 dagen, daarna opnieuw vragen; nieuwe versie = opnieuw vragen | "aanvaarden", "ongeldige keuze" |
| geen contactgegevens naar analyse | witte lijst van velden; e-mail, telefoon, IBAN, namen, referenties en querystrings vallen weg | "geen contactgegevens" |
| interne totalen op bevestigde betaling | alleen Mollie-status `paid`, één keer per bestelnummer, terugbetaling eraf, dubbele betaling gemeld | "interne totalen" |

Advertentiepixels krijgen alleen `purchase`/`begin_checkout`, geen gewone paginabezoeken. Het bewijs van toestemming is de keuzecookie zelf (versie, keuze, datum, willekeurige id); er wordt geen IP-adres bewaard.

### Margemodel eerste 5 sites (per site, excl. btw)

Aannames (allemaal aanpasbaar in `FIRST_FIVE`): €40/u eigen werk; 80 minuten per site (bouwcontrole 30, review 20, support 20, herstel 10); AI USD 1,60 (dakwaarde 4 runs x USD 0,40); 40% kaart, 60% Bancontact; 10% terugbetaling; 20% via doorverwijzer à €25; hosting €12 + domein €15 in het eerste jaar.

| | Basic €175 | Professional €219 | Ultra €299 |
| --- | --- | --- | --- |
| Mollie | €1,86 | €2,24 | €2,94 |
| AI (OpenAI) | €1,47 | €1,47 | €1,47 |
| Bouwtijd, review, support, herstel (80 min) | €53,33 | €53,33 | €53,33 |
| Verwachte terugbetaling (10%) | €17,50 | €21,90 | €29,90 |
| Doorverwijzing (20% x €25) | €5,00 | €5,00 | €5,00 |
| Hosting + domein jaar 1 | €27,00 | €27,00 | €27,00 |
| **Marge** | **€68,84 (39%)** | **€108,06 (49%)** | **€179,36 (60%)** |
| **Max. acquisitiekost zonder verlies** | **€68** | **€108** | **€179** |
| **Advies max. acquisitiekost (helft marge houden)** | **€34** | **€54** | **€90** |

Geoefende keten (vanaf ±20 klanten, 40 min, 5% terugbetaling): Basic €104, Professional €146, Ultra €221 marge. Ter vergelijking: de geheugenregel voor advertenties (50% van de omzet van vorige maand, max €150/maand) blijft de bovengrens; met €150 per maand en een kost per klant van €34 is dat ±4 klanten via advertenties. Het doel van 100 klanten moet dus vooral via verkoop (chat C) en doorverwijzing komen.

## 4. Hosting

**Status:** inventaris gedaan (alleen lezen), vergelijking en simulatie doorgerekend. **Bewijs:** Vercel MCP `list_teams`/`list_domains`, `.vercel/project.json` in Zorg-merken, `hostingCompare` en `simulate` met tests. **Volgende actie:** uw ja op "klantensites op het bestaande Vercel Pro-team"; daarna maakt chat A/B per klant een project.

### Inventaris (30 nov)

* Eén Vercel-team "Het gevelzorg team". Volgens `punchsite-autonoom.md` staat het op **Pro**. De MCP gaf geen projectlijst terug (lege lijst, vermoedelijk rechten van de koppeling), maar de lokale koppelingen tonen 7 merkprojecten: punchsite, irondeal, keukensvoordeel, badkamervoordeel, ramen-en-deurenvoordeel, binnendeurenvoordeel, steigerdirect. Alle drie gecontroleerde sites antwoorden met `Server: Vercel`.
* **Nog geen klantprojecten.** Er is één echte betaling (Brecht zelf, controlebestelling).
* Domeinen in het team: 7 merkdomeinen op Vercel-DNS (`renew:false`: zelf geregistreerd elders of nog na te kijken, niet via Vercel gekocht), gevelzorg-b2b.com (via Vercel gekocht, verlengt automatisch, vervalt in 2027), agencydelille.be, gevelzorg.be (Openprovider-DNS).
* punchsite.be heeft mailrecords: MX naar Google (`smtp.google.com`) en SPF `include:_spf.google.com`. Elke DNS-wijziging moet die bewaren.

### Vercel Pro tegenover een statisch alternatief

Hobby mag niet commercieel (Vercel-voorwaarden, deel 4: alleen "personal or non-commercial use"). Pro: USD 20 per ontwikkelaarsplaats, USD 20 tegoed, 1 TB data en 10 miljoen verzoeken inbegrepen, onbeperkt projecten.

| Klanten | Verkeer (2 GB/site/maand) | Vercel Pro | per klant | Cloudflare Pages Free |
| --- | --- | --- | --- | --- |
| 5 | 10 GB | USD 20 (al betaald) | €3,68 | past (100 projecten, 500 builds/maand) |
| 20 | 40 GB | USD 20 | €0,92 | past |
| 100 | 200 GB | USD 20 | €0,18 | precies op de grens van 100 projecten; meer = betaald plan of klanten bundelen |

**Advies:** Vercel Pro houden. Er is geen extra kost, commercieel gebruik is toegestaan, en alles (merksites, DNS, certificaten) zit al op één plek. Cloudflare Pages is pas een optie bij honderden klanten, en dan moet eerst nagelezen worden of het gratis plan commercieel gebruik toelaat (niet gevonden op de gelezen pagina's).

### Werkwijze per domeinsituatie

1. **Preview (altijd eerst):** project per klant `ps-<referentie>`; de testversie draait op het `.vercel.app`-adres met `noindex`. Controle: HTTP 200, certificaat geldig, geen echte contactgegevens van derden.
2. **Nieuw domein:** beschikbaarheid nakijken; registratie **op naam van de klant** (kost en aankoop: Brecht of de klant zelf, geen automatische aankoop); nameservers of A/CNAME naar Vercel; domein aan het project koppelen; wachten op verificatie en certificaat; `www` naar het hoofddomein laten doorsturen.
3. **Bestaand domein:** eerst **alle huidige DNS-records vastleggen** (vooral MX, SPF, DKIM, DMARC, verificatie-TXT); alleen de A-record van het hoofddomein en de CNAME van `www` wijzigen, nooit de nameservers verhuizen tenzij nodig; na de wijziging opnieuw MX/TXT opvragen en vergelijken; certificaatstatus nakijken; de klant een testmail laten sturen.
4. **Na publicatie:** domeinconfig (records vóór en na) in het dossier bewaren; dat hoort bij de back-up (taak 6).

### Simulatie 20 fictieve dossiers

8 nieuw domein, 9 bestaand domein (6 met mail, 5 met DNS-hulp nodig), 3 alleen preview; correctierondes 0/1/1/2. Automatisch (0 min): Mollie-bewijs, bouw, certificaat, factuurmaken.

| Handwerk | Minuten (20 dossiers) |
| --- | --- |
| Review eerste voorbeeld | 200 |
| Correctierondes | 160 |
| DNS-hulp bij bestaand domein | 75 |
| Domein koppelen | 51 |
| Domein kopen (nieuw) | 48 |
| Publicatie goedkeuren | 40 |
| Factuur nakijken | 40 |
| Mailrecords controleren | 30 |
| **Totaal** | **644 min = 32 min per dossier** |

Bij 100 klanten in 14 dagen (10 werkdagen, 10 per dag) is dat **±5,4 uur handwerk per werkdag**, bovenop verkoop en support. Review en correcties zijn samen 56%. Dat is de echte capaciteitsgrens, niet de hosting. Het dagmaximum van 5 automatische bestellingen in `punchsite-orders.ts` (chat B) moet voor 10 per dag omhoog, of de rest wacht op Brecht.

## 5. Beeldrechtenregister en beroepsaansprakelijkheid

**Status:** register-sjabloon klaar (`beeldrechtenregister.csv`, fictieve voorbeeldregels); vergelijkingskader klaar; niets onderschreven. **Volgende actie:** chat A neemt het register op in de review (per beeld en tekst één regel vóór publicatie); Brecht vraagt offertes op.

Register, één regel per beeld en per tekstblok: dossier, onderdeel, soort, bron, maker of licentiegever, licentie, bewijs, datum, toegestaan gebruik, naamsvermelding, herkenbare personen, toestemming van die personen, wie controleerde en wanneer. Regels: geen beeld zonder bewijs; geen AI-beeld van echte personen, logo's of merken; klantbeelden alleen met bevestiging in de bestelling dat de klant de rechten heeft.

Vergelijkingskader beroepsaansprakelijkheid (BA beroep) voor offertes:

| Punt | Wat vragen | Waarom voor PunchSite |
| --- | --- | --- |
| Dekking per schadegeval en per jaar | bedrag per geval en jaartotaal | fout op een site (verkeerde prijs, openingsuren) kan klantenverlies geven |
| Zuiver vermogensschade | uitdrukkelijk gedekt? | bijna alle schade is financieel, geen lichamelijke schade |
| Uitsluitingen | contractuele boetes, garanties, opzet, AI-gegenereerde inhoud | de geld-terug-garantie is een eigen belofte en meestal niet verzekerd |
| Franchise | bedrag per schadegeval | kleine claims vallen er vaak onder |
| Premie | jaarpremie bij omzet €20.000, €50.000 en €100.000 | groeiscenario's |
| Privacy (AVG) | boetes en kosten na datalek | contactformulieren en bestelgegevens |
| Cyber | herstel na hack, losgeld, bedrijfsonderbreking | sites, mailboxen en de agency |
| Intellectuele eigendom | claims voor beeld of tekst (inbreuk) | stockbeelden en AI-teksten |
| Territorium | België en Nederland | werving richt zich op beide |
| Uitloop | dekking voor claims na einde polis | sites blijven jaren online |

## 6. Back-up en herstel

**Status:** inventaris gedaan; **herstelproef bewezen** voor één volledig fictief dossier; gat in de logische back-up gevonden. **Bewijs:** `tests/punchsite-restore-proof.test.ts` groen, `herstelproef-punchsite.json`. **Volgende actie:** uw ja om `scripts/backup.ts` en `scripts/restore.ts` uit te breiden (eigenaar van die scripts is stroom A, daarom niet zelf aangepast). Neon-herstelvenster, bewaringsvoorstel en de hersteltest van de volledige kopie staan bij stroom C: `migration/MASTERPLAN_STATUS_STROOM_C.md` §22; hier niet herhaald.

### Herstelproef (30 nov, lokaal, PGlite)

1. Fictief dossier `FICTIEF-HERSTEL-01` aangemaakt met de echte studiocode: bestelling, 2 versies, 1 correctieronde, 2 logregels.
2. Back-up als koude kopie van de volledige datamap: **5,2 s**.
3. Incident nagebootst: dossier gewist uit de live-map (alle tellers 0).
4. Herstel in een **aparte** map, de back-up zelf blijft onaangeroerd: **9,0 s** tot geopend en gecontroleerd.
5. Resultaat: **zelfde SHA-256-vingerafdruk** van alle dossierrijen als vóór het incident; **0 weesrijen** over alle foreign keys.

**Gevonden gat:** `scripts/backup.ts` neemt een vaste lijst van 46 tabellen mee. In de proefdatabase ontbreken 13 tabellen, waaronder **`punchsite_builds`, `punchsite_versions` en `punchsite_corrections`** (en kbo_*, pin_*, budget_decisions, manager_*, agent_mindset*, assignment_attempts). Ook `punchsite_prospects`, `punchsite_samples` en de groeitabellen staan er niet in (in de proef niet aangemaakt, dus een ondergrens). Stroom C telt op de volledige kopie 17 ontbrekende tabellen, ook `sales_invoices` (lijst in §22 van hun status). Een herstel uit de huidige logische back-up zou dus **geen enkel PunchSite-dossier en geen verkoopfactuur terugbrengen**: de RPO voor PunchSite via `pnpm backup` is vandaag "niets"; alleen Neon point-in-time dekt die tabellen. Voorstel: de tabellenlijst vervangen door "alle tabellen van het schema public behalve sessies", en `restore.ts` dezelfde lijst laten volgen.

### Inventaris

| Gegeven | Waar | Back-up nu | Herstelvenster / RPO | RTO (doel) | Eigenaar | Vervanger |
| --- | --- | --- | --- | --- | --- | --- |
| Agency-database (dossiers, facturen, postvak) | Neon (Launch, betaald) | Neon point-in-time + handmatige versleutelde JSON (`pnpm backup`) | Neon Launch: standaard 1 dag, max. 7 dagen (USD 0,20 per GB-maand geschiedenis; bron stroom C §22); JSON: zo vaak als gedraaid | 1 uur | Brecht | Claude-sessie bedrijfszekerheid (voert uit, Brecht keurt) |
| Lokale agency-data | `.agency-data/postgres` (PGlite) | koude kopie, bewezen | laatste kopie | 15 min | Brecht | idem |
| PunchSite-dossiers | tabellen `punchsite_*` in dezelfde database | **niet in de JSON-back-up** (gat hierboven), wel in Neon PITR en koude kopie | Neon: 1 dag standaard; JSON: geen | 1 uur | Brecht | idem |
| Code agency | Git (deze werkmap) | lokaal; remote na te kijken | laatste push | 30 min | Brecht | Claude |
| Code en sites PunchSite | Git `Zorg-merken` (branch master, niet alles vastgelegd) + Vercel-deployments (100 recentste bewaard) | Vercel bewaart builds | laatste deploy | 15 min (vorige deployment terugzetten) | Brecht | Claude |
| Uploads van klanten (beelden) | in bestelmail/postvak en dossier | via mailbox (Google) | Google-bewaring | 1 uur | Brecht | Claude |
| Domein- en DNS-config | Vercel-DNS, Openprovider (gevelzorg.be) | **geen export** | geen | 1 uur | Brecht | Claude |
| Geheimen | Vercel-omgevingsvariabelen en lokaal `.env.local` | niet in back-ups (bewust) | n.v.t. | 30 min (rotatie) | Brecht | niemand: alleen Brecht |

Voorstel RPO/RTO voor de start met klanten: RPO 24 uur (dagelijkse versleutelde back-up buiten de repo, `AGENCY_BACKUP_DIR`), RTO 1 uur. Vraagt geen aankoop.

### Sleutelregister (namen, nooit waarden)

| Dienst | Variabele | Omgeving | Eigenaar | Rotatie |
| --- | --- | --- | --- | --- |
| Mollie betalingen | `MOLLIE_API_KEY` (live begint met `live_`, test met `test_`) | Vercel project punchsite (site); agency (nog niet gezet) | Brecht | bij vermoeden van lek meteen; anders jaarlijks; na rotatie oude sleutel intrekken in het Mollie-dashboard |
| Mail versturen (site) | `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` | Vercel project punchsite | Brecht | app-wachtwoord jaarlijks of bij personeelswissel |
| Mail agency | `AGENCY_COMMUNICATION_KEY` (versleutelt mailbox-logins in de database), `GMAIL_ACCESS_TOKEN` | agency (Vercel + lokaal) | Brecht | sleutel alleen roteren met her-versleuteling van de mailboxen |
| OpenAI | `OPENAI_API_KEY`, `OPENAI_PROJECT_ID`, `OPENAI_ORG_ID` | agency | Brecht | per kwartaal en bij lek; projectsleutel met eigen limiet |
| Database | `DATABASE_URL` | agency (Vercel) | Brecht | bij lek; wachtwoord via Neon resetten |
| Back-up en login | `BETTER_AUTH_SECRET` (ook sleutel van de versleutelde back-up) | agency | Brecht | **niet roteren zonder nieuwe back-up**: oude back-ups worden onleesbaar; apart en offline bewaren |

## Wat ik niet heb gedaan of niet kon nagaan

* Niets geactiveerd, gekocht, aangemeld of naar klanten gestuurd. Geen DNS of Vercel-instelling gewijzigd.
* Mollie-kosten voor terugbetalingen en chargebacks staan niet op de pricingpagina; na te vragen.
* Neon-herstelvenster niet zelf nagekeken; de cijfers komen van stroom C (§22).
* Cloudflare-voorwaarden over commercieel gebruik van het gratis plan niet gelezen.
* De GBA-cookiechecklist (PDF) was niet leesbaar; de regels komen van de themapagina.
* Garantie- en voorwaardentekst niet juridisch nagelezen.
* De Vercel MCP gaf een lege projectlijst; het plan "Pro" komt uit `punchsite-autonoom.md` en niet uit een eigen controle van de facturatie.
