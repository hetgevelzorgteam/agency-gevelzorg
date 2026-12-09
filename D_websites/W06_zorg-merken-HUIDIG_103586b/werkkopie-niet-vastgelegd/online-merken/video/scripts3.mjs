// Reeks 3 (8 dec): demosites (verzonnen zaken) en de eigen merksites als voorbeeld. Elk script wordt twee keer gemaakt:
// 9:16 (Instagram/Reels/TikTok, id sNNv) en 1:1 (Facebook, id sNNf). Boeken en afspraken zijn NIET standaard inbegrepen:
// we zeggen "op maat, vraag een voorstel" en noemen daar geen prijs. Geen streepjes, geen adres of telefoon, geen termijnen.

const EIND = ["Bestel op punchsite punt be.", "Bestel op punchsite.be", "eind"];

const SCRIPTS = [
  { nr: "01", haak: "Hotel met online boeken", regels: [
    ["Een hotel met online boeken? Zo kan uw website eruitzien.", "Een hotel met online boeken?\nZo kan uw website eruitzien.", "laptop:hotel-laptop"],
    ["Gasten kiezen hun kamer en hun data, gewoon op de gsm.", "Gasten kiezen kamer en data,\ngewoon op de gsm.", "formulier:hotel-boeken-gsm"],
    ["Een boekingsmodule maken we op maat. Vraag er een voorstel voor.", "Boeken op uw site? Dat maken we op maat.\nVraag een voorstel.", "gsm:hotel-gsm"],
    EIND] },
  { nr: "02", haak: "Kapsalon met online afspraken", regels: [
    ["Kapsalon? Laat klanten zelf een afspraak maken.", "Kapsalon? Laat klanten zelf\neen afspraak maken.", "laptop:kapper-laptop"],
    ["Behandeling kiezen, een vrij moment, en klaar.", "Behandeling kiezen,\neen vrij moment, klaar.", "formulier:kapper-boeken-gsm"],
    ["Online afspraken maken we op maat. Vraag er een voorstel voor.", "Online afspraken? Op maat.\nVraag een voorstel.", "gsm:kapper-gsm"],
    EIND] },
  { nr: "03", haak: "Nagelstudio met online boeken", regels: [
    ["Nagelstudio? Uw klanten boeken hun behandeling online.", "Nagelstudio? Uw klanten\nboeken online.", "laptop:nagels-laptop"],
    ["Behandeling, dag en tijdslot. Zo eenvoudig.", "Behandeling, dag en tijdslot.\nZo eenvoudig.", "formulier:nagels-boeken-gsm"],
    ["Een boekingssysteem bouwen we op maat. Vraag er een voorstel voor.", "Boeken op uw site? Op maat.\nVraag een voorstel.", "gsm:nagels-gsm"],
    EIND] },
  { nr: "04", haak: "Aannemer: toon uw realisaties", regels: [
    ["Aannemer? Toon uw realisaties.", "Aannemer?\nToon uw realisaties.", "laptop:aannemer-laptop"],
    ["Klanten vragen hun offerte meteen online aan.", "Klanten vragen hun offerte\nmeteen online aan.", "formulier:aannemer-boeken-gsm"],
    ["Met uw werkgebied, en strak op elke gsm.", "Met uw werkgebied,\nen strak op elke gsm.", "gsm:aannemer-gsm"],
    ["Websites vanaf honderd vijfenzeventig euro, exclusief btw.", "Websites vanaf €175 excl. btw.", "prijzen"],
    EIND] },
  { nr: "05", haak: "GevelZorg, een eigen merk", regels: [
    ["Zo ziet de website van GevelZorg eruit, een eigen merk.", "De website van GevelZorg,\neen eigen merk.", "laptop:gevelzorg-laptop"],
    ["Strak op de laptop, en vlot op de gsm.", "Strak op de laptop,\nvlot op de gsm.", "gsm:gevelzorg-gsm"],
    ["Zo'n website maken we ook voor u. Vanaf honderd vijfenzeventig euro exclusief btw.", "Zo'n website ook voor u?\nVanaf €175 excl. btw.", "pakketten"],
    EIND] },
  { nr: "06", haak: "KeukensVoordeel, een eigen merk", regels: [
    ["Dit is KeukensVoordeel, een eigen merk.", "KeukensVoordeel,\neen eigen merk.", "laptop:keukensvoordeel-laptop"],
    ["Mooie beelden, duidelijke tekst, en vlot op de gsm.", "Mooie beelden, duidelijke tekst,\nvlot op de gsm.", "gsm:keukensvoordeel-gsm"],
    ["Bij Ultra krijgt u tot vijfendertig pagina's, met 3D animatie inbegrepen.", "Ultra: tot 35 pagina's,\n3D animatie inbegrepen.", "ultra3d"],
    EIND] },
  { nr: "07", haak: "BadkamerVoordeel en Ramen & Deuren Voordeel", regels: [
    ["BadkamerVoordeel, een eigen merk.", "BadkamerVoordeel,\neen eigen merk.", "laptop:badkamervoordeel-laptop"],
    ["En Ramen en Deuren Voordeel, ook van ons.", "Ramen & Deuren Voordeel,\nook van ons.", "laptop:ramen-en-deurenvoordeel-laptop"],
    ["Strak op elke gsm. Zo'n website ook voor uw zaak?", "Strak op elke gsm.\nOok voor uw zaak?", "gsm:ramen-en-deurenvoordeel-gsm"],
    EIND] },
  { nr: "08", haak: "punchsite.be zelf", regels: [
    ["En dit is onze eigen site: punchsite punt be.", "Onze eigen site:\npunchsite.be", "laptop:punchsite-laptop"],
    ["Met een bewegende film. Die kan bij elk pakket, voor negenenveertig euro extra.", "Een bewegende film:\n€49 extra, bij elk pakket.", "film:punchsite-film"],
    ["Bestellen en betalen doet u meteen online.", "Bestellen en betalen\nmeteen online.", "formulier:bestelformulier-gsm"],
    EIND] },
];

export const VIDEOS3 = SCRIPTS.flatMap((s) => [
  { id: `s${s.nr}v`, platform: "Instagram", formaat: "9:16", haak: s.haak, regels: s.regels, map: "reeks3/staand" },
  { id: `s${s.nr}f`, platform: "Facebook", formaat: "1:1", haak: s.haak, regels: s.regels, map: "reeks3/vierkant" },
]);
