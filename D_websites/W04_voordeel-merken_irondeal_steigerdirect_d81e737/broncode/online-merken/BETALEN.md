# PunchSite online betalen aanzetten

Controle van de stand, op elk moment:

```powershell
powershell -ExecutionPolicy Bypass -File "C:\Users\delil\Documents\ChatGPT\Zorg-merken\scripts\controle-betalen.ps1"
```

## 1. Mollie-account (u zelf, op mollie.com)

Stand 29 nov avond: account aangemaakt (info@gevelzorg.be), bedrijfsgegevens en websiteprofiel **PunchSite** ingevuld (klanten zien "PunchSite" bij het betalen, met de voorwaarden en het privacybeleid van punchsite.be). Bancontact en kaarten aangevraagd. Nog te doen door u: Informatie over stakeholders, ID-document, bankrekening koppelen, en Apple Pay activeren (voorwaarden van Apple).

Kopieer deze gegevens in de aanmelding. Het adres is alleen voor het aanmeldformulier van Mollie; op de website komt nooit een adres.

| Veld | Waarde |
|---|---|
| Onderneming | De Lille, Brecht (eenmanszaak, zo staat 0799.832.009 in de KBO) |
| Handelsnaam | PunchSite |
| Ondernemingsnummer | 0799.832.009 |
| Adres | het adres van de zetel, zoals in de KBO (typ het zelf bij Mollie) |
| Website | https://punchsite.be |
| E-mail (account) | info@gevelzorg.be (keuze eigenaar 29 nov) |
| Telefoon | 0470 98 70 76 |

Wat verkoopt u:

```text
PunchSite verkoopt websites, teksten en online diensten aan Belgische ondernemingen. De klant kiest een pakket en extra's op punchsite.be en betaalt online. We tonen eerst een testversie; na akkoord zetten we de website online. Er worden geen goederen verzonden.
```

Zelf bij de hand: rekeningnummer van de bv, uw identiteitskaart en de gegevens van wie de bv vertegenwoordigt. Typ die alleen bij Mollie, nooit in een chat.

Zet **Bancontact**, **Kaarten** en **Apple Pay** aan (de bestelpagina vraagt precies die drie; Apple Pay werkt alleen samen met Kaarten). Staat er een nog niet aan, dan toont Mollie gewoon wat wel aanstaat. Mollie controleert uw bedrijf en website; voor kaarten noemt Mollie zelf 5 tot 7 dagen.

## 2. Mailwachtwoord (pas na de uitrol van de agency)

```powershell
powershell -ExecutionPolicy Bypass -File "C:\Users\delil\Documents\ChatGPT\Zorg-merken\scripts\zet-mailwachtwoord.ps1"
```

## 3. Eerst testen met de testsleutel

```powershell
powershell -ExecutionPolicy Bypass -File "C:\Users\delil\Documents\ChatGPT\Zorg-merken\scripts\zet-mollie-sleutel.ps1"
```

Plak de sleutel die begint met `test_` en zeg "mollie gezet". Daarna: opnieuw publiceren, zelf een bestelling doen, in Mollie "betaald" kiezen en controleren:

1. Mail "Bestelling ... (wacht op betaling)" op info@punchsite.be.
2. Mail "TEST (niet echt betaald) ..." op info@punchsite.be.
3. Bevestiging met "TEST" bij de klant.

Een test geeft nooit een factuur en start geen werk in de agency. Zolang de testsleutel erin staat, toont de bestelpagina "TESTMODUS".

## 4. Echt aanzetten

Zelfde script met de sleutel die begint met `live_`, opnieuw publiceren, controlescript uitvoeren.

## Vóór de PunchSite-mailbox in de agency verbonden wordt

Het rapport `docs/online-handel/punchsite-autonoom.md` (agency) noemt fouten in de bestelverwerking (F1, F2, F8). Die moeten eerst opgelost zijn.
