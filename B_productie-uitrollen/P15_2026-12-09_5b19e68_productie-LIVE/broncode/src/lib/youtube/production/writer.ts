// YouTube-afdeling, productie: de schrijver voor pijplijn B (verhaalseries) en C (kindervideo's).
// De AI stelt de tekst voor als strikte JSON; de code legt de regels vast (Part X/Y in de titel, maximaal 150 woorden,
// geen franchises of merken) en weigert een script dat ze breekt. Geen echte personen: de prompt verbiedt het en de
// code weert bekende namen en merken.
import { BLOCKED_FRANCHISES, KIDS_THEMES, type KidsTheme } from "../kids-themes";

export type Lang = "en" | "nl";
export type Sentence = { text: string; imagePrompt: string; searchTerms: string };

export type SeriesPlan = {
  seriesTitle: string; logline: string; visualStyle: string; narratorTone: string;
  parts: { partNumber: number; title: string; beats: string }[];
};
export type StoryScript = { partTitle: string; hook: string; sentences: Sentence[]; description: string; tags: string[] };
export type KidsScript = { title: string; hook: string; sentences: Sentence[]; description: string; tags: string[] };

export const MAX_STORY_WORDS = 150;

const sentenceSchema = {
  type: "object", additionalProperties: false, required: ["text", "imagePrompt", "searchTerms"],
  properties: {
    text: { type: "string", description: "One spoken sentence." },
    imagePrompt: { type: "string", description: "Scene for this sentence: setting, objects, light, camera. No faces, no text, no logos." },
    searchTerms: { type: "string", description: "2 to 4 plain English words to find a public-domain photo of the scene." },
  },
} as const;

export const PLAN_SCHEMA = {
  type: "object", additionalProperties: false, required: ["seriesTitle", "logline", "visualStyle", "narratorTone", "parts"],
  properties: {
    seriesTitle: { type: "string" }, logline: { type: "string" },
    visualStyle: { type: "string", description: "One fixed image style for every frame of the series." },
    narratorTone: { type: "string", description: "How the narrator speaks, for a text-to-speech voice." },
    parts: { type: "array", items: { type: "object", additionalProperties: false, required: ["partNumber", "title", "beats"],
      properties: { partNumber: { type: "integer" }, title: { type: "string" }, beats: { type: "string" } } } },
  },
} as const;

export const SCRIPT_SCHEMA = {
  type: "object", additionalProperties: false, required: ["partTitle", "hook", "sentences", "description", "tags"],
  properties: {
    partTitle: { type: "string" }, hook: { type: "string", description: "On-screen hook, at most 6 words." },
    sentences: { type: "array", items: sentenceSchema },
    description: { type: "string" }, tags: { type: "array", items: { type: "string" } },
  },
} as const;

export const KIDS_SCHEMA = {
  type: "object", additionalProperties: false, required: ["title", "hook", "sentences", "description", "tags"],
  properties: {
    title: { type: "string" }, hook: { type: "string", description: "On-screen opener, at most 5 words." },
    sentences: { type: "array", items: sentenceSchema },
    description: { type: "string" }, tags: { type: "array", items: { type: "string" } },
  },
} as const;

const langName = (l: Lang) => (l === "nl" ? "Dutch (Flemish, natural spoken Dutch)" : "English");
export const partLabel = (lang: Lang, x: number, y: number) => `${lang === "nl" ? "Deel" : "Part"} ${x}/${y}`;

/** Brands and real-world names a fictional story must not use (on top of the franchise list). */
const BRANDS = ["coca-cola", "pepsi", "mcdonald's", "nike", "adidas", "apple", "iphone", "samsung", "google", "tesla", "amazon", "netflix", "tiktok", "instagram", "youtube", "facebook", "ikea", "starbucks"];

export function wordCount(sentences: { text: string }[]) {
  return sentences.reduce((n, s) => n + s.text.trim().split(/\s+/).filter(Boolean).length, 0);
}

const lower = (s: string) => ` ${s.toLowerCase().replace(/[^\p{L}\p{N}'\s-]/gu, " ").replace(/\s+/g, " ")} `;
/** Every franchise or brand word in a text, as whole words. */
export function forbiddenNames(text: string) {
  const w = lower(text);
  return [...BLOCKED_FRANCHISES, ...BRANDS].filter(f => w.includes(` ${f} `));
}

export function planPrompt(input: { premise: string; parts: number; lang: Lang }) {
  return {
    system: [
      "You plan suspenseful, no-face short-form story series for YouTube Shorts, TikTok and Reels.",
      "Fiction only. No real people (living or dead), no real brands, no existing franchises or characters, no real crimes or news events.",
      "No gore, no sexual content, no self-harm, no hate, no dangerous challenges. Tension comes from mystery, not violence.",
      "Visual style must work without visible faces: silhouettes, hands, backs, environments, objects, light and shadow.",
    ].join("\n"),
    user: [
      `Premise: ${input.premise}`,
      `Plan exactly ${input.parts} parts. Part 1 must work on its own. Every part except the last ends on a cliffhanger; the last part resolves it.`,
      `Write titles and beats in ${langName(input.lang)}. visualStyle in English (it goes to an image model).`,
    ].join("\n"),
  };
}

export function partPrompt(input: { plan: SeriesPlan; part: number; previous: string[]; lang: Lang }) {
  const { plan, part } = input; const total = plan.parts.length;
  const p = plan.parts[part - 1];
  return {
    system: [
      "You write one narrated part of a suspense series for vertical short video. Narrator voice-over only, no dialogue tags.",
      "Rules: the FIRST sentence is the hook and must grab attention within 2 seconds. Total at most 130 words (hard limit 150).",
      "7 to 9 sentences. Every sentence is a new beat (new image, new detail or twist) so something changes every 5 to 7 seconds.",
      part < total ? "The last sentence is a cliffhanger." : "The last sentence resolves the mystery with a satisfying twist.",
      "Fiction only: no real people, no real brands, no franchises, no gore. Keep it suitable for a general audience (13+).",
      "imagePrompt in English, one scene per sentence, consistent with the series; never visible faces (silhouettes, hands, backs, objects, places), never text or letters in the image.",
      "Do not write 'Part X/Y' anywhere: the system adds it.",
    ].join("\n"),
    user: [
      `Series: ${plan.seriesTitle}. Logline: ${plan.logline}`,
      `Plan: ${plan.parts.map(x => `${x.partNumber}. ${x.title}: ${x.beats}`).join(" | ")}`,
      input.previous.length ? `Already told: ${input.previous.map((t, i) => `Part ${i + 1}: ${t}`).join(" ")}` : "This is the first part.",
      `Write part ${part} of ${total}: ${p?.title}: ${p?.beats}`,
      `Language of text, partTitle, hook, description and tags: ${langName(input.lang)}. description: 1 to 2 sentences, no hashtags. tags: 5 to 8 plain words.`,
    ].join("\n"),
  };
}

export function kidsPrompt(input: { theme: KidsTheme; subject: string; goal: string; lang: Lang }) {
  return {
    system: [
      "You write calm, warm learning videos for preschool children (2 to 5 years) for a Made for Kids channel.",
      "Generic subjects only. Never existing franchises, characters, shows or brands, and nothing that looks like them (no team of rescue puppies, no cars with eyes, no blue dog family).",
      "Vehicles have no faces or eyes. Animals look like friendly cartoon animals. No people in the pictures.",
      "One learning goal. Slow pace, short sentences, lots of repetition (repeat the key words and a small refrain at least 3 times), a happy, positive ending.",
      "Nothing scary, no danger, no violence, no buying or clicking, no loud surprises.",
    ].join("\n"),
    user: [
      `Theme: ${input.theme.name}. Subject: ${input.subject}. Learning goal: ${input.goal}. (Theme words are Dutch; write in ${langName(input.lang)}.)`,
      "12 to 14 short sentences (4 to 10 words each), about 70 to 90 seconds spoken. Include a tiny repeated refrain line.",
      "title: at most 60 characters, no exclamation marks in a row, no question marks in a row. hook: at most 5 words.",
      "imagePrompt in English, one scene per sentence, same cartoon world throughout. Never text or letters in the image.",
      "description: 2 sentences for parents with the learning goal. tags: 5 to 8 plain words.",
    ].join("\n"),
  };
}

/** Hard checks on a story part. Returns reasons; empty means usable. */
export function storyProblems(s: StoryScript) {
  const r: string[] = [];
  const words = wordCount(s.sentences);
  if (words > MAX_STORY_WORDS) r.push(`te lang: ${words} woorden (max. ${MAX_STORY_WORDS})`);
  if (s.sentences.length < 4) r.push("te weinig zinnen");
  if (s.sentences.some(x => !x.text.trim() || !x.imagePrompt.trim())) r.push("zin of beeldprompt leeg");
  const names = forbiddenNames([s.partTitle, s.hook, s.description, s.tags.join(" "), ...s.sentences.map(x => x.text + " " + x.imagePrompt)].join(" "));
  if (names.length) r.push("merk of franchise: " + names.join(", "));
  return r;
}

export function kidsProblems(s: KidsScript) {
  const r: string[] = [];
  if (s.sentences.length < 6) r.push("te weinig zinnen");
  if (s.sentences.some(x => !x.text.trim() || !x.imagePrompt.trim())) r.push("zin of beeldprompt leeg");
  return r;
}

/** Deterministic pick of subject and goal, so two runs on one day vary by index, not by chance. */
export function pickKids(themeId: string, index: number) {
  const theme = KIDS_THEMES.find(t => t.id === themeId);
  if (!theme) throw new Error("Onbekend kinderthema: " + themeId);
  return { theme, subject: theme.subjects[index % theme.subjects.length], goal: theme.goals[index % theme.goals.length] };
}

/** Evergreen premises for pipeline B until the Trend Scout feeds real ones. All fiction, no real people. */
export const STORY_PREMISES = [
  "A night-shift lighthouse keeper starts receiving radio calls from a ship that sank forty years ago, and the calls predict tomorrow's weather exactly.",
  "A woman renting an old apartment finds a door behind the wallpaper that was not on any floor plan, with fresh footprints in the dust on the other side.",
  "A delivery driver keeps getting orders for an address that does not exist on the map, each order signed with his own handwriting.",
  "A night guard at an empty museum notices that one painting changes a little every night, as if someone inside it is getting closer.",
  "A hiker finds a trail camera in the woods whose photos are dated next week.",
];
