# Chat B: bestelketen PunchSite (masterprompt deel 2)

Stand op 30 november 2026, avond. Werkmap `codex/claude-agency-rebuild-009`. Geen live betaling, geen mail verstuurd, geen uitrol, geen geheimen getoond.

## Samenvatting

| Taak | Status | Bewijs | Volgende actie |
| --- | --- | --- | --- |
| 1. Mollie-configuratie | Controle gebouwd; online stand niet zichtbaar vanuit hier | `mollieReadiness()` + tests | Eigenaar: naam `MOLLIE_API_KEY` nakijken in Vercel, daarna de controle online openen |
| 2. Mail (`mail:false`) | Website meldt nu `mail:true`; DNS punchsite.be compleet; agencykoppeling wacht op eigenaar | live `/api/bestel`, DNS-opzoeking, 17 maillogicatests groen | Eigenaar: Google-aliassen, app-wachtwoord, "Mail sturen als" |
| 3. Keten per bestelnummer | Gebouwd en getest | `tests/order-chain.test.ts` 8/8 | Webhook of poll laten aanroepen (zie onder) |
| 4. Interne proefaanvraag | Doorgelopen met nagebootste Mollie-testmodus | `scripts/punchsite-proefketen.ts`, uitvoer hieronder | Zelfde proef met een echte `test_`-sleutel (eigenaar) |
| 5. Btw en VIES | Gedeelde regel, factuur, creditnota gebouwd en getest | `tests/punchsite-vat.test.ts` 6/6 + ketentest | Website-checkout moet dezelfde regel overnemen; vragen voor boekhouder |

## 1. Mollie-configuratie

**Wat er is.** `src/lib/order-chain.ts` → `mollieReadiness()`: één `GET /v2/profiles/me` bij Mollie met de sleutel van de agency. Het antwoord bevat alleen `live`/`test`, profielnaam, website en verificatiestatus. De sleutel zelf verlaat de functie nooit (getest: de waarde staat niet in de uitvoer). Te zien voor een aangemelde gebruiker via `GET /api/agency/punchsite-orders`.

Wat telt als "werkt": sleutel begint met `live_`, Mollie aanvaardt ze, profiel is `verified`, en de website van het profiel is punchsite.be.

**Wat ik niet kon nagaan.** De online agency (`agency-de-lille.vercel.app`) draait (`/api/status`: database ok), maar de Vercel-koppeling van deze sessie ziet geen projecten in het team "Het gevelzorg team". De lokale werkmap heeft geen Mollie-sleutel.

**Eigenaarshandeling.**
* Variabele: `MOLLIE_API_KEY`.
* Bestemming: Vercel, project `agency-de-lille`, Settings, Environment Variables, Production.
* Waarde: de **live**-sleutel van het Mollie-profiel PunchSite (Mollie, Ontwikkelaars, API-sleutels). Niet de organisatietoken.
* Daarna: na de volgende uitrol `GET /api/agency/punchsite-orders` openen. Het veld `mollie.level` moet `werkt` zijn.

## 2. Mail en `mail:false`

**Bevinding.** `https://punchsite.be/api/bestel` antwoordt op 30 nov om 19.04: `{"actief":true,"mail":true,"test":false}`. De website ziet `SMTP_HOST`, `SMTP_USER` en `SMTP_PASSWORD` dus. De `mail:false` van eerder is aan de websitekant opgelost. Daarvoor was in deze chat geen wijziging nodig.

**DNS punchsite.be** (publieke opzoeking via 1.1.1.1):

| Record | Waarde | Oordeel |
| --- | --- | --- |
| MX | `smtp.google.com` | ontvangst via Google: in orde |
| SPF | `v=spf1 include:_spf.google.com ~all` | in orde |
| DKIM | `google._domainkey` gepubliceerd (RSA) | in orde |
| DMARC | `v=DMARC1; p=none` | werkt, maar beschermt niet. Advies: na 2 weken zonder fouten `p=quarantine` |

**Agencykant.** De PunchSite-blokkade is weg (commit `2fe6e56`, eigenaar 30 nov). `info@punchsite.be` en `bestellingen@punchsite.be` verbinden als Google-alias van de bestaande aanmelding. De logica is getest met een nagebootste mailserver: `tests/punchsite-orders.test.ts` 9/9 en `tests/mail-transport.test.ts` 8/8. Die tests dekken:
* klantmail vertrekt alleen uit info@;
* de bestelmailbox verstuurt nooit;
* een vervalste "Betaalde bestelling"-mail start niets;
* gegevens komen alleen van het eigen domein;
* elke mail gaat maar één keer weg;
* een fout bij verzenden wordt "onzeker" en niet herhaald.

**Niet getest, omdat het een echte aanmelding vraagt.** Echte ontvangst, verzending, afzender, bezorging en antwoordroutering. Dat kan pas met het app-wachtwoord, en dat hoort niet in een chat.

**Eigenaarshandelingen, in volgorde.**
1. In Google Admin `info@punchsite.be` en `bestellingen@punchsite.be` als alias van het bestaande account aanmaken (punchsite.be als aliasdomein).
2. In Gmail: Instellingen, Accounts, "Mail sturen als": `info@punchsite.be` toevoegen. Zonder deze stap vertrekt de mail als het hoofdadres.
3. In de **online** agency, Postvak, "Mailbox verbinden" voor PunchSite, met het bestaande app-wachtwoord.
4. In het Postvak "Test naar … klaarzetten" goedkeuren. Daarna in de ontvangen testmail controleren:
   * de afzender is `info@punchsite.be`;
   * het bericht staat niet in spam;
   * een antwoord erop komt terug in het dossier.

## 3. Keten per bestelnummer

**Gebouwd** in `src/lib/order-chain.ts` (nieuw), zonder `punchsite-orders.ts` of `punchsite-studio.ts` aan te passen:

* **Start vanuit Mollie, los van de mail.** Er zijn drie ingangen: `handleMollieNotice(id)` via de webhook `POST /api/webhooks/mollie`, `pollMolliePayments()` en de herstelactie. Elke ingang vraagt de betaling opnieuw bij Mollie op; een melding op zich bewijst niets. Is ze betaald, dan wordt een dossier `mollie-<tr_id>` geopend en loopt de bestaande intake (`queueWebsiteOrder`). Die doet de betaalcontrole, de studio, de factuur, de factuurmail en de bouwopdracht.
* **Idempotentie.** Elke (betaling, status) wordt één keer geregistreerd, met een teller voor dubbels. Per bestelnummer is er een databaseslot. Bestaande unieke sleutels houden de rest dicht: één dossier per betaling, één studiodossier en één factuur per bestelnummer, één bouwopdracht per werksleutel, één mail per idempotentiesleutel.
* **Ketenoverzicht** `orderChain(ref)`: aanvraag, Mollie-status (met aantal meldingen en bron), bouwopdracht en studiostand, privépreview, bevestiging/factuurmail, factuur en creditnota's.
* **Vastgelopen orders** `stuckOrders()`: betaald bij Mollie, maar na 20 minuten geen bouwopdracht.
* **Herstelactie** `recoverOrder(ref)`: alleen voor de eigenaar, via `POST /api/agency/punchsite-orders` met `{"action":"recover","reference":"PS…"}`. Ze voegt alleen toe wat ontbreekt.
* **Gevonden en hersteld.** Als Mollie tijdens de intake even onbereikbaar was, bleef het dossier voorgoed op `owner_review` staan; elke latere poging sloeg het over. Een betaalde Mollie-melding zet nu precies die parkering terug. Andere eigenaarsnotities (dagmaximum, controlebestelling, overname) blijven staan.

**Tests** (`tests/order-chain.test.ts`, 8/8 groen):
* betaald zonder mail: één dossier, studio, factuur en factuurmail; drie meldingen tellen 3x, maar alles bestaat 1x;
* drie gelijktijdige meldingen: 1 bouwopdracht, 1 factuur;
* geannuleerd, mislukt, verlopen en open: niets gestart;
* testbetaling: met een testsleutel een dossier zonder factuur, met een livesleutel niets;
* vastgelopen order: staat in de lijst, herstel voegt toe, een tweede herstel verandert niets;
* poll vindt een betaling zonder webhook en zonder mail;
* NL-verlegging en creditnota's (zie 5).

**Volgende actie (techniek, geen geld).** De agency krijgt Mollie-meldingen nog niet vanzelf: de website zet `webhookUrl` op zijn eigen `/api/betaling`. Twee mogelijkheden:
* (a) de website stuurt in `server/betaling.js` het betalingsnummer door naar `https://agency-de-lille.vercel.app/api/webhooks/mollie`;
* (b) een cron roept `pollMolliePayments()` aan.

(a) is een wijziging in de Zorg-merken-repo, die nu openstaande wijzigingen van een andere chat heeft. (b) vraagt een regel in `vercel.json`, en op het Hobby-plan zijn crons beperkt. Daarom niet zelf gedaan. **Beslissing voor Brecht:** welke van de twee, en de uitrol.

## 4. Interne proefaanvraag

`scripts/punchsite-proefketen.ts` stuurt één proefbestelling door de keten:
* `PSE0F00001`, Basic + 1 extra pagina, referentie https://bouwwerkendelillej.be/, contact `proef@punchsite.be`;
* in een wegwerpdatabase, met een **nagebootste** Mollie-testmodus en VIES.

Het script bewijst:
* betaalde testbetaling opent dossier, studio en bouwopdracht, zonder wettelijk factuurnummer;
* dubbele melding wordt geteld, niets dubbel;
* geannuleerde en mislukte betaling starten niets;
* privépreview via de echte route `/site/[token]`: 200 met `noindex` en `no-store`; een verkeerde link geeft 404;
* PROEF-factuur (PDF + Peppol-XML) met dezelfde regels en btw-regel, buiten de wettelijke reeks.

Uitvoer komt in `.agency-data/proefketen-<dag>/`, dat niet in Git staat.

**Uitkomst van de run op 30 nov** (`.agency-data/proefketen-2026-11-30/samenvatting.json`):

| Stap | Resultaat |
| --- | --- |
| Bedrag | €194,00 excl. + €40,74 btw = €234,74; de nagebootste Mollie kreeg dezelfde `234.74` |
| Betaald (test) | dossier `mollie-tr_proefbetaald1`, bouwopdracht `punchsite-order-PSE0F00001`, studio `preview_waiting` |
| Dubbele melding | `duplicate: true`, "niets dubbel gestart"; 1 bouwopdracht in totaal |
| Geannuleerd / mislukt | `started: none` voor beide; geen dossier, geen factuur |
| Wettelijke facturen | 0: een testbetaling neemt geen nummer uit de reeks |
| Privépreview | 200, `X-Robots-Tag: noindex`, `Cache-Control: no-store`; verkeerde link 404; alleen de sha256-hash van het token opgeslagen |
| PROEF-factuur | `PROEF-factuur-PSE0F00001.pdf` en `.xml`: Basic €175 + extra pagina €19, btw 21%, totaal €234,74; nummer `PROEF-PSE0F00001`, betalingsreferentie gemarkeerd "TESTMODUS" |
| Ketenoverzicht | aanvraag, Mollie (2x), bouwopdracht en privépreview in orde; de factuurmail staat terecht niet klaar (testbetaling) |

Een eerdere run stopte omdat de pc nog maar ~30 MB vrij geheugen had (andere sessies en apps). De herhaling met 470 MB vrij liep volledig door.

**Volgende stap: TEST-reeks.** Vondst van de orders-chat: in Mollie-testmodus geeft het factuurpad nooit een factuur, dus het is daar niet te bewijzen. Ontwerp:
* een testbetaling op een `test_`-sleutel krijgt een nummer in `TEST-PS-<jaar>`;
* een creditnota daarop gaat naar `TEST-PSC-<jaar>`;
* de maandmap sluit `TEST-%` uit;
* op een live sleutel blijft een testbetaling zonder factuur.

Het ontwerp is uitgewerkt, maar niet vastgelegd. De pc crashte telkens bij het testen. Bovendien moet de bestaande ordertest "testbetaling … nooit een factuur" dan mee aangepast worden.

**Wat een echte Mollie-testmodus vraagt.** Een `test_`-sleutel van het profiel PunchSite in de lokale agency (`.env.local`, variabele `MOLLIE_API_KEY`). Daarmee kan dezelfde proef tegen Mollie's echte testomgeving lopen, zonder geld. **Een echte live betaling is hiervoor niet nodig**, dus ik vraag er geen akkoord voor.

## 5. Btw, VIES, factuur en creditnota

**Gedeelde regel** `src/lib/punchsite-vat.ts`: puur, zonder database, zodat de website-checkout ze 1-op-1 kan overnemen.

* `parseVatNumber`: BE met modulo-97, NL in de vorm `NL#########B##`.
* `checkVies`: EU VIES REST, met ons eigen btw-nummer als aanvrager, zodat VIES een raadplegingsreferentie (`requestIdentifier`) geeft. Bewaard worden status, nummer, tijd en referentie.
* Status: `geldig`, `ongeldig`, `ontbrekend` of `onbereikbaar`.
* `vatTreatment`:

| Klant | Behandeling |
| --- | --- |
| BE, B2B en B2C | 21% |
| NL B2B met geldig VIES-nummer | btw verlegd, 0%, met vermelding |
| NL B2B ongeldig of ontbrekend | 21% |
| NL B2B, VIES onbereikbaar | 21% nu, gemarkeerd om opnieuw te controleren |
| NL consument | 21% |
| ander land | `handmatig`: geen gok |

* `vatAmounts`: dezelfde afronding als de website (btw op het totaal excl., half naar boven).
* `creditAmounts`: een volledige terugbetaling geeft exact de factuurbedragen terug.

**Factuur** (`invoices.ts`, `invoice-files.ts`, `invoice-orders.ts`):
* een Nederlands btw-nummer wordt aanvaard;
* verlegging toont "Btw verlegd" en de vermelding op de PDF, en zet in de Peppol-XML categorie `AE` met `VATEX-EU-AE` en EndpointID-schema 9944;
* een niet-Belgische bestelling laat VIES controleren en bewaart de referentie op de factuur;
* rekende de checkout een ander bedrag aan dan de regel geeft, dan stopt de factuur (`AMOUNT_MISMATCH`) en kijkt Brecht. Dat is getest.

Bestaande facturen zonder btw-veld blijven exact zoals ze waren (21%). De bestaande factuurtests zijn groen: `invoices` 5/5 en `invoice-orders` 4/4.

**Creditnota** `createCreditNote({invoiceNumber, refundId, refundCents, reason})`:
* eigen reeks `PSC-<jaar>`;
* één creditnota per Mollie-terugbetaling (`re_…`): een herhaling geeft dezelfde;
* nooit meer dan het factuurbedrag;
* de laatste creditnota sluit de factuur exact af;
* UBL `CreditNote` 381 met verwijzing naar de factuur.

**Nog niet gedaan.**
* De website-checkout vraagt nog geen land of klanttype en rekent altijd 21%. Zolang dat zo is, krijgt een NL-bedrijf 21% en de factuur ook (consistent). Verlegging werkt pas als `bestel-kern.js` de regel overneemt en `land`, `klanttype` en het btw-nummer vóór de betaling laat controleren.
* De creditnota wordt nog niet vanzelf gemaakt bij een terugbetaling in Mollie. De functie bestaat; de koppeling aan de Mollie-terugbetaling volgt na het akkoord van de boekhouder over de reeks.

## Vragen, niet zelf beslist

**Boekhouder**
1. Plaats van dienst en tarief voor maatwerkwebsite, hosting/onderhoud en bundels (website + Google Ads-optimalisatie): alles 21% BE, of verschillend per onderdeel?
2. NL-consumenten: blijft Belgische 21% gelden zolang de EU-drempel van EUR 10 000 niet bereikt is? Wie volgt die drempel op, en wanneer OSS?
3. VIES onbereikbaar bij de bestelling: 21% aanrekenen en later crediteren (huidige regel), of de bestelling laten wachten?
4. Creditnota's: eigen reeks `PSC-jaar` of dezelfde reeks als de facturen? Exacte tekst van de verleggingsvermelding?
5. Peppol: welk toegangspunt, en vanaf wanneer voor BE B2B? (De XML is klaar, de verzending niet.)

**Jurist**
1. Consumentenroute: herroepingsrecht van 14 dagen voor een maatwerkwebsite. Geldt de uitzondering voor gepersonaliseerde diensten, en welke uitdrukkelijke instemming moet de checkout dan vragen?
2. Algemene voorwaarden en de vermeldingen op de bestelpagina voor B2C versus B2B.
3. Rechtsvorm: KBO zegt eenmanszaak; staat dat overal correct (factuur ja, sinds 30 nov)?

**Brecht**
1. Hoe komen Mollie-meldingen bij de agency: doorsturen vanuit de website (a) of een poll-cron (b)?
2. Mollie-sleutel en mailaliassen zetten (stappen hierboven).
3. Moet de checkout NL-bedrijven en klanttype al ondersteunen vóór de commerciële start, of eerst alleen België?

## Opvolgpunt voor een andere chat

* `tests/invoice-month.test.ts` (nog niet vastgelegd, niet van chat B) faalt op 2 tests. De test verwacht dat de PunchSite-mailboxen nog geblokkeerd zijn, maar die blokkade is in commit `2fe6e56` opgeheven. De test moet de nieuwe stand volgen. Ik heb hem niet aangepast.
