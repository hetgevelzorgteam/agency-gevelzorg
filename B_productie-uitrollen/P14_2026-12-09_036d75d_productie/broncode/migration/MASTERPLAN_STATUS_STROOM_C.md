# Masterplan 27 punten: status stroom C (bedrijfszekerheid)

Stand 30 november 2026, ±18.00 Belgische tijd. Punten 14, 18, 19, 21, 22, 25 en 26.
Alles alleen gelezen of in een geïsoleerde kopie getest. Geen DNS gewijzigd, niets op productie geschreven, niets verstuurd,
niets gekocht, niets verwijderd, niets gecommit. Geen geheimen of `.env`-inhoud gelezen of getoond.

Statussen volgens de masterprompt: *klaar voor controle*, *getest in testomgeving*, *geverifieerd op productie*, *geblokkeerd*.

## Overzicht

| Nr | Oorzaak (feitelijk vastgesteld) | Voorbereide wijziging | Testomgeving | Resultaat | Bewijs | Eigenaar | Resterende beslissing | Herstel bij productie |
|---|---|---|---|---|---|---|---|---|
| 14 | **gevelzorg-b2b.com heeft geen DKIM.** Victor, Marie en Simon versturen sinds `5cc8023` vanaf dat domein (Google Workspace). De 7 merkdomeinen hebben wel Google-DKIM (2048 bit) en DMARC `p=none`. gevelzorg.be (JouwWeb) heeft DKIM (selector `jouwweb`) maar **geen DMARC**. | DNS-voorstel §14 hieronder: DKIM-sleutel voor gevelzorg-b2b.com in Google Admin plus TXT in Vercel-DNS; DMARC voor gevelzorg.be; later rapportadres en strenger beleid. | Openbare DNS via 8.8.8.8 en 1.1.1.1 | geblokkeerd (sleutel maken vraagt aanmelding admin.google.com door Brecht) | §14 metingen | Brecht (Google Admin, Vercel-DNS, JouwWeb/Openprovider-DNS); daarna stroom C voor de controle | Ja voor DKIM gevelzorg-b2b.com; ja voor DMARC gevelzorg.be; testmail per route goedkeuren | DNS-record verwijderen; in Google Admin "Verificatie stoppen". Controle: `nslookup` toont oude stand |
| 18 | Pc heeft 5,8 GB bruikbaar RAM, **0,49 GB vrij** bij meting; 23 Claude-processen nemen 1,6 GB, geheugencompressie 1,1 GB. Typecheck laadt ook types uit 4 oude `.next*`-mappen (`tsconfig.json` include). Productie hangt niet van de pc af: Vercel bouwt zelf, cron draait op Vercel. | Lichte werkwijze §18. Geen codewijziging. | Eigen pc, meting | klaar voor controle | §18 meting, `vercel.json`, `scripts/hosting/uitrol.ps1` | Elke sessie; Brecht voor RAM-uitbreiding | Brecht: 16 GB RAM bijplaatsen (≈ €35 tot €50, eenmalig) of niet | n.v.t. (geen productiewijziging) |
| 19 | Agency maakt per maand PDF en Peppol-XML (`invoice-month.ts`), maar **verzendt niets via Peppol**; Brecht moet het zelf doen. Peppol is verplicht tussen Belgische btw-plichtigen sinds 1/1/2026, algemene tolerantie is voorbij. Billit is Peppol-accesspoint met verzendstatus, maar alleen in een **betalend** abonnement. | Handmatige route via Billit §19 (bestaand account GevelZorg). Geen API-koppeling (eigenaar weigerde directe Billit-koppeling op 29/11). | Geen: Billit noemt geen sandbox; geen testverzending zonder akkoord | geblokkeerd (abonnement en echte verzending vragen akkoord) | §19 bronnen | Brecht (Billit), boekhouder (twijfelpunten) | Brecht: bestaand Billit-abonnement bevestigen; eerste echte Peppol-factuur goedkeuren | Een verstuurde Peppol-factuur kan niet terug: creditnota met nieuw nummer |
| 21 | Publieke `/api/status` meldt alleen website en database. **Er is geen externe bewaking** en geen publiek signaal dat de taakverwerking (kantoortik, cron) recent liep. | Voorstel §21: externe controle elke 5 minuten, melding na 15 minuten, herstel na 2 goede metingen, ontvanger info@gevelzorg.be. Proefscript `scripts/monitor-proef.ts`. | Simulatie (lokaal) + 1 echte alleen-lezen GET | getest in testomgeving (regel); niet geactiveerd | `monitor-proef.ts`: ruis 0 meldingen, uitval 1+1, flapperen 1+1; productie HTTP 200, database ok, 1,5 s | Brecht (account bewakingsdienst); stroom A (hartslagveld in `/api/status`, `src/`) | Brecht: dienst, frequentie en ontvanger goedkeuren | Monitor pauzeren of verwijderen in de dienst; geen effect op productie |
| 22 | `pnpm backup` en `restore.ts` missen **17 tabellen**, waaronder `sales_invoices`, alle `punchsite_*`, `budget_decisions`, `kbo_*`, `manager_*`, `agent_mindset*`. Een herstel uit die export verliest facturen en PunchSite-bestellingen. Neon Launch: herstelvenster standaard 1 dag, max. 7 dagen. "voor-overstap" bestaat lokaal (PGlite-map van 29/11, 69 MB), niet bij Neon. | Hersteltest van "voor-overstap" naar een geïsoleerde kopie, met `scripts/herstel-proef.ts`. Voorstel bewaring §22. Tabellenlijst bijwerken is een `scripts/`-wijziging voor de eigenaar van back-up (stroom A). | Kopie in de scratchpad, PGlite, geen netwerk | getest in testomgeving | §22: 84 tabellen, 7.101 rijen, 94 relaties zonder wezen, 5,6 s, herstelpunt 29/11 17.52 UTC | Stroom A (script), Brecht (Neon-instelling) | Brecht: herstelvenster Neon naar 7 dagen (±$0,20/GB-maand) en wekelijkse export ja of nee | Neon: herstelvenster terugzetten. Export: bestand verwijderen |
| 25 | Uitrol komt uit `git archive` van één commit, dus niet-gevolgde mappen gaan **niet** online. Echte risico's: `.next-werkplek/` en `migration/preview-2026-11-29/` zijn niet genegeerd (vallen mee bij `git add -A`); `backups/` met 5 versleutelde back-ups **staat in Git**; `scripts/hosting/uitrol.ps1` zelf staat **niet** in Git; 77 `e2e-*`-mappen in `.agency-data`; 2,9 GB aan `.next`/`.next-e2e`. | Opruimlijst §25 met pad, functie, risico, voorstel. Niets verwijderd. | Alleen inventaris | klaar voor controle | §25 | Per regel in de lijst | Brecht: akkoord per pad | n.v.t. tot akkoord; verplaatsen in plaats van wissen |
| 26 | 15 open sessies in dezelfde werkmap en branch, 64 niet-gecommitte wijzigingen; geen worktrees. Gedeelde bestanden (`communications.ts`, `schema.ts`, `office-schema.ts`, `budget.ts`, `RESULTAAT_CLAUDE.md`) worden door meerdere stromen geraakt. | Werkstroomkaart §26 met één eigenaar per gedeeld bestand. | Inventaris via sessielijst en `git status` | klaar voor controle | §26 | Sessie masterprompt (stroom A) als integrator | Brecht: oude sessies archiveren ja of nee | n.v.t. |

## Punten 7 tot 11 (opdracht van stroom A, 30/11 avond)

Nieuwe bestanden, niets bestaands gewijzigd: `src/lib/ads-import.ts`, `social-drafts.ts`, `lead-attribution.ts`, `whatsapp-inbox.ts`, `video-dossier.ts`, elk met een eigen schema-string en een eigen test in `tests/`. Nog niet aangeroepen vanuit routes of schermen: dat vraagt een koppeling in bestaande bestanden van stroom A (zie "Voor stroom A" onderaan dit hoofdstuk). Niets gepubliceerd, verzonden of uitgegeven.

| Nr | Oorzaak (feitelijk vastgesteld) | Voorbereide wijziging | Testomgeving | Resultaat | Bewijs | Eigenaar | Ontbrekende toegang: account, rol, geblokkeerde test | Resterende beslissing |
|---|---|---|---|---|---|---|---|---|
| 7 | Agency leest geen Google Ads: `provider-readers.ts` wacht op developer-token en OAuth die niet bestaan. Account 454-222-2174 is wel leesbaar via Supermetrics (info@gevelzorg.be). Op geen enkele site staat een conversietag, dus Ads telt 0 conversies. | `ads-import.ts`: CSV-export inlezen (NL en EN kolommen, Belgische bedragen), weigert een ander account, ontdubbelt per bestand, status koppeling nodig, verouderd (> 48 u), toegang ingetrokken, actueel. Geen schrijfpad naar campagnes. | Afgeschermde PGlite, fictieve export | getest in testomgeving: 5/5 | `tests/ads-import.test.ts`; platformcijfers hieronder | stroom C (module), stroom A (scherm en route) | Google Ads-beheerdersaccount (MCC), rol Beheerder, gekoppeld aan 454-222-2174; developer-token aanvragen in het API-centrum (Basic access, voorwaarden aanvaarden); OAuth-client in Google Cloud. Geblokkeerd: automatisch lezen via API en de vergelijking API tegen platform. | Brecht: API-aanvraag ja of nee; tot dan export per week importeren |
| 8 | Geen revisie, goedkeuring per revisie, kanaalcontrole of platformreferentie per bericht; een herhaling na time-out kan dubbel posten. Geen Meta-app of systeemgebruiker. | `social-drafts.ts`: concept, ter controle, goedgekeurd, gepubliceerd; meetlink met UTM; preview per kanaal (Instagram beeld verplicht, max. 2.200 tekens, 30 hashtags, link in bio); één sleutel per concept; na een onzekere poging eerst platformstatus; handmatige route met referentie. | Afgeschermde PGlite, nep-platform | getest in testomgeving: 4/4 (time-out na verzending gaf 1 bericht, niet 2) | `tests/social-drafts.test.ts` | stroom C (module); Noor Peeters (PunchSite-social) als gebruiker | Business-portfolio DeliBo (106530572436343): rol Beheerder om een Meta-app plus systeemgebruiker te maken; die gebruiker volledige controle op pagina PunchSite (1560847593771207) met `pages_manage_posts`, en op Instagram @punchsite.be (eerst koppelen aan de pagina) met `instagram_content_publish`. Geblokkeerd: echte publicatie via API. | Brecht: per bericht ja; tot er een app is, plaatst hij handmatig in Business Suite |
| 9 | Openbare HTML van gevelzorg.be, keukensvoordeel.be, badkamervoordeel.be, ramen-en-deurenvoordeel.be, binnendeurenvoordeel.be, steigerdirect.be en punchsite.be: **geen GA4, geen Tag Manager, geen Ads-tag**. Herkomst van aanvragen wordt nergens bewaard. | `lead-attribution.ts`: referentie per aanvraag of bestelling; bron, medium, campagne met "onbekend" als categorie; klik-ID alleen met toestemming; ontdubbeling bij terugladen en dubbel versturen; conversie hoogstens één keer, voor PunchSite pas na betaling "paid"; geen contactgegevens in de gebeurtenis; één overzicht voor de 5 merken en PunchSite. | Afgeschermde PGlite | getest in testomgeving: 3/3 (terugladen en dubbel formulier gaven 1 aanvraag en 1 conversie; zonder meettoestemming bruikbaar; PunchSite telt pas na "paid") | `tests/lead-attribution.test.ts` | stroom C (module); eigenaars van de sites (Zorg-merken-repository, JouwWeb voor gevelzorg.be) voor het meegeven van de referentie | GA4-eigendom: Google-account info@gevelzorg.be, rol Beheerder, één eigenschap met een datastroom per domein; Google Ads-conversieactie "aanvraag" en "aankoop"; toestemmingsbanner op elke site. Geblokkeerd: een echte testconversie zien bij de verwachte bron. | Brecht: GA4 en banner ja of nee (gratis); welke sessie de formulieren aanpast |
| 10 | `whatsapp.ts` en `ingestWhatsApp` bestaan, met handtekening en ontdubbeling, maar één vast nummer, alles naar GevelZorg Marketing, geen dossier, geen concept. Geen WhatsApp Business-account (WABA), geen phone_number_id, geen sleutel. | `whatsapp-inbox.ts`: wachtrij met bericht-ID als sleutel, merk en team uit het ontvangende nummer (`WHATSAPP_NUMBER_ROUTES`), dossier op afzender, antwoordconcept, poort: niets uitgaand zonder vrijgave, vrij antwoord alleen binnen 24 uur, daarna alleen sjabloon. Niets verzonden. | Afgeschermde PGlite, fictieve nummers | getest in testomgeving: 5/5 (zelfde bericht twee keer gaf 1 rij, bij het juiste team; bekende afzender bij zijn dossier; onbekend nummer geweigerd) | `tests/whatsapp-inbox.test.ts` | stroom C (module), stroom A (webhook laten doorschrijven) | Portfolio DeliBo, rol Beheerder: WhatsApp Business-account aanmaken met het gratis testnummer van Meta; app met webhook naar de agency; systeemgebruiker met `whatsapp_business_messaging`. +32470987076 niet overzetten: een nummer op de Cloud API werkt niet meer in de gewone WhatsApp-app. Geblokkeerd: in- en uitgaand met het testnummer. | Brecht: testnummer ja; welk echt nummer later |
| 11 | Geen keten: geen Piper en geen ffmpeg op deze pc, geen kanaaltoegang, geen dossier per video. | `video-dossier.ts`: bronnen, script met duur, assets met licentiebewijs (CC-BY met naamsvermelding), stem, ondertitels (SRT uit het script), MP4, metadata binnen de YouTube-grenzen, goedkeuring per versie, upload alleen privé en alleen een echte video-ID telt. | Afgeschermde PGlite, nep-uploader | getest in testomgeving: 3/3 (ondertitels exact uit het script; upload één keer, alleen privé, alleen met vrijgave). Geen echte MP4. | `tests/video-dossier.test.ts` | stroom C (module) | YouTube-kanaal van het merk: rol Eigenaar of Beheerder voor info@gevelzorg.be; Google Cloud-project met YouTube Data API v3 en OAuth-toestemmingsscherm (scope `youtube.upload`). Niet-geverifieerde apps uploaden altijd privé, wat hier past. Geblokkeerd: proefvideo tot MP4 (Piper en ffmpeg ontbreken; downloaden vraagt akkoord) en privé-upload. | Brecht: Piper en ffmpeg installeren ja (gratis); welk kanaal |

**Platformvergelijking punt 7 (alleen lezen, Supermetrics, account 454-222-2174, 23 tot 29 november, Europe/Brussels, EUR):**

| Campagne | ID | Status nu | Kosten | Klikken | Vertoningen | Conversies |
|---|---|---|---|---|---|---|
| GevelZorg, Zoeken, Vlaanderen | 24466270293 | gepauzeerd | 70,85 | 42 | 793 | 0 |
| GevelZorg.be, Zoeken, Particulier | 24570801347 | actief | 19,30 | 10 | 269 | 0 |
| GevelZorg Pro, Zoeken, B2B | 24577040071 | actief | 0,00 | 0 | 2 | 0 |
| Campaign #1, GevelZorg, Performance Max-2 | 22387524198, 22931215910, 23336705466 | gepauzeerd | 0 | 0 | 0 | 0 |

Totaal EUR 90,15, 52 klikken, 0 conversies. Er is niets gewijzigd aan campagnes of budgetten. De lijst van conversieacties kon niet worden opgevraagd (fout aan de kant van de connector); met 0 conversies en geen tag op de sites zijn de conversies nu niet betrouwbaar. Om dezelfde periode in de agency te zetten: in Google Ads, Campagnes, periode 23 tot 29 november, kolommen Dag, Campagne, Campagne-ID, Campagnestatus, Valutacode, Kosten, Klikken, Vert., Conversies, downloaden als CSV, en importeren met `importAdsExport`.

**Voor stroom A (koppelingen in jouw bestanden, niet door mij gedaan):**
1. Route of knop "Google Ads-export importeren" die `importAdsExport` aanroept, plus `adsAccountStatus` op het dashboard.
2. `receiveWhatsApp` (whatsapp.ts) laten doorschrijven naar `receiveIntoQueue` zodra er een nummer is; tot dan niets.
3. Op de PunchSite-betaalwebhook `setPaymentStatus(reference,'paid')` en daarna `claimConversion`.
4. Geen wijziging in `schema.ts` nodig: elke module maakt zijn eigen tabellen aan.

## 14. Domeinondertekening

**Gemeten 30/11 ±17.40 via 8.8.8.8, selectors nagekeken via 1.1.1.1.**

| Domein | Wie verstuurt | MX | SPF | DKIM | DMARC |
|---|---|---|---|---|---|
| gevelzorg.be | JouwWeb (info@, bewust niet in de agency) | mail.jouwweb.nl | `include:_spf.jouwweb.nl ~all` | ja, selector `jouwweb` | **geen** |
| gevelzorg-b2b.com | Google Workspace (victor@, marie@, simon@) | smtp.google.com | `include:_spf.google.com ~all` | **geen** (google, default, selector1/2 nagekeken) | `p=none` |
| keukensvoordeel.be, badkamervoordeel.be, ramen-en-deurenvoordeel.be, binnendeurenvoordeel.be, steigerdirect.be, irondeal.eu, punchsite.be | Google Workspace (info@, bestellingen@punchsite.be) | smtp.google.com | Google | ja, `google._domainkey`, 2048 bit | `p=none` |

Nameservers: gevelzorg-b2b.com en de merkdomeinen op Vercel-DNS; gevelzorg.be op Openprovider (via JouwWeb).

**Gevolg:** mail van Victor, Marie en Simon slaagt voor SPF maar niet voor DKIM. Met DMARC `p=none` wordt ze niet geweigerd, maar ze komt sneller in spam. Een koude B2B-mail zonder DKIM is het grootste leverbaarheidsrisico van de verkoop.

**Voorstel (huidige → voorgestelde waarde):**

| Record | Huidig | Voorgesteld | Wie |
|---|---|---|---|
| `google._domainkey.gevelzorg-b2b.com` TXT | ontbreekt | `v=DKIM1; k=rsa; p=<sleutel uit Google Admin>` | Brecht maakt de sleutel; zetten in Vercel-DNS |
| `_dmarc.gevelzorg.be` TXT | ontbreekt | `v=DMARC1; p=none; rua=mailto:info@gevelzorg.be` | Brecht, in JouwWeb/Openprovider |
| `_dmarc.<elk Google-domein>` TXT | `v=DMARC1; p=none` | `v=DMARC1; p=none; rua=mailto:info@gevelzorg.be` (rapporten zien) | optioneel, Vercel-DNS |
| Na 2 tot 4 weken schone rapporten | `p=none` | `p=quarantine` | aparte beslissing |

SPF blijft overal ongewijzigd (bestaande geldige verzendroutes blijven).

**Handeling Brecht (±5 minuten):**
1. admin.google.com → Apps → Google Workspace → Gmail → E-mail verifiëren → domein **gevelzorg-b2b.com** → "Nieuw record genereren" (2048 bit, voorvoegsel `google`).
2. De TXT-waarde in Vercel → Domains → gevelzorg-b2b.com → DNS-record `google._domainkey` (of een sessie doet dat met uw uitdrukkelijk ja).
3. Na ±10 minuten in Google Admin "Verificatie starten".
4. DMARC voor gevelzorg.be: in het JouwWeb-domeinbeheer een TXT `_dmarc` met de waarde hierboven.

**Controle daarna:** `nslookup -type=TXT google._domainkey.gevelzorg-b2b.com 8.8.8.8`; één testmail per verzendroute (victor@gevelzorg-b2b.com, info@punchsite.be, info@gevelzorg.be via JouwWeb) naar een eigen extern adres, na uw goedkeuring; in de headers `dkim=pass header.d=<zelfde domein>` en `dmarc=pass`.
**Herstel:** record verwijderen in Vercel-DNS of JouwWeb; in Google Admin "Verificatie stoppen".

## 18. Lokaal RAM

**Gemeten 30/11 ±17.45:** 5,8 GB bruikbaar, 0,49 GB vrij, 4,7 GB vrij virtueel geheugen.
Grootste verbruikers: claude (23 processen) 1.587 MB, geheugencompressie 1.053 MB, ChatGPT (11) 252 MB, Defender 186 MB, Chrome (18) 151 MB.
Vroegere metingen (RESULTAAT §29 tot §34): tsc en tests crashten bij 21 tot 350 MB vrij; typecheck lukt met 6 GB Node-heap.

**Productieafhankelijkheid, feitelijk:** Vercel bouwt zelf uit een `git archive` (`uitrol.ps1`), de cron (`/api/cron/commercial` elk uur, `/api/cron/ventures` elk half uur) draait op Vercel, de database is Neon. De online agency heeft de pc dus niet nodig. Lokaal nodig blijven: code schrijven, gerichte tests, de uitrol starten, en browserwerk in Chrome. Een test met de pc echt uit is nog niet gedaan; dat kan Brecht vanaf zijn gsm: pc uit, na een uur https://agency.gevelzorg-b2b.com openen en kijken of "laatste ronde" verder liep.

**Lichte werkwijze (voorstel):**
1. Hoogstens 3 sessies tegelijk; afgewerkte sessies archiveren (niet alleen sluiten).
2. Alleen gerichte tests (`tsx --test tests/<bestand>.test.ts`), nooit `pnpm test` en `next build` tegelijk met andere sessies.
3. Volledige build en alle tests via GitHub Actions (`.github/workflows/ci.yml` bestaat al, start bij elke push); voor een private repository is 2.000 minuten per maand gratis.
4. Oude `.next-e2e`, `.next-studio-test`, `.next-werkplek` uit de `include` van `tsconfig.json` halen (zie §25): minder werk voor tsc.
5. ChatGPT-app sluiten tijdens tests.

## 19. Peppol

**Feiten:**
- Gestructureerde e-factuur via Peppol is verplicht tussen Belgische btw-plichtigen sinds 1 januari 2026; de algemene tolerantie liep tot eind maart 2026 en is voorbij. Bron: https://efactuur.belgium.be/nl/article/gestructureerde-elektronische-facturen-tussen-ondernemingen-verplicht-sinds-2026 en https://efactuur.belgium.be/nl/news/einde-van-de-algemene-tolerantieperiode-voor-e-facturering
- Niet verplicht: facturen aan particulieren, en aan buitenlandse klanten zonder Belgische vestiging (een Nederlandse PunchSite-klant valt niet onder de Belgische plicht; Nederlandse regels niet nagekeken). Bron: https://efactuur.belgium.be/nl/article/voor-wie-wordt-e-facturatie-verplicht
- Billit is Peppol-accesspoint en toont per factuur de status. Peppol zit in elk **betalend** abonnement, niet in een gratis plan: tot 25 documenten €7,50 per maand (€6,90 bij jaarbetaling), tot 500 documenten €25 per maand. Billit vermeldt geen sandbox. Bron: https://www.billit.eu/nl-be/peppol/ en https://www.billit.eu/nl-be/prijzen/
- Niet gevonden op de officiële pagina's: de boetebedragen. Voor de boekhouder.

**In de agency:** `src/lib/invoices.ts` maakt per factuur PDF plus UBL-XML met hetzelfde nummer; `src/lib/invoice-month.ts` stuurt de maandmap naar Brecht met de opdracht ze vóór de 15de via Peppol te versturen. Er is geen afleverstatus en geen wachtrij voor fouten: de Peppol-verzending gebeurt buiten de agency.

**Voorbereide handmatige route (Billit, bestaand account GevelZorg):**
1. Bij elke Belgische B2B-klant met btw-nummer: Peppol-ID = `0208:<ondernemingsnummer>`; in Billit nakijken of de ontvanger op Peppol staat.
2. In Billit de factuur invoeren met **hetzelfde nummer** als de agency-factuur (of de UBL-XML importeren als Billit dat aanvaardt; nog niet getest).
3. Versturen via Peppol; de status in Billit ("verzonden", "afgeleverd" of "geweigerd") noteren bij de factuur in de maandmap.
4. Geweigerd of onbereikbaar: niet opnieuw factureren met een nieuw nummer; fout oplossen en dezelfde factuur opnieuw versturen. Klant niet op Peppol: PDF per mail met akkoord, en noteren.
5. Particulier of buitenlandse klant: PDF volstaat.

**Nog niet gedaan en waarom:** geen validatie of testverzending (geen sandbox bij Billit, en een echte verzending vraagt uw akkoord). Een automatische koppeling heeft u op 29/11 afgewezen.

## 21. Bewaking bij stilstand

**Oorzaak:** er bestaat geen controle buiten de applicatie. `/api/status` toont publiek alleen `database: ok`; met `AGENCY_STATUS_TOKEN` ook details. Een stilgevallen kantoortik (database ok, maar geen rondes) is van buitenaf niet zichtbaar.

**Voorstel (nog niet geactiveerd):**

| Controle | Wat | Frequentie | Drempel storing | Herstel | Ontvanger |
|---|---|---|---|---|---|
| A. Website en database | GET https://agency-de-lille.vercel.app/api/status, verwacht HTTP 200 en `"database":"ok"` | elke 5 min | 3 opeenvolgende fouten (15 min) | 2 goede metingen | info@gevelzorg.be |
| B. Taakverwerking | zelfde adres, publiek veld `"kantoor":"ok"` wanneer de laatste kantoortik < 90 min oud is | elke 5 min | 3 fouten | 2 goede | info@gevelzorg.be |

- Dienst: UptimeRobot gratis plan (5-minutencontrole, sleutelwoordcontrole, mail bij storing en bij herstel, groepeert per monitor zodat een aanhoudende storing één melding geeft). Kost €0. Vraagt een account op naam van Brecht.
- Alternatief zonder nieuw account: een geplande GitHub Actions-taak elke 30 minuten (binnen de gratis minuten), minder snel.
- B vraagt een klein veld in `/api/status` (bijvoorbeeld `kantoor: ok|stil`, zonder klantgegevens). Dat is code in `src/`, dus voor stroom A.
- Getest: `scripts/monitor-proef.ts` (de regel op gesimuleerde metingen) en één echte meting: HTTP 200, database ok, 1,5 s.

## 22. Back-up en herstel

**Feiten:**
- "voor-overstap" = `C:\Users\delil\AgencyBackup\voor-overstap-2026-11-29`: lokale PGlite-map (69 MB) plus workflowmap (21 MB) en logs, laatste wijziging 29/11 19.01. Het is geen Neon-back-up.
- Neon Launch: herstelvenster standaard 1 dag, maximaal 7 dagen; kost $0,20 per GB-maand voor de bewaarde geschiedenis; momentopnamen $0,09 per GB-maand; extra branches boven 10 $1,50 per branch-maand. Een gratis hersteltest bij Neon bestaat niet. Bron: https://neon.com/pricing, https://neon.com/docs/postgres/backup-restore/history-window. De werkelijke instelling van het project heb ik niet kunnen lezen (geen Neon-toegang in deze sessie).
- `scripts/backup.ts` en `scripts/restore.ts` gebruiken een vaste lijst van 46 tabellen. Het schema telt er 61 in `public`; **niet in de back-up**: agent_mindset_revisions, agent_mindsets, budget_decisions, kbo_companies, kbo_imports, manager_goals, manager_initiatives, pin_attempts, pin_sessions, punchsite_builds, punchsite_corrections, punchsite_prospects, punchsite_samples, punchsite_sector_books, punchsite_sector_sites, punchsite_versions, sales_invoices. (pin_* mag eruit blijven.)
- `backups/` in de repository bevat 5 versleutelde back-ups van 15 en 16 november.

**Hersteltest (gedaan, 30/11 17.53 UTC):** kopie van "voor-overstap" naar de scratchpad (14 s), geopend met `scripts/herstel-proef.ts` (bron niet geopend, nagekeken: geen bestand gewijzigd).
- Hersteltijd: openen 2,2 s, volledige controle 4,8 s, totaal met kopie ±20 s.
- Herstelpunt: recentste activiteit 29/11 17.52 UTC. Gegevensverliesvenster t.o.v. productie: alles sinds de overstap (productie is sindsdien de bron).
- Structuur: 84 tabellen (public en ventures), 7.101 rijen, schemaversie 102.
- Relaties: 94 foreign keys nagekeken, 0 wezen. Steekproef: opdrachten zonder medewerker 0; medewerkers zonder bestaande onderneming 1, nagekeken: die medewerker heeft bewust geen onderneming (veld leeg), dus geen gebroken relatie.
- Voorbeelden: 8 ondernemingen, 84 medewerkers, 230 opdrachten, 2.222 activiteiten, 27 leads, 12 mailboxen, 0 verkoopfacturen.
- Volledige aantallen: scratchpad `herstel/proef.json` (alleen aantallen).

**Voorstel bewaring:**
1. Neon-herstelvenster naar 7 dagen (bij ±1 GB geschiedenis ±$0,20 per maand). Aanvaardbaar verlies: enkele minuten; hersteltijd: minuten.
2. Wekelijkse versleutelde export met een **bijgewerkte** `backup.ts` (alle tabellen behalve pin_*), buiten de repository (`AGENCY_BACKUP_DIR`), 8 weken bewaren.
3. Elke maand één hersteltest naar een lege lokale database met `herstel-proef.ts`-telling.
4. Nieuwe back-ups niet meer in `backups/` van de repository.

Een hersteltest bij Neon zelf (branch) kost geld en raakt het productieproject; niet gedaan.

## 25. Opruimlijst (niets verwijderd)

Uitrol gebeurt uit `git archive` van één commit: niet-gevolgde of genegeerde bestanden gaan nooit online. Het risico zit in een onbedoelde `git add -A` en in typecheck/geheugen.

| Pad | Functie | Git | In uitrol | Risico | Voorstel |
|---|---|---|---|---|---|
| `.next-werkplek/` | dev-build van een werkplek-sessie | niet gevolgd, **niet genegeerd** | nee | valt mee bij `git add -A` | toevoegen aan `.gitignore` |
| `migration/preview-2026-11-29/` | schermafbeeldingen dashboard, piramide, mailbox | niet gevolgd, niet genegeerd | nee | screenshots kunnen klant- of mailgegevens tonen | nakijken; verplaatsen naar `AgencyBackup` |
| `backups/*.encrypted.json` (5) | versleutelde back-ups 15 en 16/11 | **gevolgd** | nee (`.vercelignore`) | bedrijfsgegevens in Git-geschiedenis, versleuteld met BETTER_AUTH_SECRET | buiten de repository bewaren; uit Git halen pas na akkoord |
| `scripts/hosting/uitrol.ps1` | het uitrolscript | **niet gevolgd** | n.v.t. | het enige uitrolscript kan verloren gaan | vastleggen in Git (stroom A) |
| `.next/` (1,5 GB), `.next-e2e/` (1,4 GB), `.next-studio-test/` (580 MB), `.next-werkplek/` (600 MB) | build- en testuitvoer | genegeerd | nee | schijf en tsc-types | `.next-e2e` en `.next-studio-test` wissen na akkoord; uit `tsconfig.json` include |
| `.agency-data/e2e-*` (77 mappen; heel `.agency-data` is 2,3 GB) | wegwerpdatabases van browsertests | genegeerd | nee | schijf | wissen na akkoord |
| `.agency-data/geheim` | lokaal geheim | genegeerd | nee | gevoelig | laten staan, niet openen |
| `.agency-data/claude-*`, `stroom-b`, `migration`, `reconcile`, `uitrol` | werkmappen van sessies | genegeerd | nee | lopend werk van andere sessies | laten staan tot hun sessie klaar is |
| `test-results/` | Playwright-uitvoer | genegeerd | nee | screenshots | wissen na akkoord |
| `tsconfig.tsbuildinfo`, `tsconfig.check-werving.tsbuildinfo` | tsc-cache | genegeerd | nee | geen | laten |
| `migration/*.pdf`, `MASTERPROMPT_27_PUNTEN_2026-11-30.txt` | opdrachten van de eigenaar | niet gevolgd | nee | geen | vastleggen (documentatie) |

**Proefbuild** die bewijst dat de kandidaten buiten de uitrol blijven: niet gedaan (te weinig RAM, andere sessies bouwen). Het bewijs is nu structureel (`git archive` neemt alleen gevolgde bestanden). Een echte proef: `git archive <commit> | tar -t` en nagaan dat geen van de paden hierboven erin staat, behalve `backups/` (door `.vercelignore` geweerd). Kan in CI.

## 26. Werkstromen en eigenaars

**Toestand 30/11 ±17.55:** 15 open sessies, allemaal in dezelfde werkmap en branch `codex/claude-agency-rebuild-009`; 3 actief werkend (masterprompt, stroom B, deze stroom C). 64 niet-gecommitte wijzigingen.

| Stroom | Sessie | Scope | Schrijft in |
|---|---|---|---|
| A. Budget, blokkades, integratie en uitrol | [Uitgebreide Masterprompt Claude Agency](#local_bbac7c50-d2e0-41d9-b335-3c4249e3da45) | punten 1 tot 3, 7 tot 11, 15 tot 17, 20, 23, 24; commit en uitrol | `src/lib/budget.ts`, `budget-decisions`, `work-claims.ts`, `contact-verification.ts`, `schema.ts`, `office-*.ts` |
| B. Werkvoorraad en orders | [mp-werkvoorraad](#local_cbcfdc10-2c8a-41d5-8d4e-205a4032b217) | punten 4 tot 6, 12, 13, 27 | `scripts/stroom-b/`, `brand-prospecting.ts`, `task-flow.ts`, `invoice-month.ts` |
| C. Bedrijfszekerheid | deze sessie | 14, 18, 19, 21, 22, 25, 26 | alleen `docs/`, `migration/MASTERPLAN_STATUS_STROOM_C.md`, `scripts/herstel-proef.ts`, `scripts/monitor-proef.ts` |

**Eén eigenaar per gedeeld bestand (voorstel):**

| Gedeeld bestand of bron | Eigenaar | Anderen |
|---|---|---|
| `src/lib/schema.ts`, `office-schema.ts` (databaseschema) | stroom A | vragen een kolom aan via A |
| `src/lib/communications.ts`, `communication-cycle.ts`, `auto-outreach.ts`, `punchsite-outreach*.ts` | stroom A | B leest |
| `src/lib/invoices.ts`, `invoice-month.ts`, `task-flow.ts` | stroom B | |
| `scripts/backup.ts`, `restore.ts` | stroom A (tabellenlijst §22) | C levert de lijst |
| `tsconfig.json`, `.gitignore`, `vercel.json`, `package.json` | stroom A | |
| `migration/RESULTAAT_CLAUDE.md` | stroom A (één schrijver) | B en C schrijven in eigen statusbestand |
| Productiedatabase en uitrol (`uitrol.ps1`) | stroom A, na "eindcontrole akkoord" van Brecht | niemand anders |
| DNS en Google Admin | Brecht | sessies alleen met uitdrukkelijk ja |

**Regels:** één integrator (stroom A) commit; vóór elke commit één gerichte testreeks van alle geraakte bestanden; uitrol alleen uit `git archive`. De 12 niet-actieve sessies (Ads, PunchSite, dashboard, mailbox, blokkades) archiveren nadat hun werk in RESULTAAT staat. Eigen worktrees per stroom zijn aan te raden zodra de 64 wijzigingen gecommit zijn; nu zou een worktree het lopende werk missen.

**Praktijktest (twee onafhankelijke en één gedeelde wijziging tot een geïntegreerde build):** nog niet gedaan; hoort bij de integratiestap van stroom A.

## Handelingen voor Brecht (gebundeld)

| # | Handeling | Punt | Kost |
|---|---|---|---|
| 1 | Google Admin: DKIM-sleutel voor **gevelzorg-b2b.com** maken, TXT zetten in Vercel-DNS (of een sessie met uw ja), "Verificatie starten" | 14 | €0 |
| 2 | JouwWeb-domeinbeheer: TXT `_dmarc.gevelzorg.be` = `v=DMARC1; p=none; rua=mailto:info@gevelzorg.be` | 14 | €0 |
| 3 | Daarna testmail per verzendroute goedkeuren (victor@gevelzorg-b2b.com, info@punchsite.be, info@gevelzorg.be) | 14 | €0 |
| 4 | Billit: bevestigen welk abonnement loopt (Peppol zit alleen in een betalend plan) | 19 | €7,50/maand (tot 25 documenten) of €25/maand (tot 500), als er nog geen betalend plan is |
| 5 | Eerste echte Peppol-factuur via Billit goedkeuren; boetebedragen en twijfelgevallen (Nederlandse klanten) met de boekhouder nakijken | 19 | €0 |
| 6 | Bewakingsdienst: ja of nee op UptimeRobot gratis, elke 5 min, melding na 15 min, naar info@gevelzorg.be; account aanmaken | 21 | €0 |
| 7 | Neon: herstelvenster op 7 dagen zetten (Neon-console, Settings, History) | 22 | ±$0,20/maand per GB geschiedenis |
| 8 | Ja of nee op wekelijkse versleutelde export buiten de repository | 22 | €0 |
| 9 | Akkoord per pad op de opruimlijst §25 | 25 | €0 |
| 10 | Oude, niet-actieve sessies laten archiveren | 26 | €0 |
| 11 | Pc-uit-test: pc een uur uit, dan https://agency.gevelzorg-b2b.com op de gsm openen | 18 | €0 |
| 12 | Optioneel: 16 GB DDR4-3200 SO-DIMM (vrije sleuf eerst nakijken) | 18 | ±€35 tot €50 eenmalig |
| 13 | Google Ads: ja of nee op API-toegang (beheerdersaccount, developer-token, OAuth-client); tot dan wekelijks een CSV-export | 7 | €0 |
| 14 | Meta: Meta-app en systeemgebruiker in portfolio DeliBo; Instagram @punchsite.be koppelen aan de pagina | 8 | €0 (advertenties apart, niet inbegrepen) |
| 15 | GA4-eigenschap en toestemmingsbanner op de sites; beslissen welke sessie de formulieren aanpast | 9 | €0 |
| 16 | WhatsApp: Business-account met het gratis testnummer van Meta; het echte nummer pas later kiezen | 10 | €0 voor testen; sjabloonberichten later per bericht volgens Meta-tarief |
| 17 | YouTube: kanaal kiezen; Piper en ffmpeg laten installeren (gratis download) | 11 | €0 |
