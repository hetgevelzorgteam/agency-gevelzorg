// Maakt per video de stem (Piper, Vlaamse stem rdh, lokaal en gratis) en het ondertitelbestand.
// Elke regel wordt apart ingesproken; de lengte van elk stuk bepaalt wanneer de ondertitel verschijnt. Zo vallen stem en tekst altijd samen.
// Gebruik: node stem.mjs fb01 [fb02 ...]   (of "alles")
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { VIDEOS } from "./scripts.mjs";

const MAP = path.dirname(fileURLToPath(import.meta.url));
const PIPER = path.join(MAP, "piper", "piper", "piper.exe");
const MODEL = path.join(MAP, "piper", "nl_BE-rdh-medium.onnx");
export const BEGIN = 0.3, PAUZE = 0.55, NA = 2.2; // seconden stilte voor, tussen en na de regels

// Uitspraak: alleen wat de stem hoort, de ondertitel blijft gewoon.
const uitspraak = (t) => t.replace(/PunchSite/g, "Punsj sajt").replace(/punchsite punt be/gi, "punsj sajt punt bee").replace(/\b3D\b/g, "drie dee").replace(/\bbtw\b/g, "bee tee wee");

function leesWav(bestand) {
  const buf = readFileSync(bestand);
  let p = 12, fmt, data;
  while (p + 8 <= buf.length) {
    const naam = buf.toString("ascii", p, p + 4), lengte = buf.readUInt32LE(p + 4);
    if (naam === "fmt ") fmt = buf.subarray(p + 8, p + 8 + lengte);
    if (naam === "data") { data = buf.subarray(p + 8, Math.min(buf.length, p + 8 + lengte)); break; }
    p += 8 + lengte + (lengte % 2);
  }
  return { hz: fmt.readUInt32LE(4), data };
}
function schrijfWav(bestand, hz, pcm) {
  const kop = Buffer.alloc(44);
  kop.write("RIFF", 0); kop.writeUInt32LE(36 + pcm.length, 4); kop.write("WAVE", 8); kop.write("fmt ", 12);
  kop.writeUInt32LE(16, 16); kop.writeUInt16LE(1, 20); kop.writeUInt16LE(1, 22); kop.writeUInt32LE(hz, 24);
  kop.writeUInt32LE(hz * 2, 28); kop.writeUInt16LE(2, 32); kop.writeUInt16LE(16, 34); kop.write("data", 36); kop.writeUInt32LE(pcm.length, 40);
  writeFileSync(bestand, Buffer.concat([kop, pcm]));
}
// Knipt stilte aan begin en einde van een stuk weg, zodat de ondertitel precies met de stem begint.
function knip(data) {
  const n = data.length / 2, drempel = 500, rand = 0.04 * 22050;
  let a = 0, b = n - 1;
  while (a < n && Math.abs(data.readInt16LE(a * 2)) < drempel) a++;
  while (b > a && Math.abs(data.readInt16LE(b * 2)) < drempel) b--;
  a = Math.max(0, a - rand); b = Math.min(n - 1, b + rand);
  return data.subarray(Math.floor(a) * 2, Math.floor(b + 1) * 2);
}
const tijd = (s) => { const ms = Math.round(s * 1000); const d = (x, l = 2) => String(x).padStart(l, "0");
  return `${d(Math.floor(ms / 3600000))}:${d(Math.floor(ms / 60000) % 60)}:${d(Math.floor(ms / 1000) % 60)},${d(ms % 1000, 3)}`; };

export function maakStem(video) {
  const werk = path.join(MAP, "werk", video.id);
  mkdirSync(werk, { recursive: true });
  let hz = 22050, t = BEGIN;
  const stukken = [Buffer.alloc(Math.round(BEGIN * hz) * 2)], regels = [];
  for (const [i, [zeg, toon, beeld]] of video.regels.entries()) {
    const wav = path.join(werk, `${i + 1}.wav`);
    let r;
    for (let poging = 1; poging <= 4; poging++) { // weinig vrij geheugen op deze pc: even wachten en opnieuw
      r = spawnSync(PIPER, ["-m", MODEL, "-f", wav, "--length_scale", "1.1", "--sentence_silence", "0.2", "-q"], { input: uitspraak(zeg), encoding: "utf8" });
      if (r.status === 0) break;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 3000 * poging);
    }
    if (r.status !== 0) throw new Error(`Piper faalde bij ${video.id} regel ${i + 1}: ${r.stderr}`);
    const w = leesWav(wav); hz = w.hz;
    const pcm = knip(w.data), duur = pcm.length / 2 / hz;
    regels.push({ van: t, tot: t + duur, toon, beeld });
    stukken.push(pcm, Buffer.alloc(Math.round((i === video.regels.length - 1 ? NA : PAUZE) * hz) * 2));
    t += duur + (i === video.regels.length - 1 ? NA : PAUZE);
  }
  // te kort voor het platform? dan blijft het slotbeeld (punchsite.be) langer staan, met stilte
  const minimum = video.platform === "Facebook" ? 20.6 : 15.6;
  if (t < minimum) { stukken.push(Buffer.alloc(Math.round((minimum - t) * hz) * 2)); t = minimum; }
  const uit = path.join(werk, "stem.wav");
  schrijfWav(uit, hz, Buffer.concat(stukken));
  const tijdlijn = { id: video.id, duur: +t.toFixed(3), regels };
  writeFileSync(path.join(werk, "tijdlijn.json"), JSON.stringify(tijdlijn, null, 1));
  return tijdlijn;
}

export function srt(tijdlijn) {
  return tijdlijn.regels.map((r, i) => `${i + 1}\n${tijd(r.van)} --> ${tijd(i + 1 < tijdlijn.regels.length ? Math.max(r.tot + 0.15, tijdlijn.regels[i + 1].van - 0.05) : tijdlijn.duur - 0.2)}\n${r.toon}\n`).join("\n");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const ids = process.argv.slice(2);
  for (const v of VIDEOS.filter((v) => ids.includes("alles") || ids.includes(v.id))) {
    const t = maakStem(v);
    console.log(`${v.id}: ${t.duur.toFixed(1)} s, ${t.regels.length} regels`);
  }
}
