# Bestaande eigenaarsaanmelding lokaal behouden

Op 23 november is na de geslaagde operationele import de oorspronkelijke eigenaar uit dezelfde gedateerde versleutelde back-up afzonderlijk in de lege lokale authenticatietabellen hersteld. De bestaande wachtwoordhash en PIN-hash zijn alleen naar de lokale database/serverconfiguratie overgenomen. De lokale eigenaar is dus al ingesteld; maak geen tweede eigenaar en reset de aanmelding niet.

Geen wachtwoorden, PIN-waarden, hashes of cookies staan in deze notitie of in de overdracht aan Claude. Geen aanmeldsessies, OAuth-tokens, productiedatabaseverbinding of API-sleutels zijn overgenomen. De lokale authenticatie gebruikt haar eigen nieuwe servergeheim. De bestaande pincode en de bestaande wachtwoordaanmelding kunnen door de eigenaar worden gebruikt op de lokale applicatie.

Doel: `.agency-data/claude-lokaal/postgres`. De herstelcontrole is beperkt tot één oorspronkelijke eigenaar en uitsluitend de credential-accountgegevens. Een bestaande lokale eigenaar zou de import blokkeren. De productiedatabase is niet benaderd of gewijzigd.

De daadwerkelijke aanmelding en de beschermde lokale pagina's moeten na het starten van de server nog gecontroleerd worden. Voer browserproeven met testaccounts in een aparte testdatabase uit. Lees of print geen .env-inhoud of authenticatiehashes om in te loggen. De eigenaar kan in de echte preview zijn bestaande pincode invoeren.
