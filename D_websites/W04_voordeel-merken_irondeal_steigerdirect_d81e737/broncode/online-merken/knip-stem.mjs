// Knipt één opname met alle zeven zinnen (WAV, 16 bit) op de lange pauzes in stem/1.wav tot 7.wav.
// Gebruik: node online-merken/knip-stem.mjs opname.wav        (voeg --ai toe voor een AI-stem)
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ZINNEN } from "./film.mjs";

const bron = process.argv[2];
if (!bron) throw new Error("Geef het WAV-bestand op.");
const buf = await readFile(bron);
if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") throw new Error("Geen WAV-bestand.");
let fmt, data;
for (let p = 12; p + 8 <= buf.length;) {
  const naam = buf.toString("ascii", p, p + 4), lengte = buf.readUInt32LE(p + 4);
  if (naam === "fmt ") fmt = buf.subarray(p + 8, p + 8 + lengte);
  if (naam === "data") data = buf.subarray(p + 8, Math.min(p + 8 + lengte, buf.length));
  p += 8 + lengte + (lengte % 2);
}
if (!fmt || !data || fmt.readUInt16LE(0) !== 1 || fmt.readUInt16LE(14) !== 16) throw new Error("Alleen 16 bit PCM.");
const kanalen = fmt.readUInt16LE(2), hz = fmt.readUInt32LE(4), blok = kanalen * 2;
const frames = Math.floor(data.length / blok), stap = Math.round(hz / 100); // vensters van 10 ms

const sterkte = [];
for (let f = 0; f < frames; f += stap) {
  let som = 0, n = 0;
  for (let i = f; i < Math.min(f + stap, frames); i++, n++) som += (data.readInt16LE(i * blok) / 32768) ** 2;
  sterkte.push(Math.sqrt(som / n));
}
const drempel = Math.max(...sterkte) * 0.03;
const eerste = sterkte.findIndex((s) => s > drempel), laatste = sterkte.findLastIndex((s) => s > drempel);
const pauzes = [];
for (let i = eerste, begin = -1; i <= laatste; i++) {
  if (sterkte[i] <= drempel) { if (begin < 0) begin = i; }
  else if (begin >= 0) { pauzes.push({ begin, eind: i, lengte: i - begin }); begin = -1; }
}
const gesorteerd = [...pauzes].sort((a, b) => b.lengte - a.lengte);
const nodig = ZINNEN.length - 1;
if (gesorteerd.length < nodig) throw new Error("Te weinig pauzes gevonden: " + gesorteerd.length);
const sneden = gesorteerd.slice(0, nodig).sort((a, b) => a.begin - b.begin);
const delen = Array.from({ length: ZINNEN.length }, (_, i) => [i ? sneden[i - 1].eind : eerste, i < nodig ? sneden[i].begin : laatste + 1]);

// Controle: elke zin hoort ongeveer even snel uitgesproken te zijn. Een verkeerde knip valt dan op.
const duur = delen.map(([a, b]) => (b - a) / 100);
const tempo = duur.map((d, i) => ZINNEN[i].length / d);
const midden = [...tempo].sort((a, b) => a - b)[Math.floor(tempo.length / 2)];
console.log("pauzes gekozen (s):", sneden.map((s) => (s.lengte / 100).toFixed(2)).join(" "), "| grootste andere:", ((gesorteerd[nodig]?.lengte || 0) / 100).toFixed(2));
duur.forEach((d, i) => console.log(`zin ${i + 1}: ${d.toFixed(2)} s, ${tempo[i].toFixed(1)} tekens per s`));
if (tempo.some((t) => t < midden * 0.65 || t > midden * 1.5)) throw new Error("De knippen kloppen niet met de zinnen. Niets geschreven.");

const map = fileURLToPath(new URL("./stem/", import.meta.url));
await mkdir(map, { recursive: true });
for (const [i, [a, b]] of delen.entries()) {
  // Iets lucht voor en na, met een korte in- en uitloop tegen klikjes.
  const van = Math.max(0, (a - 8) * stap), tot = Math.min(frames, (b + 18) * stap);
  const stuk = Buffer.from(data.subarray(van * blok, tot * blok));
  const loop = Math.round(hz * 0.01), n = stuk.length / blok;
  for (let k = 0; k < loop && k < n; k++) for (const frame of [k, n - 1 - k]) for (let c = 0; c < kanalen; c++)
    stuk.writeInt16LE(Math.round(stuk.readInt16LE(frame * blok + c * 2) * (k / loop)), frame * blok + c * 2);
  const kop = Buffer.alloc(44);
  kop.write("RIFF", 0); kop.writeUInt32LE(36 + stuk.length, 4); kop.write("WAVEfmt ", 8); kop.writeUInt32LE(16, 16); kop.writeUInt16LE(1, 20);
  kop.writeUInt16LE(kanalen, 22); kop.writeUInt32LE(hz, 24); kop.writeUInt32LE(hz * blok, 28); kop.writeUInt16LE(blok, 32); kop.writeUInt16LE(16, 34);
  kop.write("data", 36); kop.writeUInt32LE(stuk.length, 40);
  for (const ext of [".mp3", ".m4a"]) await rm(path.join(map, i + 1 + ext), { force: true });
  await writeFile(path.join(map, i + 1 + ".wav"), Buffer.concat([kop, stuk]));
}
if (process.argv.includes("--ai")) await writeFile(path.join(map, "bron.txt"), "ai\n");
else await rm(path.join(map, "bron.txt"), { force: true });
console.log("Geschreven in " + map);
