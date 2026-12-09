// Controle: node --test online-merken/voorbeeldsites.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import merken from "./merken.mjs";
import { instelling, paginas, bouw } from "./bouw.mjs";
import { VOORBEELDEN, voorbeeldHtml } from "./voorbeeldsites.mjs";
import { SECTOREN } from "./sectoren.mjs";

const b = instelling(merken.find((m) => m.id === "punchsite"));
const alle = paginas(b);

test("eigenaar 8 dec: minstens 20 voorbeeldsites, geen bedrijfsnamen, een deel met film of 3D", () => {
  assert.ok(VOORBEELDEN.length >= 20, "slechts " + VOORBEELDEN.length);
  assert.equal(new Set(VOORBEELDEN.map((v) => v.slug)).size, VOORBEELDEN.length, "dubbele slug");
  assert.equal(new Set(VOORBEELDEN.map((v) => v.titel)).size, VOORBEELDEN.length, "dubbele titel");
  // Eigenaar: geen naam die naar een bedrijf verwijst. Op de site staat altijd "Uw <zaak>".
  for (const v of VOORBEELDEN) assert.match(v.naam, /^Uw [A-Z][a-z]+$/, v.slug + ": naam moet 'Uw <zaak>' zijn, niet " + v.naam);
  // Eigenaar: er moeten bewegende websites tussen zitten.
  assert.ok(VOORBEELDEN.filter((v) => v.beweging === "film").length >= 6, "te weinig voorbeelden met film");
  assert.ok(VOORBEELDEN.filter((v) => v.beweging === "3d").length >= 6, "te weinig voorbeelden met 3D");
  for (const v of VOORBEELDEN) {
    assert.ok(alle["/voorbeelden/" + v.slug]?.raw, v.slug + " heeft geen pagina");
    assert.ok(v.sector === "andere" || SECTOREN[v.sector], v.slug + ": onbekende sector " + v.sector);
  }
  for (const id of Object.keys(SECTOREN)) assert.ok(VOORBEELDEN.some((v) => v.sector === id), "geen voorbeeld voor sector " + id);
});

test("voorbeeldsites: altijd als voorbeeld gemarkeerd, noindex, geen telefoon, adres, streepjes of verzonnen reacties", () => {
  for (const v of VOORBEELDEN) {
    const html = voorbeeldHtml(v);
    const tekst = html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<svg[\s\S]*?<\/svg>/g, " ").replace(/<[^>]+>/g, " ");
    assert.match(html, /Voorbeeld van PunchSite\.<\/strong> Uw naam, kleuren en foto's komen hier\./, v.slug + " mist de voorbeeldband");
    assert.match(html, /<meta name="robots" content="noindex,follow">/, v.slug + " is niet noindex");
    assert.doesNotMatch(tekst, /\+32|\b0\d{2,3}[ /.]?\d{2}[ .]?\d{2}[ .]?\d{2}\b|tel:/, v.slug + " noemt een telefoonnummer");
    assert.doesNotMatch(tekst, /(straat|laan|steenweg)\b|\b\d{4} [A-Z]/i, v.slug + " noemt een adres");
    assert.doesNotMatch(tekst, /[–—]| - /, v.slug + " gebruikt een streepje als scheiding");
    assert.doesNotMatch(tekst, /sterren|★|reviews?\b|tevreden klanten|Gevelzorg bv|De Lille/i, v.slug + " bevat iets wat niet mag");
    assert.doesNotMatch(html, /https?:\/\/(?!punchsite\.be)/, v.slug + " laadt iets van buitenaf");
    // Eigenaar: geen kale voorbeelden. Elke site beweegt en heeft een volledige opbouw.
    for (const deel of ['class="aurora"', 'class="loopband"', 'class="scene', 'id="diensten"', 'id="sfeer"', 'id="vragen"', 'class="slot"', 'id="contact"', 'class="voet"']) assert.ok(html.includes(deel), v.slug + " mist " + deel);
    if (v.beweging === "film") assert.match(html, /class="film-kader"/, v.slug + " mist de film");
    if (v.beweging === "3d") assert.match(html, /class="drie-d"/, v.slug + " mist de 3D kop");
    if (v.beweging === "film" || (v.beweging === "3d" && v.pakket !== "ultra")) assert.match(html, new RegExp("extra=" + v.beweging), v.slug + ": extra niet in de bestellink");
    assert.match(html, new RegExp(`/bestellen\\?pakket=(basic|professional|ultra)(&amp;extra=(film|3d))?&amp;voorbeeld=`), v.slug + " mist de bestelknop");
  }
});

test("galerij op /voorbeelden, de startpagina en de sectorpagina's", () => {
  for (const v of VOORBEELDEN) assert.ok(alle["/voorbeelden"].body.includes(`href="/voorbeelden/${v.slug}"`), "galerij mist " + v.slug);
  assert.match(alle["/"].body, /class="vb-galerij"/);
  for (const id of Object.keys(SECTOREN)) assert.match(alle["/websites/" + id].body, /Voorbeelden voor uw sector/, id);
});

test("bouw: voorbeeldsites als eigen HTML, niet in de sitemap, wel als miniatuur toegelaten", async () => {
  const dist = await mkdtemp(path.join(tmpdir(), "voorbeeldsites-"));
  try {
    await bouw(b, dist);
    const v = VOORBEELDEN[0];
    const html = await readFile(path.join(dist, "punchsite", "voorbeelden", v.slug, "index.html"), "utf8");
    assert.ok(html.startsWith("<!doctype html>") && html.includes("/voorbeeldsite.css") && !html.includes('class="top"'), "voorbeeldsite in merkopmaak");
    assert.doesNotMatch(await readFile(path.join(dist, "punchsite", "sitemap.xml"), "utf8"), /voorbeelden\//);
    const vercel = JSON.parse(await readFile(path.join(dist, "punchsite", "vercel.json"), "utf8"));
    const regel = vercel.headers.find((h) => h.source === "/voorbeelden/(.*)");
    assert.ok(regel.headers.some((h) => h.key === "X-Frame-Options" && h.value === "SAMEORIGIN"));
    assert.ok(regel.headers.some((h) => h.key === "X-Robots-Tag" && /noindex/.test(h.value)));
    assert.ok(vercel.headers[0].headers.some((h) => h.key === "X-Frame-Options" && h.value === "DENY"), "rest van de site blijft DENY");
    for (const f of ["voorbeeldsite.css", "voorbeeldstijlen.css", "voorbeeldsite.js", "voorbeelden.css", "voorbeelden.js"]) await readFile(path.join(dist, "punchsite", f));
  } finally { await rm(dist, { recursive: true, force: true }); }
});

test("galerij: elk voorbeeld heeft een stilstaand beeld (anders: node online-merken/maak-miniaturen.mjs)", async () => {
  const { stat } = await import("node:fs/promises");
  const map = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "voorbeeld-beelden");
  for (const v of VOORBEELDEN) {
    const s = await stat(path.join(map, v.slug + ".png")).catch(() => null);
    assert.ok(s && s.size > 20000, "miniatuur ontbreekt of is leeg: " + v.slug);
  }
});

test("eigenaar 8 dec: 24 verschillende stijlen, geen twee voorbeelden in dezelfde uitstraling", async () => {
  const css = await readFile(new URL("./voorbeeldstijlen.css", import.meta.url), "utf8");
  const stijlen = VOORBEELDEN.map((v) => v.stijl);
  assert.equal(new Set(stijlen).size, VOORBEELDEN.length, "twee voorbeelden delen een stijl");
  for (const v of VOORBEELDEN) {
    assert.ok(v.stijl, v.slug + " heeft geen stijl");
    assert.ok(voorbeeldHtml(v).includes(`class="stijl-${v.stijl} `), v.slug + ": stijlklasse ontbreekt op body");
    const regels = css.split("\n").filter((r) => r.includes(".stijl-" + v.stijl + " ") || r.includes(".stijl-" + v.stijl + "{")).length;
    assert.ok(regels >= 8, v.slug + ": stijl " + v.stijl + " heeft te weinig eigen opmaak (" + regels + " regels)");
  }
});
