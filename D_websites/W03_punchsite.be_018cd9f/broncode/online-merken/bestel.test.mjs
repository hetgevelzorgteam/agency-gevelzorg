// Controle: node --test online-merken/bestel.test.mjs (nagebootste Mollie en mail; er gaat niets de deur uit).
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import merken from "./merken.mjs";
import { instelling, paginas, serverMerk, bouw } from "./bouw.mjs";
import { stemBestanden } from "./film.mjs";
import { WEBSITE_VRAGEN, bereken, bestel, betaling, betaalstatus, ondernemingsnummer, maakGeheugen, regioLijst } from "./server/bestel-kern.js";

const merk = merken.find((m) => m.id === "punchsite");
const b = { ...instelling(merk), bestellen: true };
const prijzen = b.prijslijst(b);
const server = { id: "punchsite", naam: "PunchSite", email: "info@punchsite.be" };
const env = { MOLLIE_API_KEY: "test_nagebootst", SMTP_HOST: "x", SMTP_USER: "info@punchsite.be", SMTP_PASSWORD: "nagebootst" };
const velden = { onderneming: "Test bv", btwnummer: "BE0799832009", straat: "Teststraat 1", postcode: "9000", gemeente: "Gent", naam: "Test", email: "klant@example.test", telefoon: "", opmerking: "", zaak_omschrijving: "Wij zijn dakwerkers.\nOok dakgoten.", zaak_kort: "dakwerken", zakelijk: "ja", voorwaarden: "ja" };
const verzoek = (body = {}, headers = {}) => ({ method: "POST", ip: "10.0.0.1",
  headers: { origin: "https://punchsite.be", host: "punchsite.be", "content-type": "application/json", ...headers },
  body: { id: "test-bestelling-00001", invultijd: 5000, referentie_intern: "", pakket: "ultra", extras: ["film"], velden, ...body } });
const antwoord = (status, json) => ({ ok: status < 300, status, json: async () => json });

test("bedragen: server rekent met de prijslijst en 21% btw", () => {
  assert.equal(bereken(prijzen, "basic", []).totaal, 21175);
  assert.equal(bereken(prijzen, "professional", ["3d"]).totaal, 32549);
  assert.equal(bereken(prijzen, "ultra", ["film"]).totaal, 42108);
  // Google Ads (179) bij elk pakket en regiopagina's (19 per stuk): 175 + 179 + 3 x 19 = 411, met btw 497,31.
  assert.equal(bereken(prijzen, "basic", ["ads"], ["Gent", "Aalst", "Ninove"]).totaal, 49731);
  for (const [pakket, extras] of [["ultra", ["3d"]], ["ultra", ["film", "film"]], ["__proto__", []], ["ultra", ["constructor"]], ["ultra", "film"], ["basic", ["regio"]]])
    assert.equal(bereken(prijzen, pakket, extras), null, pakket + " " + extras);
  assert.equal(bereken(prijzen, "basic", [], Array.from({ length: 21 }, (_, i) => "r" + i)), null);
  assert.deepEqual(regioLijst(" Gent, aalst;gent\nAalst ,,"), ["gent", "Aalst"]); // elke regio één keer, de laatste schrijfwijze telt
});

const adsAntwoorden = { ads_maandbudget: "300", ads_wat_promoten: "dakwerken", ads_regio: "30 km rond Aalst", ads_doel: "Meer aanvragen", ads_account: "Nee" };

test("bestellen met Google Ads en regiopagina's: vragen niet verplicht, alles per mail, Mollie krijgt het juiste bedrag", async () => {
  const mails = [];
  let inhoud;
  const doe = (extraVelden) => bestel(verzoek({ pakket: "basic", extras: ["ads"], velden: { ...velden, regios: "Gent, Aalst, Ninove", ...extraVelden } }),
    { merk: server, prijzen, env, geheugen: maakGeheugen(), verstuur: async (m) => (mails.push(m), true),
      fetchFn: async (url, o) => (inhoud = JSON.parse(o.body), antwoord(201, { _links: { checkout: { href: "https://www.mollie.com/checkout/test" } } })) });
  assert.equal((await doe({ ...adsAntwoorden, ads_maandbudget: "veel" })).json.velden.ads_maandbudget !== undefined, true, "ingevuld moet het budget een getal zijn");
  assert.equal(mails.length, 0);
  assert.equal((await doe({})).status, 200, "eigenaar 29 nov: de Ads-vragen mogen ook na de betaling");
  mails.length = 0;
  assert.equal((await doe(adsAntwoorden)).status, 200);
  assert.equal(inhoud.amount.value, "497.31");
  assert.equal(inhoud.metadata.regios, "Gent, Aalst, Ninove");
  assert.equal(inhoud.metadata.ads_wat_promoten, undefined, "lange antwoorden gaan niet naar Mollie");
  assert.equal(mails[0].to, "info@punchsite.be");
  assert.match(mails[0].text, /ads_maandbudget: 300/);
  assert.match(mails[0].text, /Extra SEO regiopagina: 3 x/);
});

test("bestellen: ook met de langste invoer past de metadata bij Mollie", async () => {
  let inhoud;
  const lang = { onderneming: "o".repeat(80), straat: "s".repeat(80), gemeente: "g".repeat(50), naam: "n".repeat(60), email: "e".repeat(86) + "@example.test", telefoon: "1".repeat(30), regios: "r".repeat(150), opmerking: "p".repeat(200), zaak_omschrijving: "z".repeat(600), zaak_klanten: "k".repeat(200), zaak_stijl: "s".repeat(200) };
  const r = await bestel(verzoek({ pakket: "ultra", extras: ["film", "ads"], velden: { ...velden, ...lang, ...adsAntwoorden } }),
    { merk: server, prijzen, env, geheugen: maakGeheugen(), verstuur: async () => true, fetchFn: async (u, o) => (inhoud = JSON.parse(o.body), antwoord(201, { _links: { checkout: { href: "https://x.test" } } })) });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.ok(JSON.stringify(inhoud.metadata).length < 1000, String(JSON.stringify(inhoud.metadata).length));
});

test("ondernemingsnummer: alleen een kloppend controlegetal", () => {
  assert.equal(ondernemingsnummer("be 0799.832.009"), "BE 0799.832.009");
  assert.equal(ondernemingsnummer("0799832008"), "");
  assert.equal(ondernemingsnummer("123"), "");
});

test("bestellen: maakt bij Mollie een betaling met het juiste bedrag", async () => {
  let gevraagd;
  const r = await bestel(verzoek({ bedrag: "0.01" }), { merk: server, prijzen, env, geheugen: maakGeheugen(), verstuur: async () => true,
    fetchFn: async (url, opties) => (gevraagd = { url, ...opties }, antwoord(201, { _links: { checkout: { href: "https://www.mollie.com/checkout/test" } } })) });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.url, "https://www.mollie.com/checkout/test");
  const inhoud = JSON.parse(gevraagd.body);
  assert.deepEqual(inhoud.amount, { currency: "EUR", value: "421.08" });
  assert.equal(inhoud.redirectUrl, "https://punchsite.be/bedankt?ref=" + r.json.referentie);
  assert.match(r.json.referentie, /^PS[0-9A-F]{8}$/);
  assert.deepEqual(inhoud.method, ["bancontact", "creditcard", "applepay"]);
  assert.equal(inhoud.webhookUrl, "https://punchsite.be/api/betaling");
  assert.ok(gevraagd.headers["Idempotency-Key"]);
  assert.ok(JSON.stringify(inhoud.metadata).length < 1000);
});

test("bestellen: weigert zonder betaling te starten", async () => {
  const nooit = async () => assert.fail("Mollie mag niet aangeroepen worden");
  const doe = (v, e = env) => bestel(v, { merk: server, prijzen, env: e, geheugen: maakGeheugen(), fetchFn: nooit });
  assert.equal((await doe(verzoek(), { ...env, SMTP_PASSWORD: "" })).status, 503, "zonder mail geen bestelling en geen geld");
  assert.equal((await doe(verzoek({}, { origin: "https://elders.test" }))).status, 403);
  assert.equal((await doe(verzoek({ velden: { ...velden, btwnummer: "BE0000000000" } }))).status, 422, "ingevuld moet het nummer kloppen");
  for (const naam of ["onderneming", "naam", "email", "zaak_kort"])
    assert.equal((await doe(verzoek({ velden: { ...velden, [naam]: "" } }))).json.velden[naam], "Vul dit veld in.", naam + " blijft verplicht");
  assert.equal((await doe(verzoek({ pakket: "gratis" }))).status, 422);
  assert.deepEqual((await doe({ ...verzoek(), method: "GET" }, {})).json, { ok: true, actief: false, mail: false, test: false });
  assert.equal((await doe({ ...verzoek(), method: "GET" })).json.test, true, "de testsleutel wordt herkend");
});

test("betaling: een testbetaling komt nooit binnen als betaalde bestelling", async () => {
  const { mails, opties } = nepBetaling("paid");
  const echt = opties.fetchFn;
  assert.equal(await betaling("tr_test1234", { ...opties, fetchFn: async (u, o) => { const r = await echt(u, o); const j = await r.json(); return antwoord(200, { ...j, mode: "test" }); } }), 200);
  assert.doesNotMatch(mails[0].subject, /Betaalde bestelling/);
  assert.match(mails[0].subject, /^TEST \(niet echt betaald\) PSTEST/);
  assert.match(mails[0].text, /geen geld ontvangen/);
  assert.match(mails[1].text, /niets echt betaald/);
});

test("bestellen zonder Mollie: de bestelling komt per mail binnen, er start geen betaling", async () => {
  const mails = [];
  const r = await bestel(verzoek(), { merk: server, prijzen, env: { ...env, MOLLIE_API_KEY: "" }, geheugen: maakGeheugen(),
    verstuur: async (m) => (mails.push(m), true), fetchFn: async () => assert.fail("geen betaling zonder sleutel") });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.besteld, true);
  assert.deepEqual(mails.map((m) => m.to), ["info@punchsite.be"], "alleen naar ons");
  assert.match(mails[0].subject, /betaalverzoek sturen/);
  assert.match(mails[0].text, /zaak_omschrijving: Wij zijn dakwerkers\.\nOok dakgoten\./);
});

function nepBetaling(status, extra = {}) {
  const oproepen = [], mails = [];
  const meta = { merk: "punchsite", ref: "PSTEST", pakket: "ultra", extras: ["film"], ...velden, ...extra };
  const opties = { merk: server, prijzen, env, geheugen: maakGeheugen(), verstuur: async (m) => (mails.push(m), true),
    fetchFn: async (url, o) => (oproepen.push({ url, ...o }), antwoord(200, { status, amount: { value: "421.08", currency: "EUR" }, metadata: meta })) };
  return { oproepen, mails, opties };
}

test("betaling: betaald geeft een mail aan ons en aan de klant, en wordt onthouden", async () => {
  const { oproepen, mails, opties } = nepBetaling("paid");
  assert.equal(await betaling("tr_test1234", opties), 200);
  assert.deepEqual(mails.map((m) => m.to), ["info@punchsite.be", "klant@example.test"]);
  assert.match(mails[0].text, /421,08/);
  assert.equal(oproepen.at(-1).method, "PATCH");
  assert.equal(JSON.parse(oproepen.at(-1).body).metadata.gemeld, true);
});

test("eigenaar 30 nov: elke bestelling draagt haar bron mee, zonder cookie, tot in de betaalde mail", async () => {
  const mails = [];
  let inhoud;
  const doe = (bron) => bestel(verzoek({ bron }), { merk: server, prijzen, env, geheugen: maakGeheugen(), verstuur: async (m) => (mails.push(m), true),
    fetchFn: async (u, o) => (inhoud = JSON.parse(o.body), antwoord(201, { _links: { checkout: { href: "https://x.test" } } })) });
  const zonder = await doe(undefined);
  assert.equal(inhoud.metadata.bron, "direct");
  assert.match(mails[0].text, /^Bron: direct$/m);
  const met = await doe("Google-Ads.PunchSite-zoeken<script>" + "x".repeat(80));
  assert.equal(inhoud.metadata.bron, "google-ads.punchsite-zoekenscriptxxxxxxx", "alleen veilige tekens, hoogstens 40");
  assert.equal(met.json.referentie, zonder.json.referentie, "de bron verandert de bestelling en de betaling niet");
  const { mails: betaald, opties } = nepBetaling("paid", { bron: "facebook" });
  assert.equal(await betaling("tr_test1234", opties), 200);
  assert.match(betaald[0].text, /^Bron: facebook$/m);
  assert.doesNotMatch(betaald[1].text, /Bron:/, "de klant ziet de bron niet");
});

test("betaling: niet betaald, al gemeld, ander merk of vreemd nummer geeft geen mail", async () => {
  for (const [status, extra, id] of [["open", {}, "tr_test1234"], ["paid", { gemeld: true }, "tr_test1234"], ["paid", { merk: "ander" }, "tr_test1234"], ["paid", {}, "../payments"]]) {
    const { mails, opties } = nepBetaling(status, extra);
    assert.equal(await betaling(id, opties), 200);
    assert.equal(mails.length, 0, status + " " + id);
  }
});

test("betaling: lukt de mail niet, dan probeert Mollie later opnieuw", async () => {
  const { oproepen, opties } = nepBetaling("paid");
  assert.equal(await betaling("tr_test1234", { ...opties, verstuur: async () => { throw new Error("mail weg"); } }), 502);
  assert.ok(!oproepen.some((o) => o.method === "PATCH"));
});

test("bestellen: staat een methode niet aan bij Mollie, dan opnieuw zonder methodelijst", async () => {
  const oproepen = [];
  const r = await bestel(verzoek(), { merk: server, prijzen, env, geheugen: maakGeheugen(), verstuur: async () => true,
    fetchFn: async (url, o) => {
      oproepen.push({ inhoud: JSON.parse(o.body), sleutel: o.headers["Idempotency-Key"] });
      return oproepen.length === 1 ? antwoord(422, { status: 422, field: "method" }) : antwoord(201, { id: "tr_nieuw1234", _links: { checkout: { href: "https://www.mollie.com/checkout/x" } } });
    } });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.betaling, "tr_nieuw1234", "de browser krijgt het betalingsnummer voor /bedankt");
  assert.equal(oproepen.length, 2);
  assert.equal(oproepen[1].inhoud.method, undefined);
  assert.equal(oproepen[1].inhoud.amount.value, oproepen[0].inhoud.amount.value);
  assert.notEqual(oproepen[1].sleutel, oproepen[0].sleutel, "een nieuwe aanvraag krijgt een eigen idempotentiesleutel");
  // Een andere 422 is geen methodeprobleem: dan geen tweede poging.
  const een = [];
  const fout = await bestel(verzoek(), { merk: server, prijzen, env, geheugen: maakGeheugen(), verstuur: async () => true,
    fetchFn: async () => (een.push(1), antwoord(422, { field: "amount" })) });
  assert.equal(fout.status, 502);
  assert.equal(een.length, 1);
});

test("betaling: een afwijkend bedrag komt nooit binnen als betaalde bestelling", async () => {
  for (const amount of [{ value: "0.01", currency: "EUR" }, { value: "421.08", currency: "USD" }]) {
    const { mails, opties } = nepBetaling("paid");
    const echt = opties.fetchFn;
    const fetchFn = async (u, o) => { const r = await echt(u, o); return antwoord(200, { ...(await r.json()), amount, mode: "live" }); };
    assert.equal(await betaling("tr_test1234", { ...opties, fetchFn }), 200);
    assert.match(mails[0].subject, /^CONTROLE bedrag wijkt af PSTEST/, amount.currency);
    assert.match(mails[0].text, /Niet automatisch factureren/);
  }
  const { mails, opties } = nepBetaling("paid");
  await betaling("tr_test1234", opties);
  assert.match(mails[0].subject, /^Betaalde bestelling PSTEST/, "het juiste bedrag blijft een gewone betaalde bestelling");
});

test("betaling: dubbele melding van Mollie geeft geen dubbele mail", async () => {
  const { mails, opties } = nepBetaling("paid");
  // Twee meldingen tegelijk: de tweede wacht (409, Mollie probeert later) tot de eerste klaar is.
  const [een, twee] = await Promise.all([betaling("tr_test1234", opties), betaling("tr_test1234", opties)]);
  assert.deepEqual([een, twee].sort(), [200, 409]);
  assert.equal(mails.length, 2, "één mail aan ons en één aan de klant");
  // Later opnieuw: Mollie bewaart nu gemeld=true, dus niets meer.
  const { mails: later, opties: o2 } = nepBetaling("paid", { gemeld: true });
  assert.equal(await betaling("tr_test1234", o2), 200);
  assert.equal(later.length, 0);
});

test("betaalstatus voor /bedankt: alleen toestand en referentie, van Mollie zelf", async () => {
  const vraag = (status, extra = {}, id = "tr_test1234") => betaalstatus(id, { merk: server, env,
    fetchFn: async (url) => (assert.equal(url, "https://api.mollie.com/v2/payments/" + id), antwoord(200, { status, mode: "live", metadata: { merk: "punchsite", ref: "PSTEST", ...velden, ...extra } })) });
  for (const [mollie, klant] of [["paid", "betaald"], ["open", "open"], ["pending", "open"], ["canceled", "geannuleerd"], ["failed", "mislukt"], ["expired", "verlopen"]])
    assert.deepEqual((await vraag(mollie)).json, { ok: true, status: klant, referentie: "PSTEST", test: false }, mollie);
  assert.equal((await vraag("paid", { merk: "ander" })).status, 404, "geen betalingen van een ander merk");
  assert.equal((await betaalstatus("../payments", { merk: server, env, fetchFn: () => assert.fail("geen oproep") })).status, 400);
  assert.equal((await betaalstatus("tr_test1234", { merk: server, env: {}, fetchFn: () => assert.fail("geen oproep") })).status, 503);
  assert.equal((await betaalstatus("tr_test1234", { merk: server, env, fetchFn: async () => antwoord(404, {}) })).status, 404);
});

test("bouw met bestellen: pagina's, serverfuncties en stem komen mee", async () => {
  const dist = await mkdtemp(path.join(tmpdir(), "bestellen-"));
  try {
    await bouw({ ...b, stem: true }, dist);
    const dir = path.join(dist, "punchsite");
    for (const f of ["bestellen/index.html", "voorwaarden/index.html", "bedankt/index.html", "bestel.js", "api/bestel.js", "api/betaling.js", "api/_bestelkern.js", "api/_prijzen.js", ...stemBestanden().map((s) => "stem/" + s)])
      assert.ok(existsSync(path.join(dir, f)), f);
    assert.match(await readFile(path.join(dir, "bestellen", "index.html"), "utf8"), /src="\/bestel\.js"/);
    const bedankt = await readFile(path.join(dir, "bedankt", "index.html"), "utf8");
    assert.match(bedankt, /src="\/bestel\.js"/, "/bedankt vraagt de afloop van de betaling op");
    assert.match(bedankt, /id="betaalstatus"[^>]*aria-live="polite"[^>]*hidden/);
    assert.ok(!serverMerk(b, paginas(b)).velden.includes("btwnummer"));
    assert.match(await readFile(path.join(dir, "websites", "index.html"), "utf8"), /href="\/bestellen\?pakket=basic"/);
    await bouw({ ...b, stem: false }, dist);
    assert.ok(!existsSync(path.join(dir, "stem")), "zonder stem geen geluidsbestanden");
    assert.doesNotMatch(await readFile(path.join(dir, "index.html"), "utf8"), /data-film-stem/);
  } finally { await rm(dist, { recursive: true, force: true }); }
});

test("eigenaar 29 nov: de klant betaalt bij het bestellen, nergens 'betalen na de factuur'", async () => {
  const dist = await mkdtemp(path.join(tmpdir(), "betalen-"));
  try {
    await bouw({ ...b, stem: false }, dist);
    const dir = path.join(dist, "punchsite");
    const teksten = await Promise.all(["bestellen/index.html", "voorwaarden/index.html", "bedankt/index.html", "bestel.js"].map((f) => readFile(path.join(dir, f), "utf8")));
    for (const t of teksten) assert.doesNotMatch(t, /na (onze bevestiging|de factuur)|op basis van onze factuur|bezorgen u de factuur/i);
    assert.match(teksten[0], /U betaalt bij het bestellen/);
    assert.match(teksten[1], /We starten nadat u betaald hebt/);
  } finally { await rm(dist, { recursive: true, force: true }); }
  // Na betaling: eerst een voorbeeld en de correctierondes.
  const { mails, opties } = nepBetaling("paid");
  await betaling("tr_test1234", opties);
  assert.match(mails[1].text, /eerste voorbeeld/);
});

test("eigenaar 29 nov: bestellen kan met alleen pakket, naam, e-mail en zaak", async () => {
  const mails = [];
  const kort = { onderneming: "Dakwerken Test", naam: "Jan", email: "jan@example.test", zaak_kort: "dakwerken" };
  const r = await bestel(verzoek({ pakket: "basic", extras: [], velden: kort }), { merk: server, prijzen, env: { ...env, MOLLIE_API_KEY: "" }, geheugen: maakGeheugen(),
    verstuur: async (m) => (mails.push(m), true), fetchFn: async () => assert.fail("geen betaling zonder sleutel") });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.match(mails[0].text, /Nog nodig voor de factuur: ondernemingsnummer, straat en nummer, postcode, gemeente/);
  assert.match(mails[0].text, /Voorwaarden aanvaard door te bestellen/);
  // Met Mollie: ook meteen naar de betaalpagina.
  const m = await bestel(verzoek({ pakket: "basic", extras: [], velden: kort }), { merk: server, prijzen, env, geheugen: maakGeheugen(), verstuur: async () => true,
    fetchFn: async () => antwoord(201, { id: "tr_kort1234", _links: { checkout: { href: "https://www.mollie.com/checkout/k" } } }) });
  assert.equal(m.json.url, "https://www.mollie.com/checkout/k");
});

test("betaald zonder adres: geen factuur zonder gegevens, de klant krijgt de vraag", async () => {
  const { mails, opties } = nepBetaling("paid", { btwnummer: "", straat: "", postcode: "", gemeente: "" });
  assert.equal(await betaling("tr_test1234", opties), 200);
  assert.match(mails[0].text, /Nog nodig voor de factuur: ondernemingsnummer, straat en nummer, postcode, gemeente\. Factuur pas maken/);
  assert.doesNotMatch(mails[0].text, /^Adres:/m);
  assert.match(mails[1].text, /Voor uw factuur hebben we nog nodig/);
  assert.match(mails[1].text, /https:\/\/punchsite\.be\/bedankt\?ref=PSTEST/);
  const vol = nepBetaling("paid");
  await betaling("tr_test1234", vol.opties);
  assert.doesNotMatch(vol.mails[0].text, /Nog nodig voor de factuur/);
  assert.doesNotMatch(vol.mails[1].text, /Voor uw factuur hebben we nog nodig/);
});

test("gegevens na de bestelling (/bedankt): alleen naar ons, gecontroleerd en beschermd", async () => {
  const mails = [];
  const doe = (extra = {}, velden2 = { btwnummer: "be0799832009", straat: "Teststraat 1", postcode: "9000", gemeente: "Gent" }, e = env) =>
    bestel(verzoek({ soort: "gegevens", referentie: "PS1234ABCD", invultijd: 4000, velden: velden2, ...extra }), { merk: server, prijzen, env: e, geheugen: maakGeheugen(), verstuur: async (m) => (mails.push(m), true) });
  const r = await doe();
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.deepEqual(mails.map((m) => m.to), ["info@punchsite.be"], "nooit naar een adres uit het formulier");
  assert.match(mails[0].subject, /^Gegevens PS1234ABCD: factuur en website$/);
  assert.match(mails[0].text, /btwnummer: BE 0799\.832\.009/);
  assert.match(mails[0].text, /Alle gegevens voor de factuur zijn er/);
  assert.equal((await doe({ referentie: "x" })).status, 400);
  assert.equal((await doe({ referentie_intern: "bot" })).status, 400, "vangveld");
  assert.equal((await doe({ invultijd: 100 })).status, 400, "te snel");
  assert.equal((await doe({}, { btwnummer: "BE0000000000" })).status, 422);
  assert.equal((await doe({}, {})).status, 422, "leeg heeft geen zin");
  assert.equal((await doe({}, { zaak_omschrijving: "Wij zijn dakwerkers." }, { ...env, SMTP_PASSWORD: "" })).status, 503);
  assert.equal((await doe({ }, { opmerking: "x" }, env)).status, 200);
  assert.equal(mails.length, 2);
  assert.match(mails[1].text, /Nog niet ontvangen voor de factuur/);
});

test("bestelpagina: alleen zaak, naam en e-mail verplicht, geen vinkjes, voorwaarden bij de knop", async () => {
  const dist = await mkdtemp(path.join(tmpdir(), "kort-"));
  try {
    await bouw({ ...b, stem: false }, dist);
    const html = await readFile(path.join(dist, "punchsite", "bestellen", "index.html"), "utf8");
    const formulier = html.slice(html.indexOf('id="bestel"'), html.indexOf("</form>", html.indexOf('id="bestel"')));
    const verplicht = [...formulier.matchAll(/<(?:input|textarea|select)\b[^>]*\bname="([^"]+)"[^>]*\brequired/g)].map((m) => m[1]).sort();
    assert.deepEqual(verplicht, ["email", "naam", "onderneming", "zaak_kort"]);
    assert.doesNotMatch(formulier, /type="checkbox" name="(zakelijk|voorwaarden)"/);
    assert.match(formulier, /Door te bestellen gaat u akkoord met de <a href="\/voorwaarden"/);
    assert.match(formulier, /Online bestellen is voor zelfstandigen en ondernemingen/);
    const bedankt = await readFile(path.join(dist, "punchsite", "bedankt", "index.html"), "utf8");
    assert.match(bedankt, /id="nagegevens" hidden/);
    assert.match(bedankt, /Gegevens voor uw website en uw factuur/);
    assert.match(await readFile(path.join(dist, "punchsite", "voorwaarden", "index.html"), "utf8"), /Door te bestellen aanvaardt u deze voorwaarden/);
  } finally { await rm(dist, { recursive: true, force: true }); }
});

test("eigenaar 29 nov: levertijd van het eerste voorbeeld en bewegende voorbeeldsites", async () => {
  const dist = await mkdtemp(path.join(tmpdir(), "knal-"));
  try {
    await bouw({ ...b, stem: false }, dist);
    const lees = (f) => readFile(path.join(dist, "punchsite", f), "utf8");
    const levertijd = /Uw eerste voorbeeld binnen 2 werkdagen na uw betaling en uw gegevens. Met spoed binnen 1 werkdag./;
    for (const f of ["index.html", "websites/index.html", "bestellen/index.html"]) assert.match(await lees(f), levertijd, f);
    const voorwaarden = await lees("voorwaarden/index.html");
    assert.match(voorwaarden, /binnen 2 werkdagen/);
    assert.match(voorwaarden, /melden we het u meteen/);
    assert.doesNotMatch(voorwaarden, /online (binnen|op) \d/, "geen datum voor online beloven");
    const start = await lees("index.html");
    assert.match(start, /<link rel="stylesheet" href="\/showreel\.css">/);
    const reels = start.match(/<div class="showreel[^"]*" aria-hidden="true">/g) || [];
    assert.equal(reels.length, 2, "achter de hero en achter de pakketten");
    for (const sector of ["Dakwerken", "Restaurant", "Kapsalon", "Bouwbedrijf", "Huisartsen", "Winkel"]) assert.match(start, new RegExp(sector + " Voorbeeld|Voorbeeld " + sector));
    assert.doesNotMatch(start.slice(start.indexOf('class="showreel'), start.indexOf('class="showreel') + 6000), /<img|<video|https?:\/\//, "geen beelden of video van elders");
    const css = await lees("showreel.css");
    assert.match(css, /prefers-reduced-motion:reduce\)\{\.sr-band,\.sr-pagina\{animation:none\}/);
    for (const kf of css.matchAll(/@keyframes [\w-]+\{(.*?)\}\}/g)) assert.doesNotMatch(kf[1], /(width|height|top|left|margin)\s*:/, "alleen transform: geen layout shift");
    assert.ok(css.length < 6000, "licht");
    assert.doesNotMatch(await lees("websites/index.html"), /class="showreel/, "alleen op de startpagina");
  } finally { await rm(dist, { recursive: true, force: true }); }
});

test("eigenaar 29 nov: nieuwe extra's bij elk pakket en extra pagina's", () => {
  assert.equal(bereken(prijzen, "basic", ["film", "3d"]).totaal, Math.round((175 + 49 + 50) * 121), "film en 3D ook bij Basic");
  assert.equal(bereken(prijzen, "basic", ["spoed", "gbp", "taal"]).totaal, (175 + 39 + 39 + 49) * 121);
  assert.equal(bereken(prijzen, "basic", [], [], 3).totaal, (175 + 3 * 19) * 121, "3 extra pagina's");
  for (const fout of [-1, 21, 1.5, NaN]) assert.equal(bereken(prijzen, "basic", [], [], fout), null, String(fout));
  assert.equal(bereken(prijzen, "basic", ["pagina"]), null, "extra pagina alleen als aantal");
  assert.equal(bereken(prijzen, "ultra", ["3d"]), null, "3D zit al in Ultra");
});

test("eigenaar 29 nov: alle websitevragen vóór de betaling open te klikken en erna opnieuw", async () => {
  const dist = await mkdtemp(path.join(tmpdir(), "vragen-"));
  try {
    await bouw({ ...b, stem: false }, dist);
    const lees = (f) => readFile(path.join(dist, "punchsite", f), "utf8");
    const bestelHtml = await lees("bestellen/index.html");
    // Twee schermen, elk met een open te klikken blok "Meer details"; samen bevatten ze alle vragen.
    const blokken = [...bestelHtml.matchAll(/<details class="meer">[\s\S]*?<\/details>/g)].map((m) => m[0]);
    assert.equal(blokken.length, 2);
    for (const x of blokken) assert.match(x, /Meer details \(optioneel, kan ook na betaling\)/);
    const blok = blokken.join("");
    const bedankt = await lees("bedankt/index.html");
    const na = bedankt.slice(bedankt.indexOf('id="nagegevens"'), bedankt.indexOf("</form>", bedankt.indexOf('id="nagegevens"')));
    for (const naam of [...WEBSITE_VRAGEN, "btwnummer", "straat", "postcode", "gemeente", "opmerking"]) {
      assert.match(blok, new RegExp(`name="${naam}"`), "vóór: " + naam);
      assert.match(na, new RegExp(`name="${naam}"`), "na: " + naam);
    }
    assert.doesNotMatch(blok, /required/, "alles in het blok is optioneel");
    assert.match(blok + na, /Logo en foto's/);
  } finally { await rm(dist, { recursive: true, force: true }); }
  // De nieuwe vragen komen mee in de mail "Gegevens PS…".
  const mails = [];
  const r = await bestel(verzoek({ soort: "gegevens", referentie: "PS1234ABCD", invultijd: 4000, velden: { zaak_paginas: "home, diensten", zaak_uren: "ma tot vr", zaak_moet: "realisaties", zaak_doel: "Meer aanvragen" } }),
    { merk: server, prijzen, env, geheugen: maakGeheugen(), verstuur: async (m) => (mails.push(m), true) });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  for (const regel of ["zaak_paginas: home, diensten", "zaak_uren: ma tot vr", "zaak_moet: realisaties", "zaak_doel: Meer aanvragen"]) assert.match(mails[0].text, new RegExp(regel));
  // En de bevestiging na betaling stelt dezelfde vragen, met de link naar /bedankt.
  const { mails: bevestiging, opties } = nepBetaling("paid");
  await betaling("tr_test1234", opties);
  assert.match(bevestiging[1].text, /welke pagina's u wilt/);
  assert.match(bevestiging[1].text, /openingsuren/);
  assert.match(bevestiging[1].text, /https:\/\/punchsite\.be\/bedankt\?ref=PSTEST/);
});

test("eigenaar 29 nov: bestellen in twee schermen met voortgang (1 Over u, 2 Pakket en betalen)", async () => {
  const dist = await mkdtemp(path.join(tmpdir(), "stappen-"));
  try {
    await bouw({ ...b, stem: false }, dist);
    const html = await readFile(path.join(dist, "punchsite", "bestellen", "index.html"), "utf8");
    assert.match(html, /<ol class="voortgang"[^>]*><li data-voortgang="1" aria-current="step"><b>1<\/b> Over u<\/li><li data-voortgang="2"><b>2<\/b> Pakket en betalen<\/li><\/ol>/);
    const stap1 = html.slice(html.indexOf('data-stap="1"'), html.indexOf('data-stap="2"'));
    const stap2 = html.slice(html.indexOf('data-stap="2"'), html.indexOf("</form>", html.indexOf('data-stap="2"')));
    const verplicht = (x) => [...x.matchAll(/\bname="([^"]+)"[^>]*\brequired|\brequired[^>]*\bname="([^"]+)"/g)].map((m) => m[1] || m[2]).sort();
    assert.deepEqual(verplicht(stap1), ["email", "naam", "onderneming", "zaak_kort"], "vier verplichte velden, allemaal op scherm 1");
    assert.deepEqual(verplicht(stap2), [], "niets verplicht op scherm 2");
    for (const naam of ["zaak_sector", "zaak_regio", "zaak_heeft_site"]) assert.match(stap1, new RegExp(`name="${naam}"`));
    assert.match(stap1, /data-verder>Verder<\/button>/);
    assert.match(stap2, /name="pakket"/);
    assert.match(stap2, /data-overzicht-kort/);
    assert.match(stap2, /Door te bestellen gaat u akkoord met de <a href="\/voorwaarden"/);
    assert.match(stap2, /data-terug>Terug naar stap 1<\/button>/);
    assert.ok(html.indexOf("referentie_intern") < html.indexOf('data-stap="1"'), "vangveld blijft");
    const bedankt = await readFile(path.join(dist, "punchsite", "bedankt", "index.html"), "utf8");
    assert.match(bedankt, /type="submit">Verzenden<\/button>/);
    const js = await readFile(path.join(dist, "punchsite", "bestel.js"), "utf8");
    assert.match(js, /sessionStorage/);
    assert.match(js, /Betaling ontvangen, bestelnummer/);
    assert.match(js, /Ontvangen, we starten met uw website/);
  } finally { await rm(dist, { recursive: true, force: true }); }
});

test("eigenaar 29 nov: bevestigingsmail in de huisstijl, warm en met de juiste informatie", async () => {
  const { mails, opties } = nepBetaling("paid", { naam: "Jan", extras: ["film", "spoed"] });
  await betaling("tr_test1234", opties);
  const m = mails[1];
  assert.equal(m.to, "klant@example.test");
  assert.equal(m.subject, "Bedankt! Uw website krijgt nu z'n punch 👊");
  assert.doesNotMatch(m.subject, /PS[0-9A-Z]|tr_/, "geen nummers in het onderwerp");
  assert.match(m.text, /^Hallo Jan,\n\nTop, uw betaling is binnen!/);
  assert.ok(m.html && m.text, "HTML en gewone tekst");
  for (const t of [m.text, m.html]) {
    assert.match(t, /Hallo Jan,/);
    assert.match(t, /PSTEST/);
    assert.match(t, /Ultra/);
    assert.match(t, /Bewegende film/);
    assert.match(t, /Spoed/);
    assert.match(t, /binnen 1 werkdag/, "met spoed 1 werkdag");
    assert.match(t, /Twee correctierondes/);
    assert.match(t, /Het team van PunchSite/);
    assert.match(t, /info@punchsite\.be/);
    assert.doesNotMatch(t, /bel ons|0470|\+32|tel:/, "eigenaar 30 nov: geen telefoon, contact via mail");
    assert.match(t, /https:\/\/punchsite\.be\/bedankt\?ref=PSTEST/);
    assert.doesNotMatch(t, /^\s*[-–—]\s/m, "geen streepjes als opsomming");
    assert.doesNotMatch(t, /Teststraat|straat:/i, "geen straatadres");
  }
  assert.match(m.html, /max-width:600px/);
  assert.match(m.html, /#12102b/);
  assert.match(m.html, /#ff4f6d/);
  assert.match(m.html, />Gegevens aanvullen</);
  assert.doesNotMatch(m.html, /<img/, "woordlogo in tekst, geen afbeelding");
  // Zonder spoed: 2 werkdagen. Namen worden veilig weergegeven.
  const { mails: m2, opties: o2 } = nepBetaling("paid", { naam: "<b>Ann</b>" });
  await betaling("tr_test1234", o2);
  assert.match(m2[1].text, /binnen 2 werkdagen/);
  assert.match(m2[1].html, /Hallo &lt;b&gt;Ann&lt;\/b&gt;,/);
});

test("eigenaar 30 nov: PunchSite met btw-nummer, naam alleen klein in de wettelijke zin, geen adres", async () => {
  const dist = await mkdtemp(path.join(tmpdir(), "wettelijk-"));
  try {
    await bouw({ ...b, stem: false }, dist);
    const lees = (f) => readFile(path.join(dist, "punchsite", f), "utf8");
    for (const f of ["index.html", "voorwaarden/index.html", "privacy/index.html", "bestellen/index.html"]) {
      const h = await lees(f);
      assert.match(h, /PunchSite · btw BE 0799\.832\.009/, f + ": voettekst");
      assert.match(h, /<p class="wettelijk"><small>PunchSite is een handelsnaam van Brecht De Lille \(eenmanszaak\)\.<\/small><\/p>/, f);
      assert.doesNotMatch(h, /Gevelzorg bv|zaakvoerder|Maldegem|Thijsken|9990/i, f);
    }
    assert.match(await lees("voorwaarden/index.html"), /PunchSite \(btw BE 0799\.832\.009\) is een handelsnaam van Brecht De Lille \(eenmanszaak\)\./);
    // Eigenaar 30 nov: de handelsnaamregel en het btw-nummer horen niet in de mails van de site.
    assert.doesNotMatch(await lees("api/_merk.js"), /handelsnaam|btw BE|wettelijk/);
  } finally { await rm(dist, { recursive: true, force: true }); }
  const merkMetRegel = { ...server, wettelijk: "PunchSite · btw BE 0799.832.009 · handelsnaam van Brecht De Lille (eenmanszaak)" };
  const { mails, opties } = nepBetaling("paid");
  await betaling("tr_test1234", { ...opties, merk: merkMetRegel });
  assert.match(mails[1].text, /handelsnaam van Brecht De Lille \(eenmanszaak\)$/);
  assert.match(mails[1].html, /font-size:12px[^>]*>Deze mail is verstuurd door PunchSite\. U kunt er gewoon op antwoorden\.<br>PunchSite · btw BE 0799\.832\.009/);
});

test("eigenaar 30 nov: sectorpagina's bouw, horeca en kappers voor Google en advertenties", async () => {
  const dist = await mkdtemp(path.join(tmpdir(), "sectoren-"));
  try {
    await bouw({ ...b, stem: false }, dist);
    const lees = (f) => readFile(path.join(dist, "punchsite", f), "utf8");
    const sitemap = await lees("sitemap.xml");
    const websites = await lees("websites/index.html");
    for (const [id, h1, pakket, reel] of [["bouw", "Een website voor uw bouwbedrijf", "professional", "Voorbeeld Dakwerken"], ["horeca", "Een website voor uw horecazaak", "basic", "Restaurant Voorbeeld"], ["kappers", "Uw salon online, in uw eigen stijl", "basic", "Kapsalon Voorbeeld"]]) {
      const h = await lees(`websites/${id}/index.html`);
      assert.match(h, new RegExp(`<h1>${h1}</h1>`), id);
      assert.match(h, new RegExp(`<link rel="canonical" href="https://punchsite\.be/websites/${id}">`), id + " canonical");
      assert.match(sitemap, new RegExp(`https://punchsite\.be/websites/${id}<`), id + " in sitemap");
      assert.match(websites, new RegExp(`href="/websites/${id}"`), id + " gelinkt vanaf /websites");
      assert.ok(h.includes(`href="/bestellen?pakket=${pakket}"`), id + " oproep");
      assert.match(h, /class="paginakop met-showreel"><div class="showreel" aria-hidden="true">/, id + " bewegend voorbeeld");
      assert.match(h, new RegExp(reel), id + " juiste sector in de showreel");
      assert.match(h, /showreel\.css/);
      assert.match(h, /Zo werkt het/);
      assert.match(h, /binnen 2 werkdagen/);
      assert.doesNotMatch(h.replace(/<[^>]+>/g, " "), /0470|\+32|€99|Maldegem|Gevelzorg bv/, id);
      assert.doesNotMatch(h, /href="tel:/, id);
    }
  } finally { await rm(dist, { recursive: true, force: true }); }
});

test("eigenaar 30 nov: Meta-pixel alleen na toestemming, Purchase alleen na een door Mollie bevestigde betaling", async () => {
  const dist = await mkdtemp(path.join(tmpdir(), "meting-"));
  try {
    await bouw({ ...b, stem: false }, dist);
    const lees = (f) => readFile(path.join(dist, "punchsite", f), "utf8");
    for (const f of ["index.html", "bestellen/index.html", "bedankt/index.html", "websites/bouw/index.html", "privacy/index.html"]) {
      const h = await lees(f);
      assert.match(h, /<script src="\/meting\.js" defer data-pixel="3789101751245581"><\/script>/, f);
      assert.doesNotMatch(h, /fbevents|facebook\.com\/tr|connect\.facebook/, f + ": in de HTML zelf niets van Meta");
      assert.doesNotMatch(h, /Geen cookies of trackers/, f);
      assert.match(h, /Meting alleen met uw toestemming · <button type="button" class="voorkeuren" data-cookievoorkeuren>Cookievoorkeuren<\/button>/, f);
    }
    const privacy = await lees("privacy/index.html");
    assert.match(privacy, /<h2 id="meting">Cookies en meting<\/h2>/);
    assert.match(privacy, /Alleen noodzakelijk/);
    const js = await lees("meting.js");
    assert.match(js, /if \(keuze === "ja"\) laadPixel\(\);\r?\n\}\)\(\);/, "de pixel laadt alleen bij keuze ja");
    assert.doesNotMatch(js, /<noscript|<img/, "geen meting zonder JavaScript");
    assert.match(js, /Alleen noodzakelijk/);
    assert.match(js, /Meting toestaan/);
    const bestelJs = await lees("bestel.js");
    assert.match(bestelJs, /r\.status === "betaald" && !r\.test && typeof r\.waarde === "number"/, "Purchase niet bij test of afgebroken betaling");
  } finally { await rm(dist, { recursive: true, force: true }); }
  // De server geeft het bedrag excl. btw alleen bij "betaald".
  const vraag = (status, mode = "live") => betaalstatus("tr_test1234", { merk: server, env, prijzen,
    fetchFn: async () => antwoord(200, { status, mode, metadata: { merk: "punchsite", ref: "PSTEST", pakket: "ultra", extras: ["film"] } }) });
  assert.equal((await vraag("paid")).json.waarde, 348);
  assert.equal((await vraag("canceled")).json.waarde, undefined);
  assert.equal((await vraag("open")).json.waarde, undefined);
});

test("eigenaar 8 dec: SEO (negen sectorpagina's, prijspagina, schema) en Web Analytics zonder cookies", async () => {
  const dist = await mkdtemp(path.join(tmpdir(), "seo-"));
  try {
    await bouw({ ...b, stem: false }, dist);
    const lees = (f) => readFile(path.join(dist, "punchsite", f), "utf8");
    const sitemap = await lees("sitemap.xml");
    const sectoren = ["bouw", "horeca", "kappers", "zorg", "winkels", "vrije-beroepen", "auto-transport", "schoonheid", "ambacht"];
    const titels = new Set(), beschrijvingen = new Set(), h1s = new Set(), intros = new Set();
    for (const r of [...sectoren.map((s) => "websites/" + s), "websites/prijs", "websites", "vragen", "", "werkwijze"]) {
      const h = await lees((r ? r + "/" : "") + "index.html");
      const titel = h.match(/<title>([^<]*)<\/title>/)[1], beschrijving = h.match(/<meta name="description" content="([^"]*)"/)[1], h1 = h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1].replace(/<[^>]+>/g, "");
      for (const [set, w, wat] of [[titels, titel, "titel"], [beschrijvingen, beschrijving, "beschrijving"], [h1s, h1, "h1"]]) { assert.ok(!set.has(w), `${r}: ${wat} niet uniek`); set.add(w); }
      assert.ok(beschrijving.length >= 70 && beschrijving.length <= 170, `${r}: beschrijving ${beschrijving.length} tekens`);
      assert.match(sitemap, new RegExp(`https://punchsite\.be/${r}<`), r + " in de sitemap");
      assert.match(h, /<script defer src="\/_vercel\/insights\/script\.js"><\/script>/, r + ": Web Analytics");
      assert.doesNotMatch(h.replace(/<[^>]+>/g, " "), /0470|\+32|Maldegem|Gevelzorg bv/, r);
      if (r.startsWith("websites/") && r !== "websites/prijs") {
        const intro = h.match(/<p class="lead">([^<]*)<\/p>/)[1];
        assert.ok(!intros.has(intro), r + ": inleiding is een kopie"); intros.add(intro);
        assert.match(h, /Andere sectoren/); assert.match(h, /href="\/websites\/prijs"/); assert.match(h, /href="\/bestellen\?pakket=/);
      }
    }
    const ld = (h) => [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    const start = ld(await lees("index.html"))[0]["@graph"].map((x) => x["@type"]);
    assert.deepEqual(start, ["Organization", "WebSite", "Service"]);
    const dienst = ld(await lees("websites/index.html"))[0]["@graph"].find((x) => x["@type"] === "Service");
    assert.deepEqual(dienst.offers.map((o) => [o.price, o.priceCurrency, o.priceSpecification.valueAddedTaxIncluded]), [["175", "EUR", false], ["219", "EUR", false], ["299", "EUR", false]]);
    const faq = ld(await lees("vragen/index.html"))[0]["@graph"][0];
    assert.equal(faq["@type"], "FAQPage");
    assert.ok(faq.mainEntity.length >= 10);
    assert.ok(faq.mainEntity.every((q) => q.name && q.acceptedAnswer.text && !/[<>]/.test(q.acceptedAnswer.text)));
    assert.match(await lees("websites/prijs/index.html"), /<h1>Wat kost een website laten maken in 2026\?<\/h1>/);
    const js = await lees("bestel.js");
    assert.match(js, /window\.va\("event", \{ name: "bestellen_stap_" \+ n \}\)/);
    assert.match(js, /window\.va\("event", \{ name: "betaald"/);
  } finally { await rm(dist, { recursive: true, force: true }); }
});

test("8 dec: gids met vier artikels (600 tot 900 woorden, Article-schema, interne links)", async () => {
  const { ARTIKELS, aantalWoorden } = await import("./gids.mjs");
  assert.equal(ARTIKELS.length, 4);
  for (const a of ARTIKELS) assert.ok(aantalWoorden(a) >= 600 && aantalWoorden(a) <= 900, a.slug + ": " + aantalWoorden(a) + " woorden");
  const dist = await mkdtemp(path.join(tmpdir(), "gids-"));
  try {
    await bouw({ ...b, stem: false }, dist);
    const lees = (f) => readFile(path.join(dist, "punchsite", f), "utf8");
    const sitemap = await lees("sitemap.xml");
    assert.match(sitemap, /https:\/\/punchsite\.be\/gids</);
    for (const a of ARTIKELS) {
      const h = await lees(`gids/${a.slug}/index.html`);
      assert.match(sitemap, new RegExp(`https://punchsite\.be/gids/${a.slug}<`), a.slug + " in sitemap");
      const ld = JSON.parse(h.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
      assert.equal(ld["@type"], "Article"); assert.equal(ld.headline, a.titel);
      for (const link of ["/websites/prijs", "/websites", "/bestellen"]) assert.ok(h.includes(`href="${link}"`), a.slug + " linkt naar " + link);
      assert.match(h, /href="\/websites\/(bouw|horeca|kappers|zorg|winkels|vrije-beroepen|auto-transport|schoonheid|ambacht)"/, a.slug + ": sectorlink");
      const tekst = h.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
      assert.doesNotMatch(tekst, /0470|\+32|Maldegem|Gevelzorg bv|\d+ ?%(?! btw)/, a.slug + ": geen telefoon, adres of verzonnen percentages");
      assert.doesNotMatch(tekst, /[–—]| - /, a.slug + ": geen streepjes");
    }
    assert.ok((await lees("gids/index.html")).includes('href="/gids/website-op-gsm"'));
    assert.ok((await lees("vragen/index.html")).includes('href="/gids"'));
    assert.ok((await lees("websites/bouw/index.html")).includes('href="/gids"'));
  } finally { await rm(dist, { recursive: true, force: true }); }
});
