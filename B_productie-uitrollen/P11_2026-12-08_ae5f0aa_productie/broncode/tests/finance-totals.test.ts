// Punt 20 (masterprompt 30 nov): offerte (Hydrofluxx), open factuur, betaalde factuur, creditnota en een dubbele
// PunchSite-factuur uit agency en Billit. Verzonnen testbedragen; geen koppeling met Billit of Google.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fromAgencyInvoice, fromBillit, fromGoogleAds, reconcile, totals, missingSources } from "../src/lib/finance-totals";

const agency = [
  fromAgencyInvoice({ number: "PS-2026-0001", orderReference: "PSAAAA0001", issueDate: "2026-11-10", exclCents: 21900, vatCents: 4599, totalCents: 26499 }),
  fromAgencyInvoice({ number: "PS-2026-0002", orderReference: "PSAAAA0002", issueDate: "2026-11-12", exclCents: 17500, vatCents: 3675, totalCents: 21175 }),
  fromAgencyInvoice({ number: "PSC-2026-0001", orderReference: "PSAAAA0002", issueDate: "2026-11-20", exclCents: 17500, vatCents: 3675, totalCents: 21175, creditFor: "PS-2026-0002" }),
];
const billit = fromBillit([
  "type;nummer;datum;klant;excl;btw;totaal;valuta;status;referentie",
  "Offerte;2026-45;2026-11-05;Hydrofluxx BV;1.950,00;409,50;2.359,50;EUR;open;",
  "Factuur;2026-101;2026-11-08;Testklant BV;1.000,00;210,00;1.210,00;EUR;open;",
  "Factuur;2026-102;2026-11-09;Testklant BV;500,00;105,00;605,00;EUR;betaald;",
  "Factuur;PS-2026-0001;2026-11-10;PunchSite-klant;219,00;45,99;264,99;EUR;betaald;PSAAAA0001",
  "Rapport;X;2026-11-01;;0;0;0;EUR;;",
].join("\n"), "2026-11-30T10:00:00Z");
const ads = fromGoogleAds("Dag,Campagne,Kosten,Valuta\n2026-11-03,Gevel particulier,12.40,EUR\n2026-11-04,Gevel particulier,10.00,EUR", "2026-11-30T10:00:00Z");

test("Billit-export: soorten, negatieve creditnota, afgewezen rij met reden", () => {
  assert.deepEqual(billit.docs.map(d => d.kind), ["offerte", "factuur", "factuur", "factuur"]);
  assert.equal(billit.docs[0].company, "hydrofluxx");
  assert.deepEqual(billit.rejected, [{ row: 6, reason: "onbekend documenttype 'Rapport'" }]);
  assert.equal(agency[2].totalCents, -21175, "creditnota telt negatief");
});

test("dubbele PunchSite-factuur telt één keer; aparte totalen per soort met btw-basis", () => {
  const r = reconcile([...agency, ...billit.docs, ...ads], "2026-12");
  assert.deepEqual(r.duplicates, ["PS-2026-0001"]);
  assert.deepEqual(r.differences.map(d => d.number), ["PS-2026-0002", "PSC-2026-0001"], "nog niet in Billit, met reden");
  const t = totals(r.kept, "2026-11");
  assert.equal(t.offertes.aantal, 1); assert.equal(t.offertes.exclCents, 195000);
  assert.equal(t.facturen.aantal, 4, "2 agency + 2 Billit, de dubbele niet");
  assert.equal(t.facturen.exclCents, 21900 + 17500 + 100000 + 50000);
  assert.equal(t.facturenOpen.aantal, 1);
  assert.equal(t.creditnotas.totaalCents, -21175);
  assert.equal(t.netteOmzetExclCents, 21900 + 100000 + 50000, "creditnota haalt de gecrediteerde factuur weg; offerte telt niet mee");
  assert.equal(t.advertenties.totaalCents, 2240); assert.deepEqual(t.advertenties.bronnen, ["google-ads"]);
  assert.deepEqual(t.facturen.valuta, ["EUR"]); assert.equal(t.facturen.laatsteSync, "2026-11-30T10:00:00Z");
});

test("bedragverschil tussen agency en Billit wordt verklaard, niet stil gekozen", () => {
  const off = fromBillit("type;nummer;datum;klant;excl;btw;totaal;valuta;status\nFactuur;PS-2026-0001;2026-11-10;x;219,00;45,99;265,00;EUR;betaald", "2026-11-30");
  const r = reconcile([agency[0], ...off.docs], "2026-11");
  assert.match(r.differences[0].reason, /bedrag verschilt/);
});

test("ontbrekende bronnen worden benoemd", () => {
  assert.equal(missingSources(agency).length, 3);
  assert.deepEqual(missingSources([...agency, ...billit.docs, ...ads]).map(s => s.split(":")[0]), ["Mollie"]);
});
