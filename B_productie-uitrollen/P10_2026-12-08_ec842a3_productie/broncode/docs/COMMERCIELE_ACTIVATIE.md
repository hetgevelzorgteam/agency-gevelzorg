# Commerciële activering — opdracht 004

Deze uitbreiding gebruikt uitsluitend de bestaande Agency De Lille-app, privé repository, Vercel-project en Neon-database. De GevelZorg-website en zakelijke applicatie zijn niet gewijzigd.

## Werking

De centrale opdracht doorloopt een echte AI-directie-instructie, bedrijfsdirectieplan, twee managerplannen, 19 specialistische bijdragen, kwaliteitscontrole, afdelingsrapporten, bedrijfscontrole en een eindrapport. De bestaande 19 profielen blijven behouden; marktverkenning, opvolging, salesanalyse en B2B-kwaliteit brengen het totaal op 23. Een managerplan moet bij commerciële activering iedere beschikbare specialist een eigen taak geven.

Onderzoek gebruikt OpenAI hosted web search met maximaal drie zoekhandelingen per onderzoeksaanvraag. Providerresponse, bronnen/citaties, gemeten tokens en beschikbare tooltellers worden blijvend opgeslagen. Een rapportlink zonder vastgelegde bronraadpleging wordt verwijderd. B2B-inventarisatie accepteert uitsluitend een officiële website waarvan het domein overeenkomt met een vastgelegde providerbron. Prospecten worden per onderneming en canoniek domein samengevoegd.

De openbare contactcontrole leest maximaal drie bedrijfswebsites per stap, respecteert gevonden robots-regels en gebruikt HTTPS met een vast publiek DNS-adres. Alleen letterlijk gevonden algemene adressen van hetzelfde domein worden opgenomen. Een algemeen adres bewijst geen rechtspersoon of toestemming. Contactgrondslag blijft ongeverifieerd totdat een afzonderlijke controle en contactpilotbesluit zijn afgerond.

Iedere stap draait server-side via de bestaande Vercel Workflow. Grotere bron-, extractie- en rapportstappen zijn afzonderlijk hervatbaar. Afgeronde resultaten en betaalde antwoorden krijgen checkpoints. Bij onzekere providerverwerking blijft de reservering staan en worden nieuwe betaalbare aanvragen geblokkeerd. Pauze, stop, budgetcontrole en herstart werken ook over drie taakniveaus.

## API-tegoed

Op 16 november 2026 is in de officiële OpenAI Platform-interface gecontroleerd:

- Personal, `org-aUs6eDIrHcU1kmae2bpp24xq`.
- Default project, `proj_1PTv0JoqOCEXMkxlSrozSAvF`.
- Werkelijke gratis grant US$98,00, aanvankelijk US$0 gebruikt; vervaldatum 15 december 2026.
- Het nominale gekoppelde Pro-voordeel is US$100 per maand. Dit is niet hetzelfde als de eerste geprorateerde grant.
- De bestaande sleutel accepteert de expliciete organisatie/projectcombinatie. Luna, Sol, Astra en Realtime 2.1 mini zijn beschikbaar.
- Geen betaalmethode, aankoop, automatische opwaardering of verhoging van providerlimieten uitgevoerd.

Het kunstmatige USD10-maandplafond wordt voor dit gecontroleerde gratis tegoed niet gebruikt. De reserveringscontrole gebruikt de grant, vervaldatum, sinds de controle geregistreerd verbruik en openstaande reserveringen. Iedere opdracht houdt daarnaast een begrensde uitvoeringsruimte. Er is geen betaalde fallback. Andere consumenten van dezelfde providerorganisatie kunnen niet uit dit lokale kostenboek worden afgeleid: het providersaldo is een gedateerde controle, geen live saldo.

De kleine echte controlevraag leverde `OK` op, met 11 invoer- en 5 uitvoertokens. De hervatte oorspronkelijke marketingopdracht leverde acht rapporten op; de toen geregistreerde kostenraming was US$0,180348. Nieuwe rondes verhogen het werkelijke lokale gebruiksoverzicht.

Tarieven zijn gecontroleerd op 16 november 2026 via de officiële model- en prijspagina’s. De app toont gemeten tokens, conservatieve berekeningen, zoekkostenramingen en reserveringen afzonderlijk van bevestigde facturen. Bij een ontbrekende billable zoekteller worden maximaal drie zoekfees geraamd; een tegenstrijdige teller wordt niet afgerekend als drie. Hosted interne verwerking heeft geen door ons gegarandeerde harde dollargrens. Spraak gebruikt de bestaande begrensde sessies en een expliciet als raming aangeduide dollarreservering.

## Marketingbudget en externe acties

Het eerste externe marketingbudget is maximaal EUR500 voor 16 november–16 december 2026. Google300, Meta100 en reserve100 zijn voorgestelde allocaties. Zij geven geen opdracht tot uitgave. De financiële noodstop staat aanvankelijk aan voor externe campagnes. Betalingen, verplichtingen en providerkosten worden niet verzonnen. Ongekoppelde advertentiegegevens en kosten per gekwalificeerde aanvraag blijven onbekend.

De eerste campagnegoedkeuring kan pas concreet worden gemaakt met het definitieve managerplan, exacte advertentieaccounts, betaalroute, data en providerlimieten. Het eerste contactpilotbesluit vereist de exacte doelgroep/adressen, rechtmatigheid, stijl, afzender, volume, afmeldprocedure en bezorgbaarheidscontrole. Tot dat besluit worden alleen concepten gemaakt. De huidige actieve uitvoering betreft onderzoek, CRM, rapportering en campagnevoorbereiding; er worden geen advertenties gepubliceerd of berichten verzonden.

De noodstop blokkeert volgende agency-stappen. Elders buiten de app gestarte advertenties moeten ook in het betrokken advertentieaccount worden gepauzeerd. Het scherm maakt die grens expliciet.

## Directe verbindingen

Serveradapters lezen officiële API’s van Google Ads v26, Meta Graph v27, GA4, Search Console, Apollo authenticatie, HubSpot legacy v3, Gmail-profiel en PayPal reporting. Iedere controle valideert een echte dataleesaanvraag, niet alleen de aanwezigheid van een sleutel. Geheimen blijven server-side. Er zijn geen overdraagbare runtimecredentials aangetroffen voor deze commerciële diensten; Codex-plugins geven de zelfstandige app geen accounttoegang.

Google Ads kent geen afzonderlijke readonly OAuth-scope: gebruik een leesrol en de vaste allowlist van de app. Apollo voert geen enrichment of betaalde zoekactie uit. HubSpot gebruikt bewust het exact gecontroleerde legacy-contract; een actuele date-based migratie is niet als geverifieerd voorgesteld. Mailverzending, advertentiemutaties, betalingen en automatische PayPal-machtigingen worden door deze leesadapters niet uitgevoerd.

PayPal moet persoonlijk worden gecontroleerd. Nieuwe Belgische Google Ads-accounts bieden doorgaans geen PayPal/postpay-route; prepaid is voor nieuwe Belgische accounts evenmin beschikbaar. Meta-ondersteuning blijft afhankelijk van het echte account. Een PayPal-saldo begrenst eventuele bank-/kaartfinanciering niet.

## Dagelijkse planning

Vercel Cron voert dagelijks om 07:00 UTC een beveiligde servercontrole uit: 08:00 wintertijd, 09:00 zomertijd in België. `CRON_SECRET` is vereist. De dagregistratie is idempotent. Bestaande actieve rondes worden hergebruikt. Nieuwe regio/doelgroepcombinaties worden in kleine rondes onderzocht, aanvankelijk aannemers, syndici en vastgoedbeheer in Oost-Vlaanderen. Daarna volgen systematisch 15 categorieën over zes regio’s. Een afgeronde onderzoeksronde betekent geen volledige marktdekking of gegarandeerde klanten.

Bij geen nieuw werk, agency-pauze, verlopen tegoed of ongereconcilieerd verbruik worden geen nieuwe AI-aanvragen gestart. Koppelingen die wel geconfigureerd zijn worden read-only gecontroleerd; een ontbrekende integratie blokkeert ander intern werk niet.

## Controle en bewaring

De controle omvat typecheck, budget-/CRM-/taakboomtests, de volledige teamstroom met expliciete wegwerpfixtures, productiebouw en browsercontrole van aanmelding, duurzame CRM-registratie, bezwaar, privacy en computer-/telefoonweergave. Testbedrijven en testresultaten worden uitsluitend in geïsoleerde testdatabases gemaakt.

De aanvullende controles omvatten het volledige oude archief voorbij 500 overzichtstaken en 100 recente resultaten, hergebruik van afgebroken providertekst met volledige usage, het ondersteunde prospect-uitvoerformaat, één licht gesprekantwoord op een begroeting, en het overslaan van dubbel dagelijks marketingonderzoek bij gelijke invoer. Oude taaklinks halen hun volledige taakfamilie op. De eigenaarsexport bevat het volledige operationele archief, zonder aanmeldgegevens of API-sleutels.

De eigenaar bevestigde tijdens deze opdracht dat uitsluitend een bestaand Google Ads-account beschikbaar is. Een rechtstreekse Google API-koppeling vraagt nog controle van de bestaande Google Cloud/OAuth-inrichting, Ads developer token en het exacte advertentieaccount. Extra rapportageleveranciers of betaalde Vercel Connect-koppelingen zijn niet toegevoegd. Op 16 november was het eigen adres www.agencydelille.be nog niet via DNS bereikbaar; de gecontroleerde app staat op https://agency-de-lille.vercel.app.

De versleutelde back-up omvat ook creditcontrole, bronresponses, CRM-gebeurtenissen, bezwaren, concepten, financieel boek, marktdekking, lessen en dagregistraties. Herstel blijft uitsluitend naar een lege database toegestaan. Oudere back-ups behouden nieuwe kolomdefaults. De bestaande productiedatabase wordt nooit door een oudere lokale kopie vervangen.

Officiële bronnen: [OpenAI pricing](https://developers.openai.com/api/docs/pricing), [web search](https://developers.openai.com/api/docs/guides/tools-web-search), [Belgische spamregels](https://economie.fgov.be/nl/themas/online/elektronische-handel/spam/veelgestelde-vragen-over-spam), [GBA direct marketing](https://www.gegevensbeschermingsautoriteit.be/professioneel/thema-s/direct-marketing/toestemming-en-rechtmatige-belangen), [Google betaalmethoden](https://support.google.com/google-ads/answer/2375433?hl=nl), [Google prepaid-landen](https://support.google.com/google-ads/answer/2393016?hl=en), [PayPal automatische betalingen](https://securepayments.paypal.com/be/cshelp/article/what-is-an-automatic-payment-and-how-do-i-update-or-cancel-one-help240?locale.x=en_BE).
