// Punt 27 (masterprompt 30 nov): voorbeeldorder met een wijzigingsverzoek, interne overdracht en oplevercontrole.
import { test } from "node:test";
import assert from "node:assert/strict";
import { OFFER, newOrder, advance, BRECHT_DECIDES, COMMERCIAL_OVERVIEW, judgeAssignment } from "../src/lib/punchsite-offer";

const all = OFFER.acceptatie.map(() => true);

test("voorbeeldorder van kwalificatie tot oplevering, met wijziging, overdracht en beslismomenten", () => {
  let o = newOrder("PSTEST0001", false);
  o = advance(o, "prijsvoorstel", "verkoop");
  o = advance(o, "betaling", "klant");
  assert.throws(() => advance(o, "intake", "Jules Goossens"), /niet bevestigd door Mollie/);
  o = advance(o, "intake", "Jules Goossens", { paymentVerified: true });
  o = advance(o, "overdracht", "Jules Goossens");
  o = advance(o, "bouw", "sectorbouwer");
  o = advance(o, "controle", "Elias Van Hove");
  assert.throws(() => advance(o, "voorbeeld", "Brecht"), /Controleurs/);
  const waiting = advance(o, "voorbeeld", "studio", { checksPassed: true });
  assert.equal(waiting.step, "controle"); assert.equal(waiting.waitingFor, BRECHT_DECIDES.voorbeeld);
  o = advance(o, "voorbeeld", "Brecht", { checksPassed: true });
  o = advance(o, "wijziging", "klant");
  o = advance(o, "bouw", "sectorbouwer"); o = advance(o, "controle", "Ilse Coene"); o = advance(o, "voorbeeld", "Brecht", { checksPassed: true });
  o = advance(o, "oplevercontrole", "Elias Van Hove");
  assert.throws(() => advance(o, "opgeleverd", "Brecht", { acceptance: all.map((v, i) => i > 0) }), /acceptatiecriteria/);
  assert.equal(advance(o, "opgeleverd", "Elias Van Hove", { acceptance: all }).waitingFor, BRECHT_DECIDES.opgeleverd);
  o = advance(o, "opgeleverd", "Brecht", { acceptance: all });
  assert.equal(o.step, "opgeleverd"); assert.equal(o.correctionRounds, 1);
  assert.deepEqual(o.log.map(l => l.step).slice(0, 6), ["kwalificatie", "prijsvoorstel", "betaling", "intake", "overdracht", "bouw"]);
});

test("websitecopy wordt pas aangeboden na een prijs van Brecht; een derde gratis ronde bestaat niet", () => {
  assert.equal(advance(newOrder("PSTEST0002", true), "prijsvoorstel", "verkoop").waitingFor, BRECHT_DECIDES.prijsvoorstel);
  assert.throws(() => advance(advance(newOrder("PSTEST0002", true), "prijsvoorstel", "Brecht"), "betaling", "klant"), /websitecopy heeft nog geen prijs/i);
  let o = { ...newOrder("PSTEST0003", false), step: "voorbeeld" as const, correctionRounds: 2 };
  assert.throws(() => advance(o, "wijziging", "klant"), /2 inbegrepen correctierondes/);
  assert.throws(() => advance(newOrder("x", false), "bouw", "iemand"), /niet toegestaan/);
});

test("commercieel overzicht en beoordeling van nieuwe opdrachten", () => {
  assert.equal(COMMERCIAL_OVERVIEW.length, 6);
  assert.equal(judgeAssignment({ vraag: 2, vaardigheden: 2, marge: 2, oplevertijd: 1, afhankelijkheden: 1, betaalwijze: 0 }).go, false);
  assert.equal(judgeAssignment({ vraag: 2, vaardigheden: 2, marge: 1, oplevertijd: 1, afhankelijkheden: 1, betaalwijze: 2 }).go, true);
});
