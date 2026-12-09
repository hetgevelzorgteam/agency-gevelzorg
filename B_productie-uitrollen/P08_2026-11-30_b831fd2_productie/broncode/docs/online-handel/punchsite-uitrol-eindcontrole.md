# Eindcontrole uitrol PunchSite-team (commit e55c603)

Voorbereid op 30 november 2026. **Nog niets uitgerold.** Staging en productie zijn niet aangeraakt.

## Wat er uitgerold wordt

Commit `e55c603` op `codex/claude-agency-rebuild-009`. Bovenop `78dd9b2` (werving) zit daarin:

* de teamketen van 16 werkers plus de gedeelde controleur,
* de 2 correctierondes,
* klanten zoeken, sectoronderzoek en gratis voorbeeldsites.

Wat in de werkmap nog niet vastgelegd is van andere sessies, gaat **niet** mee. Het uitrolscript werkt enkel met een schone export van deze ene commit.

## Gecontroleerd

| Controle | Uitkomst |
|---|---|
| Typecontrole op een schone kopie van de commit | geen fouten |
| Alle tests op die schone kopie | 223 van 223 geslaagd |
| Lokale app in een afgeschermde testdatabase | studioscherm toont 17 werkers; ketting zonder gaten, zonder werkers zonder werk, zonder ongecontroleerde stap naar buiten |
| Openbare gids (OpenStreetMap), één echte opvraging | 30 horecazaken met eigen website in Oost-Vlaanderen, niets opgeslagen |
| Export bevat geen geheimen | enkel `.env.example` |
| Productiebouw van de export (`next build`) | geslaagd, alle routes gebouwd, ook `/site/[token]`. Lokaal met webpack, omdat Turbopack de gekoppelde pakketmap buiten de export weigert. Vercel bouwt met zijn eigen pakketten |
| Instellingen in Vercel | niet na te gaan vanuit deze sessie: de Vercel-koppeling ziet geen projecten in het team. Zie stap 2 hieronder |
| Proef op staging | niet gedaan: de veiligheidscontrole van de sessie weigerde het uitrolscript. Zie stap 1 hieronder |

## Wat de uitrol in de productiedatabase verandert

Bij de eerste start na de uitrol, eenmalig en zonder iets te wissen:

* 6 nieuwe AI-werkers: Bram Wouters, Lien Maes, Kato Verbeke, Tibo Janssens, Lotte De Smet en Daan Visser.
* Jules Goossens krijgt de titel "Postvak, intake en klantcontact PunchSite" en één regel extra in zijn opdracht. Zijn geschiedenis blijft.
* Nieuwe tabellen voor correcties, versies, sectorsites en sectorboeken.
* 4 nieuwe kolommen bij de websitebestellingen.
* Eén nieuwe mailsoort: `site_update`.

## Wat daarna vanzelf start

Alles hieronder valt binnen de bestaande AI-limiet van USD 200 per maand.

| Wat | Wanneer | Kost |
|---|---|---|
| Lotte zoekt klanten | elke werkdag tussen 7 en 21 uur | geen AI |
| Kato schrijft een sectorboek | één sector per dag, tot elke sector een boek heeft; daarna elke 21 dagen | enkele AI-oproepen per boek |
| Wachter en herinneringen voor correcties | bij elke vaste controle | geen AI |

**Er vertrekt geen enkele wervingsmail** zolang jij de werving niet aanzet in het Postvak.

## Wat jij moet doen

1. **Proef op staging.** Dit mag altijd volgens de vaste werkwijze:
   ```
   powershell -ExecutionPolicy Bypass -File scripts\hosting\uitrol.ps1 -Commit e55c603
   ```
2. **Instellingen nakijken** in Vercel, bij het project `agency-de-lille`, onder Environment Variables. Kijk enkel of de namen bestaan; de waarden hoef je niemand te tonen.
   * `MOLLIE_API_KEY`: zonder deze sleutel start geen enkele bestelling en geen betaalde extra ronde.
   * `AGENCY_PUBLIC_URL`: de vaste link van de agency. Zonder dit adres kan een klant geen preview of voorbeeld openen.
3. **Productie**, enkel na jouw akkoord:
   ```
   powershell -ExecutionPolicy Bypass -File scripts\hosting\uitrol.ps1 -Commit e55c603 -Doel productie -Akkoord "eindcontrole akkoord"
   ```
4. **De werving aanzetten** in het Postvak. Dan starten de eerste mails: week 1 hoogstens 25 per werkdag.
5. **Voorbeeldmails goedkeuren.** Elk gratis voorbeeld wacht in het Postvak op één klik.

## Terugdraaien

Het script controleert na de uitrol `/api/status` en de inlogpagina. Is een van beide niet groen, gebruik dan de vorige productie-uitrol in Vercel (Instant Rollback) of volg HOSTING-PLAN §6. De nieuwe tabellen en werkers mogen blijven staan: de oude code gebruikt ze niet.
