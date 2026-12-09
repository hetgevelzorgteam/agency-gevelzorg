// Maakt mails/voorbeeld-bevestiging.html: de bevestiging na betaling zoals een klant ze krijgt, met voorbeeldgegevens.
// Gebruik: node online-merken/mails/maak-voorbeeld.mjs
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bevestigingMail } from "../server/bestel-kern.js";

const hier = path.dirname(fileURLToPath(import.meta.url));
const merk = { id: "punchsite", naam: "PunchSite", email: "info@punchsite.be", telefoon: "" };
const m = { ref: "PS1A2B3C4D", naam: "Sofie", extras: ["film"] };
const { html } = bevestigingMail({
  merk, domein: "punchsite.be", m, bedrag: "€283,14", test: false,
  ontbreektVoorFactuur: ["ondernemingsnummer", "straat en nummer", "postcode", "gemeente"],
  regels: [["Website Basic", "€175,00 excl. btw"], ["Bewegende film", "€49,00 excl. btw"]],
});
writeFileSync(path.join(hier, "voorbeeld-bevestiging.html"), html);
console.log("mails/voorbeeld-bevestiging.html gemaakt");
