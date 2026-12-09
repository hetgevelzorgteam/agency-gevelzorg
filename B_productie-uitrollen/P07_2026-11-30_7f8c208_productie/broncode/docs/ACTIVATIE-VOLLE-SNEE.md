# Activatie in volle snee (28 november 2026, avond)

Opdracht eigenaar: alles laten werken; gevonden worden; aanvragen binnenkrijgen; keukens, ramen en deuren, binnendeuren en badkamers verkopen aan projectontwikkelaars, renovatiebedrijven en vastgoedinvesteerders; verkoop boosten met minimale inbreng; handel en online diensten 24/7.

## De drie sloten (alleen de eigenaar kan ze openen)

| # | Slot | Wat het openzet | Tijd voor u |
|---|---|---|---|
| 1 | **Domeinen kopen**, met de nameservers naar Vercel ([afvinklijst](DOMEINEN-TE-KOPEN.md)) | eigen adres per merk, Google kan de sites vinden, mailadressen per merk | 20 min |
| 2 | **Eén Zoho-mailbox** en het app-wachtwoord zelf invullen ([draaiboek](MAILBOX-DRAAIBOEK.md)) | het offerteformulier verstuurt echt (nu kan het niets versturen); de agency kan zakelijke klanten mailen | 15 min |
| 3 | **KBO-bestand**: de gratis open data van de FOD Economie downloaden en uitpakken in de KBO-map van de agency | alle bouw- en vastgoedbedrijven per regio, als bron voor de opspoorders | 10 min |

Daarnaast nog twee beslissingen van één zin:
- **Ondernemingsgegevens**: welke onderneming en welk ondernemingsnummer staan per merk op de site. Zonder deze gegevens mag een site niet in Google.
- **Verzendregels per merk**: voorstel 20 mails per dag per merk, alleen algemene adressen van bedrijven, één opvolging, afmeldzin.

## Hoe de sites gevonden worden (zonder advertentiegeld)

1. **Indexeren** zodra domein en ondernemingsgegevens er zijn: `noindex` eraf, sitemap, Google Search Console. Claude zet de DNS-verificatie; de eigenaar klikt één keer "verifiëren" in zijn Google-account.
2. **B2B-landingspagina's per merk**: "voor projectontwikkelaars", "voor vastgoedinvesteerders", "voor renovatiebedrijven", met een projectprijs per eenheid op aanvraag.
3. **Google Bedrijfsprofiel** per merk, als servicegebied zonder zichtbaar adres. De eigenaar verifieert met een code per post of telefoon.
4. **Gratis vermeldingen**: Gouden Gids, LinkedIn-bedrijfspagina's (voor B2B het belangrijkste), Facebook-pagina's.
5. **SteigerDirect**: 2dehands en Facebook Marketplace.

## Hoe we aan bedrijven verkopen

1. **Opsporen**: het KBO-register en regionaal zoeken op het web, gefilterd op projectontwikkelaars met lopende projecten, renovatiebedrijven, vastgoedinvesteerders en beheerders, en syndici.
2. **Kwalificeren**: per bedrijf de eigen website lezen (lopende projecten, aantal units) en één concreet haakje kiezen.
3. **Persoonlijke mail** met één aanbod: een *projectpakket*, bijvoorbeeld keukens of badkamers voor X appartementen tegen een vaste prijs per unit, of steigers per 100 m².
4. **Eén opvolging**. Interesse gaat meteen naar de eigenaar voor het gesprek en de prijs.
5. **Boost zonder vooraf te betalen**: een *partnerprogramma*. Aannemers en makelaars die een opdracht aanbrengen, krijgen een vergoeding, uitsluitend na betaling door de klant. Dat volgt de gouden regel.

Nodig van de eigenaar voor echte projectprijzen: de inkoopprijs per unit (keuken, badkamer, raam, deur) van de leveranciers.

## 24/7

De agency draait op deze pc. Ze werkt alleen zolang de pc aan staat en niet slaapt. Dat is **geen 24/7**. Opties:

| Optie | Kost | Betrouwbaarheid |
|---|---|---|
| A. Pc altijd aan, slaapstand uit | stroom | breekt bij updates, stroomuitval of wifi |
| B. Agency online hosten (Vercel plus een kleine database) | binnen €5 per maand, zoals afgesproken | echt 24/7; vraagt een gecontroleerde productie-uitrol |

Advies: nu A, als overbrugging. B zodra de eerste opdracht betaald is (gouden regel), met de vereiste eindcontrole.

## Wie doet wat

| Werk | Wie |
|---|---|
| Mailbox per merk in het Postvak, verzending per merk, het offerteformulier koppelen | nieuwe chat "Postvak per merk" |
| Dagelijkse AI-rondes per merk, gericht op B2B (binnen USD 4 per dag) | chat "GevelZorg-groei" (kent de rondes) |
| B2B-landingspagina's en vindbaarheid (sitemap, structuur) | websitechat |
| Coördinatie, builds, DNS en domeinen koppelen, controle | deze chat |
