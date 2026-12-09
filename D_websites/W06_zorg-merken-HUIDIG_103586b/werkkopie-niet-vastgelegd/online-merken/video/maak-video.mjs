// Maakt de PunchSite-video's één voor één: stem (stem.mjs), opname in Chrome zonder venster (render.html), controle (controle.html).
// Gebruik: node maak-video.mjs fb01 fb02 ...  | alles | --proef fb01 2,6,12 (alleen stilstaande beelden) | --controle fb01
// Werkt video per video en sluit Chrome telkens af: deze pc heeft weinig vrij geheugen.
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { VIDEOS as REEKS1, VRIJ } from "./scripts.mjs";
import { VIDEOS2 } from "./scripts2.mjs";
import { VIDEOS3 } from "./scripts3.mjs";
import { VIDEOS4 } from "./scripts4.mjs";
const VIDEOS = [...REEKS1, ...VIDEOS2.map((v) => ({ ...v, map: "reeks2/" + v.platform.toLowerCase() })), ...VIDEOS3, ...VIDEOS4];
import { maakStem, srt } from "./stem.mjs";
import { pakketNaarMp4 } from "./mp4.mjs";

const MAP = path.dirname(fileURLToPath(import.meta.url));
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PROFIELEN = path.join(process.env.TEMP, "punchsite-video-chrome");
let teller = 0;
const weg = (p) => { try { rmSync(p, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 }); } catch {} };
const UITMAP = (v) => path.join(MAP, v.map || v.platform.toLowerCase());
const WEBPAD = (v) => "/" + (v.map || v.platform.toLowerCase());
const SOORT = { ".html": "text/html; charset=utf-8", ".json": "application/json", ".wav": "audio/wav", ".mp4": "video/mp4", ".jpg": "image/jpeg" };

let wachter = null; // { klaar(id, wat), fout(tekst) }
const lees = (req) => new Promise((ok) => { const d = []; req.on("data", (b) => d.push(b)); req.on("end", () => ok(Buffer.concat(d))); });
const server = createServer(async (req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  if (req.method === "POST") {
    const body = await lees(req); res.end("ok");
    const [, soort, id, extra] = url.split("/");
    if (soort === "opslaan") { writeFileSync(path.join(MAP, "werk", id, "pakket.bin"), body); wachter?.klaar("opname"); }
    if (soort === "beeld") { const m = path.join(MAP, "werk", id, "beelden"); mkdirSync(m, { recursive: true }); writeFileSync(path.join(m, `${extra}.${body[0] === 0x89 ? "png" : "jpg"}`), body); }
    if (soort === "klaar") wachter?.klaar("proef");
    if (soort === "rapport") { writeFileSync(path.join(MAP, "werk", id, "controle.json"), body); wachter?.klaar("controle"); }
    if (soort === "fout") wachter?.fout(body.toString());
    return;
  }
  if (url === "/videos.json") return res.writeHead(200, { "Content-Type": SOORT[".json"] }), res.end(JSON.stringify(VIDEOS.map(({ id, platform, formaat }) => ({ id, platform, formaat }))));
  if (url === "/materiaal.json") return res.writeHead(200, { "Content-Type": SOORT[".json"] }), res.end(JSON.stringify(existsSync(path.join(MAP, "materiaal")) ? readdirSync(path.join(MAP, "materiaal")) : []));
  if (url === "/vrij.json") return res.writeHead(200, { "Content-Type": SOORT[".json"] }), res.end(JSON.stringify(VRIJ));
  const bestand = path.join(MAP, path.normalize(url).replace(/^([\\/])+/, ""));
  if (!bestand.startsWith(MAP) || !existsSync(bestand) || statSync(bestand).isDirectory()) return res.writeHead(404), res.end();
  res.writeHead(200, { "Content-Type": SOORT[path.extname(bestand)] || "application/octet-stream" }); res.end(readFileSync(bestand));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const POORT = server.address().port;

function chrome(pagina, wat, maxSec) {
  return new Promise((ok, nee) => {
    const PROFIEL = path.join(PROFIELEN, `${process.pid}-${++teller}`);
    const p = spawn(CHROME, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-background-networking",
      "--disable-sync", "--mute-audio", "--autoplay-policy=no-user-gesture-required", "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
      "--js-flags=--max-old-space-size=256", `--user-data-dir=${PROFIEL}`, "--window-size=600,600", `http://127.0.0.1:${POORT}/${pagina}`], { stdio: "ignore" });
    const stop = (fn, a) => { clearTimeout(klok); wachter = null; spawnSync("taskkill", ["/PID", String(p.pid), "/T", "/F"], { stdio: "ignore" }); setTimeout(() => { weg(PROFIEL); fn(a); }, 2000); };
    const klok = setTimeout(() => stop(nee, new Error(`${pagina}: geen antwoord binnen ${maxSec} s`)), maxSec * 1000);
    wachter = { klaar: (w) => w === wat && stop(ok), fout: (t) => stop(nee, new Error(t)) };
  });
}

const tekstbestand = (v) => [`${v.id} | ${v.platform} | ${v.formaat}`, `Haak: ${v.haak}`, "", "Gesproken tekst:", ...v.regels.map(([zeg]) => zeg), "", "Tekst in beeld:", ...v.regels.map(([, toon]) => toon.replace(/\n/g, " ")), ""].join("\r\n");

async function controle(v) {
  const tl = JSON.parse(readFileSync(path.join(MAP, "werk", v.id, "tijdlijn.json"), "utf8"));
  const tijden = [0.6, ...tl.regels.map((r) => +((r.van + r.tot) / 2).toFixed(2))];
  rmSync(path.join(MAP, "werk", v.id, "beelden"), { recursive: true, force: true });
  await chrome(`controle.html?id=${v.id}&pad=${WEBPAD(v)}/${v.id}.mp4&t=${tijden.join(",")}`, "controle", 150);
  const r = JSON.parse(readFileSync(path.join(MAP, "werk", v.id, "controle.json"), "utf8"));
  const [bw, bh] = v.formaat === "9:16" ? [1080, 1920] : [1080, 1080];
  const [min, max] = v.platform === "Facebook" ? [20, 40] : [15, v.platform === "TikTok" ? 35 : 30];
  const fouten = [];
  if (r.w !== bw || r.h !== bh) fouten.push(`formaat ${r.w}x${r.h}`);
  if (r.duur < min || r.duur > max + 0.5) fouten.push(`duur ${r.duur.toFixed(1)} s buiten ${min} tot ${max}`);
  if (Math.abs(r.duur - tl.duur) > 0.8) fouten.push(`duur wijkt af van tijdlijn (${tl.duur})`);
  if (!r.beweging || r.beweging.anders < 40) fouten.push(`te weinig beweging (${JSON.stringify(r.beweging)})`);
  const verschuiving = r.eersteStemOpname - r.eersteStemTijdlijn;
  if (Math.abs(verschuiving) > 0.2) fouten.push(`stem verschoven ${verschuiving.toFixed(2)} s`);
  for (const g of r.regels) if (g.stem < 0.03 || g.stilte > g.stem * 0.35) fouten.push(`regel ${g.i}: stem ${g.stem}, stilte ${g.stilte}`);
  return { ...r, verschuiving, fouten };
}

async function maak(v) {
  const t0 = Date.now();
  const tl = maakStem(v);
  await chrome(`render.html?id=${v.id}${process.env.BITRATE ? "&br=" + process.env.BITRATE : ""}`, "opname", Math.ceil(tl.duur * 10) + 120);
  mkdirSync(UITMAP(v), { recursive: true });
  const pakket = path.join(MAP, "werk", v.id, "pakket.bin"), m = pakketNaarMp4(readFileSync(pakket), path.join(UITMAP(v), v.id + ".mp4")); weg(pakket);
  writeFileSync(path.join(UITMAP(v), v.id + ".srt"), srt(tl), "utf8");
  writeFileSync(path.join(UITMAP(v), v.id + ".txt"), tekstbestand(v), "utf8");
  const c = await controle(v);
  const fps = m.beelden / m.videoDuur;
  if (Math.abs(m.audioDuur - m.videoDuur) > 0.4) c.fouten.push(`beeld ${m.videoDuur.toFixed(2)} s, stem ${m.audioDuur.toFixed(2)} s`);
  if (fps < 24) c.fouten.push(`maar ${fps.toFixed(1)} beelden per seconde`);
  c.fps = +fps.toFixed(1);
  writeFileSync(path.join(MAP, "werk", v.id, "controle.json"), JSON.stringify(c, null, 1));
  console.log(`${v.id}: ${c.duur.toFixed(1)} s, ${c.w}x${c.h}, ${c.fps} fps, stem ${c.verschuiving >= 0 ? "+" : ""}${c.verschuiving.toFixed(2)} s, ${c.fouten.length ? "FOUT: " + c.fouten.join("; ") : "goed"} (${Math.round((Date.now() - t0) / 1000)} s)`);
  return c;
}

const arg = process.argv.slice(2);
try {
  if (arg[0] === "--proef") { const v = VIDEOS.find((v) => v.id === arg[1]); if (!existsSync(path.join(MAP, "werk", v.id, "tijdlijn.json"))) maakStem(v);
    await chrome(`render.html?id=${v.id}&proef=${arg[2]}`, "proef", 60); console.log("beelden in werk/" + v.id + "/beelden"); }
  else if (arg[0] === "--controle") { for (const id of arg.slice(1)) { const c = await controle(VIDEOS.find((v) => v.id === id)); console.log(id, JSON.stringify(c)); } }
  else for (const v of VIDEOS.filter((v) => arg.includes("alles") || arg.includes(v.id))) await maak(v);
} finally { server.close(); weg(PROFIELEN); }
