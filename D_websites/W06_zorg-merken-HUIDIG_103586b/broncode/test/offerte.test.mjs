// Snelle controle van de serverkant: node --test test/offerte.test.mjs (geen installatie nodig).
import { test } from "node:test";
import assert from "node:assert/strict";
import { maakGeheugen, smtpOpties, verwerk } from "../template/server/_kern.js";

const merk = { id: "proef", naam: "ProefVoordeel", email: "info@voorbeeld.test", diensten: { keukens: "Keukens" }, velden: ["naam", "email", "telefoon", "gemeente", "klant", "dienst", "vraag"] };
const env = { SMTP_HOST: "smtp.voorbeeld.test", SMTP_USER: "info@voorbeeld.test", SMTP_PASSWORD: "test" };
const aanvraag = (over = {}, velden = {}) => ({
  method: "POST", ip: "10.0.0.1",
  headers: { origin: "https://proef.test", host: "proef.test", "content-type": "application/json" },
  body: { id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee", invultijd: 5000, referentie_intern: "",
    velden: { naam: "Test", email: "klant@voorbeeld.test", gemeente: "Gent", dienst: "keukens", vraag: "Testvraag", ...velden }, ...over },
});
function opstelling(verstuur) {
  const post = [];
  const deps = { merk, env, geheugen: maakGeheugen(), verstuur: verstuur || (async (m) => { post.push(m); return true; }) };
  return { post, deps };
}

test("zelfde aanvraag gaat precies één keer weg", async () => {
  const { post, deps } = opstelling();
  const eerste = await verwerk(aanvraag(), deps);
  const tweede = await verwerk(aanvraag(), deps);
  assert.equal(eerste.json.dubbel, false);
  assert.equal(tweede.json.dubbel, true);
  assert.equal(tweede.json.referentie, eerste.json.referentie);
  assert.equal(post.length, 1);
  assert.equal(post[0].subject, "Offerteaanvraag ProefVoordeel: Keukens");
  assert.doesNotMatch(post[0].subject, /[–—]/);
  assert.match(post[0].text, /^Merk: ProefVoordeel/);
  assert.equal(post[0].to, merk.email);
  assert.equal(post[0].replyTo, "klant@voorbeeld.test");
});

test("gelijktijdige dubbele klik geeft één bericht", async () => {
  let teller = 0;
  const { deps } = opstelling(async () => { teller++; await new Promise((r) => setTimeout(r, 20)); return true; });
  const [a, b] = await Promise.all([verwerk(aanvraag(), deps), verwerk(aanvraag(), deps)]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  assert.equal(teller, 1);
});

test("na een mislukte verzending kan dezelfde aanvraag opnieuw", async () => {
  let keer = 0;
  const { deps } = opstelling(async () => { if (++keer === 1) throw new Error("storing"); return true; });
  assert.equal((await verwerk(aanvraag(), deps)).status, 502);
  assert.equal((await verwerk(aanvraag(), deps)).status, 200);
  assert.equal(keer, 2);
});

test("spam en vreemde herkomst worden geweigerd", async () => {
  const { post, deps } = opstelling();
  const vreemd = aanvraag(); vreemd.headers.origin = "https://elders.test";
  for (const [verzoek, status] of [[vreemd, 403], [aanvraag({ referentie_intern: "x" }), 400], [aanvraag({ invultijd: 500 }), 400],
    [aanvraag({}, { email: "a@b.test, c@d.test" }), 422], [aanvraag({}, { vraag: "" }), 422], [aanvraag({}, { dienst: "__proto__" }), 422],
    [aanvraag({}, { vraag: "x".repeat(5000) }), 422], [{ ...aanvraag(), method: "GET" }, 405]])
    assert.equal((await verwerk(verzoek, deps)).status, status);
  assert.equal(post.length, 0);
});

test("regeleinden in korte velden komen niet in het bericht als extra regel", async () => {
  const { post, deps } = opstelling();
  await verwerk(aanvraag({}, { naam: "Test\r\nBcc: iemand@voorbeeld.test" }), deps);
  assert.match(post[0].text, /naam: Test Bcc: iemand@voorbeeld\.test/);
});

test("vijf verzendingen per kwartier per adres", async () => {
  const { post, deps } = opstelling();
  const statussen = [];
  for (let i = 0; i < 6; i++) statussen.push((await verwerk(aanvraag({}, { vraag: "vraag " + i }), deps)).status);
  assert.deepEqual(statussen, [200, 200, 200, 200, 200, 429]);
  assert.equal(post.length, 5);
});

test("zonder mailinstelling een duidelijke melding en niets verstuurd", async () => {
  const { post, deps } = opstelling();
  const r = await verwerk(aanvraag(), { ...deps, env: {} });
  assert.equal(r.json.code, "niet_ingesteld");
  assert.equal(post.length, 0);
});

test("versleuteling is op Vercel altijd verplicht", () => {
  assert.equal(smtpOpties({ SMTP_HOST: "127.0.0.1", VERCEL: "1" }).requireTLS, true);
  assert.equal(smtpOpties({ SMTP_HOST: "smtp.voorbeeld.test" }).requireTLS, true);
});
