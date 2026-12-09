// Controle: node --test online-merken/test.mjs (bouwt in een tijdelijke map; verstuurt niets).
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import merken, { INSTELLINGEN, TIJDELIJK, PRIJZEN } from "./merken.mjs";
import { instelling, paginas, serverMerk, bouw, TAAL } from "./bouw.mjs";
import { verwerk, maakGeheugen } from "../template/server/_kern.js";

for (const merk of merken) {
  const b = instelling(merk);
  const alle = paginas(b);

  test(merk.id + ": links kloppen, geen streepjes als scheiding, geen verzonnen prijzen", () => {
    for (const [route, page] of Object.entries(alle)) {
      for (const [, href] of page.body.matchAll(/href="(\/[^"?#]*)/g)) assert.ok(alle[href], route + " verwijst naar onbekende pagina " + href);
      const tekst = (page.title + " " + page.description + " " + page.body).replace(/<[^>]+>/g, " ");
      assert.doesNotMatch(tekst, /[–—]| - /, route + " gebruikt een streepje als scheiding");
      assert.doesNotMatch(tekst, /EUR/, route + " noemt een bedrag");
      // Alleen prijzen die de eigenaar vaststelde (PunchSite, 29 november 2026); IronDeal noemt er geen.
      for (const [, bedrag] of tekst.matchAll(/€\s?(\d+(?:[.,]\d+)*)/g)) assert.ok(merk.id === "punchsite" && PRIJZEN.includes(Number(bedrag)), route + " noemt een niet vastgestelde prijs: " + bedrag);
      // Eigenaar 30 nov 2026: zijn naam alleen in de wettelijke zin "… is een handelsnaam van Brecht De Lille (eenmanszaak)".
      assert.doesNotMatch(tekst.replace(/handelsnaam van Brecht De Lille \(eenmanszaak\)|trade name of Brecht De Lille \(sole proprietorship, Belgium\)/g, ""), /De Lille/, route + " noemt De Lille buiten de wettelijke zin");
      assert.doesNotMatch(tekst, /Gevelzorg bv/i, route + " noemt Gevelzorg bv (alleen gevelzorg.be mag dat)");
    }
    for (const [href] of b.nav) assert.ok(alle[href], "menu verwijst naar " + href);
  });

  if (merk.id === "irondeal") test("irondeal: minstens 60 productlijnen, elk met eigen pagina en eigen tekst", () => {
    const producten = Object.entries(alle).filter(([route]) => /^\/trade\/[^/]+\/[^/]+$/.test(route));
    assert.ok(producten.length >= 60, "slechts " + producten.length);
    assert.equal(new Set(producten.map(([, p]) => p.description)).size, producten.length, "dubbele omschrijving");
    for (const [route, p] of producten) assert.ok(p.body.includes("Where the value is") && p.body.includes("Check before you deal"), route);
  });

  test(merk.id + ": bouwt met de juiste robots-instelling en het juiste contactpunt", async () => {
    const dist = await mkdtemp(path.join(tmpdir(), "online-merken-"));
    try {
      await bouw(b, dist);
      const home = await readFile(path.join(dist, b.id, "index.html"), "utf8");
      // Indexable only with live, mailbox and company details (owner 29 Nov 2026: all three set).
      if (b.indexable) {
        assert.doesNotMatch(home, /noindex/);
        assert.match(await readFile(path.join(dist, b.id, "robots.txt"), "utf8"), /Allow: \/\nSitemap: https:\/\//);
      } else assert.match(home, /noindex,nofollow/);
      // Once the brand mailbox exists (owner 29 Nov), the site shows info@<domain>; before that the temporary contact.
      assert.ok(INSTELLINGEN[b.id].mailboxKlaar ? home.includes("info@" + INSTELLINGEN[b.id].domain) : home.includes(TIJDELIJK.email) && home.includes(TAAL[b.taal || "nl"].volgt));
      for (const [, links] of b.voetkolommen || []) for (const [href] of links) assert.ok(alle[href], "voettekst verwijst naar onbekende pagina " + href);
      if (b.taal === "en") assert.match(await readFile(path.join(dist, b.id, "offerte.js"), "utf8"), /Send with your email program/);
      for (const f of ["stijl.css", "offerte.js", "formulier.css", "fonts.css", "favicon.svg", "robots.txt", "api/aanvraag.js", "api/_kern.js", "api/_merk.js", "404.html"])
        assert.ok(existsSync(path.join(dist, b.id, f)), f);
    } finally { await rm(dist, { recursive: true, force: true }); }
  });

  test(merk.id + ": elke keuze in elk formulier wordt door de serverfunctie aanvaard", async () => {
    const server = serverMerk(b, alle);
    assert.ok(["naam", "email", "gemeente", "dienst", "vraag", "soort"].every((v) => server.velden.includes(v)));
    for (const [route, page] of Object.entries(alle).filter(([, p]) => p.body.includes('id="quote"')))
      for (const veld of ["naam", "email", "gemeente", "dienst", "vraag"]) assert.match(page.body, new RegExp(`name="${veld}"`), route + " mist " + veld);
    let verzonden;
    for (const [i, dienst] of Object.keys(server.diensten).entries()) {
      const antwoord = await verwerk(
        { method: "POST", ip: "10.0.0." + i, headers: { origin: "https://" + b.domain, host: b.domain, "content-type": "application/json" },
          body: { id: "test-aanvraag-0000" + i, invultijd: 5000, referentie_intern: "", velden: { naam: "Test", email: "test@example.test", gemeente: "Test", vraag: "Testvraag", dienst, soort: "Test" } } },
        { merk: server, env: { SMTP_HOST: "x", SMTP_USER: "u@example.test", SMTP_PASSWORD: "nagebootst" }, verstuur: async (m) => (verzonden = m, true), geheugen: maakGeheugen() });
      assert.equal(antwoord.status, 200, dienst + ": " + JSON.stringify(antwoord.json));
      assert.equal(verzonden.to, b.email);
    }
  });

  test(merk.id + ": na domein, mailbox en ondernemingsgegevens wordt de site indexeerbaar met eigen adres", () => {
    const klaar = { [b.id]: { ...INSTELLINGEN[b.id], mailboxKlaar: true, live: true, legal: { entity: "Testonderneming", enterpriseNumber: "0000.000.000", address: "" } } };
    const live = instelling(merk, klaar);
    assert.equal(live.indexable, true);
    assert.equal(live.email, "info@" + live.domain);
    assert.equal(instelling(merk, { [b.id]: { ...klaar[b.id], legal: { entity: "", enterpriseNumber: "", address: "" } } }).indexable, false, "zonder ondernemingsgegevens nooit indexeerbaar");
  });
}

// Masterprompt 30 nov 2026 (chat C): sectorpagina's met sectorvoorbeeld, vastgestelde prijs en één bestelroute.
test("punchsite: sectorpagina's bouw, horeca en kappers met voorbeeld, prijs en één bestelroute", async () => {
  const merk = merken.find(m => m.id === "punchsite"), b = instelling(merk), alle = paginas(b);
  const { PAKKETTEN } = await import("./merken.mjs");
  for (const id of ["bouw", "horeca", "kappers"]) {
    const page = alle["/websites/" + id];
    assert.ok(page, "/websites/" + id + " ontbreekt");
    assert.match(page.title, /vanaf €175 \| PunchSite$/);
    assert.match(page.body, /met-showreel/, id + " toont geen sectorvoorbeeld");
    const routes = [...new Set([...page.body.matchAll(/href="(\/bestellen[^"]*)"/g)].map(m => m[1]))];
    assert.equal(routes.length, 1, id + " heeft meer dan één bestelroute: " + routes);
    const pakket = new URL(routes[0], "https://punchsite.be").searchParams.get("pakket");
    assert.ok(PAKKETTEN.some(p => p.id === pakket), id + " verwijst naar onbekend pakket " + pakket);
    assert.match(alle["/websites"].body, new RegExp('href="/websites/' + id + '"'), "/websites linkt niet naar " + id);
  }
  const dir = await mkdtemp(path.join(tmpdir(), "punchsite-sectoren-"));
  try {
    await bouw(b, dir);
    const sitemap = await readFile(path.join(dir, "punchsite", "sitemap.xml"), "utf8");
    for (const id of ["bouw", "horeca", "kappers"]) assert.match(sitemap, new RegExp("https://punchsite.be/websites/" + id + "<"));
  } finally { await rm(dir, { recursive: true, force: true }); }
});
