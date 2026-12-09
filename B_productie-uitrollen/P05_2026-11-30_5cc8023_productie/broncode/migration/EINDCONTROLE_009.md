# Eindcontrole lokale Agency De Lille — 23 november 2026

De eigenaar opent de agency in Claude of op http://localhost:3100, meldt zich aan met de bestaande aanmelding en ziet vanuit opgeslagen gegevens het kantoor, medewerkers, werk, CRM en resultaten. Dit is een lokale historische herstelversie met een duidelijke datumvermelding, geen actuele productie of actieve 24/7-hosting.

| Onderdeel | Werkelijk vastgesteld |
|---|---|
| Bron en ontwikkeling | Volledige bestaande privé bron, structuur en afspraken overgedragen; Claude Code heeft de overbouw en eindreview uitgevoerd |
| Typecontrole | Geslaagd |
| Softwaretests | 48 geslaagd, 0 fouten; geïsoleerde testgegevens, bestanden één voor één |
| Productiecompilatie | Geslaagd; lokale productiepreview opnieuw gestart |
| Volledige oorspronkelijke browserstroom | 1 Playwright-test geslaagd |
| Databasestoring | PostgreSQL-quotumfout in een geïsoleerde protocolsimulatie: pagina's tonen storing, API en cron 503; proceslokale rustpauze, geen globale garantie |
| Eigenaar → API → opslag → overzicht | Bestaande lokale eigenaar kan aanmelden; 23 medewerkers, 33 opdrachten, 41 resultaten en 8 prospects behouden |
| Resultaat → volledige tekst → download | Werkelijk opgeslagen tekst wordt op aanvraag geladen en is volledig aanwezig in de download |
| Export | Volledig operationeel archief lokaal opgeslagen, zonder authenticatietabellen of mailboxwachtwoorden |
| Desktop en telefoon met de echte eigenaar | 1440×1000 en 390×844; herstelbanner zichtbaar, geen horizontale overloop, 0 browserfouten |
| Productie | Niet gewijzigd; nieuwere productiegegevens niet met de oudere kopie overschreven |

De bestaande eigenaar is rechtstreeks vanuit dezelfde versleutelde back-up naar de lokale authenticatietabellen hersteld. Wachtwoord- en PIN-hashes zijn alleen lokaal overgenomen, geen aanmeldsessies of providercredentials. De nieuwe lokale authenticatie gebruikt haar eigen servergeheim. Aanmeldgegevens zijn niet in chat, screenshots, broncode of overdrachtsdocumenten geplaatst.

De eigen herstelkopie is van 16 november 2026, 15.48 UTC. De productiedatabase weigerde op 23 november verbindingen wegens quota. Een recente export en reconciliatie zijn daarom nog nodig zodra de provider weer toegang geeft. De gemeten verbruiksvermindering bewijst nog geen blijvende gratis hostingmarge.

Mailboxen staan gepland en WhatsApp is niet verbonden. Zelfstandige AI-uitvoering blijft lokaal ongeconfigureerd en gepauzeerd totdat de eigenaar de openstaande providerkeuze heeft beantwoord. Er is geen aankoop, opwaardering, campagne, uitgaand contactbericht, DNS-wijziging of productie-uitrol uitgevoerd.

Uitgebreid bewijs: `RESULTAAT_CLAUDE.md` en `CONTROLE_EIGENAAR_2026-11-23.json`. De logboeken, daadwerkelijke export en screenshots staan lokaal onder `.agency-data/claude-controle/` en `.agency-data/migration/` en zijn door Git genegeerd.
