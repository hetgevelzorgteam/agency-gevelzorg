# Mailbox: wat u doet, wat Claude daarna doet (28 november 2026)

## Advies

Neem **één betaalde gebruiker bij Zoho Mail (Mail Lite)**, rond €1 per maand; controleer de prijs bij het afrekenen.
- Elk merk krijgt dan gratis een eigen adres, als alias op diezelfde gebruiker: info@keukensvoordeel.be, info@steigerdirect.be, info@ramen-en-deurenvoordeel.be enzovoort.
- Zoho ondersteunt meerdere domeinen en IMAP/SMTP met een app-wachtwoord.
- De eerdere toestemming voor €55 per jaar wordt niet gebruikt; dit is een nieuwe, kleinere uitgave die u zelf afrekent.

## Wat u zelf doet (±15 minuten)

1. De domeinen kopen met de nameservers naar Vercel (zie `DOMEINEN-TE-KOPEN.md`).
2. Een Zoho Mail-account aanmaken met als eerste domein **keukensvoordeel.be** (of een ander gekocht domein), en het abonnement betalen.
3. In Zoho een **app-wachtwoord** maken voor de agency.
4. Dat app-wachtwoord **zelf** invullen in het Postvak van de agency, bij de mailbox van het merk. Claude typt nooit wachtwoorden in en ziet ze niet.
5. Laat Claude weten: "mailbox staat".

## Wat Claude daarna doet

Pas na uw bericht "mailbox staat":

1. De andere gekochte domeinen in Zoho toevoegen en per merk het adres info@… als alias aanmaken.
2. Per domein de DNS-records zetten via Vercel:
   - de verificatiecode van Zoho;
   - MX (post ontvangen);
   - SPF en DKIM (verzonden mail komt niet in de spam);
   - DMARC (eerst in de modus die alleen meldt).
3. Controleren dat alles echt werkt:
   - een testmail heen en terug per adres;
   - in de ontvangen mail controleren dat SPF, DKIM en DMARC "pass" zijn;
   - pas daarna mag de mailbox in de agency "verbonden" heten.
4. De websites aanpassen: het formulier en het contactadres van elk merk naar het eigen adres in plaats van info@gevelzorg.be.
5. In de agency per merk de mailbox koppelen. De closer van dat merk verstuurt pas als u de verzendregels per merk goedkeurt: hoeveel mails per dag, welke bedrijven en een afmeldzin.

## Wat de agency nog moet krijgen

Het Postvak van de agency werkt vandaag alleen voor GevelZorg (gevelzorg.be via de bestaande mailprovider). Claude bouwt het per merk uit vóór u de mailbox opent:
- een mailbox per onderneming;
- Zoho als tweede provider;
- opvolging, afmeldingen en bezwaren apart per merk.

Die stap staat in het plan (`migration/PLAN_ALLES_DRAAIEND_2026-11-28.md`). Tot dan blijft alles via info@gevelzorg.be lopen.
