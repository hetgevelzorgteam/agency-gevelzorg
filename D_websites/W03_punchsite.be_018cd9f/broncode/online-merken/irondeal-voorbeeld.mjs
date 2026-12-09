// Lokaal voorbeeld van IronDeal: bouwt in een tijdelijke map (nooit in dist/) en toont ze op poort 4195 (of PORT).
// Formulieren worden gecontroleerd zoals op de echte site, maar er wordt niets verstuurd.
import { createServer } from "node:http";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import merken from "./merken.mjs";
import { instelling, paginas, serverMerk, bouw } from "./bouw.mjs";
import { verwerk, maakGeheugen } from "../template/server/_kern.js";
import { verwerkMetFotos } from "./server/irondeal-fotos.js";

const b = instelling(merken.find((m) => m.id === "irondeal"));
const dist = await mkdtemp(path.join(tmpdir(), "irondeal-voorbeeld-"));
await bouw(b, dist);
const map = path.join(dist, b.id), merk = serverMerk(b, paginas(b)), geheugen = maakGeheugen();
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".xml": "application/xml", ".txt": "text/plain" };

createServer(async (req, res) => {
  const route = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const json = (status, data) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(data)); };
  if (route === "/api/chat") return json(200, { ok: true, ai: false });
  if (route === "/api/aanvraag") {
    let tekst = "";
    for await (const deel of req) tekst += deel;
    let body = null;
    try { body = JSON.parse(tekst); } catch { /* de controle geeft een nette fout */ }
    const uit = await verwerkMetFotos({ method: req.method, headers: req.headers, body, ip: "lokaal" }, { merk, geheugen,
      env: { SMTP_HOST: "voorbeeld", SMTP_USER: "voorbeeld@example.test", SMTP_PASSWORD: "geen" },
      verstuur: async (m) => { console.log("NIET verstuurd (voorbeeld), bijlagen: " + (m.attachments?.length || 0) + "\n" + m.text); return true; } }, verwerk);
    return json(uit.status, uit.json);
  }
  const bestand = path.join(map, path.extname(route) ? route : path.join(route, "index.html"));
  if (!bestand.startsWith(map)) return json(403, {});
  try {
    const data = await readFile(bestand);
    res.writeHead(200, { "Content-Type": TYPES[path.extname(bestand)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404, { "Content-Type": TYPES[".html"] });
    res.end(await readFile(path.join(map, "404.html")));
  }
}).listen(Number(process.env.PORT || 4195), "127.0.0.1", function () { console.log("IronDeal voorbeeld: http://localhost:" + this.address().port); });
