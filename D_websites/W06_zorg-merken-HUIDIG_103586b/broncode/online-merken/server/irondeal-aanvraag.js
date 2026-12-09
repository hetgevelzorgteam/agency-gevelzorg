// Vercel-functie /api/aanvraag van IronDeal: zoals template/server/aanvraag.js, plus foto's als bijlage.
import nodemailer from "nodemailer";
import merk from "./_merk.js";
import { maakGeheugen, smtpOpties, verwerk } from "./_kern.js";
import { FOTO, verwerkMetFotos } from "./_fotos.js";

const geheugen = maakGeheugen();

async function leesBody(req) {
  // Vercel levert req.body al ontleed; bij ongeldige JSON gooit het uitlezen een fout.
  if (req.body !== undefined) return req.body;
  let tekst = "";
  for await (const deel of req) {
    tekst += deel;
    if (tekst.length > FOTO.body) return null;
  }
  return JSON.parse(tekst);
}

async function verstuur(bericht) {
  const transport = nodemailer.createTransport(smtpOpties(process.env));
  try {
    const resultaat = await transport.sendMail(bericht);
    return resultaat.accepted.length === 1 && resultaat.rejected.length === 0;
  } finally {
    transport.close();
  }
}

export default async function handler(req, res) {
  let body = null;
  try { body = await leesBody(req); } catch { /* onleesbaar: de controle geeft een nette fout */ }
  const ip = String(req.headers["x-vercel-forwarded-for"] || req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "onbekend").split(",")[0].trim();
  const { status, json } = await verwerkMetFotos({ method: req.method, headers: req.headers, body, ip }, { merk, env: process.env, verstuur, geheugen }, verwerk);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(json));
}
