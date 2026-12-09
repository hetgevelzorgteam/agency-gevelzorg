# Startoverzicht PunchSite en GevelZorg (30 november 2026, avond)

Opdracht eigenaar: "neem over, als ik terugkom moeten GevelZorg, PunchSite en de agency echt werken". Dit overzicht zegt eerlijk wat aan staat, wat uit staat en welke schakelaar alleen de eigenaar kan omzetten. In deze ronde is niets verstuurd, niets betaald en niets gepubliceerd.

## Afspraak: focus

Alleen PunchSite en GevelZorg worden aangezet. Andere merken staan stil tot deze twee geld opbrengen (gouden regel). Geen nieuwe functies; enkel wat naar een gesprek of betaling leidt.

## PunchSite

| Schakel | Stand | Bron |
|---|---|---|
| Site, bestellen, online betalen (Mollie live) | **werkt** | punchsite-stand-2026-11-30.md |
| Klant vinden en contacteren | **uit**: 0 mails verstuurd | idem |
| Dossiers met KBO-controle | 28 dossiers, 3 voorlopig geschikt, 24 in beoordeling | masterprompt/kbo-dossiers.md |
| Bestelling vanzelf verwerken in de agency | **uit**: agency draait oude build, Mollie-sleutel en mailboxen niet verbonden | punchsite-stand-2026-11-30.md |
| Advertenties | €0 tot de eerste betaalde bestelling van een echte klant (de betaling van 30 nov was van de eigenaar zelf) | geheugen eigenaar |

### Correctie op het KBO-startersidee

Nieuwe KBO-inschrijvingen massaal mailen kan **niet**: de meeste starters zijn eenmanszaken (natuurlijke personen), en ongevraagde mail aan natuurlijke personen is in België verboden zonder voorafgaande toestemming. De bestaande regels in de dossiers sluiten ze daarom terecht uit. Starters bereiken we wel via:
1. **doorverwijzers**: boekhouders, ondernemingsloketten, startersbegeleiders (19 staan al klaar in `Zorg-merken/online-merken/werving/`), met een doorverwijsvergoeding;
2. **advertenties** zodra de eerste klant betaald heeft (zij zoeken zelf "goedkope website");
3. koude mail alleen aan **rechtspersonen** met een algemeen adres op hun eigen site (de bestaande werving).

### Schakelaars van de eigenaar (in deze volgorde)

1. **Apart verzenddomein + 2 mailboxen** kiezen en betalen (bv. punchsite-mail.be), zodat info@ niet op spamlijsten komt. Daarna 2 à 3 weken opwarmen.
2. **Eindcontrole en ja** voor de eerste voorproef-mails aan de 3 geschikte dossiers en de 19 doorverwijzers.
3. Live `MOLLIE_API_KEY` en de mailboxen bestellingen@ en info@punchsite.be zelf invullen in de agency (nooit in een chat).
4. Doorverwijsvergoeding vastleggen (voorstel: €25 per betaalde site).

## GevelZorg

| Schakel | Stand |
|---|---|
| Website en aanvraagformulier | **technisch bereikbaar** (30 nov gecontroleerd: beveiligingstoken antwoordt, `/api/aanvraag` aanvaardt alleen verzenden). Of de mail echt bij info@ landt, is **niet** gecontroleerd: daarvoor moet één proefaanvraag verstuurd worden. |
| Google Ads | loopt tot 16 dec binnen €300; 37 klikken, 0 aanvragen op 26 nov. Te weinig klikken om te oordelen. |
| Google-reviews en Bedrijfsprofiel | niet gecontroleerd in deze ronde |
| B2B-partneraanbod | nog niet opgemaakt |

### Schakelaars van de eigenaar

1. **Eén proefaanvraag** op gevelzorg.be met naam "TEST eigenaar" en nakijken of ze binnen 1 minuut in info@ staat. Komt ze niet aan: dit eerst herstellen, vóór elke euro aan ads.
2. **Ja op de 3 Ads-voorstellen** van 27 nov (enkel "bevestigde websiteaanvraag" als primaire conversie; "hoe", "wat is", "bijnens" uitsluiten).
3. **5 oud-klanten om een Google-review vragen** (persoonlijk, zonder beloning).
4. Vanaf februari: Ads op seizoensbudget (particulier max €400/maand).

## Agency (draaischijf)

Doet vanaf nu enkel: elke ochtend één scherm met per bedrijf contacten, antwoorden, verkopen en euro's; aanvragen binnen 5 minuten beantwoorden (met overdracht aan de eigenaar); facturen; melden wat op de eigenaar wacht.
Voorwaarde: de 38 niet-vastgelegde bestanden van meerdere sessies opruimen en de agency herbouwen (fase 0 van masterplan-autonome-agency-2026-11-30.md).

## Eerlijk verwachtingsbeeld

* Na rust is er **niets vanzelf verkocht**: elke keten wacht op minstens één schakelaar hierboven.
* PunchSite: eerste verkopen realistisch 3 à 4 weken na het aanzetten van de verzending.
* GevelZorg: december en januari zijn voorbereiding, echte groei vanaf maart.

**Controle 30 nov ±19.55 (deze sessie):** typecontrole groen na herstel van `scripts/punchsite-dossiers.ts` (impliciet any-type). Testreeks 342 tests: 339 groen, 3 verouderd en aangepast (PunchSite-mailboxen zijn niet langer vastgehouden; nieuwe social-keten heeft bewust te bouwen stappen), daarna groen. Nieuw bestand `tests/whatsapp-inbox.test.ts` van een andere actieve sessie geeft nog 1 typefout; niet aangeraakt. Online agency https://agency-de-lille.vercel.app: `/api/status` 200, database ok. Niets vastgelegd in Git (meerdere sessies werken tegelijk in deze map), niets uitgerold, niets verstuurd.

**Proefaanvraag GevelZorg 30 nov ±20.05 (met ja van de eigenaar):** verstuurd via het echte formulier op gevelzorg.be als "TEST eigenaar" (oriënterend, weet nog niet), met info@gevelzorg.be als e-mail. Server: POST /api/aanvraag 200, `ok:true`, referentie b36cc7c9f4d27fdbe8f65cf053fdf0a7, bedankscherm getoond. `ownerNotified` en `receiptSent` zijn `null` omdat de mails na het antwoord worden verstuurd (uitgestelde verzending in enquiry-blob-store.ts); de uitkomst staat in mailstatus.json in de Blob-opslag. Of de mail in info@ aankwam, moet de eigenaar in zijn postvak nakijken: verwacht 2 mails (melding + ontvangstbevestiging).

**Bevestigd door de eigenaar (30 nov, avond):** beide mails van de proefaanvraag kwamen aan in info@gevelzorg.be (melding "aanvraag postcode 2000" en de bedankmail). Het GevelZorg-formulier werkt van begin tot eind. De 0 aanvragen uit Google Ads komen dus niet door een kapot formulier.
