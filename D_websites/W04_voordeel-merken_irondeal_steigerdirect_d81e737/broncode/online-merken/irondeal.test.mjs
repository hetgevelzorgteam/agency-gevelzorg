// Controle: node --test online-merken/irondeal.test.mjs (verstuurt niets).
import { test } from "node:test";
import assert from "node:assert/strict";
import merken from "./merken.mjs";
import { instelling, paginas, serverMerk } from "./bouw.mjs";
import { verwerk, maakGeheugen } from "../template/server/_kern.js";
import { verwerkMetFotos, leesFotos } from "./server/irondeal-fotos.js";

const b = instelling(merken.find((m) => m.id === "irondeal"));
const merk = serverMerk(b, paginas(b));
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString("base64");
const verzoek = (fotos) => ({ method: "POST", ip: "10.1.0.1", headers: { origin: "https://" + b.domain, host: b.domain, "content-type": "application/json" },
  body: { id: "test-aanvraag-foto-0001", invultijd: 5000, referentie_intern: "", fotos,
    velden: { naam: "Test", email: "test@example.test", gemeente: "Test", vraag: "Testvraag", dienst: "steel-constructions", soort: "Sales offer" } } });

async function stuur(fotos) {
  let verzonden;
  const antwoord = await verwerkMetFotos(verzoek(fotos), { merk, geheugen: maakGeheugen(),
    env: { SMTP_HOST: "x", SMTP_USER: "u@example.test", SMTP_PASSWORD: "nagebootst" }, verstuur: async (m) => (verzonden = m, true) }, verwerk);
  return { antwoord, verzonden };
}

test("foto's gaan als bijlage mee, zonder foto's blijft de mail gewoon", async () => {
  const met = await stuur([JPEG, JPEG]);
  assert.equal(met.antwoord.status, 200, JSON.stringify(met.antwoord.json));
  assert.deepEqual(met.verzonden.attachments.map((a) => a.filename), ["photo-1.jpg", "photo-2.jpg"]);
  const zonder = await stuur(undefined);
  assert.equal(zonder.antwoord.status, 200);
  assert.equal(zonder.verzonden.attachments, undefined);
});

test("te veel, te grote of vreemde bestanden worden geweigerd en niet verstuurd", async () => {
  for (const fout of [[JPEG, JPEG, JPEG, JPEG], [Buffer.from("<html>").toString("base64")], ["A".repeat(1_300_000)], "geen lijst", [7]]) {
    const { antwoord, verzonden } = await stuur(fout);
    assert.equal(antwoord.status, 422);
    assert.equal(verzonden, undefined);
  }
  assert.deepEqual(leesFotos([]), []);
});

test("nergens een telefoonnummer van IronDeal, alles via website en e-mail", () => {
  for (const [route, page] of Object.entries(paginas(b))) assert.doesNotMatch(page.body, /href="tel:|\+32|0470/, route);
  assert.equal(b.phone, "");
});

test("verkopers en vendors vinden hun formulier", () => {
  const alle = paginas(b);
  assert.match(alle["/sell"].body, /data-fotos/);
  assert.match(alle["/vendors"].body, /name="akkoord_vragen"[^>]*required/);
  for (const route of ["/sell", "/vendors"]) assert.ok(alle["/"].body.includes(`href="${route}"`), route);
});
