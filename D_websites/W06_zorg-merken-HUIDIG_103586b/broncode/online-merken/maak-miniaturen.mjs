// Maakt de stilstaande beelden van de voorbeeldsites voor de galerij op punchsite.be/voorbeelden.
// Gebruik (na een wijziging aan de voorbeeldsites): node online-merken/maak-miniaturen.mjs
// Bouwt PunchSite in een tijdelijke map, toont die op een lokale poort en laat Chrome zonder venster elk voorbeeld fotograferen.
// Resultaat: online-merken/voorbeeld-beelden/<slug>.png (wordt meegenomen in git en bij het bouwen gekopieerd).
import { createServer } from "node:http";
import { mkdtemp, readFile, rm, mkdir, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import merken from "./merken.mjs";
import { instelling, bouw } from "./bouw.mjs";
import { VOORBEELDEN } from "./voorbeeldsites.mjs";

const hier = path.dirname(fileURLToPath(import.meta.url));
const uit = path.join(hier, "voorbeeld-beelden");
const CHROME = [process.env.CHROME, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe"].find((p) => p && existsSync(p));
if (!CHROME) throw new Error("Chrome niet gevonden. Zet CHROME=<pad naar chrome.exe>.");

const dist = await mkdtemp(path.join(tmpdir(), "miniaturen-"));
await bouw(instelling(merken.find((m) => m.id === "punchsite")), dist);
const root = path.join(dist, "punchsite");
const SOORT = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png" };
const server = createServer(async (req, res) => {
  let p = path.join(root, decodeURIComponent(new URL(req.url, "http://x").pathname));
  try { if ((await stat(p)).isDirectory()) p = path.join(p, "index.html"); } catch { p += ".html"; }
  try { const data = await readFile(p); res.writeHead(200, { "content-type": SOORT[path.extname(p)] || "application/octet-stream" }); res.end(data); }
  catch { res.writeHead(404); res.end(); }
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const poort = server.address().port;

await mkdir(uit, { recursive: true });
const run = promisify(execFile);
try {
  for (const v of VOORBEELDEN) {
    const doel = path.join(uit, v.slug + ".png");
    // ?stil: de site toont alles meteen, zonder halve animaties op de foto.
    await run(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=0.6", "--window-size=1280,800", "--virtual-time-budget=4000", `--screenshot=${doel}`, `http://127.0.0.1:${poort}/voorbeelden/${v.slug}?stil`], { timeout: 60000 });
    console.log(v.slug, Math.round((await stat(doel)).size / 1024) + " kB");
  }
} finally {
  server.close();
  await rm(dist, { recursive: true, force: true });
}
