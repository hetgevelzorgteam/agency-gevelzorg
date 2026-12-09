# Voordeelmerken: websites

Bouwen: `node template/build.mjs [merk-id]` maakt `dist/<merk>/`. Elke map is één Vercelproject, met statische pagina's en de serverfunctie `/api/aanvraag`.

## Offerteformulier

Het formulier stuurt de aanvraag via de server als e-mail. Onderwerp: `Offerteaanvraag <merk>: <dienst>`. Antwoorden gaat rechtstreeks naar de klant.

### Zelf invullen in Vercel (alleen de eigenaar)

Team `het-gevelzorg-team`, Settings, Environment Variables. Maak ze als gedeelde variabelen, koppel ze aan elk merkproject, kies Production en Preview, en publiceer daarna opnieuw.

| Naam | Waarde |
|---|---|
| `SMTP_HOST` | `mail.jouwweb.nl` (zoals bij GevelZorg) |
| `SMTP_PORT` | `587` |
| `SMTP_USER` | `info@gevelzorg.be` |
| `SMTP_PASSWORD` | het mailboxwachtwoord, als Sensitive. Typ dit zelf, nooit in een chat. |
| `ENQUIRY_TO` | optioneel; anders het e-mailadres van het merk |
| `MAIL_FROM` | optioneel; anders `SMTP_USER` |

Zolang het wachtwoord ontbreekt, meldt het formulier dat online verzenden niet aanstaat en biedt het een knop om via e-mail te versturen.

### Grenzen

* Dubbele berichten worden tegengehouden door de geblokkeerde knop, een vaste aanvraagsleutel en het geheugen van de server (1 uur). Er is geen databank. Na een herstart van de server, of bij twee servers tegelijk, kan een herhaalde aanvraag toch twee keer aankomen (met dezelfde referentie).
* Spambescherming: onzichtbaar vangveld, minstens 3 seconden invultijd, controle van de herkomst en van de velden, en 5 verzendingen per kwartier per IP-adres per server. Dit stopt eenvoudige robots, geen gerichte aanval. Extra eigen regels: `weigerReden` in `template/server/_kern.js`.
* Er is geen kopie van aanvragen buiten de mailbox.

## Advertentiemeting

Vul `template/meting.mjs` in en bouw opnieuw: het Ads-ID (`AW-...`) en per merk de labels `formulier` (primaire conversie), `whatsapp` en `bellen` (secundair). Een leeg label verstuurt niets. Zonder ID of zonder enig label komen er geen banner en geen Google-code op de site.

Met labels laadt Google pas na "Toestaan". Naast de conversie doet de Google-tag dan ook eigen technische verzoeken (`ccm/collect`).

## Controle

`node --test test/offerte.test.mjs`
