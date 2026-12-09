# PunchSite: stand op 30 november 2026

Bijgehouden door de coördinerende sessie "advertentiekant PunchSite". Plan en besluiten: [advertenties-punchsite.md](advertenties-punchsite.md).

## Live en nagekeken

| Onderdeel | Stand |
| --- | --- |
| punchsite.be | live: bestellen en meteen online betalen (Mollie live: Bancontact, kaarten, Apple Pay), `/api/bestel` geeft `actief:true, mail:true` |
| Bestelformulier | verplicht alleen zaak, naam en e-mail; rest optioneel |
| Levertijd | "eerste voorbeeld binnen 2 werkdagen na betaling en gegevens, met spoed binnen 1 werkdag" |
| Prijzen | Basic €175, Professional €219, Ultra €299; extra's bij elk pakket: 3D €50 (gratis bij Ultra), film €49, spoed €39, extra pagina €19, Google Bedrijfsprofiel €39, extra taal €49, Google Ads optimalisatie €179, SEO-regiopagina €19 (alles excl. btw) |
| Startpagina | bewegende voorbeeldsites (showreel) achter de hero en bij de pakketten |
| Proefbestelling testmodus | PS5DC13A1E geslaagd (Mollie-test, 3 mails) |
| Eerste echte betaling | door de eigenaar zelf, 30 nov, ±€217; bij Mollie betaald |
| Facebook | pagina PunchSite (page_id 1560847593771207, portfolio DeliBo), 6 posts gepland 1 tot 12 dec, pixel aangemaakt (niet op de site), campagne als concept zonder betaalmethode |
| Instagram | @punchsite.be bestaat als bedrijfsaccount; koppeling aan de Facebookpagina wacht op de aanmelding van de eigenaar |
| TikTok | Ads Manager bestaat (geen betaalmethode); account @punchsite.be moet de eigenaar in de app maken |
| Video's | reeks 1: 20 video's (10 TikTok, 5 Instagram, 5 Facebook); reeks 2 (echte sites en het klanttraject): proefvideo's goedgekeurd, rest in de maak |
| Werving | `Zorg-merken/online-merken/werving/`: voorproef-mails, sectorpaginateksten, 19 doorverwijzers (nog niets verstuurd) |

## Agency: gebouwd en getest, nog niet actief

De lokale agency (poort 3100) draait een oude build van 29 nov 01.59 zonder de PunchSite-studio. Gebouwd en getest in de werkmap (12/12): betaalbewijs via Mollie (`verifyPaidOrder`), klantmail alleen uit info@punchsite.be, factuur wacht op adres, nieuwe prijzen v2, Noor Peeters (sociale media). De eigenaar gaf op 30 nov zijn ja om dit vast te leggen.

Wat nodig is voor een bestelling vanzelf verwerkt wordt:
1. Vastleggen en de agency herbouwen (studioteam en agency-actief).
2. Live `MOLLIE_API_KEY` in de agency (eigenaar).
3. Mailboxen bestellingen@ (ontvangen) en info@punchsite.be (klantmail) verbinden in de agency (eigenaar met sessie Postvak).
4. Publiek https-adres van de agency (`AGENCY_PUBLIC_URL`) voor de testviewlink.

Tot dan volgt de eigenaar bestellingen zelf op via info@gevelzorg.be.

## Open besluiten eigenaar

* Rechtsvorm: KBO toont 0799.832.009 als eenmanszaak (De Lille, Brecht), sites en facturen zeggen "Gevelzorg bv".
* Kortingsbon na een review: Google verbiedt een beloning voor reviews.
* Advertentiebudget: €0 tot de eerste betaalde bestelling van een klant, daarna 50% van de omzet, max €150/maand; betaalmethode op Meta en TikTok door de eigenaar.
* Verzendregels en eindcontrole voor voorproef-mails; liefst een apart verzenddomein.
* Prijs voor hosting en domein, capaciteit per week, doorverwijsvergoeding.
* Peppol voor B2B-facturen.
