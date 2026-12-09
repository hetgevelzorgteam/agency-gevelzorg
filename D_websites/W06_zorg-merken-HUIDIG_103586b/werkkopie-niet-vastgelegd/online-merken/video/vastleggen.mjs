// Legt beeldmateriaal vast van de EIGEN sites (lokale bouw in Zorg-merken/dist, niet de live sites): volledige pagina's
// op laptop en gsm, de PunchSite-film en 3D als beeldreeks, en het bestelformulier dat ingevuld wordt (nooit verzonden).
// Gebruik: node vastleggen.mjs [opdracht ...]   (zonder opdracht: alles)   Uitvoer: video/materiaal/<naam>/
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MAP = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(MAP, "..", "..", "dist");
const UIT = path.join(MAP, "materiaal");
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const SOORT = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".json": "application/json",
  ".woff2": "font/woff2", ".woff": "font/woff", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".mp3": "audio/mpeg" };

// EÃ©n server voor alle merken: <merk>.localhost:poort wijst naar dist/<merk> (zoals cleanUrls op Vercel).
const server = createServer((req, res) => {
  // punchsite: verse eigen bouw in werk/dist (actuele prijzen), andere merken uit Zorg-merken/dist
  const merk = (req.headers.host || "").split(".")[0], vers = path.join(MAP, "werk", "dist", merk), demo = path.join(MAP, "werk", "demo", merk), basis = existsSync(demo) ? demo : existsSync(vers) ? vers : path.join(DIST, merk);
  if (req.method !== "GET" || !existsSync(basis)) { res.writeHead(404); return res.end(); }
  let p = decodeURIComponent(req.url.split("?")[0]);
  const kandidaten = [p, p + ".html", path.join(p, "index.html")].map((k) => path.join(basis, path.normalize(k)));
  const f = kandidaten.find((k) => k.startsWith(basis) && existsSync(k) && statSync(k).isFile());
  if (!f) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": SOORT[path.extname(f)] || "application/octet-stream" }); res.end(readFileSync(f));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const POORT = server.address().port;
const url = (merk, pad = "/") => merk.includes(".") ? `https://${merk}${pad}` : `http://${merk}.localhost:${POORT}${pad}`; // met punt: live eigen site

// --- minimale CDP-koppeling ---
async function startChrome() {
  const profiel = path.join(process.env.TEMP, "punchsite-vastleggen", String(process.pid));
  rmSync(profiel, { recursive: true, force: true });
  const p = spawn(CHROME, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-sync",
    "--disable-background-networking", "--mute-audio", "--hide-scrollbars", "--remote-debugging-port=0", `--user-data-dir=${profiel}`, "about:blank"], { stdio: "ignore" });
  const poortBestand = path.join(profiel, "DevToolsActivePort");
  for (let i = 0; i < 100 && !existsSync(poortBestand); i++) await new Promise((ok) => setTimeout(ok, 200));
  const poort = readFileSync(poortBestand, "utf8").split("\n")[0];
  const doelen = await (await fetch(`http://127.0.0.1:${poort}/json`)).json();
  const ws = new WebSocket(doelen.find((d) => d.type === "page").webSocketDebuggerUrl);
  await new Promise((ok) => ws.addEventListener("open", ok, { once: true }));
  let nr = 0; const wachtend = new Map(), luisteraars = [];
  ws.addEventListener("message", (e) => { const m = JSON.parse(e.data);
    if (m.id && wachtend.has(m.id)) { const [ok, nee] = wachtend.get(m.id); wachtend.delete(m.id); m.error ? nee(new Error(m.error.message)) : ok(m.result); }
    else if (m.method) luisteraars.forEach((l) => l(m)); });
  const zend = (method, params = {}) => new Promise((ok, nee) => { const id = ++nr; wachtend.set(id, [ok, nee]); ws.send(JSON.stringify({ id, method, params })); });
  const opEvent = (naam) => new Promise((ok) => { const l = (m) => { if (m.method === naam) { luisteraars.splice(luisteraars.indexOf(l), 1); ok(m.params); } }; luisteraars.push(l); });
  await zend("Page.enable"); await zend("Runtime.enable");
  const stop = () => { try { ws.close(); } catch {} spawnSync("taskkill", ["/PID", String(p.pid), "/T", "/F"], { stdio: "ignore" }); setTimeout(() => { try { rmSync(profiel, { recursive: true, force: true, maxRetries: 5 }); } catch {} }, 1500); };
  return { zend, opEvent, stop };
}

const SCHERM = { laptop: { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false }, gsm: { width: 390, height: 844, deviceScaleFactor: 1.5, mobile: true } };
async function open(c, adres, scherm) {
  await c.zend("Emulation.setDeviceMetricsOverride", SCHERM[scherm]);
  await c.zend("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
  const geladen = c.opEvent("Page.loadEventFired"); await c.zend("Page.navigate", { url: adres }); await geladen;
  await c.zend("Runtime.evaluate", { expression: "document.fonts.ready.then(() => true)", awaitPromise: true });
  // toestemmingsbalk (meting): altijd de zuinigste keuze, zodat ze niet in beeld staat
  await c.zend("Runtime.evaluate", { expression: "new Promise(r => setTimeout(() => { document.querySelector('[data-keuze=nee]')?.click(); r(true); }, 400))", awaitPromise: true });
  await new Promise((ok) => setTimeout(ok, 600));
}
const js = (c, expr) => c.zend("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }).then((r) => r.result.value);
const foto = async (c, bestand, clip) => writeFileSync(bestand, Buffer.from((await Promise.race([c.zend("Page.captureScreenshot", { format: "jpeg", quality: 80, ...(clip ? { clip, captureBeyondViewport: true } : {}) }), new Promise((_, nee) => setTimeout(() => nee(new Error("schermafdruk hangt")), 60000))])).data, "base64"));
// virtuele tijd: de pagina loopt precies ms verder, zodat animaties per beeld vloeiend en gelijkmatig zijn
const tik = async (c, ms) => { const klaar = c.opEvent("Emulation.virtualTimeBudgetExpired"); await c.zend("Emulation.setVirtualTimePolicy", { policy: "advance", budget: ms });
  await Promise.race([klaar, new Promise((ok) => setTimeout(ok, 3000))]); }; // vangnet: Chrome meldt het einde soms niet

async function volledigePagina(c, naam, merk, pad, scherm, maxHoogte) {
  await open(c, url(merk, pad), scherm);
  // laat elementen die bij het scrollen binnenkomen alvast verschijnen
  await js(c, "document.querySelectorAll('img').forEach(i => { i.loading = 'eager'; i.decoding = 'sync'; }), true");
  await js(c, `(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); } await Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; setTimeout(r, 3000); }))); scrollTo(0, 0); document.querySelectorAll('[class*=vlieg],[class*=reveal],[class*=binnen]').forEach(e => e.classList.add('zichtbaar','in')); return true; })()`);
  await new Promise((ok) => setTimeout(ok, 800));
  // opruimen voor de foto: zuinigste cookiekeuze, geen telefoonnummers of WhatsApp in beeld, geen zwevende balken
  await js(c, `(() => { [...document.querySelectorAll("button,a")].find((b) => /alleen noodzakelijk|weigeren|enkel noodzakelijk/i.test(b.textContent))?.click();
    document.querySelectorAll("a[href^='tel:'],a[href*='wa.me'],a[href*='whatsapp']").forEach((e) => e.style.visibility = "hidden");
    const tel = /([+]32|0[0-9]{2,3})[ .]?[0-9]{2}[ .]?[0-9]{2}[ .]?[0-9]{2}/; // telefoonnummers in gewone tekst (zonder backslash: dit staat in een template)
    [...document.querySelectorAll("body *")].filter((e) => !e.children.length && tel.test(e.textContent)).forEach((e) => e.style.visibility = "hidden");
    [...document.querySelectorAll("body *")].filter((e) => getComputedStyle(e).position === "fixed" && !e.matches(".strook,.s")).forEach((e) => e.style.display = "none");
    return true; })()`);
  await new Promise((ok) => setTimeout(ok, 500));
  const hoogte = Math.min(maxHoogte, await js(c, "document.documentElement.scrollHeight"));
  const m = path.join(UIT, naam); mkdirSync(m, { recursive: true });
  await foto(c, path.join(m, "pagina.jpg"), { x: 0, y: 0, width: SCHERM[scherm].width, height: hoogte, scale: 1 });
  writeFileSync(path.join(m, "info.json"), JSON.stringify({ merk, pad, scherm, breedte: SCHERM[scherm].width, hoogte, schaal: SCHERM[scherm].deviceScaleFactor }));
  console.log(`${naam}: ${hoogte} px`);
}

async function reeks(c, naam, merk, pad, scherm, { voor, seconden, fps = 15, stappen, echt = false }) {
  await open(c, url(merk, pad), scherm);
  if (voor) await js(c, voor);
  const m = path.join(UIT, naam); rmSync(m, { recursive: true, force: true }); mkdirSync(m, { recursive: true });
  if (!echt) await c.zend("Emulation.setVirtualTimePolicy", { policy: "pause" }); // echt: gewone klok (formulier), anders virtuele tijd
  let n = 0;
  const neem = async () => { await foto(c, path.join(m, String(n++).padStart(4, "0") + ".jpg")); if (n % 20 === 0) console.log(`${naam}: ${n} beelden, ${new Date().toLocaleTimeString()}`); };
  if (stappen) for (const s of stappen) { if (s.js) await js(c, s.js); for (let i = 0; i < (s.beelden || 1); i++) { await (echt ? new Promise((ok) => setTimeout(ok, 40)) : tik(c, 1000 / fps)); await neem(); } }
  else for (let i = 0; i < seconden * fps; i++) { await tik(c, 1000 / fps); await neem(); }
  writeFileSync(path.join(m, "info.json"), JSON.stringify({ merk, pad, scherm, fps, beelden: n, breedte: SCHERM[scherm].width * SCHERM[scherm].deviceScaleFactor, hoogte: SCHERM[scherm].height * SCHERM[scherm].deviceScaleFactor }));
  console.log(`${naam}: ${n} beelden`);
}

// Het bestelformulier invullen met een duidelijk verzonnen voorbeeldzaak. Geen adres, geen echte gegevens, nooit verzenden.
const typ = (sel, tekst, perStap) => {
  const stukken = []; for (let i = perStap; i < tekst.length + perStap; i += perStap) stukken.push(tekst.slice(0, i));
  return stukken.map((t) => ({ js: `(() => { const e = document.querySelector(${JSON.stringify(sel)}); e.value = ${JSON.stringify(t)}; e.dispatchEvent(new Event('input', {bubbles:true})); return true; })()`, beelden: 1 }));
};
const naar = (sel, extra = 0) => ({ js: `(() => { const e = document.querySelector(${JSON.stringify(sel)}); scrollTo({ top: e.getBoundingClientRect().top + scrollY - 140 + ${extra}, behavior: 'instant' }); return true; })()`, beelden: 8 });
const klik = (sel) => ({ js: `(() => { const e = document.querySelector(${JSON.stringify(sel)}); e.click(); e.dispatchEvent(new Event('change', {bubbles:true})); return true; })()`, beelden: 10 });
const zacht = (van, tot, beelden) => Array.from({ length: beelden }, (_, i) => ({ js: `scrollTo(0, ${Math.round(van + (tot - van) * (1 - Math.cos(Math.PI * (i + 1) / beelden)) / 2)}), true`, beelden: 1 }));
// Nieuwe bestelpagina (30 nov): stap 1 "Over u", knop Verder, stap 2 pakket en extra's. Nooit "Bestel nu" klikken.
const zichtbaar = (sel) => `[...document.querySelectorAll(${JSON.stringify(sel)})].find((e) => e.offsetParent !== null)`;
const klikZichtbaar = (sel) => ({ js: `(() => { const e = ${zichtbaar(sel)}; if (e && !e.checked) { e.click(); e.dispatchEvent(new Event('change', {bubbles:true})); } return true; })()`, beelden: 10 });
const naarZichtbaar = (sel, extra = 0) => ({ js: `(() => { const e = ${zichtbaar(sel)}; if (e) scrollTo({ top: e.getBoundingClientRect().top + scrollY - 140 + ${extra}, behavior: 'instant' }); return true; })()`, beelden: 8 });
const FORMULIER = [
  { js: "scrollTo(0,0), true", beelden: 10 },
  naar('input[name=naam]'),
  ...typ('input[name=naam]', "Voorbeeld", 3),
  ...typ('input[name=onderneming]', "Voorbeeld Dakwerken", 3),
  ...typ('input[name=email]', "voorbeeld@punchsite.be", 4),
  ...typ('input[name=zaak_kort]', "dakwerken en dakgoten", 3),
  { beelden: 6 },
  naar('button[data-verder]', -300), { js: "document.querySelector('button[data-verder]').click(), true", beelden: 12 },
  naarZichtbaar('input[name=pakket][value=ultra]'), klikZichtbaar('input[name=pakket][value=ultra]'),
  naarZichtbaar('input[name=extra][value=film]', -120), klikZichtbaar('input[name=extra][value=film]'),
  { beelden: 10 },
  naarZichtbaar('button[data-betaal]', -480), { beelden: 22 },
];

// Reeks 3: boeken op de demosites (alles in de pagina zelf, niets verstuurd)
const d = (expr, beelden = 10) => ({ js: `(window.demo.${expr}, true)`, beelden });
const BOEKEN = {
  hotel: [{ js: "scrollTo(0,0), true", beelden: 8 }, d("naar('#boek .rechts')", 8), d("kies('#o1')", 10), d("stap(1)", 8), d("kies('#d10')", 6), d("bereik(10,12)", 10), d("stap(2)", 6),
    ...["V", "Voor", "Voorbeeld"].map((t) => d(`typ('#v-naam','${t}')`, 2)), ...["voor", "voorbeeld@", "voorbeeld@mail.be"].map((t) => d(`typ('#v-mail','${t}')`, 2)), d("stap(3)", 22)],
  kapper: [{ js: "scrollTo(0,0), true", beelden: 8 }, d("naar('#boek .rechts')", 8), d("kies('#o0')", 10), d("stap(1)", 8), d("kies('#d17')", 8), d("kies('#t2')", 10), d("stap(2)", 6),
    ...["V", "Voor", "Voorbeeld"].map((t) => d(`typ('#v-naam','${t}')`, 2)), ...["voor", "voorbeeld@", "voorbeeld@mail.be"].map((t) => d(`typ('#v-mail','${t}')`, 2)), d("stap(3)", 22)],
  nagels: [{ js: "scrollTo(0,0), true", beelden: 8 }, d("naar('#boek .rechts')", 8), d("kies('#o0')", 10), d("stap(1)", 8), d("kies('#d11')", 8), d("kies('#t3')", 10), d("stap(2)", 6),
    ...["V", "Voor", "Voorbeeld"].map((t) => d(`typ('#v-naam','${t}')`, 2)), ...["voor", "voorbeeld@", "voorbeeld@mail.be"].map((t) => d(`typ('#v-mail','${t}')`, 2)), d("stap(3)", 22)],
  aannemer: [{ js: "scrollTo(0,0), true", beelden: 8 }, d("naar('#boek .rechts')", 8), d("kies('#o0')", 10), d("stap(1)", 8),
    ...["Gevel", "Gevel reinigen en", "Gevel reinigen en voegen van een rijwoning."].map((t) => d(`typ('#v-project','${t}')`, 3)), ...["Voor", "Voorbeeldstad"].map((t) => d(`typ('#v-gemeente','${t}')`, 3)), d("stap(2)", 22)],
};
const REEKS3 = {
  restmerken: async (c) => { for (const [naam, merk, scherm, max] of [["steigerdirect-laptop", "steigerdirect", "laptop", 6000], ["steigerdirect-gsm", "steigerdirect", "gsm", 5200], ["irondeal-laptop", "irondeal", "laptop", 6000], ["binnendeurenvoordeel-laptop", "binnendeurenvoordeel", "laptop", 6000]]) await volledigePagina(c, naam, merk, "/", scherm, max); },
  demopaginas2: async (c) => { for (const id of ["restaurant", "praktijk", "boekhouder", "bakker"]) { await volledigePagina(c, `${id}-laptop`, id, "/", "laptop", 6000); await volledigePagina(c, `${id}-gsm`, id, "/", "gsm", 6000); } await volledigePagina(c, "oud-laptop", "oud", "/", "laptop", 1400); },
  demopaginas: async (c) => { for (const id of Object.keys(BOEKEN)) { await volledigePagina(c, `${id}-laptop`, id, "/", "laptop", 6000); await volledigePagina(c, `${id}-gsm`, id, "/", "gsm", 6000); } },
  gevelzorg: async (c) => { await volledigePagina(c, "gevelzorg-laptop", "gevelzorg.be", "/", "laptop", 6000); await volledigePagina(c, "gevelzorg-gsm", "gevelzorg.be", "/", "gsm", 5200); },
  ...Object.fromEntries(Object.keys(BOEKEN).map((id) => [`boek-${id}`, (c) => reeks(c, `${id}-boeken-gsm`, id, "/", "gsm", { stappen: BOEKEN[id], echt: true })])),
};

const OPDRACHTEN = {
  ...REEKS3,
  film: (c) => reeks(c, "punchsite-film", "punchsite", "/", "laptop", { voor: "document.querySelector('[data-film]')?.scrollIntoView({block:'center'}), true", seconden: 7, fps: 10 }),
  "3d": (c) => reeks(c, "punchsite-filmdemo", "punchsite", "/websites", "laptop", { voor: "(document.querySelector('[class*=demo3d],[class*=d3],canvas') || document.body).scrollIntoView({block:'center'}), true", seconden: 5, fps: 10 }),
  formulier: (c) => reeks(c, "bestelformulier-gsm", "punchsite", "/bestellen", "gsm", { stappen: FORMULIER, echt: true }),
  "formulier-laptop": (c) => reeks(c, "bestelformulier-laptop", "punchsite", "/bestellen", "laptop", { stappen: FORMULIER, echt: true }),
  punchpaginas: async (c) => { for (const [naam, pad, scherm, max] of [["punchsite-laptop", "/", "laptop", 6000], ["punchsite-gsm", "/", "gsm", 5200], ["punchsite-websites-laptop", "/websites", "laptop", 5000]]) await volledigePagina(c, naam, "punchsite", pad, scherm, max); },
  paginas: async (c) => {
    for (const [naam, merk, pad, scherm, max] of [
      ["punchsite-laptop", "punchsite", "/", "laptop", 6000], ["punchsite-gsm", "punchsite", "/", "gsm", 5200], ["punchsite-websites-laptop", "punchsite", "/websites", "laptop", 5000],
      ["keukensvoordeel-laptop", "keukensvoordeel", "/", "laptop", 6000], ["keukensvoordeel-gsm", "keukensvoordeel", "/", "gsm", 5200],
      ["badkamervoordeel-laptop", "badkamervoordeel", "/", "laptop", 6000], ["badkamervoordeel-gsm", "badkamervoordeel", "/", "gsm", 5200],
      ["ramen-en-deurenvoordeel-laptop", "ramen-en-deurenvoordeel", "/", "laptop", 6000], ["ramen-en-deurenvoordeel-gsm", "ramen-en-deurenvoordeel", "/", "gsm", 5200],
      ["steigerdirect-laptop", "steigerdirect", "/", "laptop", 6000], ["steigerdirect-gsm", "steigerdirect", "/", "gsm", 5200],
      ["irondeal-laptop", "irondeal", "/", "laptop", 6000], ["binnendeurenvoordeel-laptop", "binnendeurenvoordeel", "/", "laptop", 6000],
    ]) await volledigePagina(c, naam, merk, pad, scherm, max).catch((e) => console.log(`${naam}: FOUT ${e.message}`));
  },
};

const gekozen = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(OPDRACHTEN);
mkdirSync(UIT, { recursive: true });
for (const o of gekozen) {
  const c = await startChrome();
  try { await OPDRACHTEN[o](c); } catch (e) { console.log(`${o}: FOUT ${e.message}`); } finally { c.stop(); }
  await new Promise((ok) => setTimeout(ok, 2000));
}
server.close();
console.log("klaar:", readdirSync(UIT).join(", "));
