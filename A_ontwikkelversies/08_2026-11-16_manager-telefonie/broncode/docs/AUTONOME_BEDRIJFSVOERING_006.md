# Dagelijkse bedrijfsvoering 006

Werkgebied: Oost-Vlaanderen, West-Vlaanderen, Henegouwen, Antwerpen en Brussel. Historische gegevens uit andere regio’s blijven bewaard. Bestaande 23 profielen: 19 specialisten, twee managers, één bedrijfsdirecteur en één hoofddirecteur. Er zijn geen profielen vervangen of verdubbeld.

## Zelfstandig serverproces

Vercel Cron controleert iedere 30 minuten van 04.00–19.30 UTC of de unieke dagworkflow bestaat. Deze vroege bootstrap werkt zowel in winter- als zomertijd. De workflow berekent absolute tijdstippen voor Europe/Brussels, slaapt duurzaam tot 07.30 en controleert de werkvoorraad iedere 30 minuten tot 19.30. Slapen gebruikt geen doorlopend serverproces of open browser. Herstelcontroles blijven buiten de kantooruren mogelijk; nieuwe betaalbare uitvoeringsstappen worden daarnaast bij budgetreservering op de kantooruren gecontroleerd.

Vier blijvende rapporten: 07.30 planning, 12.00 voortgang, 17.00 commerciële/operationele controle, 19.30 afsluiting. Rapporten gebruiken opgeslagen feiten en geen extra LLM-opdracht. De geplande en werkelijke registratietijd blijven zichtbaar. Een late eerste activering wordt nooit als een tijdige ochtendstart voorgesteld. De planning is geen realtime-SLA: een providerstoring kan uitvoering vertragen; catch-up en een extra Cron-controle herstellen gemiste stappen.

Maximaal twee zelfstandige hoofdopdrachten worden tegelijk gestart. De bestaande commerciële taakboom coördineert de teams; nieuwe afzonderlijke werkvoorraden gebruiken bestaande medewerkers voor dossiercontrole, prestatieanalyse, technische kennis en publieke project-/aanbestedingskansen. Managers dragen werk over met taaknummer, verantwoordelijke, doelstelling, status en resultaatverwijzing. Medewerkers hebben een vastgelegd informatiebereik, kwaliteitscriteria, geschiedenis, kosten en probleemmeldingen. Alleen een geldige korte uitvoeringslease telt als werkelijk actief.

## Veilige hervatting

Een unieke database-dag en unieke Workflow-hooktoken voorkomen dubbele dagstarts; opdrachten hebben ook een unieke token per generatie. Ontbreekt de startbevestiging, dan wordt dezelfde token hergebruikt. Het systeem maakt hiervoor geen blinde nieuwe generatie. Een bevestigde onderbroken serverrun mag maximaal tweemaal hervatten vanaf bestaande checkpoints, uitsluitend zonder onzekere kostenreserveringen. Provider-/schema-/bevoegdheidsfouten gaan naar de eigenaar. De watchdog meldt een stroom zonder voortgang; hij herhaalt geen mogelijk betaalde aanvraag op basis van alleen een timeout. Annulering blijft definitief.

Na 19.30 worden geen volgende automatische providerstappen gestart. Een reeds verstuurde providerrequest kan nog aflopen; het resultaat en gemeten gebruik worden wel opgeslagen. Taken/checkpoints blijven beschikbaar en hervatten de volgende werkdag. Een dagplafondstop hervat pas in een volgende dagcyclus. Onzekere usage, verlopen gratis credit en globale noodstop blijven blokkerend.

## Kosten en bevoegdheden

De eigenaar bevestigde maximaal EUR5 extra hostingkosten per maand. Voor alleen dit Vercel-project is daarom een vroeg budget van USD1 bruto projectgebruik ingesteld, met automatische projectpauze op 100%. Dit is vóór verrekening van de gedeelde Pro-credit en laat marge tot de toestemming. Vercel controleert budgetten met vertraging: het is geen exacte harde factuurgrens. Bij pauze wordt ook het kantoor onbereikbaar; de database blijft bestaan. Het bestaande Pro-abonnement wordt niet gewijzigd. Geen andere projecten of branches van De Lille Ventures zijn aangepast.

Automatische AI: maximaal USD2 per Belgische kalenderdag, naast reserveringen, opdrachthiërarchie en de eindige gecontroleerde gratis grant van USD98 tot 15 december 2026. Geen aankoop, opwaardering, betaalde fallback of nieuw abonnement. Model-/zoekkosten worden op gemeten gebruik conservatief geraamd; dit is geen bevestigde providerfactuur. Een zoekreservering van USD0,50 is een planningseenheid en geen bewezen maximale providerrekening. Onbekend gebruik behoudt de reservering en blokkeert nieuwe aanvragen.

Workflow-events voor alleen 25 controles/dag zijn circa USD0,09/maand, exclusief extra opdracht-events, Functions, Queues, opslag en database. Werkelijke hostingkosten volgen uit providerbilling en het vroege projectbudget; geen nul-kostenclaim. Officiële bronnen: [Workflow-prijzen](https://vercel.com/docs/workflows/pricing), [Pro-credit](https://vercel.com/docs/plans/pro-plan), [projectbudgetten](https://vercel.com/docs/cli/budgets), [duurzaam slapen](https://workflow-sdk.dev/docs/api-reference/workflow/sleep), [idempotentie](https://workflow-sdk.dev/docs/foundations/idempotency).

Betaalde advertenties, externe prospectieberichten, betalingen, contractondertekening en externe meldingen blijven uit. De EUR500 campagnevoorbereiding is geen uitgaventoestemming.

## Bronnen en administratie

Projectkansen bewaren geraadpleegde bron, brondatum (of onbekend), regio/locatie, werkzaamheden, contactroute, relevantie en eventuele deadline. Eén canonieke bron wordt één kans. Een bronkans is geen gewonnen klant of contactrecht. Technische dossiers gebruiken officiële fabrikant-/technische bronnen met expliciete onzekerheden; geen verzonnen normen, prijzen, garanties of diagnose. Dossiers blijven interne, ongeaccordeerde resultaten tot menselijke controle.

Bedrijfsdocumenten worden alleen door de eigenaar ingevoerd/gewijzigd. Elke wijziging bewaart een nieuwe versie, herkomst en goedkeuring. Herstellen kopieert een oude inhoud naar een nieuwe versie; er wordt geen historie verwijderd. Alleen de nieuwste goedgekeurde versie gaat naar relevante interne administratieve taken. Ontbrekende prijslijsten, klantdossiers en werfplanning worden gemeld. Er is geen nieuwe koppeling met of wijziging in de bestaande GevelZorg website/businessapp.

Google Ads is op 16 november via de bestaande eigenaarssessie gelezen: DeliBo/GevelZorg-account, getoonde GevelZorg-campagne onderbroken, EUR0 in de getoonde periode 17 oktober–15 november, conversiemeting vraagt aandacht. Dit is geen live API-koppeling. OAuth-/Ads-API-toegang moet nog worden ingericht met de juiste bevoegdheden. Er is niets aan campagnes, toegang of betalingen gewijzigd.

## Herstel en verificatie

Voor deze uitbreiding is een volledige versleutelde cloud-back-up gemaakt. Migratie 6 voegt tabellen/kolommen toe zonder bestaande gegevens te vervangen. Export, backup en empty-target restore omvatten ook de nieuwe registraties; herstel schakelt automatisering uit en kopieert geen lopende uitvoeringsleases.

Tests omvatten de volledige versnelde dagcyclus in een geïsoleerde database, beide uurwisselingen, geen dubbele planning/rapporten bij herhaling, werkuren, dagbudget en grant, broncontrole/deduplicatie, beperkte medewerkercontext, versieherstel, checkpoints, veilige serverherstart, kostenonzekerheid en definitieve annulering. Testresultaten zijn fixtures, nooit commerciële productieprestaties. Echte serveruitvoering en resultaten worden afzonderlijk na publicatie geverifieerd.
