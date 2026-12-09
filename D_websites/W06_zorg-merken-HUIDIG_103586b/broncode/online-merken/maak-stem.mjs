// Spreekt de zeven zinnen van de film in met een AI-stem van OpenAI en bewaart ze in online-merken/stem/.
// Start via maak-stem.ps1: die vraagt de sleutel verborgen en geeft hem alleen aan dit proces door.
// Let op: OpenAI stopt model gpt-4o-mini-tts op 6 januari 2027. De bestanden blijven daarna gewoon werken.
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ZINNEN } from "./film.mjs";

const sleutel = process.env.OPENAI_API_KEY;
if (!sleutel) throw new Error("Geen sleutel. Start maak-stem.ps1.");
const stem = process.argv[2] || "marin"; // andere goede keuze: cedar (mannelijker)
const map = fileURLToPath(new URL("./stem/", import.meta.url));

const geluiden = [];
for (const [i, zin] of ZINNEN.entries()) {
  const antwoord = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: { Authorization: "Bearer " + sleutel, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-4o-mini-tts", voice: stem, input: zin, response_format: "mp3",
      instructions: "Spreek Belgisch Nederlands met een zachte Vlaamse tongval. Klink als een echte, vriendelijke mens die iets uitlegt aan een zelfstandige: warm, ontspannen, vlot, met natuurlijke pauzes. Geen reclamestem.",
    }),
  });
  if (!antwoord.ok) {
    const code = (await antwoord.json().catch(() => ({})))?.error?.code || "";
    const uitleg = antwoord.status === 401 ? "De sleutel werkt niet. Maak een nieuwe en plak ze volledig."
      : code === "insufficient_quota" ? "Er staat geen tegoed op uw OpenAI-account. Er is niets aangekocht."
      : antwoord.status === 403 || antwoord.status === 404 ? "Deze sleutel mag geen spraak maken. Geef ze toegang tot Audio (of alle rechten)."
      : "OpenAI gaf een fout. Probeer later opnieuw.";
    console.error(`${uitleg} (zin ${i + 1}, ${antwoord.status} ${code})`);
    process.exit(1);
  }
  geluiden.push(Buffer.from(await antwoord.arrayBuffer()));
  console.log(`zin ${i + 1} van ${ZINNEN.length} klaar`);
}

// Pas schrijven als alle zinnen gelukt zijn, zodat er nooit een halve reeks staat.
await mkdir(map, { recursive: true });
for (const [i, geluid] of geluiden.entries()) {
  for (const ext of [".m4a", ".wav"]) await rm(path.join(map, i + 1 + ext), { force: true });
  await writeFile(path.join(map, i + 1 + ".mp3"), geluid);
}
await writeFile(path.join(map, "bron.txt"), "ai\n");
console.log("Klaar: " + map);
