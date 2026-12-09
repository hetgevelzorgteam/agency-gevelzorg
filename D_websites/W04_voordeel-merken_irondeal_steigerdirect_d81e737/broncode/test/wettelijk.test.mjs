// Eigenaar 30 nov 2026: elk merk in deze repo is een handelsnaam van de eenmanszaak (KBO BE 0799.832.009).
// Alleen GevelZorg (gevelzorg.be, niet in deze repo) blijft "Gevelzorg bv". Nooit een adres online.
// Controle: node --test test/wettelijk.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { LEGAL } from "../template/shared.mjs";

test("template-merken: handelsnaam van de eenmanszaak, geen Gevelzorg bv, geen adres", async () => {
  assert.equal(LEGAL.entity, "Brecht De Lille (eenmanszaak)");
  assert.equal(LEGAL.enterpriseNumber, "BE 0799.832.009");
  assert.equal(LEGAL.address, "", "nooit een adres online");
  assert.equal(LEGAL.tradeName, true);
  const build = await readFile(new URL("../template/build.mjs", import.meta.url), "utf8");
  assert.match(build, /\$\{esc\(b\.name\)\} · btw \$\{esc\(LEGAL\.enterpriseNumber\)\}/, "voettekst: <Merk> · btw BE …");
  assert.match(build, /\$\{esc\(b\.name\)\} is een handelsnaam van \$\{esc\(LEGAL\.entity\)\}\./, "kleine wettelijke regel");
  assert.doesNotMatch(build + JSON.stringify(LEGAL), /Gevelzorg bv/i);
});

test("eigenaar 30 nov: geen Agency De Lille of Tali Group op de merksites (alleen gevelzorg.be valt erbuiten)", async () => {
  const { readdir } = await import("node:fs/promises");
  const bronnen = [];
  for (const map of ["template", "brands", "b2b", "online-merken", "online-merken/server"]) {
    for (const f of await readdir(new URL(`../${map}/`, import.meta.url)).catch(() => [])) {
      if (!/\.(mjs|js)$/.test(f) || /\.test\./.test(f)) continue;
      bronnen.push([`${map}/${f}`, await readFile(new URL(`../${map}/${f}`, import.meta.url), "utf8")]);
    }
  }
  assert.ok(bronnen.length > 10);
  for (const [naam, tekst] of bronnen) {
    // Commentaarregels tellen niet mee: alleen wat op de site kan komen.
    const code = tekst.split(/\r?\n/).filter((l) => !/^\s*\/\//.test(l)).join("\n");
    assert.doesNotMatch(code, /Agency De Lille|Tali Group/, naam);
  }
});
