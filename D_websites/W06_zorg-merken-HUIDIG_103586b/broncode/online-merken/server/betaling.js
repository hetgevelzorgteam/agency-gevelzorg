// Vercel-functie /api/betaling: Mollie meldt hier dat de toestand van een betaling veranderd is.
import nodemailer from "nodemailer";
import merk from "./_merk.js";
import prijzen from "./_prijzen.js";
import { smtpOpties } from "./_kern.js";
import { betaling, betaalstatus, maakGeheugen } from "./_bestelkern.js";

const geheugen = maakGeheugen();

async function verstuur(bericht) {
  const transport = nodemailer.createTransport(smtpOpties(process.env));
  try {
    const resultaat = await transport.sendMail(bericht);
    return resultaat.accepted.length === 1 && resultaat.rejected.length === 0;
  } finally {
    transport.close();
  }
}

async function leesId(req) {
  let body = req.body;
  if (body === undefined) {
    body = "";
    for await (const deel of req) { body += deel; if (body.length > 1000) return null; }
  }
  return typeof body === "string" ? new URLSearchParams(body).get("id") : body?.id;
}

export default async function handler(req, res) {
  // GET /api/betaling?id=tr_...: /bedankt vraagt hoe de betaling afliep (alleen toestand en referentie).
  if (req.method === "GET") {
    const vraag = new URL(req.url || "/", "https://x").searchParams.get("id");
    const { status, json } = await betaalstatus(vraag, { merk, prijzen, env: process.env });
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    return res.end(JSON.stringify(json));
  }
  if (req.method !== "POST") { res.statusCode = 405; return res.end(); }
  let id = null;
  try { id = await leesId(req); } catch { /* onleesbaar: niets te doen */ }
  res.statusCode = await betaling(id, { merk, prijzen, env: process.env, verstuur, geheugen });
  res.end();
}
