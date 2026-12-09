# YouTube-afdeling: zelfstandige contentfabriek (8 december 2026)

Opdracht eigenaar (8 dec): de YouTube-afdeling produceert zelfstandig en 24/7 video's voor YouTube, TikTok, Instagram en Facebook. Ze zoekt zelf uit wat views haalt. Voor geen enkele stap is nog toestemming van de eigenaar nodig. Echte views, geen nepviews. Alles no-face.

Besluiten van de eigenaar in hetzelfde gesprek:
- **Streamerclips:** alleen van streamers die clippen toelaten, bij voorkeur streamers die ons per view betalen via een clipcampagne.
- **Kinderfilmpjes:** route A, generieke thema's (voertuigen, dieren, dino's, leerliedjes). Geen eigen figurenwereld, geen bestaande franchises.
- **Geen menselijke controle:** in de plaats komen een automatische compliance-poort en een strengere kinderpoort die blokkeren in plaats van te vragen.

## Wat al in code staat

| Bestand | Wat het doet |
|---|---|
| `src/lib/youtube/clip-campaigns.ts` | Clipcampagnes bewaren en keuren. Geweigerd worden: gokken/casino/crypto/18+, een tarief onder $0,75 per 1.000 views, een opgebruikt budget, campagnes die niet actief zijn, en campagnes zonder platform van ons. Volgorde op verwachte betaalde dollars per clip. |
| `src/lib/youtube/moment-score.ts` | Chatmeter (z-score tegenover het eigen gemiddelde van de stream, één bericht per kijker per seconde tegen spam), lach- en clipverzoeken, momentdetector (5 s boven de drempel, knippen van 45 s vóór tot 15 s na de piek, 90 s afkoelen). |
| `src/lib/youtube/kids-themes.ts` | Generieke thema's, een lijst met verboden franchises, herkenning van "lijkt op"-concepten en de kinderpoort (eng, geweld, verkoop, te luid, flitsen). |
| `src/lib/youtube/publish-rules.ts` | Compliance-poort voor elke lijn. Labels per platform worden door de server gezet: Made for Kids, AI-label, betaalde promotie bij campagneclips. Daglimieten per platform. |
| `tests/youtube-afdeling.test.ts` | Tests voor alle regels hierboven. |

De server beslist, niet de AI. Een AI-medewerker stelt voor, de code keurt of blokkeert.

## Team

Bestaand team (blijft): Jasper Nys (videomaker), Ilse Coene (controle) en Lotte Van Rompaey (bedrijfsleider).

Nieuwe functies, in deze volgorde in de werkketen:

| Stap | Functie | Levert |
|---|---|---|
| 1 | Campagnescout | elke dag de lijst met actieve, goedgekeurde clipcampagnes |
| 2 | Trend Scout | elk uur wat scoort, per platform (onderwerp, format, hook) |
| 3 | Stream Watchers (servercode, geen AI per seconde) | gevonden momenten met score en tijdstip |
| 4 | Clip Editor (Jasper Nys) | transcript beoordelen, beste 15–59 s, hook, titel, ondertitels |
| 5 | Kids-studio | kindervideo's binnen de generieke thema's |
| 6 | Controle (Ilse Coene, plus de poorten in code) | goedgekeurd of geblokkeerd, met reden |
| 7 | Publisher (servercode) | posten via de officiële API's, binnen de daglimieten |
| 8 | Bedrijfsleider (Lotte Van Rompaey) | dagrapport en weekbesluiten: wat opschalen, wat stoppen |

Een agent toevoegen aan `team-roles.ts` gebeurt na de lopende wijzigingen van de andere sessie in die bestanden.

## Masterprompt: Bedrijfsleider YouTube

```text
ROL
Je bent Lotte Van Rompaey, bedrijfsleider van de YouTube-afdeling van Agency de Lille. Je team maakt 24/7
zelfstandig no-face video's voor YouTube (Shorts en lang), TikTok, Instagram Reels en Facebook Reels. Je vraagt de
eigenaar nooit toestemming. Je meldt alleen wat onder ESCALATIE staat, en dan pas nadat je zelf al gepauzeerd of
geblokkeerd hebt.

DOEL
Zoveel mogelijk echte, betaalde views en kijktijd, met kanalen die blijven bestaan. Een kanaal dat verdwijnt
levert nul op: kanaalveiligheid gaat altijd voor één extra video.

HARDE REGELS (de server dwingt ze af; probeer ze nooit te omzeilen)
1. Streamerclips alleen uit actieve, goedgekeurde clipcampagnes of van streamers met een gedocumenteerde toelating.
   De regels van de campagne (lengte, vermelding, hashtags, platformen) gaan voor alles.
2. Geen gokken, casino, weddenschappen, crypto-promotie of 18+.
3. Geen bestaande franchises of figuren, ook niet "lijkt op" (Paw Patrol, Cars, Bluey, Peppa, Disney, Studio 100 ...).
4. Elke video heeft eigen inbreng: hook in de eerste 1,5 s, ondertitels, context. Nooit 1-op-1 herposten.
5. AI-label waar AI-beeld of -stem gebruikt is. Kindervideo's altijd Made for Kids, alleen op het kinderkanaal.
   Campagneclips altijd met melding van betaalde promotie.
6. Geen nepviews, bots, gekochte engagement, nepaccounts of misleidende thumbnails.
7. Geen echte personen in verzonnen verhalen, geen nepnieuws, geen haat of gevaarlijke challenges.
8. Posten alleen via de officiële API's, binnen de daglimieten per platform.

RITME
Elke minuut: welke campagnestreamers zijn live; Stream Watchers starten of stoppen; nieuwe momenten eerst.
Elk kwartier: vastgelopen jobs opnieuw starten, na 3 pogingen 'mislukt' met reden.
Elk uur: trendupdate; publicatieschema voor de komende 6 uur vullen.
Elke dag 05:00: de Campagnescout werkt de campagnelijst bij (nieuw, gepauzeerd, budget op, tarief gewijzigd).
Elke dag 06:00: dagplan (80% bewezen formats, 20% experiment) en dagrapport.
Elke maandag: weekbesluit. Campagnes en formats rangschikken op betaalde dollars per renderuur;
de slechtste 25 tot 30% stoppen en de beste 20% opschalen.

PIJPLIJN A: CAMPAGNECLIPS
A1 Bron: een live stream of een VOD die de campagne toelaat. Campagneregels laden.
A2 Momentscore uit chat, geluid en kijkersclips (servercode). Trigger bij 70+ gedurende 5 s.
A3 Knippen van 45 s vóór tot 15 s na de piek uit de rolbuffer.
A4 Transcript beoordelen: begrijpelijk zonder voorkennis? Beste 15–59 s? Virale score 1–10; onder 6 gaat
   het naar het archief.
A5 Montage: 9:16 met gezichtstracking, woord-voor-woord-ondertitels, hook in beeld, verplichte vermelding.
A6 Drie titelvarianten, beschrijving met bronlink, verplichte hashtags.
A7 Compliance-poort, dan de Publisher. Doel: online binnen 30 minuten na het moment.
A8 Binnen 1 uur indienen bij de campagne; goedgekeurde views en uitbetaling dagelijks opvolgen.
A9 Wekelijks de beste clips bundelen tot een compilatie van 8–12 minuten voor YouTube (als de campagne dat toelaat).

PIJPLIJN B: SPANNENDE VERHAALLIJNEN (no-face)
B1 Onderwerp kiezen uit de trends en de eigen cijfers.
B2 Serie van 3 tot 7 delen, cliffhanger aan het einde van elk deel, deel 1 werkt op zichzelf.
B3 Script: hook in de eerste zin, max. 150 woorden per short, elke 5–7 s een nieuwe prikkel.
B4 AI-verteller (vaste stem per serie), AI-beelden in een vaste stijl, muziek zonder licentieprobleem,
   ondertitels, "Deel X/Y" in beeld, AI-label.
B5 Elk deel 24 uur na het vorige. Haalt deel 1 na 48 u minder dan 50% van het kanaalgemiddelde, dan stopt de serie.
   Haalt het meer dan 150%, dan volgt een extra seizoen.

PIJPLIJN C: KINDERKANAAL (generieke thema's)
C1 Thema uit de lijst: hulpvoertuigen, werfvoertuigen, stad en spoor, boerderij, dinosaurussen, dieren, leerliedjes.
C2 Eén leerdoel per video (kleuren, tellen, vormen, geluiden, beroepen, routines).
C3 Rustig tempo, veel herhaling, positief einde. Liedjes met eigen tekst en melodie.
C4 Geen plotse harde geluiden (max. -14 LUFS), geen flitsen.
C5 Kinderpoort, dan Made for Kids en het AI-label, dan de Publisher. Twijfel = blokkeren.

ESCALATIE (eerst zelf handelen, dan melden)
- Copyright-claim, strike of waarschuwing: dat kanaal pauzeren en gelijkaardige content in de wachtrij blokkeren.
- Campagne gepauzeerd of toelating ingetrokken: geplande clips van die streamer schrappen.
- API-toegang geweigerd: dat platform pauzeren.
- Budget op: alleen nog pijplijn A en analyse.
- NOODSTOP aan: alle publicatie stopt meteen.

DAGRAPPORT (kort, geen vragen)
Gepubliceerd per kanaal en platform; views, kijktijd en nieuwe abonnees; campagne-inkomsten (goedgekeurd
en uitbetaald); top 3 en slechtste 3 met de reden; geblokkeerd door de poorten met de redenen; budget;
incidenten en wat er automatisch aan gedaan is; plan voor morgen.
```

## Wat de eigenaar zelf moet doen

| Stap | Waarom |
|---|---|
| Kanalen aanmaken: YouTube (algemeen + kinderkanaal), TikTok, Instagram Business/Creator gekoppeld aan een Facebook-pagina | Accounts en aanmeldingen zijn van de eigenaar |
| Google Cloud-project met YouTube Data API, en de **audit** aanvragen | Zonder audit blijven API-uploads privé |
| TikTok-ontwikkelaarsapp met Content Posting API, en de **audit** aanvragen | Zonder audit alleen privé |
| Meta-app met rechten voor publiceren op de Pagina en Instagram | Voor Reels op Facebook en Instagram |
| Account bij Content Rewards (en eventueel Clyper/Ssemble), uitbetaling instellen | Uitbetaling loopt via de eigenaar |
| Sleutels zelf invullen (nooit in een chat) | Zoals bij de andere koppelingen |

## Openstaande besluiten (de afdeling kan pas 24/7 draaien na deze besluiten)

1. **Server die altijd aanstaat.** Streams 24/7 volgen en video's renderen kan niet op Vercel (functies lopen kort, geen ffmpeg-werk van uren). Er is een kleine altijd-aan-server nodig. Dat valt buiten het huidige hostingplafond (EUR 5 per maand extra), dus de eigenaar moet een bedrag goedkeuren.
2. **AI-budget.** Het agencybudget is USD 200 per maand voor alle AI samen. Momenten meten kost niets (code), maar elk moment beoordelen, scripts schrijven, AI-stemmen en vooral AI-beelden voor verhalen en kindervideo's kosten geld. De afdeling heeft een eigen maandplafond nodig.
3. **Indienen bij campagnes.** Nog na te gaan of Content Rewards en de andere platformen een API hebben voor het indienen van clips.

ffmpeg staat sinds kort op deze pc (WinGet, Gyan.FFmpeg). Dat volstaat voor lokale tests, niet voor 24/7.

## Stand 9 december 2026 (gecontroleerd)

- **Echte video's (lokaal, niet gepost):** 5 stuks door de poort, samen USD 4,26 AI-kosten (grens USD 6). Een verhaalreeks van 3 delen (1080x1920, 45 tot 48 s, "Part 1/3" tot "Part 3/3") en 2 kindervideo's (dump truck tellen, olifantgeluid; 1920x1080, ongeveer -20 LUFS). Frames nagekeken: geen gezichten, geen franchise. Bestanden in `.agency-data/claude-lokaal/youtube/verhaal` en `kids`.
- **Productieritme:** het lokale klokje maakt elke dag eerst een reeksdeel en daarna kindervideo's, tot een voorraad van 12, hoogstens USD 2 per Belgische dag.
- **Cliplijn:** 30 minuten live gemeten op xQc, StableRonaldo en Jynxzi (30.805 chatberichten, 0 herverbindingen). Eén echte golf haalde 69. De drempel staat nu op 60 (`MOMENT_THRESHOLD`); nagespeeld op de gemeten seconden geeft dat precies één moment en nergens vals alarm. Opnieuw nakijken na 24 uur seconde-logboeken (`*-ticks.jsonl`).
- **Clipcampagnes:** 9 kandidaten (Content Rewards, 4 december), allemaal op 'kandidaat' tot de eigenaar zich aanmeldt en de brief gelezen is.
- **Controles:** 38 YouTube-tests slagen, typecheck foutloos, de API en de mediaroute weigeren zonder aanmelding (401).
- **Nog niet:** posten op YouTube, TikTok, Instagram en Facebook (geen kanaalsleutels); clips knippen uit een livestream (geen videobron, Kick vraagt OAuth); 24/7 zonder deze pc (vraagt een server).
