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
