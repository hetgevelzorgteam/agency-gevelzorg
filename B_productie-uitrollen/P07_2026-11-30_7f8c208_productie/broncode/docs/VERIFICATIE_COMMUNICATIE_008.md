# Controle communicatie-uitbreiding — 16 november 2026

De eigenaar bekijkt ontvangen berichten in Postvak, laat zakelijke antwoorden door de juiste medewerker beoordelen, controleert uitgaande concepten en ziet de echte providerstatus. Concrete B2B-interesse wordt eerst naar info@gevelzorg.be overgedragen; pas na provideracceptatie volgt de klantmelding en stopt commerciële opvolging voor de relatie.

## Vastgestelde controles

| Grens | Resultaat | Bewijs |
|---|---|---|
| Bestaande werking en nieuwe verwerking | Geslaagd | 42 tests, 0 fouten; geïsoleerde PGlite-databases en providerfixtures |
| Typecontrole en productiecompilatie | Geslaagd | Next 16.4.6 build met webpack, TypeScript voltooid, alle routes gegenereerd |
| Aanmelden → Postvak → eigenaar-API → database → scherm | Geslaagd | Playwright: 1 volledige browsertest geslaagd; bestaande taken, CRM, documenten en nieuwe postvakcontroles |
| Mobiele en desktopweergave | Geslaagd | 390×844 en 1440×1000; geen horizontale overloop na herstel van lange knoppen |
| Eigenaarstoegang en gewijzigde verzendlimiet | Geslaagd | Niet aangemeld: 401; vreemde oorsprong: 403; niet toegestane limietverhoging: 400 |
| Geheimhouding | Geslaagd in softwaretest | Wachtwoorden versleuteld, manipulatie geweigerd, geen credentials in postvakantwoord of gewone eigenaarsexport |
| Afmelden en overname | Geslaagd in verwerkingsfixture | Centrale blokkering; overdracht vóór klantmelding; opvolging stopt voor bestaande en volgende berichten van de relatie |
| Herstart en gelijktijdigheid | Geslaagd in verwerkingsfixture | Idempotente ontvangst; onzekere verzending niet herhaald; gezamenlijk dagplafond ook met twee werkers |
| Medewerkers | Geslaagd in verwerkingsfixture | Elise classificeert zonder externe tools; Marie gebruikt eigen mailbox voor antwoordconcept; Simon maakt één opvolgconcept na zeven dagen en stopt bij antwoord |
| WhatsApp-beveiliging | Geslaagd in verwerkingsfixture | Challenge, HMAC op oorspronkelijke bytes, nummercontrole, ontdubbeling, doelgroepkeuze en verlopen servicevenster |
| Tijd en AI-budget | Geslaagd in verwerkingsfixture | B2B buiten kantooruren; particulier wacht; bestaand dagplafond; 46/50 halfuursmomenten op Belgische uurwisseldagen |

De lokale bestandsbeperking veroorzaakte eerst een Windows EPERM tijdens compilatie. Dezelfde controle slaagde met toegestane ruimere lokale bestandstoegang. De standaard Turbopack-build is afgebroken na ontbrekende voortgang; de gecontroleerde productiebuild gebruikt de door deze Next-versie ondersteunde webpack-optie. Geen bestandstoegangsbeveiliging of Windows-instelling aangepast.

## Nog geen live providerbewijs

De tests gebruiken herkenbare fictieve berichten en geïsoleerde providerantwoorden. Er zijn tijdens deze controles geen echte prospects gemaild of geappt, geen mailboxen besteld en geen productiegegevens naar de testdatabase gekopieerd.

Het bestaande ingelogde JouwWeb-beheer is via de browser gecontroleerd: website GevelZorg, bestaand Business-abonnement, domein gevelzorg.be en één huidige echte mailbox info@gevelzorg.be. Het beheer vermeldt EUR15/jaar per extra adres, exclusief eventuele BTW volgens de providervoorwaarden. Op de laatste opdracht van de eigenaar is het aanmaakformulier geannuleerd; geen extra mailbox besteld of aangemaakt.

Voor de echte aansluiting ontbreken nog: gekozen en aangemaakte gratis mailboxen, een voor de echte provider geschikte verbinding, veilige invoer van mailboxwachtwoorden, geverifieerde SMTP-/IMAP-aanmelding en ontvangst van een gemarkeerde testmail. De eerdere EUR55/jaar-toestemming wordt niet gebruikt. JouwWeb ondersteunt rechtstreeks individueel zakelijk verkeer, geen nieuwsbrieven of grote aantallen tegelijk; houd de afzonderlijk beoordeelde contactpilot beperkt en toets de providervoorwaarden.

Voor WhatsApp ontbreken het echte zakelijke Meta-account, een ondersteunde koppeling die het bestaande nummer en de telefoonapp bewaart, account-/tariefcontrole, beveiligde serverinstellingen en een werkelijk ontvangen en beantwoord testbericht. Een configuratievlag alleen is geen bewijs van verbinding.

De eigenaar heeft publicatie van review #9 goedgekeurd. De extra publicatiecontrole vond een planningsfout bij het midden op een al geplande werkdag inschakelen van B2B 24/7: er werd geen nieuwe B2B-cyclus aangemaakt. De nieuwe regressietest reproduceerde dit (nul cycli); na herstel wordt precies één cyclus geregistreerd en slagen alle 42 tests. De interface is ongewijzigd ten opzichte van de geslaagde browsercontrole. Bestaande budgetten worden niet verhoogd.

De eigenaar heeft de betaalde mailboxstap vervolgens laten overslaan. Het JouwWeb-formulier is geannuleerd en de lijst bevat alleen info@gevelzorg.be. Gratis opties en beperkingen staan in COMMUNICATIE_008.md; nog geen andere mailprovider of DNS-ontvangstroute aangesloten.

De Vercel-accountcontrole toont dat database-instellingen ook voor preview beschikbaar zijn. Daarom is automatische Git-uitrol voor alleen deze reviewtak uitgeschakeld in vercel.json; de lokale browsercontrole gebruikt een afzonderlijke testdatabase. Geen productieverbinding naar een testomgeving kopiëren.

## Goedgekeurde productie-uitrol

Op 16 november 2026 is de door de eigenaar goedgekeurde versie gepubliceerd op https://agency-de-lille.vercel.app/office/communications. Productiedeployment: dpl_351ZbFcxFtpDbUmxFtpQyQ3VcdgN, broncode fd9a544f874ef495e8967f4ce7ffccd38a32b29c. De Vercel-productiebuild is READY en de aangemelde pagina en eigenaar-API antwoorden met 200. Er is geen aangepast domein of mail-DNS gewijzigd.

De controle vóór promotie bevestigde behoud van 23 medewerkers, 75 opdrachten, 8 prospects en 91 resultaten. Na promotie is de toegestane B2B-planning ingeschakeld: precies één nieuwe dagronde met medewerkersopdrachten is opgeslagen; de eerste deelopdrachten zijn werkelijk voltooid en nieuwe resultaten/prospects zijn opgeslagen. Particulier was na 19.30 gesloten. Het automatische AI-plafond is ongewijzigd USD2 per Belgische dag; de bestaande vroege hostingpauze blijft USD1 bruto projectgebruik per maand, binnen de eerder afgesproken marge. Die providercontrole blijft vertraagd en is geen exacte factuurgrens.

De productie-opslagsleutel staat als gevoelige serverinstelling met versleutelde lokale herstelkopie. Tijdelijke testtoegang is na de controle ingetrokken; de bijbehorende tijdelijke omgevingsvariabele is verwijderd. De runtimecontrole vond alleen de bestaande PostgreSQL SSL-moduswaarschuwing; geen nieuwe functionele fout vastgesteld.

Alle vier postvakidentiteiten staan nog op gepland, de uitgaande wachtrij is leeg en WhatsApp is niet geconfigureerd. Dit releasebewijs is geen bewijs van werkelijk ontvangen of verzonden e-mail/WhatsApp. Lark Starter is onderzocht als gratis kandidaat; daadwerkelijke accountbeschikbaarheid, providerverbinding en eventuele domeinmailmigratie zijn nog niet uitgevoerd.
