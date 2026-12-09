# PunchSite video's, eerste reeks

Gemaakt op deze pc, niets gepubliceerd. De social-chats posten pas na akkoord.
Per video staan in dezelfde map: `.mp4` (video met ingebrande ondertitels), `.srt` (ondertitels apart) en `.txt` (script: gesproken tekst en tekst in beeld).

| Nr | Platform | Formaat | Duur | Onderwerp | Haak en openingszin | Bestand | Controle |
|---|---|---|---|---|---|---|---|
| 1 | TikTok | 9:16 (1080x1920) | 16.1 s | Geen tijd | Geen tijd voor een website? | `tiktok/tt01.mp4` | gecontroleerd |
| 2 | TikTok | 9:16 (1080x1920) | 15.8 s | 3 stappen | Een website in drie stappen. | `tiktok/tt02.mp4` | gecontroleerd |
| 3 | TikTok | 9:16 (1080x1920) | 25.3 s | Vaste prijs | Wat kost een website? Bij ons weet u dat vooraf. | `tiktok/tt03.mp4` | gecontroleerd |
| 4 | TikTok | 9:16 (1080x1920) | 18.0 s | Bouw | Aannemer? Liever op de werf dan achter een computer. | `tiktok/tt04.mp4` | gecontroleerd |
| 5 | TikTok | 9:16 (1080x1920) | 15.8 s | Horeca | Restaurant of café, maar nog geen website? | `tiktok/tt05.mp4` | gecontroleerd |
| 6 | TikTok | 9:16 (1080x1920) | 16.2 s | Kappers en schoonheid | Kapsalon of schoonheidssalon? Uw klanten kijken op hun gsm. | `tiktok/tt06.mp4` | gecontroleerd |
| 7 | TikTok | 9:16 (1080x1920) | 15.9 s | Zorg | Praktijk, kinesist of thuisverpleging? | `tiktok/tt07.mp4` | gecontroleerd |
| 8 | TikTok | 9:16 (1080x1920) | 15.6 s | Voor en na | Van een paar regels tekst ... | `tiktok/tt08.mp4` | gecontroleerd |
| 9 | TikTok | 9:16 (1080x1920) | 17.5 s | Correctierondes | Iets niet naar uw zin? Zeg het gewoon. | `tiktok/tt09.mp4` | gecontroleerd |
| 10 | TikTok | 9:16 (1080x1920) | 17.4 s | Domein en inhoud van u | Van wie is uw website eigenlijk? | `tiktok/tt10.mp4` | gecontroleerd |
| 11 | Instagram | 9:16 (1080x1920) | 18.6 s | 3D bij Ultra | Een website die beweegt. | `instagram/ig01.mp4` | gecontroleerd |
| 12 | Instagram | 9:16 (1080x1920) | 17.5 s | Film extra bij Ultra | Zo'n bewegende film op uw eigen website? | `instagram/ig02.mp4` | gecontroleerd |
| 13 | Instagram | 9:16 (1080x1920) | 17.3 s | Zo bestelt u | Zo bestelt u uw website. | `instagram/ig03.mp4` | gecontroleerd |
| 14 | Instagram | 9:16 (1080x1920) | 15.6 s | Salon in eigen stijl | Uw salon online, in uw eigen stijl. | `instagram/ig04.mp4` | gecontroleerd |
| 15 | Instagram | 9:16 (1080x1920) | 16.7 s | Starters: Basic | Net gestart als zelfstandige? | `instagram/ig05.mp4` | gecontroleerd |
| 16 | Facebook | 1:1 (1080x1080) | 24.9 s | Geen tijd, hele werkwijze | Geen tijd om zelf een website te maken? | `facebook/fb01.mp4` | gecontroleerd |
| 17 | Facebook | 1:1 (1080x1080) | 27.2 s | Vaste prijs, drie pakketten | Een website met een vaste prijs die u vooraf kent. | `facebook/fb02.mp4` | gecontroleerd |
| 18 | Facebook | 1:1 (1080x1080) | 20.7 s | Bouw en vakmensen | Dakwerker, schilder of aannemer? | `facebook/fb03.mp4` | gecontroleerd |
| 19 | Facebook | 1:1 (1080x1080) | 22.2 s | Horeca | Een restaurant, café of frituur? | `facebook/fb04.mp4` | gecontroleerd |
| 20 | Facebook | 1:1 (1080x1080) | 28.3 s | Zo bestelt u in 3 stappen | Zo bestelt u uw website in drie stappen. | `facebook/fb05.mp4` | gecontroleerd |

## Hoe gemaakt
* **Stem:** Piper (open source, lokaal) met de Vlaamse stem nl_BE rdh, licentie CC0. Gratis, geen account. Keuze eigenaar en coördinator, 29 november.
* **Beeld:** eigen tekeningen op een canvas in Chrome, beeld per beeld gecodeerd (H.264, 30 beelden per seconde) met AAC-geluid. Geen stockbeelden, geen muziek.
* **Ondertitels:** ingebrand, hoogstens 2 regels. Elke regel is apart ingesproken; de lengte van dat stuk bepaalt wanneer de ondertitel verschijnt, zodat stem en tekst samenvallen.
* **TikTok en Instagram:** 9:16. Boven 150 px, onder 350 px en rechts 120 px blijven vrij van tekst. TikTok eindigt met "Bestel op punchsite.be/bestellen".
* **Facebook:** 1:1.
* **Muziek:** geen. Wie wil, kiest op het platform zelf muziek uit de commerciële bibliotheek.

## Controle per video (automatisch, `maak-video.mjs`)
* Formaat en duur van het bestand, 30 beelden per seconde, beeld en geluid even lang.
* De video wordt afgespeeld; er moet echte beweging zijn. Op elke regel wordt een beeld genomen en bekeken (`werk/<id>/beelden`).
* Geluid: binnen elke ondertitel moet stem klinken, tussen de regels stilte, en de eerste stem valt hoogstens 0,2 s naast de tijdlijn.

## Teksten
Alleen wat op punchsite.be staat: Basic €175, Professional €219, Ultra €299 excl. btw; 3D +€50 bij Basic en Professional, gratis bij Ultra; bewegende film +€49 bij elk pakket (prijzen sinds 29 nov); twee correctierondes; domeinnaam en inhoud blijven van de klant; bestellen en betalen online, daarna een voorbeeld per mail en de correctierondes; online na akkoord (correctie eigenaar 29 nov: betalen bij het bestellen). Geen termijnen, garanties, klanten, cijfers of reviews. Geen streepjes als opsomming of scheidingsteken.

## Opnieuw maken
`node maak-video.mjs fb01` (of `alles`), daarna `node overzicht.mjs`. Node: `C:\Users\delil\AppData\Local\node-portable\node-v26.13.1-win-x64\node.exe`.


# Reeks 2: voorbeeld en werkwijze

Echte beelden van de eigen sites (opgenomen uit de eigen bouw in Zorg-merken/dist): scrollen op laptop en gsm, de film van punchsite.be,
het bestelformulier met een voorbeeldzaak (nooit verzonden, geen adres). Bevestigingsmail, voorbeeldmail, betaalscherm en correctieronde
zijn nagebouwd in de huisstijl met een VOORBEELD-stempel. Merksites dragen het label "Voorbeeld: eigen merk ..." (eigen merken, geen klantenprojecten).
Betaalscherm zoals de echte bestelpagina: Ultra €299 + film €49 = €348 excl. btw, btw 21% €73,08, te betalen €421,08. 9:16 voor TikTok en Reels, 1:1 voor Facebook.

| Nr | Platform | Formaat | Duur | Onderwerp | Haak en openingszin | Bestand | Controle |
|---|---|---|---|---|---|---|---|
| 1 | TikTok | 9:16 (1080x1920) | 24.4 s | Zo krijgt u uw website (ook Reels) | Zo krijgt u uw website bij PunchSite. | `reeks2/tiktok/w01.mp4` | gecontroleerd |
| 2 | Facebook | 1:1 (1080x1080) | 27.5 s | Zo ziet een professionele website eruit | Zo ziet een professionele website eruit. | `reeks2/facebook/w02.mp4` | gecontroleerd |
| 3 | TikTok | 9:16 (1080x1920) | 19.5 s | Aannemer of vakman? (ook Reels) | Aannemer of vakman? Zo kan uw website eruitzien. | `reeks2/tiktok/w03.mp4` | gecontroleerd |
| 4 | Facebook | 1:1 (1080x1080) | 24.7 s | Ook voor grotere zaken | Ook voor grotere zaken: zakelijk en sterk. | `reeks2/facebook/w04.mp4` | gecontroleerd |
| 5 | TikTok | 9:16 (1080x1920) | 22.2 s | Kapsalon of schoonheidssalon? (ook Reels) | Kapsalon of schoonheidssalon? Uw klanten kijken op hun gsm. | `reeks2/tiktok/w05.mp4` | gecontroleerd |
| 6 | Facebook | 1:1 (1080x1080) | 22.0 s | Restaurant, café of frituur? | Restaurant, café of frituur? | `reeks2/facebook/w06.mp4` | gecontroleerd |
| 7 | TikTok | 9:16 (1080x1920) | 19.4 s | Praktijk, kinesist of thuisverpleging? (ook Reels) | Praktijk, kinesist of thuisverpleging? | `reeks2/tiktok/w07.mp4` | gecontroleerd |
| 8 | Facebook | 1:1 (1080x1080) | 20.6 s | Wilt u opvallen? | Wilt u opvallen? | `reeks2/facebook/w08.mp4` | gecontroleerd |
| 9 | TikTok | 9:16 (1080x1920) | 16.4 s | Uw domein en inhoud blijven van u (ook Reels) | Uw domeinnaam en uw inhoud blijven van u. | `reeks2/tiktok/w09.mp4` | gecontroleerd |
| 10 | Facebook | 1:1 (1080x1080) | 25.8 s | Drie pakketten, een vaste prijs | Drie pakketten, met een vaste prijs. | `reeks2/facebook/w10.mp4` | gecontroleerd |


# Reeks 3: voorbeeldsites (9:16 en 1:1)

Verzonnen demosites (hotel, kapper, nagelstudio, aannemer) met VOORBEELD-strook en eigen merksites. Boeken en afspraken zijn op maat, zonder prijs.

| Nr | Platform | Formaat | Duur | Onderwerp | Haak en openingszin | Bestand | Controle |
|---|---|---|---|---|---|---|---|
| 1 | Instagram | 9:16 (1080x1920) | 15.9 s | Hotel met online boeken | Een hotel met online boeken? Zo kan uw website eruitzien. | `reeks3/staand/s01v.mp4` | gecontroleerd |
| 2 | Facebook | 1:1 (1080x1080) | 20.6 s | Hotel met online boeken | Een hotel met online boeken? Zo kan uw website eruitzien. | `reeks3/vierkant/s01f.mp4` | gecontroleerd |
| 3 | Instagram | 9:16 (1080x1920) | 15.6 s | Kapsalon met online afspraken | Kapsalon? Laat klanten zelf een afspraak maken. | `reeks3/staand/s02v.mp4` | gecontroleerd |
| 4 | Facebook | 1:1 (1080x1080) | 20.6 s | Kapsalon met online afspraken | Kapsalon? Laat klanten zelf een afspraak maken. | `reeks3/vierkant/s02f.mp4` | gecontroleerd |
| 5 | Instagram | 9:16 (1080x1920) | 16.0 s | Nagelstudio met online boeken | Nagelstudio? Uw klanten boeken online. | `reeks3/staand/s03v.mp4` | gecontroleerd |
| 6 | Facebook | 1:1 (1080x1080) | 20.6 s | Nagelstudio met online boeken | Nagelstudio? Uw klanten boeken online. | `reeks3/vierkant/s03f.mp4` | gecontroleerd |
| 7 | Instagram | 9:16 (1080x1920) | 17.2 s | Aannemer: toon uw realisaties | Aannemer? Toon uw realisaties. | `reeks3/staand/s04v.mp4` | gecontroleerd |
| 8 | Facebook | 1:1 (1080x1080) | 20.6 s | Aannemer: toon uw realisaties | Aannemer? Toon uw realisaties. | `reeks3/vierkant/s04f.mp4` | gecontroleerd |
| 9 | Instagram | 9:16 (1080x1920) | 16.3 s | GevelZorg, een eigen merk | De website van GevelZorg, een eigen merk. | `reeks3/staand/s05v.mp4` | gecontroleerd |
| 10 | Facebook | 1:1 (1080x1080) | 20.6 s | GevelZorg, een eigen merk | De website van GevelZorg, een eigen merk. | `reeks3/vierkant/s05f.mp4` | gecontroleerd |
| 11 | Instagram | 9:16 (1080x1920) | 15.6 s | KeukensVoordeel, een eigen merk | KeukensVoordeel, een eigen merk. | `reeks3/staand/s06v.mp4` | gecontroleerd |
| 12 | Facebook | 1:1 (1080x1080) | 20.6 s | KeukensVoordeel, een eigen merk | KeukensVoordeel, een eigen merk. | `reeks3/vierkant/s06f.mp4` | gecontroleerd |
| 13 | Instagram | 9:16 (1080x1920) | 15.6 s | BadkamerVoordeel en Ramen & Deuren Voordeel | BadkamerVoordeel, een eigen merk. | `reeks3/staand/s07v.mp4` | gecontroleerd |
| 14 | Facebook | 1:1 (1080x1080) | 20.6 s | BadkamerVoordeel en Ramen & Deuren Voordeel | BadkamerVoordeel, een eigen merk. | `reeks3/vierkant/s07f.mp4` | gecontroleerd |
| 15 | Instagram | 9:16 (1080x1920) | 15.6 s | punchsite.be zelf | Onze eigen site: punchsite.be | `reeks3/staand/s08v.mp4` | gecontroleerd |
| 16 | Facebook | 1:1 (1080x1080) | 20.6 s | punchsite.be zelf | Onze eigen site: punchsite.be | `reeks3/vierkant/s08f.mp4` | gecontroleerd |


# Reeks 4: bibliotheek voor 60 dagen (9:16)

Snelle shots tussen laptop en gsm, voor en na, prijs groot in beeld, gele oproep op het einde. Eén per dag.

| Nr | Platform | Formaat | Duur | Onderwerp | Haak en openingszin | Bestand | Controle |
|---|---|---|---|---|---|---|---|
| 1 | TikTok | 9:16 (1080x1920) | 15.6 s | Aannemer? Toon uw realisaties. | Aannemer? Toon uw realisaties. | `reeks4/staand/b01.mp4` | gecontroleerd |
| 2 | TikTok | 9:16 (1080x1920) | 15.9 s | Restaurant of bistro? Toon wat u serveert. | Restaurant of bistro? Toon wat u serveert. | `reeks4/staand/b02.mp4` | gecontroleerd |
| 3 | TikTok | 9:16 (1080x1920) | 15.6 s | Kapsalon? Uw klanten kijken op hun gsm. | Kapsalon? Uw klanten kijken op hun gsm. | `reeks4/staand/b03.mp4` | gecontroleerd |
| 4 | TikTok | 9:16 (1080x1920) | 15.6 s | Nagelstudio? Laat uw werk stralen. | Nagelstudio? Laat uw werk stralen. | `reeks4/staand/b04.mp4` | gecontroleerd |
| 5 | TikTok | 9:16 (1080x1920) | 15.6 s | Kinesist of praktijk? Rustig en duidelijk online. | Kinesist of praktijk? Rustig en duidelijk online. | `reeks4/staand/b05.mp4` | gecontroleerd |
| 6 | TikTok | 9:16 (1080x1920) | 16.2 s | Zakelijke dienst? Straal vertrouwen uit. | Zakelijke dienst? Straal vertrouwen uit. | `reeks4/staand/b06.mp4` | gecontroleerd |
| 7 | TikTok | 9:16 (1080x1920) | 15.6 s | Bakker of winkel? Toon uw assortiment. | Bakker of winkel? Toon uw assortiment. | `reeks4/staand/b07.mp4` | gecontroleerd |
| 8 | TikTok | 9:16 (1080x1920) | 15.9 s | Hotel of B&B? Toon waar gasten slapen. | Hotel of B&B? Toon waar gasten slapen. | `reeks4/staand/b08.mp4` | gecontroleerd |
| 9 | TikTok | 9:16 (1080x1920) | 15.6 s | Keukens of interieur? Mooie beelden verkopen. | Keukens of interieur? Mooie beelden verkopen. | `reeks4/staand/b09.mp4` | gecontroleerd |
| 10 | TikTok | 9:16 (1080x1920) | 15.6 s | Badkamers of sanitair? Toon uw stijl. | Badkamers of sanitair? Toon uw stijl. | `reeks4/staand/b10.mp4` | gecontroleerd |
| 11 | TikTok | 9:16 (1080x1920) | 15.7 s | Ramen en deuren? Een sterke site voor uw vak. | Ramen en deuren? Een sterke site voor uw vak. | `reeks4/staand/b11.mp4` | gecontroleerd |
| 12 | TikTok | 9:16 (1080x1920) | 16.1 s | Gevel of schilderwerk? Laat uw werk spreken. | Gevel of schilderwerk? Laat uw werk spreken. | `reeks4/staand/b12.mp4` | gecontroleerd |
| 13 | TikTok | 9:16 (1080x1920) | 15.8 s | Steigers of materiaal? Duidelijk en zakelijk. | Steigers of materiaal? Duidelijk en zakelijk. | `reeks4/staand/b13.mp4` | gecontroleerd |
| 14 | TikTok | 9:16 (1080x1920) | 15.6 s | Ziet uw website er zo uit? | Ziet uw website er zo uit? | `reeks4/staand/b14.mp4` | gecontroleerd |
| 15 | TikTok | 9:16 (1080x1920) | 15.6 s | Uw site is jaren oud? Dat ziet een klant meteen. | Uw site is jaren oud? Dat ziet een klant meteen. | `reeks4/staand/b15.mp4` | gecontroleerd |
| 16 | TikTok | 9:16 (1080x1920) | 15.6 s | Voor: een verouderde site. | Voor: een verouderde site. | `reeks4/staand/b16.mp4` | gecontroleerd |
| 17 | TikTok | 9:16 (1080x1920) | 15.6 s | Werkt uw site niet op de gsm? | Werkt uw site niet op de gsm? | `reeks4/staand/b17.mp4` | gecontroleerd |
| 18 | TikTok | 9:16 (1080x1920) | 15.6 s | Tijd voor een nieuwe website? | Tijd voor een nieuwe website? | `reeks4/staand/b18.mp4` | gecontroleerd |
| 19 | TikTok | 9:16 (1080x1920) | 15.6 s | Van dit naar een moderne site. | Van dit naar een moderne site. | `reeks4/staand/b19.mp4` | gecontroleerd |
| 20 | TikTok | 9:16 (1080x1920) | 15.6 s | Basic: 4 pagina's met teksten, €175 excl. btw | Basic: 4 pagina's met teksten, €175 excl. btw | `reeks4/staand/b20.mp4` | gecontroleerd |
| 21 | TikTok | 9:16 (1080x1920) | 16.9 s | Professional: 7 tot 12 pagina's, €219 excl. btw | Professional: 7 tot 12 pagina's, €219 excl. btw | `reeks4/staand/b21.mp4` | gecontroleerd |
| 22 | TikTok | 9:16 (1080x1920) | 15.6 s | Ultra: tot 35 pagina's, €299 excl. btw | Ultra: tot 35 pagina's, €299 excl. btw | `reeks4/staand/b22.mp4` | gecontroleerd |
| 23 | TikTok | 9:16 (1080x1920) | 15.6 s | Een bewegende film? €49 extra, bij elk pakket. | Een bewegende film? €49 extra, bij elk pakket. | `reeks4/staand/b23.mp4` | gecontroleerd |
| 24 | TikTok | 9:16 (1080x1920) | 15.6 s | Extra taal? €49 per taal. | Extra taal? €49 per taal. | `reeks4/staand/b24.mp4` | gecontroleerd |
| 25 | TikTok | 9:16 (1080x1920) | 15.6 s | Haast? Met spoed: eerste voorbeeld binnen 1 werkdag, €39. | Haast? Met spoed: eerste voorbeeld binnen 1 werkdag, €39. | `reeks4/staand/b25.mp4` | gecontroleerd |
| 26 | TikTok | 9:16 (1080x1920) | 15.6 s | Google Bedrijfsprofiel instellen: €39. | Google Bedrijfsprofiel instellen: €39. | `reeks4/staand/b26.mp4` | gecontroleerd |
| 27 | TikTok | 9:16 (1080x1920) | 15.6 s | Vaste prijs, vooraf gekend. | Vaste prijs, vooraf gekend. | `reeks4/staand/b27.mp4` | gecontroleerd |
| 28 | TikTok | 9:16 (1080x1920) | 15.6 s | Uw klanten kijken op hun gsm. Uw website ook? | Uw klanten kijken op hun gsm. Uw website ook? | `reeks4/staand/b28.mp4` | gecontroleerd |
| 29 | TikTok | 9:16 (1080x1920) | 15.6 s | Niet naar uw zin? Twee correctierondes inbegrepen. | Niet naar uw zin? Twee correctierondes inbegrepen. | `reeks4/staand/b29.mp4` | gecontroleerd |
| 30 | TikTok | 9:16 (1080x1920) | 15.6 s | Uw domeinnaam en inhoud blijven van u. | Uw domeinnaam en inhoud blijven van u. | `reeks4/staand/b30.mp4` | gecontroleerd |
| 31 | TikTok | 9:16 (1080x1920) | 15.8 s | Eerste voorbeeld binnen 2 werkdagen, na betaling en gegevens. | Eerste voorbeeld binnen 2 werkdagen, na betaling en gegevens. | `reeks4/staand/b31.mp4` | gecontroleerd |
| 32 | TikTok | 9:16 (1080x1920) | 15.6 s | Teksten schrijven? Hoeft niet. Ze zitten in elk pakket. | Teksten schrijven? Hoeft niet. Ze zitten in elk pakket. | `reeks4/staand/b32.mp4` | gecontroleerd |
| 33 | TikTok | 9:16 (1080x1920) | 15.6 s | Bestellen en betalen? Gewoon online. | Bestellen en betalen? Gewoon online. | `reeks4/staand/b33.mp4` | gecontroleerd |
| 34 | TikTok | 9:16 (1080x1920) | 15.6 s | Geen tijd voor een website? Wij maken hem voor u. | Geen tijd voor een website? Wij maken hem voor u. | `reeks4/staand/b34.mp4` | gecontroleerd |
| 35 | TikTok | 9:16 (1080x1920) | 15.6 s | Nog geen website? Uw klanten zoeken u online. | Nog geen website? Uw klanten zoeken u online. | `reeks4/staand/b35.mp4` | gecontroleerd |
| 36 | TikTok | 9:16 (1080x1920) | 15.6 s | Professioneel, zonder hoge prijs. | Professioneel, zonder hoge prijs. | `reeks4/staand/b36.mp4` | gecontroleerd |
| 37 | TikTok | 9:16 (1080x1920) | 15.6 s | Wat kost een website? Bij ons weet u dat vooraf. | Wat kost een website? Bij ons weet u dat vooraf. | `reeks4/staand/b37.mp4` | gecontroleerd |
| 38 | TikTok | 9:16 (1080x1920) | 15.6 s | Een professionele website, voor minder dan u denkt. | Een professionele website, voor minder dan u denkt. | `reeks4/staand/b38.mp4` | gecontroleerd |
| 39 | TikTok | 9:16 (1080x1920) | 15.6 s | Duizenden euro voor een website? Hoeft niet. | Duizenden euro voor een website? Hoeft niet. | `reeks4/staand/b39.mp4` | gecontroleerd |
| 40 | TikTok | 9:16 (1080x1920) | 15.6 s | Wat krijgt u voor €175? | Wat krijgt u voor €175? | `reeks4/staand/b40.mp4` | gecontroleerd |
| 41 | TikTok | 9:16 (1080x1920) | 15.6 s | GevelZorg, een eigen merk | GevelZorg, een eigen merk. | `reeks4/staand/b41.mp4` | gecontroleerd |
| 42 | TikTok | 9:16 (1080x1920) | 15.6 s | KeukensVoordeel, een eigen merk | KeukensVoordeel, een eigen merk. | `reeks4/staand/b42.mp4` | gecontroleerd |
| 43 | TikTok | 9:16 (1080x1920) | 15.6 s | BadkamerVoordeel, een eigen merk | BadkamerVoordeel, een eigen merk. | `reeks4/staand/b43.mp4` | gecontroleerd |
| 44 | TikTok | 9:16 (1080x1920) | 15.6 s | Ramen en Deuren Voordeel, een eigen merk | Ramen en Deuren Voordeel, een eigen merk. | `reeks4/staand/b44.mp4` | gecontroleerd |
| 45 | TikTok | 9:16 (1080x1920) | 15.6 s | SteigerDirect, een eigen merk | SteigerDirect, een eigen merk. | `reeks4/staand/b45.mp4` | gecontroleerd |
| 46 | TikTok | 9:16 (1080x1920) | 15.6 s | IronDeal, een eigen merk | IronDeal, een eigen merk. | `reeks4/staand/b46.mp4` | gecontroleerd |
| 47 | TikTok | 9:16 (1080x1920) | 15.6 s | BinnendeurenVoordeel, een eigen merk | BinnendeurenVoordeel, een eigen merk. | `reeks4/staand/b47.mp4` | gecontroleerd |
| 48 | TikTok | 9:16 (1080x1920) | 15.6 s | Pakket kiezen, zaak beschrijven, betalen. | Pakket kiezen, zaak beschrijven, betalen. | `reeks4/staand/b48.mp4` | gecontroleerd |
| 49 | TikTok | 9:16 (1080x1920) | 15.6 s | U bestelt online. | U bestelt online. | `reeks4/staand/b49.mp4` | gecontroleerd |
| 50 | TikTok | 9:16 (1080x1920) | 15.6 s | Wat beter kan, passen we aan. | Wat beter kan, passen we aan. | `reeks4/staand/b50.mp4` | gecontroleerd |
| 51 | TikTok | 9:16 (1080x1920) | 15.6 s | Van een paar regels tekst naar een volledige website. | Van een paar regels tekst naar een volledige website. | `reeks4/staand/b51.mp4` | gecontroleerd |
| 52 | TikTok | 9:16 (1080x1920) | 15.6 s | Uw voorbeeld, op laptop en gsm. | Uw voorbeeld, op laptop en gsm. | `reeks4/staand/b52.mp4` | gecontroleerd |
| 53 | TikTok | 9:16 (1080x1920) | 15.6 s | Boeken op uw hotelsite? Dat maken we op maat. | Boeken op uw hotelsite? Dat maken we op maat. | `reeks4/staand/b53.mp4` | gecontroleerd |
| 54 | TikTok | 9:16 (1080x1920) | 15.6 s | Online afspraken voor uw kapsalon? Op maat. | Online afspraken voor uw kapsalon? Op maat. | `reeks4/staand/b54.mp4` | gecontroleerd |
| 55 | TikTok | 9:16 (1080x1920) | 15.6 s | Online boeken voor uw nagelstudio? Op maat. | Online boeken voor uw nagelstudio? Op maat. | `reeks4/staand/b55.mp4` | gecontroleerd |
| 56 | TikTok | 9:16 (1080x1920) | 15.6 s | Online reserveren? Op maat. | Online reserveren? Op maat. | `reeks4/staand/b56.mp4` | gecontroleerd |
| 57 | TikTok | 9:16 (1080x1920) | 15.6 s | Een webwinkel? Die maken we op maat. | Een webwinkel? Die maken we op maat. | `reeks4/staand/b57.mp4` | gecontroleerd |
| 58 | TikTok | 9:16 (1080x1920) | 15.6 s | Offertes via uw site? Contactformulier inbegrepen. | Offertes via uw site? Contactformulier inbegrepen. | `reeks4/staand/b58.mp4` | gecontroleerd |
| 59 | TikTok | 9:16 (1080x1920) | 15.6 s | Dit is geen site van een groot bureau. | Dit is geen site van een groot bureau. | `reeks4/staand/b59.mp4` | gecontroleerd |
| 60 | TikTok | 9:16 (1080x1920) | 15.6 s | Kijk eens hoe strak dit eruitziet. | Kijk eens hoe strak dit eruitziet. | `reeks4/staand/b60.mp4` | gecontroleerd |
| 61 | TikTok | 9:16 (1080x1920) | 15.6 s | Kwaliteit hoeft niet duur te zijn. | Kwaliteit hoeft niet duur te zijn. | `reeks4/staand/b61.mp4` | gecontroleerd |
| 62 | TikTok | 9:16 (1080x1920) | 15.6 s | Uw concurrent heeft een mooie website. U ook? | Uw concurrent heeft een mooie website. U ook? | `reeks4/staand/b62.mp4` | gecontroleerd |
| 63 | TikTok | 9:16 (1080x1920) | 15.6 s | Net gestart? Begin met een sterke website. | Net gestart? Begin met een sterke website. | `reeks4/staand/b63.mp4` | gecontroleerd |
