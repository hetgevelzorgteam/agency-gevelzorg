// De 20 scripts van de eerste reeks PunchSite-video's. Eén regel = één gesproken stuk = één ondertitel = één beeld.
// [gesproken tekst, ondertitel, beeld]. Alleen beloften die op punchsite.be staan (merken.mjs, bestel.mjs).
// Beelden: haak, pakketten, prijzen, beschrijf, bestel, bouw, keur, rondes, online, eigen, sector, voorna, ultra3d, film, gsm, eind.
// Geen streepjes als opsomming of scheidingsteken in de teksten.

const EIND = ["Kijk op punchsite punt be.", "punchsite.be", "eind"];
// TikTok (wens chat TikTok, 29 nov): eindigen met een duidelijke vraag; de link staat in de bio.
const EIND_TT = ["Bestel op punchsite punt be, slash bestellen.", "Bestel op punchsite.be/bestellen", "eind"];
// Vrij te houden voor TikTok-knoppen en bijschrift (px bij 1080x1920): boven 150, onder 350, rechts 120.
export const VRIJ = { TikTok: { boven: 150, onder: 350, rechts: 120 }, Instagram: { boven: 150, onder: 350, rechts: 120 }, Facebook: { boven: 60, onder: 60, rechts: 60 } };

export const VIDEOS = [
  // TikTok: 9:16, 15 tot 30 s
  { id: "tt01", platform: "TikTok", formaat: "9:16", haak: "Geen tijd voor een website?", regels: [
    ["Geen tijd voor een website?", "Geen tijd voor een website?", "haak"],
    ["Dan maken wij hem voor u.", "Dan maken wij hem voor u.", "bouw"],
    ["U kiest een pakket en beschrijft uw zaak.", "U kiest een pakket\nen beschrijft uw zaak.", "pakketten"],
    ["Wij bouwen een testversie. U keurt goed.", "Wij bouwen een testversie.\nU keurt goed.", "keur"],
    ["En uw website gaat online.", "En uw website gaat online.", "online"],
    EIND_TT] },
  { id: "tt02", platform: "TikTok", formaat: "9:16", haak: "Een website in drie stappen", regels: [
    ["Een website, in drie stappen.", "Een website in drie stappen.", "haak"],
    ["Eén. Kies uw pakket.", "1. Kies uw pakket.", "pakketten"],
    ["Twee. Beschrijf uw zaak in een paar regels.", "2. Beschrijf uw zaak\nin een paar regels.", "beschrijf"],
    ["Drie. Bestel online.", "3. Bestel online.", "bestel"],
    ["De rest doen wij.", "De rest doen wij.", "bouw"],
    EIND_TT] },
  { id: "tt03", platform: "TikTok", formaat: "9:16", haak: "Wat kost een website?", regels: [
    ["Wat kost een website? Bij ons weet u dat vooraf.", "Wat kost een website?\nBij ons weet u dat vooraf.", "haak"],
    ["Basic, vier pagina's: honderd vijfenzeventig euro.", "Basic, 4 pagina's: €175", "prijzen"],
    ["Professional: tweehonderd negentien euro.", "Professional: €219", "prijzen"],
    ["Ultra, tot vijfendertig pagina's: tweehonderd negenennegentig euro.", "Ultra, tot 35 pagina's: €299", "prijzen"],
    ["Alles exclusief btw. Een vaste prijs, zodat u vooraf weet wat u krijgt.", "Alles excl. btw. Vaste prijs:\nu weet vooraf wat u krijgt.", "pakketten"],
    EIND_TT] },
  { id: "tt04", platform: "TikTok", formaat: "9:16", haak: "Aannemer? Liever op de werf dan achter de computer", regels: [
    ["Aannemer? U staat liever op de werf dan achter een computer.", "Aannemer? Liever op de werf\ndan achter een computer.", "sector:bouw"],
    ["Beschrijf uw zaak in een paar regels.", "Beschrijf uw zaak\nin een paar regels.", "beschrijf"],
    ["Stuur uw foto's van uw werken mee.", "Stuur foto's van uw werken mee.", "beschrijf"],
    ["Wij bouwen uw website. U keurt goed, en hij gaat online.", "Wij bouwen uw website.\nU keurt goed, hij gaat online.", "online"],
    EIND_TT] },
  { id: "tt05", platform: "TikTok", formaat: "9:16", haak: "Restaurant of café zonder website?", regels: [
    ["Restaurant of café, maar nog geen website?", "Restaurant of café,\nmaar nog geen website?", "sector:horeca"],
    ["Laat online zien wie u bent en wat u schenkt.", "Laat online zien wie u bent\nen wat u schenkt.", "sector:horeca"],
    ["Kies een pakket en vertel over uw zaak.", "Kies een pakket\nen vertel over uw zaak.", "pakketten"],
    ["Wij bouwen. U keurt goed.", "Wij bouwen. U keurt goed.", "keur"],
    EIND_TT] },
  { id: "tt06", platform: "TikTok", formaat: "9:16", haak: "Kapsalon? Uw klanten kijken op hun gsm", regels: [
    ["Kapsalon of schoonheidssalon? Uw klanten kijken op hun gsm.", "Kapsalon of schoonheidssalon?\nUw klanten kijken op hun gsm.", "sector:kapper"],
    ["Elke PunchSite werkt op gsm.", "Elke PunchSite werkt op gsm.", "gsm"],
    ["U kiest uw stijl en stuurt uw foto's door.", "U kiest uw stijl\nen stuurt uw foto's door.", "beschrijf"],
    ["Wij bouwen, u keurt goed.", "Wij bouwen, u keurt goed.", "keur"],
    EIND_TT] },
  { id: "tt07", platform: "TikTok", formaat: "9:16", haak: "Praktijk of thuisverpleging?", regels: [
    ["Praktijk, kinesist of thuisverpleging?", "Praktijk, kinesist\nof thuisverpleging?", "sector:zorg"],
    ["Toon rustig wie u bent en wat u doet.", "Toon rustig wie u bent\nen wat u doet.", "sector:zorg"],
    ["U beschrijft uw zaak. Wij bouwen uw website.", "U beschrijft uw zaak.\nWij bouwen uw website.", "bouw"],
    ["Na uw akkoord gaat hij online.", "Na uw akkoord gaat hij online.", "online"],
    EIND_TT] },
  { id: "tt08", platform: "TikTok", formaat: "9:16", haak: "Van een paar regels tekst naar een website", regels: [
    ["Van een paar regels tekst.", "Van een paar regels tekst ...", "voorna:voor"],
    ["Naar een volledige website.", "... naar een volledige website.", "voorna:na"],
    ["U beschrijft. Wij bouwen.", "U beschrijft. Wij bouwen.", "bouw"],
    ["Twee correctierondes zijn inbegrepen.", "Twee correctierondes inbegrepen.", "rondes"],
    EIND_TT] },
  { id: "tt09", platform: "TikTok", formaat: "9:16", haak: "Eerste versie niet goed? Zeg het gewoon", regels: [
    ["Iets niet naar uw zin in de eerste versie? Zeg het gewoon.", "Iets niet naar uw zin?\nZeg het gewoon.", "haak"],
    ["Twee correctierondes zijn inbegrepen.", "Twee correctierondes inbegrepen.", "rondes"],
    ["U bekijkt de testversie rustig op computer en gsm.", "U bekijkt de testversie\nop computer en gsm.", "gsm"],
    ["Uw website gaat pas online na uw akkoord.", "Uw website gaat pas online\nna uw akkoord.", "keur"],
    EIND_TT] },
  { id: "tt10", platform: "TikTok", formaat: "9:16", haak: "Van wie is uw website eigenlijk?", regels: [
    ["Van wie is uw website eigenlijk?", "Van wie is uw website eigenlijk?", "haak"],
    ["Bij PunchSite blijven uw domeinnaam en uw inhoud van u.", "Bij PunchSite blijven uw domeinnaam\nen uw inhoud van u.", "eigen"],
    ["Websites vanaf honderd vijfenzeventig euro, exclusief btw.", "Websites vanaf €175 excl. btw.", "prijzen"],
    ["Twee correctierondes zijn inbegrepen.", "Twee correctierondes inbegrepen.", "rondes"],
    EIND_TT] },

  // Instagram Reels: 9:16, 15 tot 30 s
  { id: "ig01", platform: "Instagram", formaat: "9:16", haak: "Een website die beweegt", regels: [
    ["Een website die beweegt.", "Een website die beweegt.", "ultra3d"],
    ["Bij Ultra zit 3D animatie gratis inbegrepen.", "Bij Ultra zit 3D animatie\ngratis inbegrepen.", "ultra3d"],
    ["Tot vijfendertig pagina's, voor tweehonderd negenennegentig euro exclusief btw.", "Tot 35 pagina's\nvoor €299 excl. btw.", "prijzen"],
    ["Bij Basic en Professional kan 3D voor vijftig euro extra.", "Bij Basic en Professional:\n3D voor €50 extra.", "pakketten"],
    EIND] },
  { id: "ig02", platform: "Instagram", formaat: "9:16", haak: "Zo'n bewegende film op uw eigen site?", regels: [
    ["Zo'n bewegende film, op uw eigen website?", "Zo'n bewegende film\nop uw eigen website?", "film"],
    ["Met uw naam, uw kleuren en uw foto's.", "Met uw naam, kleuren en foto's.", "film"],
    ["Negenenveertig euro extra, bij elk pakket, exclusief btw.", "€49 extra bij elk pakket,\nexcl. btw.", "prijzen"],
    ["Een film zoals de onze, te zien op punchsite punt be.", "Een film zoals de onze,\nte zien op punchsite.be.", "film"],
    EIND] },
  { id: "ig03", platform: "Instagram", formaat: "9:16", haak: "Zo bestelt u uw website", regels: [
    ["Zo bestelt u uw website.", "Zo bestelt u uw website.", "haak"],
    ["Pakket kiezen.", "Pakket kiezen.", "pakketten"],
    ["Zaak beschrijven.", "Zaak beschrijven.", "beschrijf"],
    ["Bestellen.", "Bestellen.", "bestel"],
    ["Wij bouwen. U keurt goed.", "Wij bouwen. U keurt goed.", "keur"],
    ["En uw site gaat online.", "En uw site gaat online.", "online"],
    ["Twee correctierondes zijn inbegrepen.", "Twee correctierondes inbegrepen.", "rondes"],
    EIND] },
  { id: "ig04", platform: "Instagram", formaat: "9:16", haak: "Uw salon online, in uw eigen stijl", regels: [
    ["Uw salon online, in uw eigen stijl.", "Uw salon online,\nin uw eigen stijl.", "sector:kapper"],
    ["Kies uw kleuren en stuur uw foto's door.", "Kies uw kleuren\nen stuur uw foto's door.", "beschrijf"],
    ["Wij bouwen. U bekijkt alles op uw gsm.", "Wij bouwen.\nU bekijkt alles op uw gsm.", "gsm"],
    ["Na uw akkoord gaat hij online.", "Na uw akkoord gaat hij online.", "online"],
    EIND] },
  { id: "ig05", platform: "Instagram", formaat: "9:16", haak: "Net gestart als zelfstandige?", regels: [
    ["Net gestart als zelfstandige?", "Net gestart als zelfstandige?", "haak"],
    ["Begin met Basic. Vier pagina's met teksten en een contactformulier.", "Begin met Basic: 4 pagina's\nmet teksten en contactformulier.", "pakketten"],
    ["Voor honderd vijfenzeventig euro, exclusief btw.", "Voor €175 excl. btw.", "prijzen"],
    ["En het werkt op elke gsm.", "Werkt op elke gsm.", "gsm"],
    EIND] },

  // Facebook: 1:1, 20 tot 40 s
  { id: "fb01", platform: "Facebook", formaat: "1:1", haak: "Geen tijd voor een website? Wij doen het werk", regels: [
    ["Geen tijd om zelf een website te maken?", "Geen tijd om zelf\neen website te maken?", "haak"],
    ["Bij PunchSite kiest u eerst een pakket.", "Bij PunchSite kiest u\neerst een pakket.", "pakketten"],
    ["Dan beschrijft u uw zaak in een paar regels, en u stuurt uw foto's en logo door.", "Beschrijf uw zaak in een paar regels\nen stuur uw foto's en logo door.", "beschrijf"],
    ["U bestelt en betaalt online. Daarna krijgt u een voorbeeld van uw website.", "Bestellen en betalen online.\nDaarna uw voorbeeld.", "bestel"],
    ["Wij bouwen uw website, en u bekijkt de testversie op computer en gsm.", "Wij bouwen uw website. U bekijkt\nde testversie op computer en gsm.", "keur"],
    ["Na uw akkoord gaat hij online.", "Na uw akkoord gaat hij online.", "online"],
    EIND] },
  { id: "fb02", platform: "Facebook", formaat: "1:1", haak: "Vaste prijs vooraf, drie pakketten", regels: [
    ["Een website met een vaste prijs, die u vooraf kent.", "Een website met een vaste prijs\ndie u vooraf kent.", "haak"],
    ["Basic: vier pagina's met teksten, voor honderd vijfenzeventig euro.", "Basic: 4 pagina's met teksten, €175", "prijzen"],
    ["Professional: zeven tot twaalf pagina's, voor tweehonderd negentien euro.", "Professional: 7 tot 12 pagina's, €219", "prijzen"],
    ["Ultra: tot vijfendertig pagina's, met 3D animatie, voor tweehonderd negenennegentig euro.", "Ultra: tot 35 pagina's\nmet 3D animatie, €299", "prijzen"],
    ["Alle prijzen exclusief btw. Twee correctierondes zijn altijd inbegrepen.", "Alle prijzen excl. btw.\nTwee correctierondes inbegrepen.", "rondes"],
    EIND] },
  { id: "fb03", platform: "Facebook", formaat: "1:1", haak: "Voor aannemers en vakmensen", regels: [
    ["Dakwerker, schilder of aannemer?", "Dakwerker, schilder of aannemer?", "sector:bouw"],
    ["U wil dat klanten zien wat u kan, maar u hebt geen tijd voor een website.", "Klanten moeten zien wat u kan,\nmaar u hebt geen tijd voor een website.", "sector:bouw"],
    ["Vertel ons in een paar regels wat u doet, en stuur foto's van uw werken.", "Vertel in een paar regels wat u doet\nen stuur foto's van uw werken.", "beschrijf"],
    ["Wij bouwen uw website. U krijgt twee correctierondes.", "Wij bouwen uw website.\nTwee correctierondes inbegrepen.", "rondes"],
    ["Uw domeinnaam en uw inhoud blijven van u.", "Uw domeinnaam en inhoud\nblijven van u.", "eigen"],
    EIND] },
  { id: "fb04", platform: "Facebook", formaat: "1:1", haak: "Horeca: laat zien wat u serveert", regels: [
    ["Een restaurant, café of frituur?", "Een restaurant, café of frituur?", "sector:horeca"],
    ["Met een eigen website ziet iedereen wie u bent en wat u serveert.", "Met een eigen website ziet iedereen\nwie u bent en wat u serveert.", "sector:horeca"],
    ["Kies een pakket, vanaf honderd vijfenzeventig euro exclusief btw.", "Kies een pakket,\nvanaf €175 excl. btw.", "pakketten"],
    ["Beschrijf uw zaak en stuur uw foto's door. Wij bouwen de rest.", "Beschrijf uw zaak en stuur foto's door.\nWij bouwen de rest.", "bouw"],
    ["U keurt goed, en uw website gaat online.", "U keurt goed,\nen uw website gaat online.", "online"],
    EIND] },
  { id: "fb05", platform: "Facebook", formaat: "1:1", haak: "Zo bestelt u in 3 stappen", regels: [
    ["Zo bestelt u uw website bij PunchSite, in drie stappen.", "Zo bestelt u uw website\nin drie stappen.", "haak"],
    ["Stap één. Kies Basic, Professional of Ultra.", "1. Kies Basic, Professional of Ultra.", "pakketten"],
    ["Stap twee. Beschrijf uw zaak, en stuur uw foto's en logo door.", "2. Beschrijf uw zaak\nen stuur foto's en logo door.", "beschrijf"],
    ["Stap drie. Bestel en betaal online. U krijgt een voorbeeld en twee correctierondes.", "3. Bestel en betaal online.\nVoorbeeld en 2 correctierondes.", "bestel"],
    ["Dan bouwen wij. U keurt goed, met twee correctierondes.", "Wij bouwen. U keurt goed,\nmet twee correctierondes.", "keur"],
    ["Na uw akkoord gaat uw website online.", "Na uw akkoord\ngaat uw website online.", "online"],
    EIND] },
];
