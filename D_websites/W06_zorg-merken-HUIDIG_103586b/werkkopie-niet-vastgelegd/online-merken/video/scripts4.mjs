// Reeks 4: bibliotheek voor 60 dagen (9:16). Sterker: scherpe site in de eerste seconde, snelle shots (beelden met "|" wisselen
// binnen een regel om de 2 à 3 s), de prijs groot in beeld, duidelijke oproep. Alleen wat op punchsite.be staat (prijzen van 30 nov:
// Basic €175, Professional €219, Ultra €299 excl. btw; 3D €50 bij Basic/Professional, gratis bij Ultra; film €49 bij elk pakket;
// extra taal €49; Google Bedrijfsprofiel €39; spoed €39 (eerste voorbeeld binnen 1 werkdag); eerste voorbeeld binnen 2 werkdagen na
// betaling en gegevens; twee correctierondes; domein en inhoud van de klant). Boeken, reserveren en webwinkel: alleen "op maat, vraag
// een voorstel", nooit met prijs. Verzonnen zaken altijd als voorbeeld. Geen streepjes, geen adres of telefoon.

const EIND = ["Bestel op punchsite punt be.", "Bestel op punchsite.be", "eind"];
const PRIJS = ["Vanaf honderd vijfenzeventig euro, exclusief btw.", "Vanaf €175 excl. btw", "prijzen"];
const L = (m) => `laptop:${m}-laptop`, G = (m) => `gsm:${m}-gsm`, S = (...b) => b.join("|");

// sector: demosite of eigen merk met laptop en gsm
const sector = (haakZeg, haakToon, m, extra) => ({ haak: haakToon.replace(/\n/g, " "), regels: [
  [haakZeg, haakToon, S(L(m), G(m))],
  [extra?.[0] || "Zo kan uw website eruitzien. Strak op laptop en gsm.", extra?.[1] || "Zo kan uw website eruitzien.\nStrak op laptop en gsm.", S(G(m), L(m))],
  PRIJS, EIND] });
const voorNa = (haakZeg, haakToon, m) => ({ haak: haakToon.replace(/\n/g, " "), regels: [
  [haakZeg, haakToon, "laptop:oud-laptop"],
  ["Zo kan hij er vandaag uitzien.", "Zo kan hij er\nvandaag uitzien.", S(L(m), G(m))],
  PRIJS, EIND] });
const merk = (naam, m, gsm = true) => ({ haak: `${naam}, een eigen merk`, regels: [
  [`Dit is ${naam}, een eigen merk.`, `${naam},\neen eigen merk.`, gsm ? S(L(m), G(m)) : L(m)],
  ["Zo'n website maken we ook voor uw zaak.", "Zo'n website\nook voor uw zaak?", gsm ? S(G(m), "pakketten") : "pakketten"],
  PRIJS, EIND] });
const voordeel = (haak, regel2, beeld1, beeld2) => ({ haak: haak[1].replace(/\n/g, " "), regels: [[haak[0], haak[1], beeld1], [regel2[0], regel2[1], beeld2], PRIJS, EIND] });

const LIJST = [
  // sectoren (demosites en eigen merken)
  sector("Aannemer? Toon uw realisaties.", "Aannemer?\nToon uw realisaties.", "aannemer"),
  sector("Restaurant of bistro? Laat zien wat u serveert.", "Restaurant of bistro?\nToon wat u serveert.", "restaurant"),
  sector("Kapsalon? Uw klanten kijken eerst op hun gsm.", "Kapsalon?\nUw klanten kijken op hun gsm.", "kapper"),
  sector("Nagelstudio? Laat uw werk stralen.", "Nagelstudio?\nLaat uw werk stralen.", "nagels"),
  sector("Kinesist of praktijk? Rustig en duidelijk online.", "Kinesist of praktijk?\nRustig en duidelijk online.", "praktijk"),
  sector("Boekhouder of zakelijke dienst? Straal vertrouwen uit.", "Zakelijke dienst?\nStraal vertrouwen uit.", "boekhouder"),
  sector("Bakker of winkel? Toon uw assortiment.", "Bakker of winkel?\nToon uw assortiment.", "bakker"),
  sector("Hotel of B and B? Laat gasten zien waar ze slapen.", "Hotel of B&B?\nToon waar gasten slapen.", "hotel"),
  sector("Keukens of interieur? Mooie beelden verkopen.", "Keukens of interieur?\nMooie beelden verkopen.", "keukensvoordeel"),
  sector("Badkamers of sanitair? Toon uw stijl.", "Badkamers of sanitair?\nToon uw stijl.", "badkamervoordeel"),
  sector("Ramen en deuren? Een sterke site voor uw vak.", "Ramen en deuren?\nEen sterke site voor uw vak.", "ramen-en-deurenvoordeel"),
  sector("Gevelwerken of schilderwerk? Laat uw gevels spreken.", "Gevel of schilderwerk?\nLaat uw werk spreken.", "gevelzorg"),
  sector("Steigers of verhuur? Duidelijk en zakelijk.", "Steigers of materiaal?\nDuidelijk en zakelijk.", "steigerdirect"),
  // voor en na
  voorNa("Ziet uw website er zo uit?", "Ziet uw website\ner zo uit?", "kapper"),
  voorNa("Uw site is jaren oud? Dat ziet een klant meteen.", "Uw site is jaren oud?\nDat ziet een klant meteen.", "restaurant"),
  voorNa("Voor: een verouderde site.", "Voor: een verouderde site.", "aannemer"),
  voorNa("Werkt uw site niet op de gsm?", "Werkt uw site niet\nop de gsm?", "praktijk"),
  voorNa("Tijd voor een nieuwe website?", "Tijd voor een\nnieuwe website?", "hotel"),
  voorNa("Van dit naar een moderne site.", "Van dit naar\neen moderne site.", "bakker"),
  // pakketten
  voordeel(["Basic: vier pagina's met teksten, voor honderd vijfenzeventig euro.", "Basic: 4 pagina's met teksten,\n€175 excl. btw"], ["Met contactformulier, en het werkt op gsm.", "Met contactformulier,\nwerkt op gsm."], S(G("kapper"), L("kapper")), "pakketten"),
  voordeel(["Professional: zeven tot twaalf pagina's, voor tweehonderd negentien euro.", "Professional: 7 tot 12 pagina's,\n€219 excl. btw"], ["Met een basis voor vindbaarheid. 3D kan voor vijftig euro extra.", "Basis voor vindbaarheid.\n3D: €50 extra."], S(L("boekhouder"), G("boekhouder")), "pakketten"),
  voordeel(["Ultra: tot vijfendertig pagina's, voor tweehonderd negenennegentig euro.", "Ultra: tot 35 pagina's,\n€299 excl. btw"], ["Met 3D animatie inbegrepen.", "3D animatie inbegrepen."], S(L("keukensvoordeel"), G("keukensvoordeel")), "ultra3d"),
  voordeel(["Een bewegende film op uw site? Negenenveertig euro extra.", "Een bewegende film?\n€49 extra, bij elk pakket."], ["Met uw naam, kleuren en foto's.", "Met uw naam,\nkleuren en foto's."], "film:punchsite-filmdemo", "film:punchsite-film"),
  voordeel(["Ook in een tweede taal? Negenenveertig euro per taal.", "Extra taal?\n€49 per taal."], ["Zo bereikt u meer klanten.", "Zo bereikt u\nmeer klanten."], S(L("hotel"), G("hotel")), "pakketten"),
  voordeel(["Haast? Met spoed krijgt u uw eerste voorbeeld binnen één werkdag.", "Haast? Met spoed: eerste voorbeeld\nbinnen 1 werkdag, €39."], ["Gewoon aan te vinken bij het bestellen.", "Gewoon aan te vinken\nbij het bestellen."], S(L("aannemer"), G("aannemer")), "formulier:bestelformulier-laptop"),
  voordeel(["Ook uw Google Bedrijfsprofiel? Wij stellen het in voor negenendertig euro.", "Google Bedrijfsprofiel\ninstellen: €39."], ["Gewoon mee te bestellen.", "Gewoon mee te bestellen."], S(L("restaurant"), G("restaurant")), "formulier:bestelformulier-gsm"),
  // voordelen
  voordeel(["Een website met een vaste prijs, die u vooraf kent.", "Vaste prijs,\nvooraf gekend."], ["Geen verrassingen achteraf: u ziet alles bij het bestellen.", "U ziet alles\nbij het bestellen."], S(L("praktijk"), G("praktijk")), "formulier:bestelformulier-laptop"),
  voordeel(["Uw klanten kijken op hun gsm. Uw website ook?", "Uw klanten kijken op hun gsm.\nUw website ook?"], ["Elke PunchSite werkt vlot op gsm.", "Elke PunchSite\nwerkt vlot op gsm."], S(G("nagels"), G("restaurant"), G("hotel")), S(G("kapper"), G("aannemer"))),
  voordeel(["Niet helemaal naar uw zin? Twee correctierondes zijn inbegrepen.", "Niet naar uw zin?\nTwee correctierondes inbegrepen."], ["Pas na uw akkoord gaat hij online.", "Pas na uw akkoord\ngaat hij online."], "correctie", S(L("bakker"), G("bakker"))),
  voordeel(["Uw domeinnaam en uw inhoud blijven van u.", "Uw domeinnaam en inhoud\nblijven van u."], ["Zo hoort het.", "Zo hoort het."], "eigen", S(L("boekhouder"), G("boekhouder"))),
  voordeel(["Uw eerste voorbeeld binnen twee werkdagen, na uw betaling en uw gegevens.", "Eerste voorbeeld binnen 2 werkdagen,\nna betaling en gegevens."], ["Dan bekijkt u alles rustig, op laptop en gsm.", "U bekijkt alles rustig,\nop laptop en gsm."], "mail:voorbeeld", S(L("hotel"), G("hotel"))),
  voordeel(["Teksten schrijven? Hoeft niet. Ze zitten in elk pakket.", "Teksten schrijven? Hoeft niet.\nZe zitten in elk pakket."], ["U vertelt kort wat u doet, wij schrijven.", "U vertelt kort wat u doet,\nwij schrijven."], "formulier:bestelformulier-gsm", S(L("praktijk"), G("praktijk"))),
  voordeel(["Bestellen en betalen? Gewoon online.", "Bestellen en betalen?\nGewoon online."], ["Daarna krijgt u een voorbeeld, met twee correctierondes.", "Daarna uw voorbeeld,\nmet twee correctierondes."], "formulier:bestelformulier-laptop", "mail:voorbeeld"),
  voordeel(["Geen tijd voor een website? Wij maken hem voor u.", "Geen tijd voor een website?\nWij maken hem voor u."], ["U beschrijft uw zaak, wij bouwen.", "U beschrijft uw zaak,\nwij bouwen."], S(L("aannemer"), G("restaurant")), "formulier:bestelformulier-gsm"),
  voordeel(["Nog geen website? Uw klanten zoeken u online.", "Nog geen website?\nUw klanten zoeken u online."], ["Zo kan uw website eruitzien.", "Zo kan uw website\neruitzien."], S(G("kapper"), G("bakker")), S(L("kapper"), L("bakker"))),
  voordeel(["Professioneel, zonder hoge prijs.", "Professioneel,\nzonder hoge prijs."], ["Kijk zelf: zo kan uw site eruitzien.", "Kijk zelf: zo kan\nuw site eruitzien."], S(L("keukensvoordeel"), L("hotel"), L("restaurant")), S(G("keukensvoordeel"), G("hotel"))),
  // wat kost een website
  voordeel(["Wat kost een website? Bij PunchSite weet u dat vooraf.", "Wat kost een website?\nBij ons weet u dat vooraf."], ["Basic, Professional of Ultra. U kiest.", "Basic, Professional of Ultra.\nU kiest."], S(L("boekhouder"), G("boekhouder")), "pakketten"),
  voordeel(["Een professionele website voor minder dan u denkt.", "Een professionele website,\nvoor minder dan u denkt."], ["Met teksten, contactformulier, en werkt op gsm.", "Met teksten, contactformulier,\nwerkt op gsm."], S(L("restaurant"), G("restaurant")), S(L("nagels"), G("nagels"))),
  voordeel(["Duizenden euro voor een website? Hoeft niet.", "Duizenden euro voor een website?\nHoeft niet."], ["Kies een pakket met een vaste prijs.", "Kies een pakket\nmet een vaste prijs."], S(L("hotel"), G("hotel")), "pakketten"),
  voordeel(["Wat krijgt u voor honderd vijfenzeventig euro?", "Wat krijgt u\nvoor €175?"], ["Vier pagina's met teksten, contactformulier, en werkt op gsm.", "4 pagina's met teksten,\ncontactformulier, werkt op gsm."], S(L("bakker"), G("bakker")), S(G("kapper"), L("kapper"))),
  // eigen merken als voorbeeld
  merk("GevelZorg", "gevelzorg"), merk("KeukensVoordeel", "keukensvoordeel"), merk("BadkamerVoordeel", "badkamervoordeel"),
  merk("Ramen en Deuren Voordeel", "ramen-en-deurenvoordeel"), merk("SteigerDirect", "steigerdirect"), merk("IronDeal", "irondeal", false), merk("BinnendeurenVoordeel", "binnendeurenvoordeel", false),
  // werkwijze
  voordeel(["Zo werkt het: pakket kiezen, uw zaak beschrijven, betalen.", "Pakket kiezen, zaak beschrijven,\nbetalen."], ["Daarna uw voorbeeld, twee correctierondes, en online.", "Voorbeeld, twee correctierondes,\nen online."], "formulier:bestelformulier-gsm", S("mail:voorbeeld", "correctie")),
  voordeel(["U bestelt online, in een paar minuten.", "U bestelt online."], ["U betaalt veilig, en krijgt een bevestiging per mail.", "Veilig betalen,\nbevestiging per mail."], "formulier:bestelformulier-laptop", S("betalen", "mail:bevestiging")),
  voordeel(["Wat beter kan, passen we aan.", "Wat beter kan,\npassen we aan."], ["Na uw akkoord gaat uw website online.", "Na uw akkoord\ngaat uw website online."], "correctie", S("live:hotel-laptop", G("hotel"))),
  voordeel(["Van een paar regels tekst, naar een volledige website.", "Van een paar regels tekst\nnaar een volledige website."], ["Wij bouwen, u keurt goed.", "Wij bouwen,\nu keurt goed."], "formulier:bestelformulier-gsm", S(L("restaurant"), G("restaurant"))),
  voordeel(["Zo ziet uw voorbeeld eruit, op laptop en gsm.", "Uw voorbeeld,\nop laptop en gsm."], ["Pas na uw akkoord gaat hij online.", "Pas na uw akkoord\ngaat hij online."], "mail:voorbeeld", S("live:praktijk-laptop", G("praktijk"))),
  // op maat (zonder prijs)
  voordeel(["Online boeken op uw hotelsite? Dat maken we op maat.", "Boeken op uw hotelsite?\nDat maken we op maat."], ["Vraag er een voorstel voor.", "Vraag een voorstel."], S(L("hotel"), "formulier:hotel-boeken-gsm"), G("hotel")),
  voordeel(["Online afspraken voor uw kapsalon? Op maat.", "Online afspraken\nvoor uw kapsalon? Op maat."], ["Vraag er een voorstel voor.", "Vraag een voorstel."], S(L("kapper"), "formulier:kapper-boeken-gsm"), G("kapper")),
  voordeel(["Online boeken voor uw nagelstudio? Op maat.", "Online boeken\nvoor uw nagelstudio? Op maat."], ["Vraag er een voorstel voor.", "Vraag een voorstel."], S(L("nagels"), "formulier:nagels-boeken-gsm"), G("nagels")),
  voordeel(["Online reserveren voor uw restaurant? Op maat.", "Online reserveren?\nOp maat."], ["Vraag er een voorstel voor.", "Vraag een voorstel."], S(L("restaurant"), G("restaurant")), L("restaurant")),
  voordeel(["Een webwinkel? Die zit niet in de pakketten, maar maken we op maat.", "Een webwinkel?\nDie maken we op maat."], ["Vraag er een voorstel voor.", "Vraag een voorstel."], S(L("bakker"), G("bakker")), L("bakker")),
  voordeel(["Offerteaanvragen via uw site? Het contactformulier zit erin.", "Offertes via uw site?\nContactformulier inbegrepen."], ["Zo komen aanvragen gewoon binnen.", "Zo komen aanvragen\ngewoon binnen."], S(L("aannemer"), "formulier:aannemer-boeken-gsm"), G("aannemer")),
  // sterke haken
  voordeel(["Dit is geen site van een groot bureau.", "Dit is geen site\nvan een groot bureau."], ["Het is een PunchSite, met een vaste prijs.", "Het is een PunchSite,\nmet een vaste prijs."], S(L("keukensvoordeel"), G("keukensvoordeel")), "pakketten"),
  voordeel(["Kijk eens hoe strak dit eruitziet.", "Kijk eens hoe strak\ndit eruitziet."], ["Zo kan uw website er ook uitzien.", "Zo kan uw website\ner ook uitzien."], S(L("hotel"), L("kapper"), L("restaurant")), S(G("nagels"), G("praktijk"))),
  voordeel(["Kwaliteit hoeft niet duur te zijn.", "Kwaliteit hoeft\nniet duur te zijn."], ["Een vaste prijs, twee correctierondes, en werkt op gsm.", "Vaste prijs, 2 correctierondes,\nwerkt op gsm."], S(L("badkamervoordeel"), G("badkamervoordeel")), "rondes"),
  voordeel(["Uw concurrent heeft een mooie website. U ook?", "Uw concurrent heeft\neen mooie website. U ook?"], ["Zo kan uw website eruitzien.", "Zo kan uw website\neruitzien."], S(L("aannemer"), L("gevelzorg")), S(G("aannemer"), G("gevelzorg"))),
  voordeel(["Start u als zelfstandige? Begin met een sterke website.", "Net gestart?\nBegin met een sterke website."], ["Basic: vier pagina's met teksten.", "Basic: 4 pagina's\nmet teksten."], S(L("boekhouder"), G("boekhouder")), "pakketten"),
];

// Op maat (b53 tot b57, besluit coördinator 8 dec): geen prijs in beeld, oproep is een voorstel vragen.
const VOORSTEL = ["Vraag uw voorstel op punchsite punt be.", "Vraag uw voorstel op punchsite.be", "eind"];
for (const i of [52, 53, 54, 55, 56]) { const v = LIJST[i]; const toestel = v.regels[1][2]; v.regels[2] = ["Strak op laptop en gsm.", "Strak op laptop en gsm.", toestel.includes("gsm:") ? toestel.replace("gsm:", "laptop:").replace("-gsm", "-laptop") : toestel.replace("laptop:", "gsm:").replace("-laptop", "-gsm")]; v.regels[3] = VOORSTEL; }
export const VIDEOS4 = LIST_ID(LIJST);
function LIST_ID(lijst) {
  return lijst.map((v, i) => ({ id: `b${String(i + 1).padStart(2, "0")}`, platform: "TikTok", formaat: "9:16", haak: v.haak, regels: v.regels, map: "reeks4/staand" }));
}
