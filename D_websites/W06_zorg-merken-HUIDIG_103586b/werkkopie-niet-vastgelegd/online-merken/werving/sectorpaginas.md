# Sectorpagina's PunchSite (ontwerp 29 november 2026)

Sessie punch-instagram. **Niets gepubliceerd.** Teksten voor `/websites/bouw`, `/websites/kappers` en `/websites/horeca`, klaar om in `merken.mjs` te zetten.

Gecontroleerd tegen `merken.mjs` (PAKKETTEN, DIENSTEN, /werkwijze, /vragen): Basic €175 (4 pagina's), Professional €219 (7 tot 12 pagina's, basis voor vindbaarheid, 3D +€50), Ultra €299 (tot 35 pagina's, 3D gratis, film +€99), contactformulier, werkt op gsm, twee correctierondes, domeinnaam en inhoud blijven van de klant, betalen bij het bestellen, een mens controleert wat AI maakt. Niet beloofd: termijnen, plaatsen in Google, meer klanten, webwinkel, online reservaties, onderhoud. Geen verzonnen klanten: PunchSite heeft nog geen klantenprojecten.

## /websites/bouw

* **Paginatitel (title):** Website voor aannemers en bouwbedrijven vanaf €175 | PunchSite
* **Omschrijving (description):** Een duidelijke website voor uw bouwbedrijf, met uw eigen realisaties. Vaste prijs vooraf, bestel online.
* **Kop (h1):** Een website voor uw bouwbedrijf
* **Inleiding:** Opdrachtgevers willen snel zien wat u doet en waar u werkt. PunchSite maakt een duidelijke site met uw diensten, uw eigen foto's van werven en realisaties, en een contactformulier. U kiest een pakket, betaalt bij het bestellen en wij gaan aan de slag.
* **Vier voordelen:**
  1. **Uw werk in beeld.** Uw eigen foto's van realisaties, per dienst geordend.
  2. **Werkt op gsm.** Ook op de werf ziet een klant meteen hoe hij u bereikt.
  3. **Vaste prijs vooraf.** U weet wat u betaalt, zonder verrassingen.
  4. **Van u.** Uw domeinnaam en uw inhoud blijven van u.
* **Welk pakket past:** Werkt u in één vak, dan volstaat **Basic** (€175, 4 pagina's). Biedt u meerdere diensten aan, zoals renovatie, gevelwerk en dakwerk, kies dan **Professional** (€219, 7 tot 12 pagina's met een basis voor vindbaarheid). Wilt u per regio een eigen pagina, dan kan er een **SEO regiopagina** bij voor €19 per pagina. Alle prijzen excl. btw.
* **Oproep:** Kies uw pakket en bestel online. → `/bestellen?pakket=professional`

## /websites/kappers

* **Paginatitel (title):** Website voor kappers en schoonheidssalons vanaf €175 | PunchSite
* **Omschrijving (description):** Uw salon online in uw eigen stijl, met uw kleuren, foto's en behandelingen. Vaste prijs vooraf, bestel online.
* **Kop (h1):** Uw salon online, in uw eigen stijl
* **Inleiding:** Klanten willen weten wat u doet, wat het kost en hoe ze u bereiken. PunchSite maakt een site in uw kleuren, met uw foto's, uw behandelingen en prijzen op een rij en een contactformulier. U kiest een pakket, betaalt bij het bestellen en wij gaan aan de slag.
* **Vier voordelen:**
  1. **Uw stijl.** Uw kleuren en uw foto's, zodat de site voelt als uw salon.
  2. **Behandelingen en prijzen duidelijk.** Klanten vinden alles zonder te bellen.
  3. **Werkt op elke gsm.** Daar zoeken de meeste klanten.
  4. **Twee correctierondes.** U bekijkt de testversie en wij passen aan.
* **Welk pakket past:** Voor de meeste salons is **Basic** genoeg (€175, 4 pagina's: start, behandelingen en prijzen, over ons, contact). Wilt u meer opvallen, dan geeft **Ultra** (€299) 3D animatie gratis, en kan er een bewegende film met uw naam, kleuren en foto's bij voor €99. Alle prijzen excl. btw.
* **Oproep:** Bestel uw website online. → `/bestellen?pakket=basic`

## /websites/horeca

* **Paginatitel (title):** Website voor restaurants, cafés en horeca vanaf €175 | PunchSite
* **Omschrijving (description):** Uw zaak, uw kaart en uw openingsuren overzichtelijk op één plek. Vaste prijs vooraf, bestel online.
* **Kop (h1):** Een website voor uw horecazaak
* **Inleiding:** Gasten kijken eerst online: wat staat er op de kaart, wanneer bent u open, hoe ziet het eruit? PunchSite zet uw zaak, uw kaart en uw openingsuren overzichtelijk op één plek, met uw eigen foto's en een contactformulier. U kiest een pakket, betaalt bij het bestellen en wij gaan aan de slag.
* **Vier voordelen:**
  1. **Kaart en openingsuren op één plek.** Gasten vinden het meteen.
  2. **Uw sfeer in beeld.** Met uw eigen foto's van zaak en gerechten.
  3. **Werkt op gsm.** Daar kijken gasten onderweg.
  4. **Teksten in gewone taal.** Met alleen feiten die kloppen.
* **Welk pakket past:** Een café of kleine zaak start met **Basic** (€175, 4 pagina's). Hebt u een uitgebreide kaart, zalen of feesten om voor te stellen, kies dan **Professional** (€219, 7 tot 12 pagina's). Alle prijzen excl. btw. Online reserveren en een webwinkel zitten niet in de pakketten.
* **Oproep:** Kies uw pakket en bestel online. → `/bestellen?pakket=basic`

## Onder elke sectorpagina (vast blok)

> **Zo werkt het.** U kiest uw pakket, beschrijft uw zaak en betaalt bij het bestellen. Wij bouwen uw site en sturen u een testversie. U hebt twee correctierondes. Na uw akkoord gaat uw site online. We werken met AI; een mens controleert alles voor u het krijgt.

## Technisch (voor wie het in de site zet)

* Drie routes in `pages()` van punchsite in `merken.mjs`, met dezelfde opbouw als `/websites` (`kop`, `sectie`, `lijst`, `band`).
* Links naar de sectorpagina's vanaf `/websites` en in de sitemap.
* Geen voorbeelden van "klanten" tonen; enkel illustraties of de eigen merken zoals op `/voorbeelden`.
