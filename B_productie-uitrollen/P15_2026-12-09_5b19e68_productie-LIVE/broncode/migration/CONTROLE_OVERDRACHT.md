# Overdrachtscontrole — 23 november 2026

- Nieuwe afzonderlijke Git-worktree op `codex/claude-agency-rebuild-009`, gebaseerd op de samengevoegde bron 4396f0192b5d18b63ead80ad38272ea0ced58a41.
- Alle 546 vergrendelde afhankelijkheden geïnstalleerd met pnpm 11.25.0; geen willekeurige updates uitgevoerd.
- Typecontrole: geslaagd.
- Bestaande tests opnieuw uitgevoerd met één testproces tegelijk: 42 geslaagd, 0 fouten, circa 53 seconden. Log: `.agency-data/migration/baseline-tests.log`.
- Een eerste parallelle testaanroep liep op deze pc tegen geheugenuitputting aan. Daarom de seriële uitvoering; geen applicatietest als geslaagd gepresenteerd op grond van die mislukte aanroep. Gebruik bij nieuwe controles beperkt parallelisme.
- Herstelkopie: 23 medewerkers, 33 opdrachten, 41 resultaten, 8 prospects en de oorspronkelijke bronnen/werkprotocollen. Werkelijke kopiedatum 16 november 2026, 15.48.06 UTC. Geen actuele productiesynchronisatie.
- SHA-256 van de overdrachtskopie gecontroleerd tegen `DATA_MANIFEST.json`. Geen authenticatietabellen, browser- of spraaksessies; verbindingen uit en lokale uitvoering gepauzeerd. Het gegevensbestand is door Git genegeerd.
- Broncode, beleid, actuele storing, medewerkersregister en concrete volledige bouwopdracht staan klaar voor Claude Code.
- Na de eigenaarshandeling en de vervolgopdracht 'go/ga verder' is de werkruimte vrijgegeven. De volledige bouwopdracht is via de normale Claude-interface verzonden in de sessie 'Agency De Lille Claude migratie', map `agency-claude`, bestaande tak `codex/claude-agency-rebuild-009`, Opus 5.5 met hoge inspanning. Claude heeft de overdrachtsbestanden gelezen, een concrete takenlijst aangemaakt en werkt aan broninventarisatie en uitvoering. De beveiligingsprompt is niet door Codex geaccepteerd. De uitvoering is gestart; dit is nog geen bewijs van een afgeronde verbouwing of werkende externe koppelingen.

Dit controleert de overdrachtsbasis. De nieuwe interface, herstelimport, actuele productie-export en echte externe verbindingen moeten tijdens de overbouw nog afzonderlijk worden uitgevoerd en gecontroleerd.

## Afgeronde lokale overbouw

Claude heeft de lokale overbouw en eindreview uitgevoerd en gecommit als `c376906` en `d3880db`. De nieuwe interface, veilige herstelimport, quota-afhandeling en verbindingsstatussen zijn gecontroleerd. Typecontrole, 48 tests, productiebuild en één volledige Playwright-stroom slagen. De echte lokale eigenaarsaanmelding, resultaattekst, download, export en desktop-/telefoonweergave zijn daarna afzonderlijk door Codex geverifieerd; zie `CONTROLE_EIGENAAR_2026-11-23.json` en `RESULTAAT_CLAUDE.md`.

De werkende lokale server staat op http://localhost:3100. De automatische Git-uitrol voor deze tak staat uit. Geen nieuwe productie-uitrol of providerbetaling uitgevoerd. De actuele productie-export blijft geblokkeerd door het Neon-quotum; mail, WhatsApp en advertenties zijn niet verbonden. Voor de zelfstandige AI-uitvoering staat de keuze tussen veilig hergebruik van de bestaande OpenAI-verbinding en een afzonderlijke Claude-API-route nog open. Er is geen providergeheim naar de nieuwe werkmap gekopieerd.
