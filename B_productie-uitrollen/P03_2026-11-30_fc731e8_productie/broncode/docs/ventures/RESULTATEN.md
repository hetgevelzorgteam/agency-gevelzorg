# Ventures in de lokale agency · 28 november 2026

**Wat nu echt werkt:**

- Ventures draait mee op de lokale klok van de agency: elke 10 minuten één ronde van maximaal 8 taken, zolang de lokale app op deze pc draait. Dat is geen 24/7. Uitzetten kan met `VENTURES_LOCAL_SCHEDULE=off`; de noodstop in `/ventures/operations` en een centrale pauze van de agency houden alles stil.
- Bij de eerste ronde zet Ventures zijn eigen tabellen klaar in de lokale database (nooit op een externe database) en registreert het de gedateerde onderzoeken van 16 november één keer.
- Bron: de gratis TED-databank van de EU (aanbestedingen in België, Nederland, Duitsland, Frankrijk en Kosovo). Per zes uur maximaal drie opvragingen. Elke publicatie geeft per afdeling een opgeslagen dossier met de bronlink, bevindingen, open punten en een volgende stap.
- `/ventures/operations` toont nu bovenaan een tabel per afdeling: wie het doet (manager en specialist), voortgang, laatste resultaat met bronlink, blokkades en kosten. Per afdeling staan de drie recentste resultaten met hun bronnen.
- Betaalde AI in de TED-planning: geen. Dat werk is gratis bronopvraging en vaste rekenregels. De Ventures-kosten in `/ventures/operations` staan op €0, de maandlimieten ook.
- Apart daarvan heeft de agency een AI-ronde voor het Ventures-team (commits a91bcd6 en 69e966b). Die staat sinds 28 november rond 19.10 uur **aan** op jouw besluit. Ze draait hoogstens één keer per dag voor maximaal USD 0,40, betaald uit het AI-dagplafond van de agency (USD 4) en niet uit de Ventures-maandlimieten. Dat team telt 10 medewerkers in 4 teams: online, handel, YouTube en de aanbestedingsradar. Dropshipping is daar geschrapt.
- **Gecontroleerd in de echte lokale app** (127.0.0.1:3100, build met commit 5471561, serverlog van 28 november vanaf 18.15 uur Belgische tijd, foutenlog leeg). Vier rondes van telkens 10 minuten:
  - `done=32 queued=40 failed=0 observations=22 sourced=34`
  - `done=40 queued=69 failed=0 observations=34 sourced=39`
  - `done=48 queued=62 failed=0 observations=34 sourced=48` (rond 18.47 uur, met de volgende ronde)
  - `done=56 queued=55 failed=0 observations=34 sourced=57`
  - Na een herstart, rond 19.30 uur: `done=80 queued=37 failed=0 observations=34 sourced=83`.
  - Dus: er is echt werk afgerond (8 taken per ronde), er kwamen echte TED-aankondigingen binnen (34) en er zijn 83 opgeslagen dossiers met bronlink. Geen enkele taak mislukte. Ventures stond niet stil door een pauze. De wachtrij loopt na de golf leeg: 69, 62, 55, en na de herstart 37.
- **Dropshipping gestopt** op jouw besluit van 28 november ("dropshippen eruit halen"). De afdeling blijft zichtbaar met haar onderzoek van 16 november, gemarkeerd als gestopt. De werker plant er geen nieuw werk meer voor, sluit werk dat nog wachtte zonder het uit te voeren, en weigert nieuw leveranciersaanbod voor Dropshipping. Handelsvoorraden en Internationale Handel nemen aanbod nog wel aan.
- **Waarom de wachtrij eerst groeit en daarna leegloopt** (uit de code, `worker.ts`): per tijdvak van zes uur wordt TED hoogstens drie keer bevraagd, met elk maximaal 12 aankondigingen. Elke nieuwe aankondiging geeft 3 afdelingstaken, dus hoogstens 108 per tijdvak. Een aankondiging die al gezien is, levert niets nieuws op. Daarnaast krijgen de 10 dossiers van 16 november hooguit één beoordeling per dag. De verwerking haalt 8 taken per 10 minuten, dus 288 per tijdvak. Na een opvraging is er dus een golf die binnen enkele uren wegwerkt; het log hierboven bevestigt dat.
- **Rapporten** ontstaan alleen om 08.00 en 20.00 uur. `reports=0` tussen die uren is normaal.
- Tests: `tests/ventures-local.test.ts` (nieuw, met een nagebootste TED-bron), `ventures-operations`, `ventures-control`, `ventures/module` en `ventures`: 15 van 15 geslaagd. Typecontrole geslaagd. Testgegevens bestaan alleen in tijdelijke testdatabases.

- **Schermen gecontroleerd** op 28 november rond 19.55 uur, in Chrome op http://127.0.0.1:3100, nadat de eigenaar zich aanmeldde. `/ventures`, `/ventures/operations` en `/ventures?dept=market` laden zonder fouten, en de browserconsole toont geen fouten. Wat er te zien is:
  - **Werker:** "Achtergrondwerker bereikbaar"; laatste verwerking om 19.49 uur, volgende TED-ronde om 01.00 uur.
  - **Tabel per afdeling:** voor alle 10 afdelingen het team (manager en specialist), de voortgang, het laatste resultaat met TED-bronlink en datum, de blokkades en de kosten (€0,00, limiet €0,00).
  - **Storingen:** geen openstaande.
  - **Dossiers:** 99 opdrachten staan ter beoordeling.
  - **Dropshipping:** staat als "gestopt", met de reden.
- **Na de schermcontrole aangepast** (dit zit nog niet in de draaiende app): bij Dropshipping staat niet meer "automatisch brononderzoek". Werk doorgeven van of naar Dropshipping kan niet meer, zowel in het formulier als op de server.
- **Eerlijke kanttekening bij de inhoud:** de 99 dossiers zijn signalen uit aanbestedingen, geen klanten. Veel past niet bij jouw bedrijven: brandweerwagens, trapliften, schoolbouw in Frankrijk. De blokkades zijn bij elk TED-dossier dezelfde vier standaardcontroles. Het nut zit in snel schiften: per afdeling een paar dossiers aannemen en de rest afwijzen.

**Nog niet gecontroleerd:**

- Of de inhoud van de TED-dossiers commercieel bruikbaar is. Dat is een beoordeling per dossier.

**Wat de eigenaar nog moet doen:**

1. De Kosovaarse onderneming laten controleren: officiële naam en registratienummer aanleveren. Zonder dat mag Ventures niemand contacteren of iets aanbieden.
2. Een eigen Ventures-mailbox openen. Er is nu geen verzendfunctie; Ventures doet alleen onderzoek en voorbereiding.
3. De Ventures-maandlimieten in `/ventures/operations` mogen op €0 blijven: de TED-planning kost niets, en de AI-ronde (die je hebt aangezet) gebruikt die limieten niet.
4. De open beslissingen per afdeling beoordelen (kolom "wachten op jouw besluit"). Een TED-dossier is een kans, geen verkoop.

# Interne onderzoeksrun · 16 november 2026

De lokale Ventures-database ontving 10 opdrachten. De verwerking doorliep 40 taakstappen, schreef 60 initiële gebeurtenissen en koppelde de opdrachten aan 5 gedeelde kansendossiers. De officiële TED-controle en de controle van het downloadproduct voegden daarna elk een gebeurtenis toe. Eén digitale oplevering is intern afgerond. Negen onderzoeksdossiers staan ter beoordeling. De bronobservaties zijn tijdens de ontwikkeling door Codex verzameld. De module verwerkt die observaties met gewone software en kan TED-publicaties op verzoek opnieuw opzoeken.

| Afdeling | Opgeslagen uitkomst | Openstaande beslissing |
| --- | --- | --- |
| Internationale Handel | TED 774824-2026, Paderborn. Drie kandidaatleveranciers. Apart dossier België–Kosovo. | Volledig bestek, bindende specificaties, drie offertes en opdrachtgeversmandaat. |
| Zakelijke Bemiddeling | Historische dakrenovatie in Puurs. Tectum Constructors en MUTEC passen bij de categorie. | Concrete nieuwe aanvraag, capaciteit en toestemming voor introductie. |
| Dropshipping | 25 Belgische winkelbenchmarks, vijf verdiepende leverancierscontroles en nul verkoopvrijgaven. | Inkoop, voorraad, veiligheid, lokaal vraagbewijs, levering en rendement. |
| Prijsvergelijking | Drie monitorstandaards met prijzen €19,99, €24,99 en €19,99. | Tweede winkel, volledige leverprijs en partnerprogramma. |
| Handelsvoorraden | Vijf identificeerbare plaatmateriaalkavels bij Troostwijk in Wagenberg. | Actuele lotstatus, schade, afzet, opgeld en transport per bruikbare m². |
| Bedrijfsadministratie | Dienstbeschrijving en voorbeeldcontrole van twaalf bestelde en tien geleverde eenheden. Verschil van twee gedetecteerd. | Klantintake en verwerkingsovereenkomst. |
| Online Opdrachten | Drie diensten uitgewerkt met acceptatiecriteria: documentenindex, CSV-opschoning en een projectreferentiepagina. | Betaalbereidheid en toegestane verkoopkanalen. |
| Softwareontwikkeling | Drie probleemhypothesen en voorstel voor een lokale boncontrole. | Interviews, geanonimiseerde dossiers en een opdrachtgever. |
| Digitale Producten | Werfregister via beveiligde download, vier documenttypen, tien kolommen, 256 bytes UTF-8. SHA-256 `eb18080a9cbfbe68199a2caee852df08dba7b561f39d390b8c7fea4e45caf344`. | Klantvalidatie, licentie en echte betaalde levering. |
| B2B Verkoopdiensten | Eén onderbouwd bedrijfsprofiel voor Tectum Constructors. | Contactgrond, mandaat en concrete interesse. |

Op 16 november 2026 bevestigde de TED Search API de naam van de koper en datum van de Paderbornse aanbesteding. De tijd uit het afzonderlijk gecontroleerde bronveld is 17 december 2026 om 08.00 uur CET. De proef leverde geen zakelijke contacten, gefactureerde diensten of ontvangsten op. [Officiële TED-publicatie](https://ted.europa.eu/en/notice/-/detail/774824-2026)

[Verdiepende controle van de vijf seizoenskandidaten](LEVERANCIERSSELECTIE.md) · [Mobiel gespreksblad België–Kosovo](KOSOVO-17-NOVEMBER.md)

**Getest.** De TypeScript-controle en geoptimaliseerde build slaagden. Twintig bestaande tests, vijf Ventures-tests en twee afzonderlijke Chrome-scenario’s slaagden. Het Ventures-scenario controleerde aanmelding, profielnotitie, mobiel/tablet/desktop, de zes opgeslagen bestel- en retourstappen en de beveiligde CSV-download. De bestaande kantoortest controleerde de werking van de centrale app.

**Kosten.** De tien interne taken staan geregistreerd met €0 directe uitvoeringsuitgaven. Er is geen betaalde model-, browser-, advertentie- of betaalprovider door de Ventures-worker aangeroepen. De kosten van de ontwikkelchat en de daarin geraadpleegde zoekfunctie zijn niet beschikbaar als afdelingsfactuur. Een nettowinst of marge kan hieruit niet worden berekend.

**Reproductie.** Gebruik een verse submap onder `.agency-data/ventures`, voer `scripts/ventures/research.ts` en vervolgens `scripts/ventures/verify-delivery.ts` uit met de repositoryversie van tsx. De eerste run is idempotent. Wijzigingen in toekomstige bronobservaties horen in een nieuw gedateerd onderzoeksdossier.
