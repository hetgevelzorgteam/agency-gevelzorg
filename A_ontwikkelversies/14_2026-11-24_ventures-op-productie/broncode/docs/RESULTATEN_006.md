# Opleveringscontrole 006 — 16 november 2026

Online directiekamer: https://agency-de-lille.vercel.app/office/operations

## Actief en echt uitgevoerd

- De 23 bestaande profielen blijven behouden: 19 specialisten, twee managers, bedrijfsdirecteur en hoofddirecteur. Eigen functie, manager, informatiebereik, kwaliteitscriteria, werkvoorraad, resultaatgeschiedenis en kosten zijn zichtbaar.
- De zelfstandige dagworkflow `wrun_41M7JGE3GG50P06EVCYQABYVY8` is op de productieserver gestart. Een tweede start na herpublicatie vond dezelfde run terug en creëerde geen dubbele dag of opdrachten.
- Vier nieuwe echte opdrachten zijn afgerond: dossier-/CRM-controle, prestatiecontrole, technisch kennisdossier en onderzoek naar openbare project-/renovatiekansen. Vier nieuwe resultaten zijn bewaard; totaal 41 rapporten, 33 afgeronde taken. De bestaande acht prospecten en drie conceptberichten blijven behouden.
- Er zijn nog geen afzonderlijk verifieerbare project-/aanbestedingskansen geregistreerd. Onderzoek is niet voorgesteld als een gevonden klant of gewonnen opdracht.
- Vandaag is de infrastructuur pas in de namiddag geactiveerd. Planning en middagrapport zijn om circa 16.43 Belgische tijd als late registratie opgeslagen, met hun echte tijdstempel. De controle om 17.00 en afsluiting om 19.30 zijn gepland. Een echte ochtendstart van deze nieuwe versie heeft nog niet plaatsgevonden; de volledige dagcyclus is versneld in een geïsoleerde database getest.
- De achtergrondprocessen werken op Vercel en Neon; een open pc, browser of Codex-gesprek is niet nodig. Elke werkdag loopt van 07.30–19.30 Europe/Brussels, inclusief zomer-/wintertijd. Geen nuttig nieuw werk betekent beschikbaar/wachtend, nooit een verzonnen actieve medewerker.
- API-raming vandaag na uitvoering: USD0,845941; vóór deze nieuwe opdrachten USD0,782789. Verschil USD0,063152, op gemeten tokens en zoekgebruik conservatief berekend, geen bevestigde providerfactuur.

## Begrenzing en bewaring

De eigenaar bevestigde maximaal EUR5 extra hosting per maand. Het vroege Vercel-projectbudget is gecontroleerd actief: USD1 bruto projectgebruik, automatische projectpauze. Controle heeft vertraging en is geen exacte harde factuurgrens. Alleen deze agency kan hierdoor pauzeren, inclusief toegang tot het kantoor; de gegevens blijven opgeslagen.

Automatische AI: USD2 per Belgische dag, binnen de bestaande eindige gratis grant van USD98 tot 15 december 2026. Onzekere kosten houden de reservering vast en blokkeren nieuwe aanvragen. Geen automatische opwaardering of betaalde fallback.

Een volledige versleutelde productieback-up vóór migratie is bewaard als `backups/2026-11-16-before-operations-006.encrypted.json`. Een nieuwe volledige back-up na de vier resultaten omvat ook dagregister, rapporten, overdrachten, medewerkersprotocollen, documenten en probleemmeldingen. Versieherstel van documenten maakt een nieuwe versie; er is geen bedrijfsinformatie verwijderd.

## Controles

| Controle | Resultaat |
| --- | --- |
| Unit- en integratiecontroles | 29 geslaagd, 0 resterend mislukt |
| Volledige versnelde dagcyclus | Opening, middag, 17.00 en sluiting één keer opgeslagen; herhaling veroorzaakt geen duplicaat |
| Tijdzone | Winter, zomer en beide uurwisselingen geslaagd |
| Herstel | Checkpoints behouden; maximaal twee bevestigde herstelpogingen; onzekere kosten en definitieve stop blokkeren herhaling |
| Kosten | Werkuren, daglimiet, grant, gelijktijdige reserveringen en vervaldatum gecontroleerd |
| Documenten | Alleen goedgekeurde nieuwste versie naar medewerkers; oudere inhoud als nieuwe versie herstelbaar |
| Bronnen | Niet geraadpleegde kans geweigerd; dubbele bron niet dubbel opgeslagen |
| Typecheck en productiebouw | Geslaagd |
| Browsercontrole lokaal | Hele eigenaarflow op computer/telefoon, documenten, afmelden, beveiligde API’s en verkeerde herkomst geslaagd |
| GitHub CI | Run 43899978960 geslaagd op de gepubliceerde runtimeversie |
| Echte productie | Dagworkflow, vier uitgevoerde AI-opdrachten, vier blijvende resultaten, hergebruik na herpublicatie en alle directiekamertabbladen op computer/telefoon geslaagd |

Tijdens controle gevonden en hersteld: een naamconflict in de browsertest, een afmeldknop buiten het telefoonscherm na uitbreiding van de navigatie en lange rapporttitels die bij echte gevulde gegevens buiten beeld liepen. Alle relevante controles zijn daarna opnieuw geslaagd.

## Nog geblokkeerd of niet gekoppeld

- Zelfstandige Google Ads API-toegang ontbreekt. Het bestaande account is via de eigenaarssessie gecontroleerd: getoonde GevelZorg-campagne onderbroken en conversiemeting vraagt aandacht. Geen betaalinstellingen gewijzigd en geen campagne gestart.
- Goedgekeurde prijslijsten, externe klantdossiers en werfplanning zijn nog niet aangeleverd. Administratie gebruikt bestaande agencyfeiten; concrete prijzen, garanties en werfgegevens worden niet verzonnen.
- Betaalde advertenties, externe prospectieberichten, betalingen, contractondertekening en externe rapportmeldingen staan uit. Daarvoor blijven afzonderlijke, concrete bevoegdheden nodig.
- `www.agencydelille.be` is niet als werkend domein geverifieerd. Gebruik de bovenstaande werkende publicatie.

Broncode en herstelmateriaal staan in de privé repository, branch `codex/autonomous-office-006`, concept-PR https://github.com/hetgevelzorgteam/agency-de-lille/pull/5. Andere projecten en De Lille Ventures-branches zijn niet gewijzigd.
