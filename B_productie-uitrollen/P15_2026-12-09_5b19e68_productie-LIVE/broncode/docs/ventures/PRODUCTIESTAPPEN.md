# Productiestappen 1 tot en met 4

Branch `claude/ventures-productiestappen`, vertrokken van `codex/ventures-operations-007`. Niets hiervan is uitgerold of op een gedeelde database uitgevoerd.

## 1. Centrale noodstop

- Tabel `ventures.ops_control` (één rij) en `ventures.ops_control_history` (wie, wanneer, waarom).
- `tick()` controleert de noodstop vóór de planning en vóór elke taak. Bij een noodstop plant, claimt en verwerkt de werker niets, maar meldt hij zich nog wel bij `ops_clock`, zodat bewaking ziet dat het proces leeft.
- `advance()` (de interne 005-dossiers en de Workflow-stappen) stopt ook.
- Stoppen trekt lopende leases in. Een taak die op dat moment loopt, kan haar resultaat niet meer bewaren en gaat terug naar de wachtrij zonder een poging te verliezen.
- Een centraal gepauzeerde agency (`settings.paused`) legt Ventures ook stil. Ontbreekt de noodstopregistratie, dan geldt Ventures als gestopt.
- Bediening: de directiekamer `/ventures/operations` heeft een knop **Alles stoppen** met verplichte reden. Hervatten vraagt de eigenaar om `HERVATTEN` te typen.
- Bewaking of een operator kan stoppen (niet hervatten) met `POST /api/ventures/control` en `Authorization: Bearer <VENTURES_CONTROL_SECRET>` (minstens 32 tekens), body `{"reason":"..."}`. `GET` op hetzelfde pad toont de stand. `GET /api/ventures/operations` meldt nu ook `halted`.

## 2. Back-up en herstel

- `scripts/backup.ts` neemt nu het volledige schema `ventures` mee (alle tabellen, automatisch bepaald) en leest alles in één consistente momentopname. Bestandsformaat versie 2. Versie 1 blijft herstelbaar.
- Zet `AGENCY_BACKUP_DIR` op een map buiten de repository. Standaard blijft `.agency-data/backups`.
- `scripts/restore.ts` herstelt in dezelfde transactie eerst de centrale tabellen, voert dan de Ventures-migratie uit en herstelt de Ventures-rijen in de volgorde van de verwijzingen. Identiteitsreeksen lopen correct door. Lopende taken komen terug als wachtend.
- Na herstel staat Ventures bewust in noodstop, met reden "Hersteld uit back-up". De eigenaar controleert en hervat.
- Getest op lokale PGlite (`tests/ventures-control.test.ts`). **Nog te doen met akkoord:** een herstelproef op een nieuwe, lege Neon-branch.

## 3. Migratie in de centrale reeks

- `src/ventures/migrations.ts`: Ventures gebruikt versies 101 tot 199 van `agency_migrations`. 101 is het bestaande basisschema, 102 de noodstop.
- Alle statements blijven herhaalbaar en worden bij elke run opnieuw toegepast, net als het centrale schema. Een nieuwe wijziging krijgt een nieuw versienummer.
- Uitvoeren gebeurt nooit bij het openen van een pagina. Controle zonder wijziging: `pnpm ventures:migrate`. Uitvoeren: `pnpm ventures:migrate --apply --confirm-host=<databasehost>`. Zonder de juiste host weigert het script.
- `install()` gebruikt dezelfde migratiefunctie, zodat lokale tests, staging en productie één route volgen.

## 4. Centrale navigatie

- In het kantoor staat voor de eigenaar een vaste link **De Lille Ventures** in de zijbalk en een tegel bij de ondernemingen. Kijkers zien niets.
- Er is bewust geen generieke bedrijfseed gebruikt: Ventures heeft een eigen schema en blijft afgeschermd voor de eigenaar.

## Verificatie op 23 november 2026

TypeScript-controle, alle 34 lokale tests (inclusief drie nieuwe), de testbuild en het Ventures-browserscenario zijn geslaagd.

## Nog niet gedaan

Stap 5 (definitieve achtergrondplanning), stap 6 (gezamenlijke eindtests op staging met de echte TED-bron), de herstelproef op Neon en elke uitrol vragen een afzonderlijk akkoord.
