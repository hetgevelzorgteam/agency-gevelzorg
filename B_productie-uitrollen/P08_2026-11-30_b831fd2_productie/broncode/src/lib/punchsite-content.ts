// Postbibliotheek PunchSite voor Facebook (eigenaar 30 nov 2026: "2 per dag, elke dag een post online").
// Alleen beloften die op punchsite.be staan (nagekeken 30 nov): Basic €175, Professional €219, Ultra €299 excl. btw,
// 2 correctierondes, domeinnaam en inhoud blijven van de klant, AI met menselijke controle, bestellen en betalen
// online bij het bestellen. Geen telefoonnummer, geen adres, geen "Gevelzorg bv", geen streepjes als opsomming,
// geen klantverhalen of cijfers die niet bestaan. De video's staan in public/punchsite-media (gemaakt door punch-video).

export type ContentItem = { key: string; media: string | null; text: string; link: string };

const B = "https://punchsite.be";
/** 29 posts: 20 video's en 9 linkberichten, genoeg voor 14 dagen aan 2 per dag zonder herhaling. */
export const PUNCHSITE_POSTS: ContentItem[] = [
  { key: "fb01", media: "fb01.mp4", link: `${B}/bestellen`, text: "Geen tijd om zelf een website te maken? Kies een pakket, beschrijf uw zaak en stuur uw foto's en logo door. U bestelt en betaalt online, wij bouwen en u keurt goed." },
  { key: "fb02", media: "fb02.mp4", link: `${B}/websites`, text: "Een website met een vaste prijs die u vooraf kent. Basic €175, Professional €219, Ultra €299, telkens excl. btw. Twee correctierondes zijn inbegrepen." },
  { key: "fb03", media: "fb03.mp4", link: `${B}/websites/bouw`, text: "Dakwerker, schilder of aannemer? Vertel in een paar regels wat u doet en stuur foto's van uw werken. Wij bouwen uw website. Uw domeinnaam en inhoud blijven van u." },
  { key: "fb04", media: "fb04.mp4", link: `${B}/websites/horeca`, text: "Een restaurant, café of frituur? Met een eigen website ziet iedereen wie u bent en wat u serveert. Vanaf €175 excl. btw." },
  { key: "fb05", media: "fb05.mp4", link: `${B}/bestellen`, text: "Zo bestelt u uw website in drie stappen. Kies Basic, Professional of Ultra. Beschrijf uw zaak en stuur uw foto's en logo door. Bestel en betaal online." },
  { key: "ig01", media: "ig01.mp4", link: `${B}/websites`, text: "Een website die beweegt. Bij Ultra zit 3D animatie inbegrepen, voor €299 excl. btw." },
  // ig02.mp4 vernieuwd door punch-video op 30 nov (film €49 bij elk pakket); nagekeken in ig02.txt.
  { key: "ig02", media: "ig02.mp4", link: `${B}/websites`, text: "Zo'n bewegende film op uw eigen website? Extra voor €49 bij elk pakket, excl. btw." },
  { key: "l-film", media: null, link: `${B}/websites`, text: "Een bewegende film zoals de onze, met uw naam, kleuren en foto's? Extra voor €49 bij elk pakket, excl. btw." },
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
  for (const m of text.matchAll(/€\s?(\d+)/g)) if (![175, 219, 299, 49, 50].includes(Number(m[1]))) p.push("prijs €" + m[1] + " staat niet op punchsite.be");
  return p;
}
