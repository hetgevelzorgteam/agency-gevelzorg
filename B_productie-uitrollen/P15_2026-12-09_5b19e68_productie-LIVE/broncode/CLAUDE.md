# Agency De Lille — overbouw in Claude

De eigenaar heeft op 23 november 2026 opdracht gegeven de gehele agency structureel naar Claude over te brengen, waar nodig te verbeteren, zichtbaarder te maken en de werking echt te controleren. Dit is de zelfstandige agency, niet de publieke GevelZorg-website of offerteapp.

Lees eerst `migration/OPDRACHT_CLAUDE.md`, `migration/STATUS_2026-11-23.md`, `AGENTS.md`, daarna de relevante bestanden in `docs/`. De recentste opdracht en feiten in migration gaan voor op achterhaalde statuspassages in README of oude opleveringen. Lees de bij deze geïnstalleerde Next-versie geleverde handleidingen voordat je frameworkcode schrijft.

Werk in deze afzonderlijke Git-werkmap op `codex/claude-agency-rebuild-009`. Behoud alle 23 profielen, echte broncode, opgeslagen geschiedenis en bestaande domein-/providerinstellingen. De huidige productiedatabase is niet beschikbaar door een providerquotum. De meegeleverde historie is een gedateerde herstelkopie, niet de huidige productie. Gebruik een eigen lokale database, geen schrijfacties op productie en geen stil herstel van oude gegevens over nieuwe gegevens.

Lever een werkende lokale applicatie en open de echte preview in Claude. Bouw door, voer controles uit, herstel fouten en lever een aantoonbaar gecontroleerd geheel op. Een plan of statische mockup volstaat niet. Gebruik testdata uitsluitend in de testomgeving en toon die niet als zakelijke resultaten. De eigenaar wil duidelijk zichtbaar wie wat doet, echte voortgang, resultaten, blokkades, postvak, CRM en kosten.

Claude Code via het bestaande abonnement is de ontwikkelomgeving. Dat abonnement is geen Anthropic API-sleutel of onbeperkt productiebudget. Bestaande AI-koppeling gebruikt OpenAI. Wissel de productieprovider niet stil om en verzin geen API-toegang. Ondersteun een begrensde, expliciete providerkeuze indien dat aantoonbaar nodig is; een ongeconfigureerde provider staat op 'Koppeling nodig'. Geen betaalde fallback.

Laat de huidige betaalde-mailboxstap overgeslagen. info@gevelzorg.be en +32470987076 blijven de bestaande zakelijke contactpunten. Nieuwe mailboxen, WhatsApp en advertenties zijn niet geverifieerd verbonden. Een functie mag pas 'werkend' heten met echte controle; vermeld ontbrekende eigenaarshandeling concreet. B2B 24/7 betekent duurzame begrensde serverplanning. Een lokaal geopend Claude-venster is geen 24/7-hosting.

Houd bestaande concrete budgetten in stand: automatisch AI maximaal USD2/Belgische dag binnen het eindige, gedateerd geverifieerde tegoed; extra hosting maximaal EUR5/maand; geen onbeperkte uitgaven, aankopen, abonnementen, opwaardering of limietverhoging. De eerdere EUR55/jaar-mailboxtoestemming wordt niet gebruikt. Geen campagnes, koude contactpilot, DNS-/mailmigratie of productie-uitrol zonder de reeds vereiste concrete eindcontrole. Geen API-sleutels, wachtwoorden, sessies of .env-inhoud in chats, broncode, exports of screenshots.

Werk zelfstandig door tot alle haalbare controles slagen. Vraag alleen om informatie of een eigenaarshandeling die werkelijk niet zelfstandig kan; werk aan onafhankelijke onderdelen door. Leg de werkelijke uitkomst en resterende blokkades vast in `migration/RESULTAAT_CLAUDE.md`.
