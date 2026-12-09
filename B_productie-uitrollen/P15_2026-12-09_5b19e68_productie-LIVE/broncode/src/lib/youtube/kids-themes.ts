// YouTube-afdeling, pijplijn C (eigenaar 8 dec 2026): kinderfilmpjes met generieke thema's, no-face, volledig automatisch.
// Geen eigen figurenwereld en geen bestaande franchises: een "rode brandweerwagen" is van niemand, "Marshall" niet.
//
// De eigenaar wil geen menselijke controle; daarom is deze KINDERPOORT streng: bij twijfel blokkeren, nooit doorlaten.

export type KidsTheme = { id: string; name: string; subjects: string[]; goals: string[] };

/** What children search for, without anyone's characters. */
export const KIDS_THEMES: KidsTheme[] = [
  { id: "hulpvoertuigen", name: "Hulpvoertuigen", subjects: ["brandweerwagen", "ambulance", "politieauto", "reddingshelikopter", "sleepwagen"], goals: ["kleuren", "geluiden", "beroepen", "helpen"] },
  { id: "werfvoertuigen", name: "Werfvoertuigen", subjects: ["graafmachine", "kiepwagen", "betonmixer", "kraan", "bulldozer", "wals"], goals: ["vormen", "tellen", "groot en klein", "samenwerken"] },
  { id: "stad-en-spoor", name: "Stad en spoor", subjects: ["vuilniswagen", "bus", "trein", "tram", "veegwagen", "vrachtwagen"], goals: ["routines", "verkeersregels", "tellen", "opruimen"] },
  { id: "boerderij", name: "Boerderij", subjects: ["tractor", "koe", "varken", "kip", "schaap", "paard", "maaidorser"], goals: ["dierengeluiden", "eten", "seizoenen"] },
  { id: "dinosaurussen", name: "Dinosaurussen", subjects: ["T-rex", "triceratops", "brachiosaurus", "stegosaurus", "dino-ei"], goals: ["groot en klein", "tellen", "vriendschap"] },
  { id: "dieren", name: "Dieren", subjects: ["olifant", "leeuw", "giraf", "aap", "pinguïn", "walvis", "vlinder"], goals: ["dierengeluiden", "kleuren", "waar wonen dieren"] },
  { id: "liedjes", name: "Leer- en meezingliedjes", subjects: ["kleurenlied", "tellied", "vormenlied", "opruimlied", "tandenpoetslied"], goals: ["kleuren", "tellen", "vormen", "routines"] },
];

/** Franchises, characters and channels we never imitate, also not as "lijkt op". Lower case, matched as whole words. */
export const BLOCKED_FRANCHISES = [
  "paw patrol", "chase", "marshall", "skye", "rubble", "rocky", "zuma", "ryder", "everest",
  // "cars" alone is an ordinary word for our vehicle line; the franchise is caught by its full names.
  "disney cars", "pixar cars", "lightning mcqueen", "mcqueen", "mater", "takel",
  "bluey", "bingo", "peppa", "peppa pig", "george pig", "cocomelon", "pinkfong", "baby shark", "blippi",
  "gecko's garage", "robocar poli", "tayo", "thomas de stoomlocomotief", "thomas the tank engine", "super wings",
  "pj masks", "spidey", "spider-man", "pokémon", "pokemon", "pikachu", "disney", "pixar", "marvel", "mickey", "minnie",
  "frozen", "elsa", "minions", "masha", "ryan's world", "sonic", "mario", "minecraft", "lego", "barbie", "hot wheels",
  "bumba", "k3", "kabouter plop", "mega mindy", "studio 100", "nijntje", "miffy", "dikkie dik", "fireman sam", "brandweerman sam",
];

/** Concepts that copy a franchise without naming it (e.g. a team of rescue puppies with vehicles). */
const LOOKALIKE_CONCEPTS: RegExp[] = [
  /\b(reddings|rescue|hulp)\s*(hondjes|puppies|pups|honden|dogs)\b/i,
  /\b(puppies|pups|hondjes)\b.*\b(brandweer|politie|redding|patrol|patrouille)\b/i,
  /\b(auto|car)s?\b.*\b(ogen|eyes)\b.*\b(race|racen|racewagen)\b/i,
  /\b(blauwe|blue)\s+(hond|heeler|dog)\b.*\b(zus|sister|bingo)\b/i,
];

const UNSAFE: { label: string; pattern: RegExp }[] = [
  { label: "eng of horror", pattern: /\b(eng|enge|spook\w*|horror|scary|creepy|nachtmerrie|zombie|demon|duivel)\b/i },
  { label: "geweld of wapens", pattern: /\b(bloed|blood|wapen\w*|pistool|geweer|gun|kill|doden|vechten|fight|ontploff\w*|explosie)\b/i },
  { label: "gevaarlijk na te doen", pattern: /\b(lucifer\w*|aansteker|vuur maken|stopcontact|medicijn\w*|pillen|klimmen op het dak|alleen de straat over)\b/i },
  { label: "verkoop of klikoproep", pattern: /\b(koop|kopen|buy|shop|korting|link in bio|bestel\w*|promo ?code)\b/i },
  { label: "volwassen inhoud", pattern: /\b(kus\w*|sexy|bier|wijn|alcohol|sigaret\w*|vape)\b/i },
  { label: "sensationele titel", pattern: /(!{2,}|\?{2,}|\b(shock\w*|gone wrong|prank|challenge|3 ?am)\b)/i },
];

export type KidsVideo = {
  themeId: string;
  title: string;
  description: string;
  tags: string[];
  script: string;
  visualPrompts: string[];
  /** Loudness peaks and flashing are measured on the render, not guessed. */
  render: { maxLoudnessLufs: number; flashesPerSecond: number; durationSeconds: number };
};

const words = (s: string) => ` ${s.toLowerCase().replace(/[^\p{L}\p{N}'\s-]/gu, " ").replace(/\s+/g, " ")} `;

/** KINDERPOORT. Returns every reason to block; an empty list is the only way through. */
export function kidsGate(v: KidsVideo): string[] {
  const reasons: string[] = [];
  const all = [v.title, v.description, v.tags.join(" "), v.script, v.visualPrompts.join(" ")].join(" \n ");
  const w = words(all);
  if (!KIDS_THEMES.some(t => t.id === v.themeId)) reasons.push("thema staat niet in de lijst met generieke thema's");
  for (const f of BLOCKED_FRANCHISES) if (w.includes(` ${f} `)) reasons.push(`bestaande franchise of figuur: "${f}"`);
  for (const p of LOOKALIKE_CONCEPTS) if (p.test(all)) { reasons.push("concept lijkt op een bestaande franchise"); break; }
  for (const u of UNSAFE) if (u.pattern.test(all)) reasons.push(`niet geschikt voor kinderen: ${u.label}`);
  if (v.render.maxLoudnessLufs > -14) reasons.push("geluid te luid (boven -14 LUFS)");
  if (v.render.flashesPerSecond >= 3) reasons.push("te veel flitsen (3 of meer per seconde)");
  if (v.render.durationSeconds < 15) reasons.push("te kort voor een volwaardige kindervideo");
  if (v.title.length > 70) reasons.push("titel te lang voor kinderen (max. 70 tekens)");
  return reasons;
}
