# Werving PunchSite (B2B, België en Nederland)

Stand 30 november 2026. Gebouwd in de agency als taak van het PunchSite-team, op de bestaande werving per onderneming. Er is geen tweede systeem.

## Besluiten van de eigenaar (30 nov)

* Afzender info@punchsite.be (mailbox `mail-punchsite`).
* Opbouw per werkdag: week 1 hoogstens 25, week 2 hoogstens 50, daarna 100. 100 is de harde bovengrens voor PunchSite. GevelZorg en de andere merken blijven op 25.
* De opbouw start op de dag dat de eigenaar de werving aanzet in het Postvak en blijft staan als hij ze uit en weer aan zet.

## Hoe het werkt

1. **Leads.** `importProspects` neemt zaken op met website, bevinding, algemeen adres, bron en datum. De 28 zaken uit `werving/voorproef-lijst.md` lezen met `parseProspectList`. Elke zaak wordt daarna door de agency zelf nagekeken (`checkProspects`): https, doorverwijzing naar https, viewport (mobiel) en copyright ouder dan 2020, plus het algemene adres en de rechtsvorm op de eigen site. Alleen openbare adressen, robots.txt wordt gerespecteerd.
2. **Juridisch.** `contactAllowed` in `punchsite-outreach-rules.ts`.
   * Alleen een onpersoonlijk adres (info@, contact@ ...) op het eigen domein.
   * BE: rechtspersoon volgens KBO (sterkste bewijs) of de eigen website; WER XII.13 en KB 4 april 2003.
   * NL: alleen BV of NV; art. 11.7 Telecommunicatiewet. Eenmanszaak, vof, CV of particulier: nooit.
   * Rechtsvorm onbekend: nooit.
3. **Mail.** Vaste tekst (geen AI, geen kosten): één opmerking over hun eigen site, vanaf €175 excl. btw, punchsite.be, "Antwoord gewoon, dan maken we gratis een eerste voorbeeld", ondertekend "Het team van PunchSite" met info@punchsite.be, afmeldzin. Geen naam, adres, telefoon, btw-regel of streepjes. NL in Nederlandse woorden (mobiel, ondernemers).
4. **Herinnering.** Hoogstens één, na 5 werkdagen (mail vertrekt alleen ma tot vr, dus altijd 7 kalenderdagen), alleen zonder antwoord.
5. **Antwoorden.** Elk antwoord stopt alle verdere mail. "afmelden" zet adres op de bloklijst. Positief: taak voor Jules Goossens (gratis voorbeeld, zonder betaling, duidelijk als voorbeeld) en een concept-antwoord met https://punchsite.be/bestellen dat wacht op goedkeuring. Duidelijk nee: zaak gesloten. Onduidelijk: naar Brecht.
6. **Venster.** Ma tot vr, 08.30 tot 17.30.
7. **Zichtbaar.** Postvak, onderneming PunchSite, kaart "Werving PunchSite": verstuurd per dag, antwoorden, afmeldingen, voorbeelden gemaakt, bestellingen, plus de droge proef van de volgende werkdag.

## Droge proef

```powershell
npx tsx scripts/punchsite-werving-proef.ts "C:\Users\delil\Documents\ChatGPT\Zorg-merken\online-merken\werving\voorproef-lijst.md" docs\online-handel\punchsite-werving-proef.md
```

Eigen tijdelijke database, echte sitecontrole, niets verstuurd.

## Nog open

* **Rechtsvorm van de Belgische zaken.** Zonder KBO-bestand in de agency (`.agency-data/kbo`) is de rechtsvorm alleen bekend als de zaak die zelf op haar site zet. De KBO Open Data download is gratis maar vraagt een account dat de eigenaar aanmaakt; daarna importeert de agency hem met de bestaande KBO-import.
* **Nederlandse leads.** De regels en teksten voor NL staan klaar; er zijn nog geen Nederlandse zaken opgenomen. Geen betaalde KvK-API zonder ja van de eigenaar met een bedrag.
* **Voorbeeld in de studio.** De taak voor Jules beschrijft het voorbeeld; een vaste studiofunctie voor een voorbeeld zonder betaling hoort bij de studio-sessie.
* **Aanzetten.** Werving staat uit tot de eigenaar ze aanzet in het Postvak, met mail-punchsite verbonden in de online agency.
* **Deliverability.** SPF, DKIM (google._domainkey) en DMARC (p=none) voor punchsite.be staan in DNS (nagekeken 30 nov).
