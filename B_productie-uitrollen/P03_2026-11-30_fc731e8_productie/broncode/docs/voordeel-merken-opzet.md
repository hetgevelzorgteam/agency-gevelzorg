# Voordeel-merken: wat de eigenaar zelf moet doen (28 november 2026)

Klaar en gecontroleerd door Claude:
- **Vier websites, voorlopig adres, noindex:**
  - https://keukensvoordeel.vercel.app
  - https://badkamervoordeel.vercel.app
  - https://ramen-en-deurenvoordeel.vercel.app
  - https://binnendeurenvoordeel.vercel.app
- **De vier merken in de agency**, elk met een slank team. Code staat klaar; activeren na de volgende build.
- **Pleisterwerk op gevelzorg.be:** pagina `/diensten/pleisterwerken` als voorbeeldversie, nog niet live.

## Stap 1. Domeinen kopen (u, ±€10 per domein per jaar)

Bij een Belgische registrar, bijvoorbeeld uw huidige provider of Combell/One.com. Beschikbaarheid is gecontroleerd bij DNS Belgium op 28 november; een vrije naam kan intussen weg zijn.

| Hoofddomein | Optioneel (doorverwijzen) | Website nu |
|---|---|---|
| steigerdirect.be (**nog niet geregistreerd**, 28 nov) | steigerpakketten.be | steigerdirect.vercel.app |
| keukensvoordeel.be | keukenvoordeel.be | keukensvoordeel.vercel.app |
| badkamervoordeel.be | badkamersvoordeel.be | badkamervoordeel.vercel.app |
| ramen-en-deurenvoordeel.be | ramenvoordeel.be, ramenendeurenvoordeel.be | ramen-en-deurenvoordeel.vercel.app |
| binnendeurenvoordeel.be | deurenvoordeel.be | binnendeurenvoordeel.vercel.app |
| pleisterwerkvoordeel.be | stukwerkvoordeel.be | pleisterwerkvoordeel.vercel.app |
| ondernemersvoordeel.be | websitevoordeel.be | ondernemersvoordeel.vercel.app |
| handelsvoordeel.be | machinevoordeel.be | handelsvoordeel.vercel.app |

**Belangrijk bij de aankoop:** zet de nameservers van elk domein op `ns1.vercel-dns.com` en `ns2.vercel-dns.com`. Dan koppelt Claude zelf de website en alle e-mailrecords (MX, SPF, DKIM, DMARC). U hoeft verder niets in DNS te doen.

## Stap 2. Eén mailbox voor alle merken (u maakt het account, Claude doet de instellingen)

Advies: **één betaalde gebruiker** bij een mailprovider die meerdere domeinen en IMAP/SMTP ondersteunt. Elk merk krijgt dan een gratis alias:
- info@keukensvoordeel.be
- info@badkamervoordeel.be
- info@ramen-en-deurenvoordeel.be
- info@binnendeurenvoordeel.be

| Optie | Prijs (bij aankoop controleren) | Waarom |
|---|---|---|
| Zoho Mail (Mail Lite) | rond €1 per gebruiker per maand | goedkoop, meerdere domeinen, IMAP/SMTP met app-wachtwoord; de agency kan er rechtstreeks mee werken |
| Google Workspace Business Starter | rond €7 per gebruiker per maand | Gmail-omgeving; IMAP/SMTP via app-wachtwoord |

Wat u zelf doet:
1. Het account aanmaken.
2. Het wachtwoord of app-wachtwoord zelf invullen in het Postvak van de agency (Claude tikt nooit wachtwoorden in).
3. Het abonnement betalen.

Claude voegt de domeinen toe, zet de aliassen en DNS-records, en controleert de verzending.

Tot dan gaan alle aanvragen naar info@gevelzorg.be en 0470 98 70 76.

## Stap 3. Ondernemingsgegevens op de sites

Een Belgische website moet tonen welke onderneming de diensten aanbiedt: naam en ondernemingsnummer, eventueel adres.
- Geef per merk door welke onderneming offreert: De Lille of Tali Group.
- Beslis tussen "Agency De Lille" en "Aannemingen De Lille".

Daarna zet Claude de sites open voor Google (indexeren).

## Stap 4. Budget per merk

- Google Ads per merk: geen budget zonder uw bedrag. Het bestaande plafond van €300 per maand geldt voor GevelZorg.
- AI-werk per merk: de agency staat op USD 4 per dag voor alles samen (besluit 27 november). De nieuwe merken krijgen pas automatisch AI-werk na uw keuze per merk.

## Stap 5. Uitvoering

AI haalt aanvragen en B2B-gesprekken binnen. Per merk is een leverancier of plaatser nodig die de opdrachten uitvoert. Geef door met wie u werkt, zodat offertes realistisch worden.
