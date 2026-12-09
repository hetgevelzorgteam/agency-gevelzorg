# PunchSite: team van 16, correctierondes en Nederland

Ontwerp van 30 november 2026. Goedgekeurd door de eigenaar als richting.

## Stand op 30 november 2026 (avond)

**Gebouwd en getest** (lokaal, in een afgeschermde testdatabase met nep-AI en nep-Mollie, nog niet vastgelegd in git):

* De teamketen van 16 werkers plus de gedeelde controleur, in `src/lib/punchsite-team.ts`. Elke schakel heeft een persoon en een eerlijke stand: gebouwd en getest, koppeling nodig, eigenaar of nog te bouwen. Een automatische controle meldt elk gat, elke werker zonder werk en elke stap die zonder controle naar de klant gaat. Zichtbaar op het scherm PunchSite-studio.
* De 6 nieuwe werkers staan in de agency. Jules Goossens heet nu "Postvak, intake en klantcontact".
* De 2 nieuwe sectoren met hun eigen bouwer: auto en transport, en evenementen, foto en creatief.
* De correctierondes volledig, met alle stappen hieronder, de wachter en de herinneringen.

**Daarna gebouwd en getest** (`src/lib/punchsite-growth.ts`):

* **Klanten zoeken.** Lotte (BE) en Daan (NL) zoeken elke werkdag één sector in één provincie uit de openbare gids OpenStreetMap. Het gaat om zaken met een eigen website. Ze komen in de bestaande werving terecht, die site, algemeen adres en rechtsvorm nakijkt voor er gemaild wordt.
  * Geen AI-kosten.
  * Hoogstens 40 per dag en 150 open tegelijk.
  * Nederland start pas na de eerste betaalde bestelling in België.
  * Echte controle op 30 november: één opvraging voor horeca in Oost-Vlaanderen gaf 30 zaken met een eigen domein.
* **Sectoronderzoek.** Kato doet het elke 21 dagen per sector, één sector per dag.
  * De agency haalt de sites zelf op. De AI-werkers hebben geen zoekmachine.
  * Enkel moderne sites (https, mobielvriendelijk) gelden als goed voorbeeld.
  * Kato krijgt enkel de opbouw: menu, koppen en knoppen. Ilse keurt het sectorboek, en een afgekeurd boek wordt niet gebruikt.
  * Elke bouwer krijgt het laatste goedgekeurde boek mee.
  * Wat klanten lieten aanpassen, gaat mee in het volgende boek.
* **Gratis voorbeeldsites.**
  * Bij een positief antwoord op de werving bouwt de bouwer van hun sector een echt voorbeeld, enkel met feiten van hun eigen site.
  * Elias en Ilse keuren het voorbeeld.
  * De vaste mail met de link wacht in het Postvak op één klik van de eigenaar.
  * Op de voorbeeldpagina staat de knop "Bestel uw website".
* **Google-lijn.** Tibo, Lotte en Daan zitten in de weekronde van het team.

**Nog te bouwen:**

* Tekstdiensten (copywriting, productbeschrijvingen). Hiervoor moet de eigenaar eerst de prijzen per dienst bepalen.
* Land BE/NL voor gewone bestellingen. Voorbeelden en werving kennen het land wel al.

**Bijgestuurd:** de laatste mail komt na 14 **werk**dagen. 14 kalenderdagen valt op dezelfde dag als 10 werkdagen, waardoor de tweede herinnering en de laatste mail samen zouden vertrekken.

## Besluiten van de eigenaar (30 november 2026)

| Onderwerp | Besluit |
|---|---|
| Team | 16 AI-werkers. Jules Goossens doet enkel nog postvak en intake. 9 sectorbouwers, waarvan 2 nieuw: auto en transport, en evenementen, foto en creatief. Verder een sectoronderzoeker, een Google-specialist en twee B2B-verkopers, één voor België en één voor Nederland |
| Sectoronderzoek | Elke 3 weken. De eerste keer 50 sites per sector, daarna per keer ongeveer 15 nieuwe. Voor België en Nederland apart. De bouwers nemen de opbouw over, nooit teksten of foto's |
| Correctierondes | 2 rondes inbegrepen. Elke extra ronde kost EUR 9,99 excl. btw. De klant betaalt online voordat de ronde start |
| Klant blijft stil | Een herinnering na 5 werkdagen, nog een na 10 werkdagen en een laatste mail na 14 dagen. Daarna rust het dossier. De site gaat nooit online zonder akkoord |
| Domein | punchsite.be, ook voor Nederland. punchsite.nl wordt voorlopig niet gekocht |
| Aanspreking | Nederlandse klanten met "je", Belgische klanten met "u" |

## Wat er nu misloopt (gezien in de code)

1. `customerDecision()` in `src/lib/punchsite-studio.ts` zet een vraag om aanpassingen op `owner_review`. Daarna pakt geen enkele AI ze nog op.
2. Een klant die per mail antwoordt met zijn wijzigingen, wordt niet gekoppeld aan zijn website. De mail komt in de gewone triage van het postvak.
3. `revisions` telt enkel de interne herwerking na de supervisors. De correctierondes van de klant worden nergens geteld.
4. De bevestigingspagina zegt "we nemen contact met u op". Dat is vaag.

## Correctierondes: zo moet het werken

1. **Twee ingangen, één dossier.** De knop "Ik wil iets anders" en een antwoord per mail komen allebei bij dezelfde website terecht. Een mail herkennen we aan het bestelnummer PS… in het onderwerp of aan de mail waarop de klant antwoordt. Bijlagen zoals foto's of een logo gaan mee in het dossier.
2. **Teller zichtbaar.** Op de preview staat "Correctieronde 1 van 2", met de vraag om alles in één keer te sturen.
3. **Jules leest de wens.** Hij zet de wens om in concrete punten. Is iets onduidelijk, dan stelt hij één vraag. Zo'n vraag telt niet als ronde.
4. **Valt het binnen het pakket?** Een extra pagina, een extra taal of een andere sector is geen correctie. De klant krijgt een voorstel met de vaste prijs voor die extra, en dat kost geen ronde.
5. **Derde ronde en verder.** De klant krijgt een betaallink van EUR 9,99 via Mollie. Pas na betaling start de ronde.
6. **De bouwer past enkel die punten aan.** De rest blijft identiek. Hij krijgt alle vorige wensen mee, zodat een latere ronde niets van een eerdere terugdraait.
7. **Elke versie blijft bewaard** (v1, v2, v3 enzovoort), met per punt de stand: gedaan, of niet mogelijk met de reden erbij.
8. **Controle.** Eerst de gewone controles: inhoud, feiten en sectorregels, en de techniek. Daarna een correctiecontrole: is elk gevraagd punt gedaan, en is er niets anders veranderd?
9. **Mail aan de klant** met de nieuwe link en de lijst "dit hebben we aangepast", punt per punt.
10. **Wachter met klok.** Elk uur kijkt de planner na of een correctie te lang ligt. De termijn is 2 werkdagen, met spoed 1. Ligt ze te lang, dan gaat ze eerst naar Elias en daarna naar de eigenaar.
11. **Herinneringen** na 5 en 10 werkdagen, een laatste mail na 14 dagen, daarna rust het dossier.

### Testscenario's (enkel testomgeving)

* Correctie via de knop.
* Correctie via een antwoord per mail.
* Een mail met een foto als bijlage.
* Een vraag buiten het pakket.
* Een 3e ronde: de betaallink verschijnt en zonder betaling start er niets.
* Een klant die niets meer laat horen: de herinneringen op dag 5, 10 en 14.
* Twee keer klikken in dezelfde ronde: dat telt als één ronde.
* Een akkoord al na ronde 1.
* Een correctie die te lang ligt: de wachter laat ze doorgaan naar Elias en daarna naar de eigenaar.

## Nederland

| Onderwerp | Aanpak |
|---|---|
| Land per bestelling | BE of NL. Het land bepaalt de taal, de toon (u of je), de sectorregels en de factuur |
| Taal | Nederlands uit Nederland, bijvoorbeeld mobiel, KvK-nummer, postcode 1234 AB en +31 |
| Sectorregels | Een Belgische en een Nederlandse versie per sector. Bijvoorbeeld zorg: RIZIV in België, BIG-register en huisartsenpost in Nederland. Advocaten: NOvA in Nederland. Op een Nederlandse site hoort het KvK-nummer |
| Sectoronderzoek | Nederlandse sites apart, elke 3 weken |
| Betalen | iDEAL via Mollie. **De eigenaar moet nakijken** of iDEAL in Mollie aanstaat |
| Btw | Aan een Nederlands bedrijf: het btw-nummer wordt gecontroleerd in VIES en de factuur vermeldt "btw verlegd". Aan een particulier: Belgische btw. **De boekhouder moet dit bevestigen** |
| B2B-mails | Enkel naar een BV of NV. Dit staat al in `punchsite-outreach-rules.ts`. Eerst enkel gratis openbare bronnen, geen betaalde KvK-API |
| Ads | Een aparte Google-campagne voor Nederland, binnen het gezamenlijke maximum van EUR 150 per maand |
| Start | Pas als België van bestelling tot online werkt, met de correctierondes getest en een eerste betaalde klant |

## Volgorde van bouwen

1. Correctierondes, met de wachter en de testscenario's.
2. Sectoronderzoeker en sectorboeken voor België.
3. De nieuwe werkers.
4. B2B-verkoop in België met voorbeeldsites.
5. Nederland: land per bestelling, Nederlandse sectorboeken en iDEAL, daarna B2B in Nederland.
