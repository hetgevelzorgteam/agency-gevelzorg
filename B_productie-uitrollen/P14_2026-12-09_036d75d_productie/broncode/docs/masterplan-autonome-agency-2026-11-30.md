# Masterplan: de agency doet het werk zelf (30 november 2026)

Opdracht eigenaar (30 nov): steeds meer in de agency zelf laten gebeuren. Concreet:
1. de agency bouwt en beheert zelf campagnes op Google Ads, Facebook en Instagram, binnen een vast budget;
2. de agency zoekt zelf B2B-prospecten, contacteert ze en probeert ze binnen te halen;
3. de eigenaar werkt per onderneming in de agency zelf: opdrachten geven, bijsturen en iedereen aan het werk zetten.

Dit plan beschrijft wat daarvoor nodig is, in welke volgorde, wat de eigenaar zelf moet doen en wanneer iets "werkend" mag heten. Er is bij het schrijven niets aan de agency gewijzigd.

## Uitgangspunten die altijd gelden

- **De server beslist, niet de AI.** Een AI-medewerker stelt voor; de servercode controleert budget, ontvanger, kanaal en toestemming. Elke nieuwe bevoegdheid krijgt eerst een harde grens in de code.
- **Autonomie per onderneming en per kanaal instelbaar,** in drie niveaus:
  - *Voorstel*: de agency maakt alles klaar, de eigenaar zet het zelf door;
  - *Na ja*: de agency voert uit na één klik van de eigenaar in de agency;
  - *Binnen grenzen*: de agency voert zelf uit binnen vaste plafonds en meldt achteraf.
  Alles start op *Voorstel* of *Na ja*. Pas na bewezen goede resultaten kiest de eigenaar per kanaal *Binnen grenzen*.
- **Budgetten blijven die van de eigenaar:** Google Ads €300/maand alleen voor GevelZorg; PunchSite €0 tot de eerste betaalde bestelling, daarna 50% van de omzet van de vorige maand, hoogstens €150/maand; andere merken €0 tot de eigenaar een bedrag goedkeurt. Investeren alleen uit wat er verdiend wordt.
- **Klantberichten:** kort, geen streepjes, geen telefoonnummers, geen adressen online; contact via "antwoord gewoon op deze mail".
- **Werkend** betekent: echt gecontroleerd met een echte koppeling en een echte uitkomst. Anders staat er "Koppeling nodig" met de concrete eigenaarsstap.

## Fase 0: na de livegang (eerst, vóór alles)

Doel: een stabiele online basis waarop gebouwd wordt.

| Stap | Wat | Klaar als |
|---|---|---|
| 0.1 | Online controle na de uitrol: status, aanmelden, dagplanning, Postvak, PunchSite-bestellingen | elk scherm laadt, eerste automatische ronde gelopen, geen fouten in de serverlogboeken |
| 0.2 | AI-budget (besluit eigenaar 30 nov): **USD 200 per maand** voor alle AI samen, **noodrem** van USD 5 per uur tegen een ronde die blijft herhalen, **melding bij USD 150**. Valt de agency stil, dan verhoogt de eigenaar meteen | test: gewone dag loopt door, een lus stopt op de noodrem, melding verschijnt op het commandocentrum |
| 0.3 | Plafond van USD 1/dag voor de rondes van de andere ondernemingen (`company-rounds.ts`) weg; aantal rondes per dag volgt de vraag, met "geen ronde zonder nieuwe gegevens" als rem | elke actieve onderneming krijgt dagelijks haar ronde |
| 0.4 | Niet-vastgelegd werk opruimen (38 bestanden van meerdere sessies): wat klaar en groen is vastleggen, de rest apart zetten | werkmap schoon, alle tests groen op een schone kopie |

Eigenaar: het OpenAI-tegoed moet de USD 200 per maand ook echt dekken.

## Fase 1: werkplek per onderneming (geen externe toegang nodig)

Doel: de eigenaar werkt per onderneming in de agency zoals nu in Claude: zeggen wat er moet gebeuren, zien wie eraan werkt, goedkeuren of bijsturen.

Wat er al is: organigram per onderneming, chat per medewerker, doelen per manager, managers plannen zelf rondes, vaste werkketen per team, teamoverleg.

Wat erbij komt:
1. **Eén gesprek per onderneming** met de bedrijfsleider. De eigenaar typt een opdracht ("zoek 50 syndici in Gent en stuur ze een kennismaking"). De bedrijfsleider maakt een plan, verdeelt het over het team in de vaste werkketen en antwoordt kort met wie wat doet.
2. **Live bord per onderneming:** per medewerker wat hij nu doet, wat klaar is, wat vastzit en waarom. Echte status uit de opdrachten, geen ingeplande taken die als "bezig" tellen.
3. **"Wacht op jou"-rij per onderneming:** alle goedkeuringen (mails, campagnes, posts, budget) op één plek, met één klik ja, nee of aanpassen.
4. **Doelen, budget en autonomieniveau per onderneming** op dezelfde pagina, met de echte meting ernaast (prospecten, antwoorden, afspraken, offertes, omzet, uitgaven).
5. **"Naar ontwikkeling":** een vraag die nieuwe code vraagt (een nieuwe functie, een koppeling) wordt een ontwikkelvoorstel met uitleg. Het bouwen zelf blijft in Claude Code; de agency past haar eigen code nooit aan.

Klaar als: op een testdatabase een opdracht via het ondernemingsgesprek bij de juiste teamleden terechtkomt, de voortgang live zichtbaar is, een goedkeuring via de rij werkt, en de pagina op gsm zonder zijwaarts schuiven leest.

## Fase 2: B2B-motor per onderneming

Doel: elke onderneming zoekt, contacteert en volgt zelf op, tot een afspraak of offerte bij de eigenaar landt.

Wat er al is: KBO-register, opspoorders met keten-denken, contactcontrole (alleen rechtspersonen, algemeen adres op de eigen website), introductieconcepten, verzendregels met afmeldzin en hoogstens één opvolgmail, stop bij antwoord of bezwaar, overdracht van interesse.

Wat erbij komt:
1. **CRM per onderneming.** De prospectenzoeker staat nu vast op GevelZorg; elk merk krijgt zijn eigen lijst, segmenten en KBO-sectoren (bv. KeukensVoordeel: projectontwikkelaars, aannemers, vastgoedbeheer; SteigerDirect: aannemers en gevelbedrijven; IronDeal: leveranciers en afnemers).
2. **Verkooptrechter:** gevonden, gecontroleerd, benaderd, antwoord, afspraak, offerte, gewonnen of verloren. Elke stap met datum en wie hem zette; de opvolging plant zichzelf.
3. **Verzending die aankomt:**
   - eerst DKIM en DMARC op elk merkdomein (eigenaarsstap in Google Admin, script bestaat);
   - info@gevelzorg.be (JouwWeb) verbinden;
   - een apart verzenddomein voor koude mail, zodat de hoofddomeinen beschermd blijven (eigenaar wilde dit; kost een domein, eerst prijs en ja van de eigenaar);
   - opbouw per merk: week 1 hoogstens 10 per dag, daarna 25, daarna 50 als de cijfers goed blijven.
4. **Automatische noodstop per merk:** bij meer dan 5% onbestelbaar, een spamklacht of een reeks bezwaren stopt de verzending van dat merk en komt er een melding.
5. **Antwoorden:** de AI leest het antwoord, stelt een kort antwoord voor en zet een afspraak- of offertevraag meteen bij de eigenaar. Prijzen en afspraken bevestigen blijft eerst bij de eigenaar (*Na ja*).

Klaar als: per merk echte mail vertrekt en aankomt met SPF en DKIM "PASS", een echt antwoord in de trechter verschijnt, en de noodstop met een test bewezen werkt.

Eigenaar: DKIM-stap, JouwWeb-wachtwoord, ja op het verzenddomein, ja op de eerste verzendlijst per merk.

## Fase 3: meten, vóór er advertentiegeld bij komt

Doel: elke euro advertentie koppelen aan een aanvraag of bestelling. Zonder meting kan geen AI zinnig bijsturen.

1. Conversie GevelZorg: een echte testaanvraag via de offertepagina moet als conversie in Google Ads verschijnen.
2. Merksites: elke formulieraanvraag komt als aanvraag in de agency, met de bron (Google, Facebook, direct).
3. PunchSite: betaalde Mollie-bestellingen als omzet per maand, de basis voor de budgetregel.
4. GA4 en Search Console per site gekoppeld (leestoegang) voor het marketingteam.

Klaar als: voor elk merk met advertenties een testaanvraag van klik tot aanvraag in de agency te volgen is.

## Fase 4: advertenties die de agency zelf bouwt

Doel: de agency bouwt complete campagnes op Google Ads en Meta (Facebook en Instagram) binnen het goedgekeurde budget.

Wat er nu is: alleen lezen. De agency heeft geen schrijftoegang; Supermetrics kan Google Ads wel aanpassen, maar de goedkeuring kwam op 23 november niet aan. Meta is nergens gekoppeld.

Wat erbij komt:
1. **Koppelingen met schrijfrechten:**
   - Google Ads API: developer-token (aanvragen in het beheerdersaccount; Google keurt dat goed, dat kan dagen duren), OAuth met een account dat het advertentieaccount mag beheren;
   - Meta Marketing API: een app in Meta Business met een systeemgebruiker die het advertentieaccount en de pagina's mag beheren.
2. **Uitvoerlaag met harde grenzen (servercode):**
   - plafond per onderneming en per kanaal, afgedwongen bij elke wijziging, nooit hoger dan het goedgekeurde budget;
   - nieuwe campagnes altijd **gepauzeerd** aangemaakt; live pas na ja (of later binnen grenzen);
   - elke dag de echte uitgaven teruglezen en vergelijken met het plafond;
   - stopregels per merk (bv. PunchSite: €100 zonder bestelling = pauzeren; kost per bestelling boven de gemiddelde orderwaarde = budget halveren);
   - elke wijziging gelogd met wie, wat, waarom en het resultaat.
3. **Wat het marketingteam dan doet:** zoekwoorden en doelgroepen onderzoeken, advertentieteksten en beelden voorstellen, campagne bouwen (gepauzeerd), na live elke dag bijsturen op de meting, wekelijks een kort besluit: wat stopt, wat krijgt meer.

Volgorde: eerst Google Ads voor GevelZorg (bestaande campagne, budget al goedgekeurd), dan PunchSite zodra de eerste betaalde bestelling binnen is, dan Meta.

Klaar als: een gepauzeerde campagne door de agency aangemaakt, door de eigenaar goedgekeurd en live gezet is, de dagelijkse uitgavencontrole klopt met het advertentieaccount, en een stopregel met een test bewezen werkt.

Eigenaar: developer-token en OAuth (Google), Meta-app en systeemgebruiker, budget per merk.

## Fase 5: sociale media die zelf publiceren

Wat er is: Noor maakt weekplanningen; Facebookpagina PunchSite bestaat, Instagram aangemaakt, TikTok wacht.

Wat erbij komt: publiceren via de officiële koppelingen (Meta voor Facebook en Instagram, TikTok Content Posting), eerst per week één ja op de hele planning, daarna eventueel *Binnen grenzen*. Nooit adressen of telefoonnummers in posts.

Klaar als: een goedgekeurde post op het geplande tijdstip zelf verschijnt en teruggelezen is.

## Wat de eigenaar zelf moet doen (alles bij elkaar)

| Wanneer | Stap |
|---|---|
| Fase 0 | OpenAI-tegoed dat USD 200/maand dekt |
| Fase 2 | DKIM per merkdomein in Google Admin; JouwWeb-wachtwoord info@gevelzorg.be; ja op een apart verzenddomein (prijs volgt); ja op de eerste verzendlijst per merk |
| Fase 3 | één testaanvraag per merk met advertenties |
| Fase 4 | Google Ads developer-token en OAuth; Meta Business-app met systeemgebruiker; budget per merk |
| Fase 5 | aanmelding TikTok; Meta-pagina's koppelen aan de app |

Sleutels, wachtwoorden en codes vult de eigenaar altijd zelf in, nooit in een chat.

## Kosten

- AI: hoogstens USD 200 per maand (besluit 30 nov), met melding bij USD 150.
- Advertenties: alleen de goedgekeurde budgetten per merk.
- Hosting: zoals nu (±€6,50 per maand).
- Apart verzenddomein: eenmalig een domeinprijs, pas na ja van de eigenaar.
- Google Ads API en Meta Marketing API zelf: geen kosten.

## Volgorde in het kort

1. Fase 0: stabiel online, budget en rondes vrij.
2. Fase 1: werkplek per onderneming (kan meteen, vraagt niets van buitenaf).
3. Fase 2 en 3 naast elkaar: B2B-verzending die aankomt en meting.
4. Fase 4: advertenties, eerst Google voor GevelZorg.
5. Fase 5: sociale media.
