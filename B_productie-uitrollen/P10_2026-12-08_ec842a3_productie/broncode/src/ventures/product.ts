export const registerFilename = "werfregister-v1.csv";
const headers = ["Werfcode", "Werkdatum", "Documentsoort", "Referentie", "Leverancier", "Hoeveelheid", "Eenheid", "Ontbrekend bewijs", "Verantwoordelijke", "Status"];
export function digitalRegister() {
  const rows = [headers, ["", "", "Bestelbon", "", "", "", "", "", "", "Te controleren"],
    ["", "", "Leverbon", "", "", "", "", "", "", "Te controleren"],
    ["", "", "Urenstaat", "", "", "", "", "", "", "Te controleren"],
    ["", "", "Meerwerk", "", "", "", "", "", "", "Te bevestigen"]];
  return "\uFEFF" + rows.map(row => row.join(";")).join("\r\n") + "\r\n";
}
export type WorksiteDocument = { type: string; reference: string; quantity: number; orderReference: string };
export function checkWorksite(order: { reference: string; quantity: number }, docs: WorksiteDocument[]) {
  if (!order.reference.trim() || !Number.isFinite(order.quantity) || order.quantity <= 0) throw new Error("Ongeldige bestelbon.");
  const seen = new Set<string>();
  const issues: string[] = [];
  let delivered = 0;
  for (const doc of docs) {
    if (!doc.reference.trim() || !Number.isFinite(doc.quantity) || doc.quantity <= 0 || doc.orderReference !== order.reference) {
      issues.push("Controleer document " + (doc.reference || "zonder referentie")); continue;
    }
    const key = doc.type + "|" + doc.reference;
    if (seen.has(key)) { issues.push("Dubbel document " + doc.reference); continue; }
    seen.add(key);
    if (doc.type === "Leverbon") delivered += doc.quantity;
  }
  if (delivered !== order.quantity) issues.push("Besteld en geleverd verschillen met " + (order.quantity - delivered) + " eenheden.");
  return { orderReference: order.reference, delivered, issues, readyForReview: issues.length === 0 };
}
