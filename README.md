# Agency GevelZorg: volledige herstelmap

Dit is de volledige stand van de **Agency De Lille** (het virtuele kantoor van GevelZorg) en de websites eromheen, op **9 december 2026**. Deze map is gemaakt om de agency in elk ergste geval terug te brengen: elke versie heeft een eigen map met de broncode en een herstelprompt als PDF, die u in Claude Code kunt plakken.

Begin altijd bij **`00_LEES_MIJ_EERST/HERSTELPLAN_HOOFDPROMPT.pdf`**.

## Wat is de agency

Een Next.js 16-applicatie (Node 24, pnpm, TypeScript) met AI-medewerkers (OpenAI) per onderneming: GevelZorg B2B en particulier, PunchSite, IronDeal, YouTube, de Voordeel-merken, SteigerDirect en DGworks. Ze bevat managers met een dagritme, CRM, leads, postvak, kosten en blokkades.

| Onderdeel | Waar |
|---|---|
| App | Vercel-project `agency-de-lille` (team Het gevelzorg team, regio fra1): www.agencydelille.be en agency.gevelzorg-b2b.com |
| Databank | Neon PostgreSQL `agency-de-lille-db` via de Vercel Marketplace |
| 24/7-planning | Vercel Cron (`/api/cron/commercial` elk uur, `/api/cron/ventures` om :00 en :30) |
| Live versie op 9 december 2026 | commit `5b19e68` |

## Mapstructuur

| Map | Inhoud |
|---|---|
| `00_LEES_MIJ_EERST/` | Hoofdherstelplan met noodscenario's, `KOPPELINGEN_EN_SLEUTELS.pdf` (alle Vercel-projecten, alleen de namen van sleutels) en `koppelingen-namen.json` |
| `A_ontwikkelversies/` | 16 versies (Git-takken) van 15 november tot 9 december 2026, elk met `broncode/` en `HERSTELPROMPT_*.pdf` |
| `B_productie-uitrollen/` | 15 versies die echt live draaiden (30 november tot 9 december). `P15` is de huidige live versie |
| `C_werkkopie-niet-live_2026-12-09/` | Wijzigingen van 9 december die nog niet vastgelegd en niet live waren |
| `D_websites/` | Websites per live versie: `W01` gevelzorg.be, `W02` gevelzorg-b2b.com, `W03` punchsite.be, `W04` de Voordeel-merken, IronDeal en SteigerDirect, `W05` Handels-, Ondernemers- en PleisterwerkVoordeel, `W06` de huidige Zorg-merken (met de bestanden die nooit in Git stonden, zoals video's) |

## Belangrijke opmerkingen

- **Geen geheimen.** Er staan geen API-sleutels, wachtwoorden, tokens of `.env`-bestanden in deze repository. Alles is vóór het uploaden gescand. Alleen de **namen** van de sleutels staan erin, met waar u ze terugvindt. De waarden staan versleuteld in Vercel en horen in een wachtwoordbeheerder.
- **Bewaar apart:** `BETTER_AUTH_SECRET` (nodig om de versleutelde back-ups in `backups/` te openen) en `AGENCY_COMMUNICATION_KEY` (nodig om het opgeslagen postvak te lezen). Zonder die twee waarden zijn die gegevens niet terug te halen.
- **Niet op GitHub (te groot, maximum 100 MB per bestand):** `00_LEES_MIJ_EERST/agency-alle-versies.bundle` (495 MB) en `D_websites/00_volledige-geschiedenis/gevelzorg-website-alle-versies.bundle` (132 MB). Ze staan wel in de lokale map op de pc. De volledige geschiedenis staat bovendien in de repositories zelf:
  - `hetgevelzorgteam/agency-de-lille` (de agency)
  - `hetgevelzorgteam/gevelzorg` (gevelzorg.be en gevelzorg-b2b.com)
  - `hetgevelzorgteam/zorg-merken` (de merksites, PunchSite, IronDeal en SteigerDirect)
- **Zonder bron in Git:** de Vercel-projecten `raamzorg`, `punchsite-media` en `gevelzorg-preview` zijn rechtstreeks uitgerold en hebben geen broncode in een repository.
- **Live gegevens** (klanten, leads, mails) staan in Neon, niet in deze repository.
- Deze repository is **privé**. De link werkt alleen voor mensen die u op GitHub toegang geeft (Settings, Collaborators).
