# Voorbereiding bedrijfsapp

## Actuele overdracht

De productievoorbereiding gebruikt recordversie 2 met private foto’s en afzonderlijk te controleren PDF documenten. De geïsoleerde Blob functietest gebruikt versie 3 en is gemarkeerd met `test: true`. Testdossiers mogen niet als commerciële leads naar de bedrijfsapp of Google worden doorgestuurd.

Gebruik de stabiele aanvraagreferentie voor deduplicatie en koppeling aan het bestaande klantenbestand. Een later afzonderlijk statusrecord kan de stappen `received`, `qualified`, `quote_prepared`, `quote_sent`, `won` en `lost` met datum en bevoegde actor vastleggen. Het oorspronkelijke ontvangstbewijs blijft behouden. Kwalificatie en gewonnen opdracht zijn zakelijke beslissingen en worden niet uit klikken afgeleid.

Er is geen tweede CRM gebouwd. Het echte app endpoint, de eigenaarstoegang, authenticatie, veldmapping en bewaartermijn ontbreken nog. Er wordt geen tweede klantenbeheersysteem of onbekende webhook gebruikt. Namen, mailadressen, telefoonnummers en projecttekst horen uitsluitend in het bevoegde klantdossier, niet in Google Analytics. De eerdere architectuurtoelichting hieronder blijft de achtergrond; de genoemde oorspronkelijke recordversie 1 is historisch.

De website kan zelfstandig aanvragen ontvangen. Er is geen ChatGPT, Codex of betaalde AI dienst nodig tijdens het gebruik van de website.

Een duurzaam ontvangen aanvraag staat privé in `enquiries/<referentie>/aanvraag.json`. Dit record is het overdrachtspunt voor een toekomstige koppeling. Het bevat `schemaVersion: 1`, `eventType: enquiry.received`, `source: gevelzorg-website`, een stabiele `id`, `receivedAt`, gevalideerde `data`, private foto-objectnamen, `followup: pending` en `appSync: pending`. Er komen geen publieke fotolinks in dit bestand.

Een toekomstige adapter leest alleen bevestigde ontvangstrecords, dedupliceert op `id` en schrijft zijn eigen afzonderlijke synchronisatiestatus. Hij verandert het oorspronkelijke ontvangstbewijs niet. Bij een tijdelijke fout wordt dezelfde referentie opnieuw aangeboden. Foto’s worden alleen via een geautoriseerde serververbinding overgedragen. Toegang voor medewerkers en de app blijft gescheiden van publieke websiteroutes.

Nog vast te leggen: het echte app-endpoint, authenticatie, veldmapping, toestemmingen, bewaartermijn, verwerkingsovereenkomst waar nodig, retrybeleid en monitoring. Er is bewust geen onbekend webhookadres ingevuld of geactiveerd. Activeer de koppeling pas na een gecontroleerde proef met afgesproken testgegevens. De formulieren en mailstructuur staan beschreven in `FORMULIEREN.md`.
