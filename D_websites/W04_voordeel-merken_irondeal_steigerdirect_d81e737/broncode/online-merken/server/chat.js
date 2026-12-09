// Vercel-functie /api/chat. Instellingen komen uitsluitend uit omgevingsvariabelen.
import merk from "./_merk.js";
import { GRENZEN, chat, maakGeheugen } from "./_chatkern.js";

const geheugen = maakGeheugen();

export default async function handler(req, res) {
  let body = null;
  try {
    if (req.body !== undefined) body = req.body;
    else if (req.method === "POST") {
      let tekst = "";
      for await (const deel of req) { tekst += deel; if (tekst.length > GRENZEN.body) throw new Error("te groot"); }
      body = JSON.parse(tekst);
    }
  } catch { body = null; /* onleesbaar: de controle geeft een nette fout */ }
  const ip = String(req.headers["x-vercel-forwarded-for"] || req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "onbekend").split(",")[0].trim();
  const { status, json } = await chat({ method: req.method, headers: req.headers, body, ip }, { merk, env: process.env, geheugen });
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(json));
}
