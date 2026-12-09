// Postbibliotheek PunchSite voor Facebook (eigenaar 30 nov 2026: "2 per dag, elke dag een post online").
// Alleen beloften die op punchsite.be staan (nagekeken 30 nov): Basic €175, Professional €219, Ultra €299 excl. btw,
// 2 correctierondes, domeinnaam en inhoud blijven van de klant, AI met menselijke controle, bestellen en betalen
// online bij het bestellen. Geen telefoonnummer, geen adres, geen "Gevelzorg bv", geen streepjes als opsomming,
// geen klantverhalen of cijfers die niet bestaan. De video's staan in public/punchsite-media (gemaakt door punch-video).

/** hold: staat klaar maar gaat pas mee in de rij na een beslissing van de eigenaar. */
export type ContentItem = { key: string; media: string | null; text: string; link: string; hold?: boolean };
export type ContentKind = "video" | "foto" | "link";
export const kindOf = (item: ContentItem): ContentKind => !item.media ? "link" : /\.mp4$/i.test(item.media) ? "video" : "foto";

const B = "https://punchsite.be";
/** 134 posts (8 dec): 101 video's (reeks 4 vooraan, dan reeks 1, 2 en 3 van punch-video), 12 beelden en 21 linkberichten
 *  (punch-instagram). Bij 3 per dag: 2 video's en 1 beeld of link, dus ruim 44 dagen video's en 33 dagen beelden zonder
 *  herhaling. Merksites heten altijd "Voorbeeld: eigen merk". */
export const PUNCHSITE_POSTS: ContentItem[] = [
  // Reeks 4 van punch-video (8 dec, b01 tot b41, 9:16): de sterkste video's, vooraan in de videorij en afgewisseld over
  // sectoren, voor en na, pakketten en extra's, voordelen en prijs. Prijzen en termijnen staan op punchsite.be (nagekeken 8 dec).
  { key: "b01", media: "b01.mp4", link: `${B}/websites/bouw`, text: "Aannemer? Toon uw realisaties op een website die strak oogt, op laptop en op gsm. Websites vanaf €175 excl. btw. punchsite.be/websites/bouw" },
  { key: "b14", media: "b14.mp4", link: `${B}/bestellen`, text: "Ziet uw website er zo uit? Zo kan hij er vandaag uitzien. Vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "b20", media: "b20.mp4", link: `${B}/websites`, text: "Basic: 4 pagina's met teksten en een contactformulier, werkt op gsm. €175 excl. btw. punchsite.be/bestellen" },
  { key: "b27", media: "b27.mp4", link: `${B}/websites/prijs`, text: "Vaste prijs, vooraf gekend. U ziet alles bij het bestellen, zonder verrassingen. punchsite.be/websites/prijs" },
  { key: "b35", media: "b35.mp4", link: `${B}/bestellen`, text: "Nog geen website? Uw klanten zoeken u online. Zo kan uw website eruitzien, vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "b02", media: "b02.mp4", link: `${B}/websites/horeca`, text: "Restaurant of bistro? Laat online zien wat u serveert, met uw eigen foto's en uw kaart. Vanaf €175 excl. btw. punchsite.be/websites/horeca" },
  { key: "b28", media: "b28.mp4", link: `${B}/bestellen`, text: "Uw klanten kijken op hun gsm. Uw website ook? Elke PunchSite werkt vlot op gsm. Vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "b03", media: "b03.mp4", link: `${B}/websites/kappers`, text: "Kapsalon? Uw klanten kijken op hun gsm. Zo kan uw website eruitzien, in uw eigen stijl. Vanaf €175 excl. btw. punchsite.be/websites/kappers" },
  { key: "b21", media: "b21.mp4", link: `${B}/websites`, text: "Professional: 7 tot 12 pagina's met teksten, een basis voor vindbaarheid. €219 excl. btw, 3D kan voor €50 extra. punchsite.be/bestellen" },
  { key: "b15", media: "b15.mp4", link: `${B}/bestellen`, text: "Uw site is jaren oud? Dat ziet een klant meteen. Tijd voor een frisse website, vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "b36", media: "b36.mp4", link: `${B}/websites`, text: "Professioneel, zonder hoge prijs. Kijk zelf hoe uw site eruit kan zien. Vanaf €175 excl. btw. punchsite.be/websites" },
  { key: "b04", media: "b04.mp4", link: `${B}/websites/schoonheid`, text: "Nagelstudio? Laat uw werk stralen op een website die vlot werkt op elke gsm. Vanaf €175 excl. btw. punchsite.be/websites/schoonheid" },
  { key: "b29", media: "b29.mp4", link: `${B}/werkwijze`, text: "Niet naar uw zin? Twee correctierondes zijn inbegrepen, en pas na uw akkoord gaat uw website online. punchsite.be/werkwijze" },
  { key: "b05", media: "b05.mp4", link: `${B}/websites/zorg`, text: "Kinesist of praktijk? Een rustige, duidelijke website: wie u bent, wat u doet en hoe patiënten u bereiken. Vanaf €175 excl. btw. punchsite.be/websites/zorg" },
  { key: "b22", media: "b22.mp4", link: `${B}/websites`, text: "Ultra: tot 35 pagina's met teksten, 3D animatie inbegrepen. €299 excl. btw. punchsite.be/bestellen" },
  { key: "b16", media: "b16.mp4", link: `${B}/bestellen`, text: "Voor en na: van een verouderde site naar een website van vandaag. Vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "b37", media: "b37.mp4", link: `${B}/websites/prijs`, text: "Wat kost een website? Bij PunchSite weet u dat vooraf: Basic, Professional of Ultra, u kiest. Vanaf €175 excl. btw. punchsite.be/websites/prijs" },
  { key: "b06", media: "b06.mp4", link: `${B}/websites/vrije-beroepen`, text: "Zakelijke dienst? Een website die vertrouwen uitstraalt, strak op laptop en gsm. Vanaf €175 excl. btw. punchsite.be/websites/vrije-beroepen" },
  { key: "b30", media: "b30.mp4", link: `${B}/vragen`, text: "Uw domeinnaam en uw inhoud blijven van u. Zo hoort het. punchsite.be/vragen" },
  { key: "b07", media: "b07.mp4", link: `${B}/websites/winkels`, text: "Bakker of winkel? Toon uw assortiment en wanneer u open bent. Vanaf €175 excl. btw. punchsite.be/websites/winkels" },
  { key: "b23", media: "b23.mp4", link: `${B}/websites`, text: "Een bewegende film met uw naam, kleuren en foto's? €49 extra bij elk pakket, excl. btw. punchsite.be/bestellen" },
  { key: "b08", media: "b08.mp4", link: `${B}/websites`, text: "Hotel of B&B? Toon waar uw gasten slapen, met mooie beelden op elke gsm. Vanaf €175 excl. btw. punchsite.be/websites" },
  { key: "b17", media: "b17.mp4", link: `${B}/bestellen`, text: "Werkt uw site niet op de gsm? Elke PunchSite werkt vlot op elke gsm. Vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "b31", media: "b31.mp4", link: `${B}/vragen`, text: "Uw eerste voorbeeld krijgt u binnen 2 werkdagen na uw betaling en uw gegevens. U bekijkt alles rustig, op laptop en gsm. punchsite.be/bestellen" },
  { key: "b38", media: "b38.mp4", link: `${B}/bestellen`, text: "Een professionele website, voor minder dan u denkt: met teksten, een contactformulier en vlot op gsm. Vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "b09", media: "b09.mp4", link: `${B}/websites/bouw`, text: "Keukens of interieur? Mooie beelden verkopen. Zo kan uw website eruitzien. Vanaf €175 excl. btw. punchsite.be/websites/bouw" },
  { key: "b24", media: "b24.mp4", link: `${B}/websites`, text: "Klanten in een andere taal? Een extra taal kost €49 per taal, excl. btw. punchsite.be/bestellen" },
  { key: "b32", media: "b32.mp4", link: `${B}/teksten`, text: "Teksten schrijven? Hoeft niet, ze zitten in elk pakket. U vertelt kort wat u doet, wij schrijven. punchsite.be/bestellen" },
  { key: "b10", media: "b10.mp4", link: `${B}/websites/bouw`, text: "Badkamers of sanitair? Toon uw stijl en uw realisaties, strak op laptop en gsm. Vanaf €175 excl. btw. punchsite.be/websites/bouw" },
  { key: "b18", media: "b18.mp4", link: `${B}/bestellen`, text: "Tijd voor een nieuwe website? Kies uw pakket, beschrijf uw zaak en bestel online. Vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "b39", media: "b39.mp4", link: `${B}/websites/prijs`, text: "Duizenden euro voor een website? Hoeft niet. Kies een pakket met een vaste prijs, vanaf €175 excl. btw. punchsite.be/websites/prijs" },
  { key: "b11", media: "b11.mp4", link: `${B}/websites/bouw`, text: "Ramen en deuren? Een sterke website voor uw vak, met uw producten en uw werkgebied. Vanaf €175 excl. btw. punchsite.be/websites/bouw" },
  { key: "b25", media: "b25.mp4", link: `${B}/bestellen`, text: "Haast? Met spoed krijgt u uw eerste voorbeeld binnen 1 werkdag, voor €39 excl. btw. Gewoon aan te vinken bij het bestellen. punchsite.be/bestellen" },
  { key: "b33", media: "b33.mp4", link: `${B}/bestellen`, text: "Bestellen en betalen doet u gewoon online. Daarna krijgt u uw voorbeeld, met twee correctierondes. punchsite.be/bestellen" },
  { key: "b12", media: "b12.mp4", link: `${B}/websites/bouw`, text: "Gevel of schilderwerk? Laat uw werk spreken, met foto's van uw werven. Vanaf €175 excl. btw. punchsite.be/websites/bouw" },
  { key: "b19", media: "b19.mp4", link: `${B}/bestellen`, text: "Van dit naar een moderne site. U beschrijft uw zaak, wij bouwen. Vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "b40", media: "b40.mp4", link: `${B}/bestellen`, text: "Wat krijgt u voor €175? 4 pagina's met teksten, een contactformulier en een site die werkt op gsm. Alles excl. btw. punchsite.be/bestellen" },
  { key: "b13", media: "b13.mp4", link: `${B}/websites/bouw`, text: "Steigers of materiaal? Een duidelijke, zakelijke website met uw aanbod. Vanaf €175 excl. btw. punchsite.be/websites/bouw" },
  { key: "b26", media: "b26.mp4", link: `${B}/bestellen`, text: "Uw Google Bedrijfsprofiel laten instellen? Dat bestelt u gewoon mee, voor €39 excl. btw. punchsite.be/bestellen" },
  { key: "b34", media: "b34.mp4", link: `${B}/bestellen`, text: "Geen tijd voor een website? Wij maken hem voor u. U beschrijft uw zaak, wij bouwen. Vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "b41", media: "b41.mp4", link: `${B}/bestellen`, text: "Voorbeeld: eigen merk voor gevelwerken. Strak op de laptop, vlot op de gsm. Zo'n website ook voor uw zaak? Vanaf €175 excl. btw. punchsite.be/bestellen" },
  // 8 dec, later: b42 tot b51 (eigen merken en werkwijze), nagekeken op telefoonnummers. Merknaam niet in de tekst.
  { key: "b48", media: "b48.mp4", link: `${B}/bestellen`, text: "Zo gaat het: pakket kiezen, uw zaak beschrijven en betalen. Daarna uw voorbeeld, twee correctierondes en online. Vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "b42", media: "b42.mp4", link: `${B}/bestellen`, text: "Voorbeeld: eigen merk voor keukens. Zo'n website ook voor uw zaak? Vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "b49", media: "b49.mp4", link: `${B}/bestellen`, text: "U bestelt online en betaalt veilig. Daarna krijgt u een bevestiging per mail. Vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "b43", media: "b43.mp4", link: `${B}/bestellen`, text: "Voorbeeld: eigen merk voor badkamers. Zo'n website ook voor uw zaak? Vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "b50", media: "b50.mp4", link: `${B}/werkwijze`, text: "Wat beter kan, passen we aan. Pas na uw akkoord gaat uw website online. Vanaf €175 excl. btw. punchsite.be/werkwijze" },
  { key: "b44", media: "b44.mp4", link: `${B}/bestellen`, text: "Voorbeeld: eigen merk voor ramen en deuren. Zo'n website ook voor uw zaak? Vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "b51", media: "b51.mp4", link: `${B}/bestellen`, text: "Van een paar regels tekst naar een volledige website. Wij bouwen, u keurt goed. Vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "b45", media: "b45.mp4", link: `${B}/bestellen`, text: "Voorbeeld: eigen merk voor steigers. Zo'n website ook voor uw zaak? Vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "b46", media: "b46.mp4", link: `${B}/bestellen`, text: "Voorbeeld: eigen merk voor handel in machines en materiaal, in het Engels. Zo'n website ook voor uw zaak? Vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "b47", media: "b47.mp4", link: `${B}/bestellen`, text: "Voorbeeld: eigen merk voor binnendeuren. Zo'n website ook voor uw zaak? Vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "b58", media: "b58.mp4", link: `${B}/bestellen`, text: "Offerteaanvragen via uw website? Het contactformulier zit erin, zo komen aanvragen gewoon binnen. Vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "b52", media: "b52.mp4", link: `${B}/werkwijze`, text: "Eerst ziet u uw voorbeeld, op laptop en gsm. Pas na uw akkoord gaat uw website online. Vanaf €175 excl. btw. punchsite.be/werkwijze" },
  { key: "b59", media: "b59.mp4", link: `${B}/bestellen`, text: "Geen website van een groot bureau, wel een PunchSite met een vaste prijs. Voorbeeld: eigen merk voor keukens. Vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "b60", media: "b60.mp4", link: `${B}/bestellen`, text: "Kijk eens hoe strak dit eruitziet. Zo kan uw website er ook uitzien. Vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "b61", media: "b61.mp4", link: `${B}/bestellen`, text: "Kwaliteit hoeft niet duur te zijn: een vaste prijs, twee correctierondes en een website die werkt op gsm. Vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "b62", media: "b62.mp4", link: `${B}/bestellen`, text: "Uw concurrent heeft een mooie website. U ook? Zo kan uw website eruitzien. Vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "b63", media: "b63.mp4", link: `${B}/bestellen`, text: "Net gestart als zelfstandige? Begin met een sterke website. Basic: 4 pagina's, €175 excl. btw. punchsite.be/bestellen" },
  // b53 tot b57 (maatwerk: boeken, afspraken, reserveren, webwinkel): opnieuw gemaakt op 8 dec zonder prijs in beeld,
  // slotzin "Vraag uw voorstel op punchsite.be". Bijschriften zonder prijs en zonder belofte van een vaste functie.
  { key: "b53", media: "b53.mp4", link: `${B}/aanvraag`, text: "Online boeken op uw hotelsite? Dat zit niet in de pakketten, maar we bekijken het graag op maat. Vraag een voorstel op punchsite.be/aanvraag" },
  { key: "b54", media: "b54.mp4", link: `${B}/aanvraag`, text: "Online afspraken voor uw kapsalon? Dat zit niet in de pakketten, maar we bekijken het graag op maat. Vraag een voorstel op punchsite.be/aanvraag" },
  { key: "b55", media: "b55.mp4", link: `${B}/aanvraag`, text: "Online boeken voor uw nagelstudio? Dat zit niet in de pakketten, maar we bekijken het graag op maat. Vraag een voorstel op punchsite.be/aanvraag" },
  { key: "b56", media: "b56.mp4", link: `${B}/aanvraag`, text: "Online reserveren voor uw restaurant? Dat zit niet in de pakketten, maar we bekijken het graag op maat. Vraag een voorstel op punchsite.be/aanvraag" },
  { key: "b57", media: "b57.mp4", link: `${B}/aanvraag`, text: "Een webwinkel? Die zit niet in de pakketten, maar we bekijken het graag op maat. Vraag een voorstel op punchsite.be/aanvraag" },
  { key: "fb01", media: "fb01.mp4", link: `${B}/bestellen`, text: "Geen tijd om zelf een website te maken? Kies een pakket, beschrijf uw zaak en stuur uw foto's en logo door. U bestelt en betaalt online, wij bouwen en u keurt goed." },
  { key: "fb02", media: "fb02.mp4", link: `${B}/websites`, text: "Een website met een vaste prijs die u vooraf kent. Basic €175, Professional €219, Ultra €299, telkens excl. btw. Twee correctierondes zijn inbegrepen." },
  { key: "fb03", media: "fb03.mp4", link: `${B}/websites/bouw`, text: "Dakwerker, schilder of aannemer? Vertel in een paar regels wat u doet en stuur foto's van uw werken. Wij bouwen uw website. Uw domeinnaam en inhoud blijven van u." },
  { key: "fb04", media: "fb04.mp4", link: `${B}/websites/horeca`, text: "Een restaurant, café of frituur? Met een eigen website ziet iedereen wie u bent en wat u serveert. Vanaf €175 excl. btw." },
  { key: "fb05", media: "fb05.mp4", link: `${B}/bestellen`, text: "Zo bestelt u uw website in drie stappen. Kies Basic, Professional of Ultra. Beschrijf uw zaak en stuur uw foto's en logo door. Bestel en betaal online." },
  { key: "ig01", media: "ig01.mp4", link: `${B}/websites`, text: "Een website die beweegt. Bij Ultra zit 3D animatie inbegrepen, voor €299 excl. btw." },
  // ig02.mp4 vernieuwd door punch-video op 30 nov (film €49 bij elk pakket); nagekeken in ig02.txt.
  { key: "ig02", media: "ig02.mp4", link: `${B}/websites`, text: "Zo'n bewegende film op uw eigen website? Extra voor €49 bij elk pakket, excl. btw." },
  { key: "ig03", media: "ig03.mp4", link: `${B}/bestellen`, text: "Zo bestelt u uw website: pakket kiezen, uw zaak beschrijven, online bestellen en betalen. Daarna gaan wij aan de slag." },
  { key: "ig04", media: "ig04.mp4", link: `${B}/websites/kappers`, text: "Uw salon online, in uw eigen stijl. Klanten zien meteen wie u bent en wat u doet." },
  { key: "ig05", media: "ig05.mp4", link: `${B}/websites`, text: "Net gestart als zelfstandige? Met Basic hebt u een nette website met 4 pagina's en teksten, voor €175 excl. btw." },
  { key: "tt01", media: "tt01.mp4", link: `${B}/bestellen`, text: "Geen tijd voor een website? Laat het ons doen. U levert de info, wij bouwen." },
  { key: "tt02", media: "tt02.mp4", link: `${B}/bestellen`, text: "Een website in drie stappen. Kiezen, beschrijven, bestellen. Wij doen de rest." },
  { key: "tt03", media: "tt03.mp4", link: `${B}/websites`, text: "Wat kost een website? Bij PunchSite weet u dat vooraf: Basic €175, Professional €219, Ultra €299, excl. btw." },
  { key: "tt04", media: "tt04.mp4", link: `${B}/websites/bouw`, text: "Aannemer? Liever op de werf dan achter de computer. Wij maken uw website, u blijft aan het werk." },
  { key: "tt05", media: "tt05.mp4", link: `${B}/websites/horeca`, text: "Restaurant of café zonder website? Laat online zien wat u serveert, vanaf €175 excl. btw." },
  { key: "tt06", media: "tt06.mp4", link: `${B}/websites/kappers`, text: "Kapsalon of schoonheidssalon? Uw klanten kijken op hun gsm. Zorg dat ze u daar vinden." },
  { key: "tt07", media: "tt07.mp4", link: `${B}/websites`, text: "Praktijk, kinesist of thuisverpleging? Een duidelijke website met wat u doet en hoe men u bereikt." },
  { key: "tt08", media: "tt08.mp4", link: `${B}/bestellen`, text: "Van een paar regels tekst naar een volledige website. U vertelt wat u doet, wij schrijven en bouwen." },
  { key: "tt09", media: "tt09.mp4", link: `${B}/werkwijze`, text: "Eerste versie niet helemaal naar uw zin? Zeg het gewoon. Twee correctierondes zijn altijd inbegrepen." },
  { key: "tt10", media: "tt10.mp4", link: `${B}/vragen`, text: "Van wie is uw website eigenlijk? Bij PunchSite blijven uw domeinnaam en uw inhoud van u." },
  // Reeks 2 van punch-video (echte beelden van de eigen sites), teksten nagekeken in reeks2/*/w*.txt.
  // 8 dec: opnieuw gemaakt door punch-video zonder telefoonnummer in beeld (SteigerDirect-balk nagekeken in w03 en w09).
  { key: "w01", media: "w01.mp4", link: `${B}/bestellen`, text: "Zo krijgt u uw website bij PunchSite. U kiest uw pakket en beschrijft uw zaak, u betaalt veilig online en krijgt daarna een voorbeeld. Twee correctierondes zijn inbegrepen, en na uw akkoord gaat uw website online." },
  { key: "w02", media: "w02.mp4", link: `${B}/websites`, text: "Zo ziet een professionele website eruit: strak op de laptop en vlot op elke gsm. Bij Ultra tot 35 pagina's met 3D animatie inbegrepen. Een bewegende film zoals deze kan voor €49 extra, bij elk pakket, excl. btw." },
  { key: "w03", media: "w03.mp4", link: `${B}/websites/bouw`, text: "Aannemer of vakman? Zo kan uw website eruitzien. U beschrijft uw zaak en stuurt foto's van uw werken. U betaalt online en krijgt daarna een voorbeeld, met twee correctierondes." },
  { key: "w04", media: "w04.mp4", link: `${B}/websites`, text: "Ook voor grotere zaken: een website die er zakelijk en sterk uitziet. Ultra geeft u tot 35 pagina's met 3D animatie inbegrepen, voor €299 excl. btw." },
  { key: "w05", media: "w05.mp4", link: `${B}/websites/kappers`, text: "Kapsalon of schoonheidssalon? Uw klanten kijken op hun gsm. U kiest uw stijl en stuurt uw foto's door, wij bouwen. Wat beter kan, passen we aan." },
  { key: "w06", media: "w06.mp4", link: `${B}/websites/horeca`, text: "Restaurant, café of frituur? Zo professioneel kan uw website eruitzien, ook op elke gsm. Vanaf €175 excl. btw, u betaalt bij het bestellen." },
  { key: "w07", media: "w07.mp4", link: `${B}/websites/zorg`, text: "Praktijk, kinesist of thuisverpleging? Een rustige, duidelijke website op laptop en gsm. U vertelt in een paar regels wat u doet, wij bouwen." },
  { key: "w08", media: "w08.mp4", link: `${B}/websites`, text: "Wilt u opvallen? Een bewegende film met uw naam, kleuren en foto's, €49 extra bij elk pakket, excl. btw. Bij Ultra zit 3D animatie inbegrepen." },
  { key: "w09", media: "w09.mp4", link: `${B}/vragen`, text: "Uw domeinnaam en uw inhoud blijven van u. U bestelt en betaalt online, en twee correctierondes zijn inbegrepen." },
  { key: "w10", media: "w10.mp4", link: `${B}/websites`, text: "Drie pakketten, een vaste prijs. Basic: 4 pagina's voor €175. Professional: 7 tot 12 pagina's voor €219. Ultra: tot 35 pagina's voor €299. Alles excl. btw." },
  // Reeks 3 van punch-video (voorbeeldsites, 9:16), bijschriften van punch-instagram (social/reeks3-bijschriften.json).
  // Demozaken zijn verzonnen voorbeelden, nooit klanten. Boeken en afspraken: geen nieuwe belofte, alleen "vraag een voorstel"
  // (staat op punchsite.be/aanvraag). Eigen merken (s05 tot s07) lopen mee: de eigenaar
  // vroeg zelf om voorbeelden van zijn merksites (8 dec, via coördinatie); s05 tot s08 opnieuw gemaakt zonder nummer.
  { key: "r3-hotel", media: "s01v.mp4", link: `${B}/aanvraag`, text: "Een hotel met online boeken? Zo kan uw website eruitzien: gasten kiezen kamer en data, gewoon op de gsm. Dit is een voorbeeld, geen echte zaak. Wilt u online boeken op uw site? Vraag een voorstel op punchsite.be/aanvraag" },
  { key: "r3-kapsalon", media: "s02v.mp4", link: `${B}/aanvraag`, text: "Kapsalon? Laat klanten zelf een afspraak maken: behandeling kiezen, een vrij moment, klaar. Dit is een voorbeeld. Wilt u online afspraken op uw site? Vraag een voorstel op punchsite.be/aanvraag" },
  { key: "r3-nagels", media: "s03v.mp4", link: `${B}/aanvraag`, text: "Nagelstudio? Uw klanten boeken hun behandeling online: behandeling, dag en tijdslot. Dit is een voorbeeld. Wilt u dat ook? Vraag een voorstel op punchsite.be/aanvraag" },
  { key: "r3-aannemer", media: "s04v.mp4", link: `${B}/websites/bouw`, text: "Aannemer? Toon uw realisaties, met uw werkgebied en een formulier voor een offertevraag, strak op elke gsm. Dit is een voorbeeld. Websites vanaf €175 excl. btw. punchsite.be/websites/bouw" },
  { key: "r3-eigen-gevel", media: "s05v.mp4", link: `${B}/websites/bouw`, text: "Voorbeeld: eigen merk voor gevelwerken. Strak op de laptop, vlot op de gsm. Zo'n website ook voor u? Vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "r3-eigen-keukens", media: "s06v.mp4", link: `${B}/websites`, text: "Voorbeeld: eigen merk voor keukens. Mooie beelden, duidelijke tekst, vlot op de gsm. Met Ultra krijgt u tot 35 pagina's, 3D animatie inbegrepen, voor €299 excl. btw. punchsite.be/bestellen" },
  { key: "r3-eigen-bad-ramen", media: "s07v.mp4", link: `${B}/bestellen`, text: "Voorbeeld: twee eigen merken, voor badkamers en voor ramen en deuren. Strak op elke gsm. Zo'n website ook voor uw zaak? punchsite.be/bestellen" },
  { key: "r3-punchsite", media: "s08v.mp4", link: `${B}/bestellen`, text: "Onze eigen site, punchsite.be, met een bewegende film. Zo'n film kan bij elk pakket, voor €49 extra excl. btw. Bestellen en betalen doet u meteen online. punchsite.be/bestellen" },
  // Aanvulling punch-instagram (8 dec): beelden 1080x1350 als JPG (Instagram neemt geen PNG) en linkberichten.
  // De berichten over GevelZorg, KeukensVoordeel, BadkamerVoordeel en Ramen en Deuren Voordeel leggen het verband
  // met de eigen merken; de eigenaar vroeg daar op 8 dec zelf om (via coördinatie), dus ze lopen mee.
  { key: "f-bouw-1", media: "sector-bouw-1.jpg", link: `${B}/websites/bouw`, text: "Opdrachtgevers willen zien wat u kan. Uw eigen foto's van realisaties, per dienst geordend, op een site die werkt op gsm. Vanaf €175 excl. btw. punchsite.be/websites/bouw" },
  { key: "l-zorg", media: null, link: `${B}/websites/zorg`, text: "Dokter, kinesist of praktijk? Een rustige, duidelijke website: wie u bent, wat u doet en hoe patiënten u bereiken. Vaste prijs, bestel online." },
  { key: "v-eigen-gevel", media: null, link: "https://www.gevelzorg.be", text: "Voorbeeld: eigen merk voor gevelwerken. Wat de site goed doet: snel, mooi op de gsm en een duidelijk aanbod van reinigen tot hervoegen. Zo'n site voor uw zaak? punchsite.be/websites/bouw" },
  { key: "f-horeca-1", media: "sector-horeca-1.jpg", link: `${B}/websites/horeca`, text: "Wat staat er op de kaart en wanneer bent u open? Gasten zoeken het op hun gsm. Kaart en openingsuren op één plek, vanaf €175 excl. btw. punchsite.be/websites/horeca" },
  { key: "l-winkels", media: null, link: `${B}/websites/winkels`, text: "Winkel of boetiek? Laat online zien wat u verkoopt, wanneer u open bent en waarom klanten bij u binnenstappen. Vaste prijs, bestel online." },
  { key: "v-eigen-keukens", media: null, link: "https://keukensvoordeel.be", text: "Voorbeeld: eigen merk voor keukens. Wat de site goed doet: snel, mooi op de gsm en meteen duidelijk wat u krijgt en waar men werkt. Zo'n site voor uw zaak? punchsite.be/bestellen" },
  { key: "f-kappers-1", media: "sector-kappers-1.jpg", link: `${B}/websites/kappers`, text: "Uw salon online, in uw eigen stijl: uw kleuren, uw foto's, uw behandelingen. Vanaf €175 excl. btw. punchsite.be/websites/kappers" },
  { key: "l-vrije-beroepen", media: null, link: `${B}/websites/vrije-beroepen`, text: "Boekhouder, advocaat of architect? Een professionele website met uw diensten, uw werkwijze en hoe een klant u contacteert. Vaste prijs, bestel online." },
  { key: "v-eigen-badkamers", media: null, link: "https://badkamervoordeel.be", text: "Voorbeeld: eigen merk voor badkamers. Wat de site goed doet: snel, mooi op de gsm en één duidelijk aanbod van afbraak tot oplevering. Zo'n site voor uw zaak? punchsite.be/bestellen" },
  { key: "f-correcties", media: "sector-correcties.jpg", link: `${B}/werkwijze`, text: "Iets niet naar uw zin? Twee correctierondes zitten in de prijs. U bekijkt de testversie op gsm en computer, en uw site gaat pas online na uw akkoord. punchsite.be/bestellen" },
  { key: "l-auto", media: null, link: `${B}/websites/auto-transport`, text: "Garage, taxi of transportbedrijf? Uw diensten, uw werkgebied en een contactformulier voor een prijsvraag, duidelijk online. Vaste prijs, bestel online." },
  { key: "v-eigen-ramen", media: null, link: "https://ramen-en-deurenvoordeel.be", text: "Voorbeeld: eigen merk voor ramen en deuren. Wat de site goed doet: snel, mooi op de gsm en een overzichtelijk aanbod voor aannemers en particulieren. Zo'n site voor uw zaak? punchsite.be/websites/bouw" },
  { key: "f-nieuwjaar-1", media: "sector-nieuwjaar-1.jpg", link: `${B}/bestellen`, text: "Tussen de feestdagen even tijd om vooruit te kijken? Start het nieuwe jaar met een nieuwe website. Vaste prijs vooraf, vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "l-schoonheid", media: null, link: `${B}/websites/schoonheid`, text: "Schoonheidssalon, nagelstudio of massage? Uw behandelingen, prijzen en sfeer online in uw eigen stijl. Vaste prijs, bestel online." },
  { key: "v-eigen-punchsite", media: null, link: `${B}`, text: "Voorbeeld: eigen merk, onze eigen site. Wat de site goed doet: snel, mooi op de gsm en de prijzen staan er gewoon op. Zo'n site voor uw zaak? punchsite.be/bestellen" },
  { key: "f-bouw-2", media: "sector-bouw-2.jpg", link: `${B}/websites/bouw`, text: "Op de werf? Uw site werkt op gsm, zodat een klant meteen ziet hoe hij u bereikt. Vaste prijs vooraf. punchsite.be/websites/bouw" },
  { key: "l-ambacht", media: null, link: `${B}/websites/ambacht`, text: "Schrijnwerker, loodgieter of elektricien? Uw vakmanschap online: uw werk, uw werkgebied en een formulier voor een offertevraag. Vaste prijs, bestel online." },
  { key: "l-prijs", media: null, link: `${B}/websites/prijs`, text: "Wat kost een website laten maken? Bij PunchSite vanaf €175 excl. btw, met vaste prijs vooraf. Eerlijke uitleg over wat erin zit en wat niet." },
  { key: "f-horeca-2", media: "sector-horeca-2.jpg", link: `${B}/websites/horeca`, text: "Uw sfeer in beeld, met uw eigen foto's van zaak en gerechten. Gasten zien meteen wat hen te wachten staat. punchsite.be/websites/horeca" },
  { key: "f-nieuwjaar-2", media: "sector-nieuwjaar-2.jpg", link: `${B}/bestellen`, text: "Nieuw jaar, nieuwe website. Kies uw pakket: Basic €175, Professional €219 of Ultra €299, alles excl. btw. Wij bouwen. punchsite.be/bestellen" },
  { key: "f-kappers-2", media: "sector-kappers-2.jpg", link: `${B}/websites/kappers`, text: "Behandelingen en prijzen duidelijk op een rij, zodat klanten alles in één oogopslag vinden. Werkt op elke gsm. punchsite.be/websites/kappers" },
  { key: "f-nieuwjaar-3", media: "sector-nieuwjaar-3.jpg", link: `${B}/bestellen`, text: "Eerste plan van het jaar: uw website. U beschrijft uw zaak, wij bouwen, en u hebt twee correctierondes. punchsite.be/bestellen" },
  { key: "f-van-u", media: "sector-van-u.jpg", link: `${B}/vragen`, text: "Goed om te weten: uw domeinnaam en uw inhoud blijven van u, ook als u later iets anders wilt. Vanaf €175 excl. btw. punchsite.be/bestellen" },
  { key: "f-oproep", media: "instagram-post-9.jpg", link: `${B}/bestellen`, text: "Basic €175, Professional €219, Ultra €299, alles excl. btw. Vaste prijs vooraf, geen verrassingen. Kies uw pakket en bestel online. punchsite.be/bestellen" },
  // Oudere linkberichten (30 nov), na de afwisselende reeks van punch-instagram.
  { key: "l-film", media: null, link: `${B}/websites`, text: "Een bewegende film zoals de onze, met uw naam, kleuren en foto's? Extra voor €49 bij elk pakket, excl. btw." },
  { key: "l-ai", media: null, link: `${B}/vragen`, text: "Gebruiken jullie AI? Ja. Een mens controleert alles voor u het krijgt." },
  { key: "l-pro", media: null, link: `${B}/websites`, text: "Meer te vertellen? Professional geeft u 7 tot 12 pagina's met teksten, voor €219 excl. btw." },
  { key: "l-ultra", media: null, link: `${B}/websites`, text: "Ultra: tot 35 pagina's, met 3D animatie inbegrepen. €299 excl. btw." },
  { key: "l-teksten", media: null, link: `${B}/teksten`, text: "Teksten nodig voor uw website of advertenties? In gewone taal, met alleen feiten die kloppen." },
  { key: "l-bouw", media: null, link: `${B}/websites/bouw`, text: "Voor aannemers en vakmensen: toon uw werken online met foto's en een duidelijke uitleg van wat u doet." },
  { key: "l-horeca", media: null, link: `${B}/websites/horeca`, text: "Voor horeca: uw kaart, uw sfeer en hoe men u bereikt, op één duidelijke website." },
  { key: "l-kappers", media: null, link: `${B}/websites/kappers`, text: "Voor kappers en schoonheidssalons: uw behandelingen en uw stijl, mooi op de gsm van uw klant." },
  { key: "l-eigendom", media: null, link: `${B}/werkwijze`, text: "Wijzigingen buiten het voorstel spreken we eerst af. Uw domeinnaam en uw inhoud blijven van u." },
];

/** Inhoudscontrole voor elk automatisch bericht. Geeft de problemen terug; leeg betekent in orde. */
export function contentProblems(text: string): string[] {
  const p: string[] = [];
  if (/(^|\n)\s*[-–—•]\s/.test(text) || /\s[–—]\s/.test(text)) p.push("streepje als opsomming of scheiding");
  if (/(\+32|\b0)\s?4\d{2}[\s./]?\d{2}[\s./]?\d{2}[\s./]?\d{2}|\btel(efoon)?\b|\bbel ons\b/i.test(text)) p.push("telefoonnummer of oproep om te bellen");
  if (/factuur/i.test(text)) p.push("factuur (betalen gebeurt bij het bestellen)");
  if (/gevelzorg|\bbv\b/i.test(text)) p.push("ondernemingsnaam (alleen PunchSite)");
  if (/\b\d{4}\s+[A-Z][a-z]+|straat\s+\d|laan\s+\d/.test(text)) p.push("adres");
  if (/korting|gratis website|review/i.test(text)) p.push("korting, gratis of review (niet toegestaan)");
  // Prijzen nagekeken op punchsite.be/websites (30 nov): pakketten 175, 219, 299; 3D +50 (gratis bij Ultra); film +49.
  // 8 dec: +39 voor spoed en Google Bedrijfsprofiel, extra taal 49 (nagekeken op punchsite.be en /bestellen).
  for (const m of text.matchAll(/€\s?(\d+)/g)) if (![175, 219, 299, 49, 50, 39].includes(Number(m[1]))) p.push("prijs €" + m[1] + " staat niet op punchsite.be");
  return p;
}
