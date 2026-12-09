# Opgeslagen en gepubliceerde versie

Controle: 16 november 2026.

- Werkend kantoor: https://agency-de-lille.vercel.app
- Privé broncode: https://github.com/hetgevelzorgteam/agency-de-lille/tree/codex/initial-office
- Review: https://github.com/hetgevelzorgteam/agency-de-lille/pull/1
- Gecontroleerde productiecommit: `8821a285255df28663d104e7e4c7eb790fd7ceda`.
- Vercel-publicatie: `dpl_DkoDSx99FvkJsDoJ27ukrwQtRfqA`, status READY.
- Cloudopslag: aparte Neon PostgreSQL in Frankfurt, plan `free_v3`, zonder aanvullende auth/realtime-dienst.

De oorspronkelijke eigenaar, onderneming, 19 medewerkers en de eerste marketingopdracht zijn hersteld en via de online PIN-aanmelding teruggelezen. Afmelding is eveneens gecontroleerd. De PIN staat niet in deze repository. De bestaande wachtwoordaanmelding blijft beschikbaar.

Een versleutelde back-up staat in `backups/2026-11-15-office.encrypted.json`. De oorspronkelijke lokale omgeving met de decryptiesleutel staat buiten Git. Bewaar die omgeving veilig; plaats geen plaintext-geheimen bij de back-up.

## Controlebewijs

- TypeScript: geslaagd.
- Tien functionele tests met een aparte PostgreSQL-database: geslaagd.
- Productiebuild: geslaagd; beide workflows geregistreerd.
- Browsercontrole: installatie, wachtwoordaanmelding, blijvende taakopslag, ontbrekende API-configuratie, desktop, mobiel, oorsprongbeveiliging, PIN-aanmelding, afmelding en blokkering na foutieve PIN-pogingen geslaagd.
- GitHub Actions voor de productiecommit: geslaagd.
- Publieke productiecontrole: privé API geeft zonder sessie 401; juiste PIN geeft toegang; eigenaar en oorspronkelijke gegevens aanwezig; desktop en mobiel zonder clientfout; na afmelden opnieuw 401.
- Gecontroleerd dat OpenAI API-sleutel, authgeheim en PIN-hash niet in de browserbundel staan.

## Nog nodig

`agencydelille.be` is volgens de officiële DNS Belgium-controle nog beschikbaar en moet eerst worden geregistreerd. Er is niets aangekocht. Het www-adres staat al op het Agency-project voorbereid. De door Vercel opgegeven DNS-instelling is:

| Type | Naam | Doel |
| --- | --- | --- |
| CNAME | www | 705c296c7b90c761.vercel-dns-016.com. |

Controleer deze instelling opnieuw in Vercel bij registratie; pas geen andere DNS- of e-mailrecords aan. Tot registratie en DNS-propagatie is het kantoor bereikbaar op de Vercel-URL hierboven.

De eerste echte marketingopdracht wacht op beschikbaar OpenAI API-tegoed (`waiting_configuration`). Authenticatie en de gekozen modellen werken, maar de provider weigerde de generatie met `insufficient_quota`. De opdracht, auditgeschiedenis en budgetcontrole zijn bewaard. Er is geen verzonnen rapport aangemaakt. Er is geen API-tegoed gekocht of automatisch opgewaardeerd.

Spraak en Browserbase zijn nog niet volledig live getest. De overige ontbrekende externe accounts en integraties staan in de README en in de app bij Integraties.
