// Spreekt teksten in met een OpenAI-stem (gpt-4o-mini-tts). Start via stem-openai.ps1: die vraagt de sleutel verborgen.
// Gebruik: node stem-openai.mjs <opdrachten.json>   met [{ "stem": "marin", "tekst": "...", "uit": "pad/zonder-extensie" }]
// Kost ongeveer USD 0,015 per minuut gesproken tekst. Niets wordt bewaard behalve de mp3's.
import { readFile, writeFile } from "node:fs/promises";

export const UITLEG = "Spreek Belgisch Nederlands met een zachte, Vlaamse tongval, zoals iemand uit Gent of Antwerpen die rustig praat. " +
  "Klink als een echte, vriendelijke mens die iets kort uitlegt aan een zelfstandige: warm, ontspannen, vlot, met natuurlijke kleine pauzes en lichte variatie in toon. " +
  "Geen reclamestem, niet overdreven enthousiast, niet voorlezen. Zeg PunchSite als 'punsj sajt'.";

const sleutel = process.env.OPENAI_API_KEY;
if (!sleutel) throw new Error("Geen sleutel. Start stem-openai.ps1.");
const opdrachten = JSON.parse(await readFile(process.argv[2], "utf8"));

for (const [i, o] of opdrachten.entries()) {
  const antwoord = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: { Authorization: "Bearer " + sleutel, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "gpt-4o-mini-tts", voice: o.stem, input: o.tekst, response_format: "mp3", instructions: o.uitleg || UITLEG }),
  });
  if (!antwoord.ok) {
    const code = (await antwoord.json().catch(() => ({})))?.error?.code || "";
    const uitleg = antwoord.status === 401 ? "De sleutel werkt niet. Maak een nieuwe en plak ze volledig."
      : code === "insufficient_quota" ? "Er staat geen tegoed op uw OpenAI-account. Er is niets aangekocht."
      : antwoord.status === 403 || antwoord.status === 404 ? "Deze sleutel mag geen spraak maken. Geef ze toegang tot Audio."
      : "OpenAI gaf een fout. Probeer later opnieuw.";
    console.error(`${uitleg} (${i + 1} van ${opdrachten.length}, ${antwoord.status} ${code})`);
    process.exit(1);
  }
  await writeFile(o.uit + ".mp3", Buffer.from(await antwoord.arrayBuffer()));
  console.log(`${i + 1} van ${opdrachten.length} klaar: ${o.uit}.mp3`);
}
