# Premium klantreis, diensten en SEO

## Nieuwe testversie

De exacte Vercel preview en de afgeronde controle staan onderaan dit rapport. Deze versie vervangt uitsluitend de testpresentatie. www.gevelzorg.be, domeinen, DNS en bestaande hosting zijn niet gewijzigd. Er is geen broncode naar de nog openbare GitHub repository gepusht.

## Vormgeving en route door de website

Een warm gebroken witte basis, zandkleurige hero, lichte blauwgrijze secties en rustige schaduwen vervangen het overheersende wit. Het oorspronkelijke huislogo blijft ongewijzigd. Er zijn geen nieuwe merkbeelden, statistieken of onbewezen beoordelingen toegevoegd.

De homepage combineert een eigen gevelbeeld met vier vraaggestuurde ingangen, een zoekveld, vier grote rubriekbeelden, zes specialisatiepreviews, een redactionele afwerkingssectie en een kleine eigen beeldselectie. De previews werken op mobiel ook met horizontaal vegen binnen hun eigen strook. De pagina zelf mag niet horizontaal overlopen. Een vaste compacte mobiele balk biedt offerteaanvraag en mailcontact. Beweging gebruikt CSS, blijft beperkt en respecteert verminderde beweging.

Diensten zijn onderling verbonden via broodkruimels, beeldpreviews van verwante diensten en vorige of volgende werkzaamheden binnen de hoofdrubriek. Zoekvragen komen vooraf ingevuld in het dienstenoverzicht aan. Contactknoppen staan na de eerste technische uitleg, na inspiratie en bij residentievragen. Dienstkeuze gaat mee naar het formulier en blijft behouden wanneer de bezoeker van aanvraagroute wisselt.

## Volledige dienstencontrole

Alle 18 pagina’s behouden hun bestaande route. Elke pagina heeft een eigen introductie, drie inhoudelijke aandachtspunten, een specifieke contacttitel en passende knoptekst. De [beeldaudit](BEELDAUDIT.md) bevat per dienst het gekozen bestand, maker en bronlink, plus exact wat een foto wel en niet bewijst. Het [rechtenregister](../content/photography.json) is behouden en uitgebreid.

| Dienst | Inhoudelijke controle en correctie |
| --- | --- |
| Elastisch voegwerk | Aansluitvoegen en kit worden duidelijk onderscheiden van mortelvoegen; verwijderen, hechtvlakken en passende voegopbouw blijven centraal. |
| Uitslijpen en hervoegen | Zoekgerichte titel en resultaatintro. Passende mortel, voorbereiding en voegafwerking; een eigen gevelbeeld bewijst geen afzonderlijk gedocumenteerde hervoeging. |
| Betonherstel | Afgewerkte residentie vervangt schade als eerste beeld. Schadebeoordeling, herstel en coating blijven afzonderlijk; geen ongefundeerde stabiliteitsclaim. |
| Erkerrestauratie | Architecturale details en behoud centraal; zelfverdedigende marketingtekst verwijderd, technische afbakening behouden. |
| Decaperen | Verfverwijdering gekoppeld aan de mogelijkheden voor de vrijgelegde ondergrond; bronbevestigd materiaalbeeld behouden. |
| Gevelconstructies verwijderen | Dienst afgebakend tot besproken gevelbekleding en aansluitende onderdelen. Geen onbevestigde constructieve sloopclaim. |
| Gevelreiniging | Verschillende methoden en proefvlak; impregnering is een afzonderlijke keuze. Eigen gevelbeeld, geen verzonnen voor en na paar. |
| Impregnering | Poreuze ondergrond, beperkte slagregenopname en geschiktheid; geen algemene waterdichtheidsbelofte. |
| Minerale wassing | Verzorgde baksteenarchitectuur als context. Geen verwarring met kalei; werkelijke techniekfoto nog gewenst. |
| Zandstralen en luchtgommen | Afzonderlijke methodebeschrijvingen. Resultaatcontext bovenaan, straaluitvoering en toestel lager. Geen bevestiging van een Torbo installatie. |
| Stoomreiniging | Geen leeg vak meer; verzorgd Belgisch gevelbeeld met expliciete contextvermelding. Geen willekeurige hogedrukfoto als stoom gelabeld. |
| Chemische gevelreiniging | Beschadigde gevel uit hoofdpositie. Gerichte behandeling, ondergrond, proefvlak en bescherming; foto bewijst geen chemische behandeling. |
| Minerale kalei | Echt gekaleid architectuurbeeld, matte minerale uitstraling, ondergrond en verschil met verf en coating. |
| Gevelcoatings | Gewone schilderwerken en dikkere kaleiachtige structuurcoating apart uitgelegd; borstelpatroon waar passend. Geen levensduur of scheurvrijgarantie. Bevestigde merken behouden. |
| Betoncoatings | Verzorgde residentie met balkonelementen bovenaan, afbladderende verf ondersteunend. Herstel en bescherming technisch onderscheiden. |
| Steenstrips en isolatie | Aantoonbaar E Board project van Vandersanden in Borgloon en eigen systeemprincipe. Systeemonderdelen, verlijming en mechanische bevestiging volgens fabrikant; geen willekeurige steenstrips. |
| Dak, oprit en terras | Drie afzonderlijke toepassingen uitgelegd en zichtbaar gemaakt: dak, bestrating en terrascontext, aangevuld met uitvoering. Geen contextbeeld voorgesteld als bewijs van een uitgevoerde reiniging. |
| Industriële reiniging | Verzorgde gebouwschil bovenaan, echte uitvoering ondersteunend; gevel, dak, terrein en geschikte installaties onderscheiden zonder certificaten te verzinnen. |

## Offerteaanvragen

info@gevelzorg.be en JouwWeb webmail zijn door de eigenaar bevestigd. Een beveiligde SMTP adapter is toegevoegd voor de bestaande mailbox, met de officiële JouwWeb instellingen. De eenvoudige route biedt nu ook foto’s. De uitgebreide route voegt projectvelden en één optioneel PDF document toe. Alle bijlagen samen hebben een grens van 4 MiB; individuele bestanden maximaal 1 MiB. Beide routes hebben browser- en servervalidatie.

Foto’s worden na activering werkelijk gedecodeerd, hercodeerd en ontdaan van metadata. PDF’s blijven opaque private downloads onder een quarantaineprefix, zonder automatische opening, voorvertoning of mailbijlage. Een PDF handtekeningcontrole is geen antiviruscontrole. Veilige inspectie en een bewaarbeleid moeten vóór activering zijn ingericht. Alleen het duurzame ontvangstrecord geeft recht op een succesmelding. Mailuitval verandert een opgeslagen aanvraag niet in een verloren aanvraag; opvolging van de mailstatus moet operationeel worden ingericht.

Verzending blijft bewust uit in deze preview. Het mailboxwachtwoord en private ontvangstinfrastructuur zijn nog niet veilig geconfigureerd en er zijn geen echte klantaanvragen verstuurd. Uploadvelden zijn uitgeschakeld. Bezoekers kunnen rechtstreeks mailen via het bevestigde adres. De volledige activeringsstructuur, infrastructuurvoorwaarden en foutscenario’s staan in [FORMULIEREN.md](FORMULIEREN.md).

## SEO en prestaties

Het [SEO rapport](SEO-AUDIT-KLANTREIS.md) bevat de zoekintentiekaart van alle 18 diensten, regionale keuzes, structured data, routes, canonicals, sitemap, robots en de beperkingen van kwalitatief zoekonderzoek. Er zijn geen zoekvolumes of posities verzonnen. De preview blijft buiten de index. Veldmetingen van Core Web Vitals zijn nog niet beschikbaar; lokale browsermetingen zijn uitsluitend labwaarnemingen.

## Wat vóór definitieve lancering ontbreekt

1. Configureer het JouwWeb mailboxwachtwoord rechtstreeks als `SMTP_PASSWORD` in beveiligde Vercel instellingen. Er is geen nieuw Resend abonnement nodig. Controleer de SMTP aanmelding vanuit de preview met afgesproken testgegevens. Deel het wachtwoord niet in de chat.
2. Configureer de private EU opslag, Redis en Turnstile en voer een afgesproken end to end proef met niet persoonlijke testgegevens uit. Leg privacygegevens, toegang, bewaartermijnen, verwijdering en opvolging vast.
3. Leg schriftelijke leveranciersrechten vast voor het op verzoek gebruikte Vandersanden beeld. Het is een leveranciersreferentie, geen eigen realisatie.
4. Vul specifieke eigen techniekfoto’s en aantoonbare herstelresultaten aan zodra ze afzonderlijk goedgekeurd beschikbaar zijn. Sommige huidige foto’s tonen architectuurcontext; dit is steeds eerlijk aangegeven.
5. Maak GitHub privé en controleer dit vóór broncode wordt geüpload. Bepaal bij uiteindelijke lancering de migratie van oude live URL’s, indexering en domeinkoppeling afzonderlijk.

## Definitieve controle en preview

De lokale productiebuild en TypeScript controle slagen. ESLint en controle van alle 34 inhoudspagina’s slagen. De beeldaudit bevestigt 18 afzonderlijke diensthoofdbeelden en vier rubriekbeelden zonder tijdelijke beeldplaats.

16 desktopcontroles en 16 mobiele controles zijn geslaagd, inclusief alle 22 beeldroutes, formulierfouten, dienstkeuze, interne links, noindex, canonicals, JSON data, 404, toetsenbordbediening en automatische WCAG contrastcontrole. De homepage is ook op 320, 390, 768, 1024, 1440 en 1920 pixels gecontroleerd. Gevonden contrast- en tabletproblemen zijn gecorrigeerd. 22 unitcontroles slagen, waaronder private opslag, uploadlimieten, beelddecodering, PDF quarantaine, mailuitval en de nagebootste JouwWeb SMTP verbinding.

Lokale Chromium momentopname, zonder netwerk- of CPU vertraging, schaalfactor 1: LCP circa 1,024 s op 390 pixels en 0,196 s op 1440 pixels; CLS 0 op beide breedtes. De desktopmeting profiteert van de reeds warme servercache. Dit zijn labmetingen zonder INP of echte bezoekersgegevens en geen Lighthouse score. Meetbestand: artifacts/seo/lab-metrics.json. De browserbeelden staan in artifacts/huisstijl, artifacts/beeldaudit en de klantreisbeelden in artifacts.

Ook de lokale Keystatic editor is in de browser geopend en heeft de vernieuwde dienstinhoud correct ingelezen: één geslaagde CMS controle.

Nieuwe openbare testlink: [GevelZorg preview](https://gevelzorg-visuele-preview-dj14dgu6j-het-gevelzorg-team.vercel.app/).

Vercel heeft READY bevestigd voor deployment `dpl_6iZJehSnuMSHcKBrUExVqVaz8Qd1`, project `gevelzorg-visuele-preview`, omgeving Preview. De metadata verwijst naar commit `02b402ad931a2d083b4818fe827697e0a5be69ec` op `codex/gevelzorg-klantreis-seo`. Er is geen production publicatie of domeinalias uitgevoerd.

De publieke HTTP controle slaagt op 14 routes, inclusief canonicals op de nieuwe host, noindex, structured data, robots, lege preview sitemap, 404, Open Graph en de aanvraag API die eerlijk status 503 teruggeeft. De preview is zonder aanmelding bereikbaar voor visuele inspectie.

Acht aanvullende browsercontroles op de gepubliceerde preview zijn geslaagd: de complete klantreis, alle 22 diensten- en rubriekbeeldpresentaties, origineel logo en navigatie, en automatische toegankelijkheidscontrole, telkens op desktop en smartphone. Alle gebruikte beelden laden. De 32 pagina’s uit de lokale SEO audit hebben unieke metadata en de 44 gevonden interne bestemmingen werken. Het definitieve logo behoudt SHA256 `64b758ac7c852e7bfd8b651d4226db770b4ea1259b65bdd65f63fcc9abf828a3`.

De broncode is lokaal vastgelegd. Het huidige verschil na de deployment betreft uitsluitend dit opleververslag. De afzonderlijke foto manager is niet geopend, gewijzigd, toegevoegd aan Git of geüpload.
