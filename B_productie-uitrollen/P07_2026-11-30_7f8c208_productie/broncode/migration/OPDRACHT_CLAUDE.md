# Volledige structurele overbouw — Agency De Lille

## Opdracht en afbakening

Bouw de bestaande Agency De Lille in deze lokale Claude Code-werkmap door tot een zichtbaarder en betrouwbaarder kantoor. Behoud de volledige functionele agency. Gebruik de broncode als vertrekpunt; vervang geen bestaande duurzame processen door een statische demo. GevelZorg is de eerste actieve onderneming. Andere ondernemingen en hun dossiers blijven afzonderlijk. De eigenaar is Brecht De Lille.

## Kantoor dat de eigenaar direct begrijpt

- Maak de startpagina een echt werkoverzicht: wat loopt nu, wie wacht waarop, wat is opgeleverd, welke beslissing vraagt aandacht en wat is de volgende geplande uitvoering. Toon tijdstip van laatste succesvolle opslag/controle.
- Toon een herkenbaar organigram: algemeen directeur Alexander De Lille, bedrijfsdirecteur Alexander De Wit, marketingmanager Charlotte De Vos, B2B-manager Mathieu De Bruyne en alle negentien specialisten. Naam, rol, afdeling, concrete opdracht, actuele fase en aantoonbaar resultaat zijn direct te openen. Wachtend/slapend is niet 'actief'.
- Maak de afdelingen Marketing Particulieren en B2B Sales & Syndici herkenbaar. Toon 07.30–19.30 Europe/Brussels voor particulier en 24/7 voor de begrensde B2B-planning. Particulier is voorlopig uitsluitend leadgeneratie.
- Gebruik rustig, helder Nederlands, grote leesbare tekst, duidelijke statussen met tekst én kleur, voldoende contrast, passende witruimte en een bruikbare telefoonweergave. Geen technische details in de normale eigenaarflow.
- Maak alle echte schermen bereikbaar: opdrachten en deelopdrachten, resultatenarchief, medewerkersgesprekken, CRM, postvak met concepten en verbindingen, bedrijfsdocumenten met revisies, dagrapporten, bronbewijs, kosten/budget, goedkeuringen en instellingen. Geen dode knoppen of nepgetallen.

## Werkelijke uitvoering behouden en herstellen

Behoud de directe manager-specialist-kwaliteitscontrole-eindrapportstroom, duurzame PostgreSQL-opslag, Workflow-checkpoints, uitvoeringsleases, pauze/hervatten/stop, idempotente planning, hele archiefexport, budgetreserveringen en bedrijfsscheiding. De huidige bron heeft 42 betekenisvolle tests en een Playwright-stroom; blijf die gebruiken en breid alleen uit waar de nieuwe wijzigingen dat vragen.

Hoogste prioriteit: gratis Neon-quota veroorzaakte op 23 november SQLSTATE 53000 en fout 500 bij aanmelden. Onderzoek de oorzaak van verbruik en maak een begrijpelijke storingstoestand. Voorkom dat de normale startpagina bij iedere korte peiling de volledige schema-migratie/het hele archief wakker houdt. Voer geen ongecontroleerde betaalde upgrade uit. Presenteer een concrete duurzame hosting-/databaseroute binnen de bestaande afspraken. Bewaar de bestaande productiedata: een oude back-up is geen vervanging voor de recentste productie.

Maak lokaal een afzonderlijke blijvende database. Gebruik de meegeleverde gedateerde historie uitsluitend via een herhaalbare, gevalideerde import in een lege lokale database met uitgaande acties uit. Behoud oorspronkelijke IDs en tijdstippen. Vul nieuwe schemadefaults aan zonder geschiedenis te herschrijven. Maak die lokale herstelstatus zichtbaar. Geef de eigenaar een normale eigen login via de bestaande setup; geen vast wachtwoord in code of documentatie. Test met aparte accounts/testdata, los van de herstelkopie.

## Communicatie en verkoop

Victor Laurent schrijft B2B-introducties, Marie Simon antwoordconcepten, Simon Verstraete hoogstens één passend opvolgconcept na zeven dagen; ieder heeft een eigen gecontroleerde verzendidentiteit nodig. Elise Van Damme kwalificeert reacties zonder zelfstandige externe tools.

Bij echte B2B-interesse: eerst dossier naar info@gevelzorg.be, pas na provideracceptatie één melding 'Brecht neemt uw dossier over'; daarna geen automatische commerciële opvolging voor die relatie. Respecteer afmeldingen centraal, maak geen duplicaten en probeer onzekere verzendingen niet blind opnieuw. Eerste koude contactpilot blijft een concrete afzonderlijke beoordeling. Geen koude WhatsApp-prospectie.

Mailboxen en WhatsApp waren nog niet verbonden. De betaalde JouwWeb-extra mailboxen zijn overgeslagen. Gratis kandidaten zijn onderzocht, niet aangemaakt. De bestaande adapter is alleen JouwWeb. Lark kan gratis mail bieden maar vraagt eigen providerondersteuning, accountcontrole en een bewuste keuze voor domeinmailmigratie. Lark/Resend/Zoho zijn geen onbeperkte route voor ongevraagde prospectie. Behoud info@gevelzorg.be en telefoonnummer +32470987076; verander geen MX/DNS of bestaande telefoonapp stilzwijgend.

Google Ads is volgens de eigenaar aanwezig; een geldige directe app-koppeling is niet aangetoond. Meta/WhatsApp moeten nog officieel verbonden worden. Maak ontbrekende toegang en de benodigde volgende actie duidelijk. Een ingestelde sleutel is geen bewezen werkende verbinding. Geen campagnes of contactberichten publiceren als onderdeel van deze verbouwing.

## Oplevering die 'echt werkt' aantoont

1. Maak een haalbare takenlijst en begin direct met uitvoering; stop niet bij analyse.
2. Verifieer de installatie met de bestaande vergrendelde afhankelijkheden. Gebruik de geïnstalleerde Next-handleidingen.
3. Herstel de kwetsbaarheden die de lokale echte stroom blokkeren en verbeter het kantooroverzicht.
4. Controleer aanmelden → dashboard → opdracht → opslag → taakuitvoering/status → resultaat → herladen. Controleer CRM, documentrevisies, postvak, pauze/stop en export. Providerproeven alleen wanneer echte toegang en budget concreet beschikbaar zijn.
5. Voer typecontrole, relevante tests, productiebuild en browsercontroles op mobiel en desktop uit. Herstel geconstateerde fouten. Geen beroep op oude testresultaten als vervanging voor controles van de nieuwe code.
6. Open de echte lokale preview in Claude en laat die staan. Bewaar screenshots en werkelijke testuitslagen, zonder geheimen.
7. Leg in `migration/RESULTAAT_CLAUDE.md` vast: gewijzigde onderdelen, gecontroleerde paden, echte resultaten, lokale hersteldata versus nog ontbrekende actuele productiedata, ontbrekende providers en een concrete uitrol-/terugvalroute. Maak een eigen commit voor de beoordeelbare wijzigingen. De bestaande online agency blijft bewaard totdat de eigenaar de nieuwe versie kan controleren.
