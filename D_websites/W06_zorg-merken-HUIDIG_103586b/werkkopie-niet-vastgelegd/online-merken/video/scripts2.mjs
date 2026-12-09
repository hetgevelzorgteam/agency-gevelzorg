// Reeks 2: voorbeeld en werkwijze. Echte beelden van de eigen sites (materiaal/), het klanttraject en nagebouwde mails met "Voorbeeld".
// [gesproken tekst, ondertitel, beeld]. Beelden: laptop:<materiaal>, gsm:<materiaal>, film:<reeks> (in laptop), formulier:<reeks>,
// betalen, mail:bevestiging, mail:voorbeeld, correctie, live:<materiaal>, eind. Zelfde regels als reeks 1: geen streepjes, geen adressen,
// geen termijnen, geen klanten of cijfers; betalen gebeurt bij het bestellen. Getoonde merksites zijn eigen merken, geen klantenprojecten.

const EIND = ["Kijk op punchsite punt be.", "punchsite.be", "eind"];
const EIND_TT = ["Bestel op punchsite punt be, slash bestellen.", "Bestel op punchsite.be/bestellen", "eind"];

export const VIDEOS2 = [
  // proef 9:16 (TikTok en Reels)
  { id: "w01", platform: "TikTok", formaat: "9:16", haak: "Zo krijgt u uw website", regels: [
    ["Zo krijgt u uw website bij PunchSite.", "Zo krijgt u uw website\nbij PunchSite.", "gsm:punchsite-gsm"],
    ["U kiest uw pakket en beschrijft uw zaak.", "U kiest uw pakket\nen beschrijft uw zaak.", "formulier:bestelformulier-gsm"],
    ["U betaalt veilig online.", "U betaalt veilig online.", "betalen"],
    ["U krijgt een bevestiging per mail.", "U krijgt een bevestiging per mail.", "mail:bevestiging"],
    ["Daarna krijgt u een voorbeeld van uw website.", "Daarna krijgt u\neen voorbeeld van uw website.", "mail:voorbeeld"],
    ["Wat beter kan, passen we aan. Twee correctierondes zijn inbegrepen.", "Wat beter kan, passen we aan.\nTwee correctierondes inbegrepen.", "correctie"],
    ["Na uw akkoord gaat uw website online.", "Na uw akkoord\ngaat uw website online.", "live:keukensvoordeel-laptop"],
    EIND_TT] },
  // proef 1:1 (Facebook)
  { id: "w02", platform: "Facebook", formaat: "1:1", haak: "Zo ziet een professionele website eruit", regels: [
    ["Zo ziet een professionele website eruit.", "Zo ziet een professionele\nwebsite eruit.", "laptop:keukensvoordeel-laptop"],
    ["Strak op de laptop, en vlot op elke gsm.", "Strak op de laptop,\nvlot op elke gsm.", "gsm:badkamervoordeel-gsm"],
    ["Bij Ultra krijgt u tot vijfendertig pagina's, met 3D animatie inbegrepen.", "Ultra: tot 35 pagina's,\n3D animatie inbegrepen.", "laptop:punchsite-websites-laptop"],
    ["En een bewegende film zoals deze? Dat kan voor negenenveertig euro extra, bij elk pakket.", "Een bewegende film zoals deze?\n€49 extra, bij elk pakket.", "film:punchsite-filmdemo"],
    ["U bestelt en betaalt online op punchsite punt be.", "Bestellen en betalen\nonline op punchsite.be.", "formulier:bestelformulier-laptop"],
    ["Daarna krijgt u een voorbeeld, met twee correctierondes.", "Daarna uw voorbeeld,\nmet twee correctierondes.", "mail:voorbeeld"],
    EIND] },

  // reeks 2, vervolg (goedgekeurd door coördinator 29 nov): sectoren en veel echte sites in beweging
  { id: "w03", platform: "TikTok", formaat: "9:16", haak: "Aannemer of vakman?", regels: [
    ["Aannemer of vakman? Zo kan uw website eruitzien.", "Aannemer of vakman?\nZo kan uw website eruitzien.", "laptop:steigerdirect-laptop"],
    ["Strak, en vlot op elke gsm.", "Strak, en vlot op elke gsm.", "gsm:ramen-en-deurenvoordeel-gsm"],
    ["U beschrijft uw zaak en stuurt foto's van uw werken.", "U beschrijft uw zaak\nen stuurt foto's van uw werken.", "formulier:bestelformulier-gsm"],
    ["U betaalt online, en krijgt daarna een voorbeeld.", "U betaalt online\nen krijgt daarna een voorbeeld.", "mail:voorbeeld"],
    ["Twee correctierondes zijn inbegrepen.", "Twee correctierondes inbegrepen.", "correctie"],
    EIND_TT] },
  { id: "w04", platform: "Facebook", formaat: "1:1", haak: "Ook voor grotere zaken", regels: [
    ["Ook voor grotere zaken: een website die er zakelijk en sterk uitziet.", "Ook voor grotere zaken:\nzakelijk en sterk.", "laptop:irondeal-laptop"],
    ["Bij Ultra krijgt u tot vijfendertig pagina's, voor tweehonderd negenennegentig euro exclusief btw.", "Ultra: tot 35 pagina's,\n€299 excl. btw.", "laptop:binnendeurenvoordeel-laptop"],
    ["Met 3D animatie inbegrepen, en als extra een bewegende film.", "3D animatie inbegrepen,\nbewegende film als extra.", "film:punchsite-film"],
    ["U bestelt en betaalt online.", "U bestelt en betaalt online.", "formulier:bestelformulier-laptop"],
    ["Daarna krijgt u een voorbeeld, met twee correctierondes.", "Daarna uw voorbeeld,\nmet twee correctierondes.", "mail:voorbeeld"],
    EIND] },
  { id: "w05", platform: "TikTok", formaat: "9:16", haak: "Kapsalon of schoonheidssalon?", regels: [
    ["Kapsalon of schoonheidssalon? Uw klanten kijken op hun gsm.", "Kapsalon of schoonheidssalon?\nUw klanten kijken op hun gsm.", "sector:kapper"],
    ["Elke PunchSite werkt mooi op gsm.", "Elke PunchSite werkt mooi op gsm.", "gsm:badkamervoordeel-gsm"],
    ["U kiest uw stijl en stuurt uw foto's door.", "U kiest uw stijl\nen stuurt uw foto's door.", "formulier:bestelformulier-gsm"],
    ["U betaalt veilig online.", "U betaalt veilig online.", "betalen"],
    ["U krijgt een voorbeeld. Wat beter kan, passen we aan.", "U krijgt een voorbeeld.\nWat beter kan, passen we aan.", "mail:voorbeeld"],
    ["Na uw akkoord gaat hij online.", "Na uw akkoord gaat hij online.", "live:ramen-en-deurenvoordeel-laptop"],
    EIND_TT] },
  { id: "w06", platform: "Facebook", formaat: "1:1", haak: "Restaurant, café of frituur?", regels: [
    ["Restaurant, café of frituur?", "Restaurant, café of frituur?", "sector:horeca"],
    ["Zo professioneel kan uw website eruitzien.", "Zo professioneel kan\nuw website eruitzien.", "laptop:keukensvoordeel-laptop"],
    ["En vlot op elke gsm.", "En vlot op elke gsm.", "gsm:keukensvoordeel-gsm"],
    ["U bestelt online, vanaf honderd vijfenzeventig euro exclusief btw.", "Online bestellen,\nvanaf €175 excl. btw.", "formulier:bestelformulier-laptop"],
    ["U betaalt bij het bestellen. Daarna krijgt u een voorbeeld.", "Betalen bij het bestellen.\nDaarna uw voorbeeld.", "betalen"],
    ["Twee correctierondes zijn inbegrepen.", "Twee correctierondes inbegrepen.", "correctie"],
    EIND] },
  { id: "w07", platform: "TikTok", formaat: "9:16", haak: "Praktijk, kinesist of thuisverpleging?", regels: [
    ["Praktijk, kinesist of thuisverpleging?", "Praktijk, kinesist\nof thuisverpleging?", "sector:zorg"],
    ["Een rustige, duidelijke website, op laptop en gsm.", "Rustig en duidelijk,\nop laptop en gsm.", "laptop:badkamervoordeel-laptop"],
    ["U vertelt in een paar regels wat u doet.", "U vertelt in een paar regels\nwat u doet.", "formulier:bestelformulier-gsm"],
    ["U krijgt een bevestiging, en daarna een voorbeeld.", "U krijgt een bevestiging\nen daarna een voorbeeld.", "mail:bevestiging"],
    ["Na uw akkoord gaat uw website online.", "Na uw akkoord\ngaat uw website online.", "live:binnendeurenvoordeel-laptop"],
    EIND_TT] },
  { id: "w08", platform: "Facebook", formaat: "1:1", haak: "Wilt u opvallen?", regels: [
    ["Wilt u opvallen?", "Wilt u opvallen?", "film:punchsite-film"],
    ["Een bewegende film zoals deze, met uw naam, kleuren en foto's.", "Een bewegende film zoals deze,\nmet uw naam, kleuren en foto's.", "film:punchsite-filmdemo"],
    ["Negenenveertig euro extra, bij elk pakket, exclusief btw.", "€49 extra bij elk pakket,\nexcl. btw.", "prijzen"],
    ["En bij Ultra zit 3D animatie gratis inbegrepen.", "Bij Ultra zit 3D animatie\ngratis inbegrepen.", "laptop:punchsite-websites-laptop"],
    ["U bestelt en betaalt online.", "U bestelt en betaalt online.", "formulier:bestelformulier-laptop"],
    EIND] },
  { id: "w09", platform: "TikTok", formaat: "9:16", haak: "Uw domein en inhoud blijven van u", regels: [
    ["Uw domeinnaam en uw inhoud blijven van u.", "Uw domeinnaam en uw inhoud\nblijven van u.", "eigen"],
    ["Zo kan uw website eruitzien.", "Zo kan uw website eruitzien.", "laptop:ramen-en-deurenvoordeel-laptop"],
    ["Ook op elke gsm.", "Ook op elke gsm.", "gsm:steigerdirect-gsm"],
    ["U bestelt en betaalt online.", "U bestelt en betaalt online.", "betalen"],
    ["Twee correctierondes zijn inbegrepen.", "Twee correctierondes inbegrepen.", "correctie"],
    EIND_TT] },
  { id: "w10", platform: "Facebook", formaat: "1:1", haak: "Drie pakketten, een vaste prijs", regels: [
    ["Drie pakketten, met een vaste prijs.", "Drie pakketten,\nmet een vaste prijs.", "pakketten"],
    ["Basic: vier pagina's, voor honderd vijfenzeventig euro.", "Basic: 4 pagina's, €175", "gsm:punchsite-gsm"],
    ["Professional: zeven tot twaalf pagina's, voor tweehonderd negentien euro.", "Professional: 7 tot 12 pagina's, €219", "laptop:steigerdirect-laptop"],
    ["Ultra: tot vijfendertig pagina's, voor tweehonderd negenennegentig euro. Alles exclusief btw.", "Ultra: tot 35 pagina's, €299.\nAlles excl. btw.", "laptop:keukensvoordeel-laptop"],
    ["U bestelt en betaalt online, en krijgt daarna uw voorbeeld.", "Online bestellen en betalen,\ndaarna uw voorbeeld.", "mail:voorbeeld"],
    EIND] },
];
