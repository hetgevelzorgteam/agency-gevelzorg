// Masterprompt 30 nov 2026, punt 20: aparte, navolgbare financiële totalen.
//
// Oorzaak (dashboard.ts, 30 nov):
//  1. "Inkomsten" = som van totalCents van alle rijen in sales_invoices. Een creditnota (reeks PSC, veld creditFor)
//     heeft daar een positief bedrag en telt dus als extra inkomsten in plaats van als vermindering.
//  2. Die som is inclusief btw; de btw-basis staat nergens.
//  3. "Advertenties" telt finance_entries met kind 'payment' én 'provider_spend' samen: een betaling aan Google en de
//     gemeten uitgave van dezelfde campagne tellen dubbel. Het geheel heet bovendien advertentiekosten, ook al kan
//     een 'payment' iets anders zijn.
//  4. Offertes (ook Hydrofluxx, in Billit), Billit-facturen en Google Ads-uitgaven komen niet binnen; dat staat
//     nergens vermeld.
//
// Deze module: één documentvorm voor alle bronnen, aparte totalen per soort (offerte, factuur, creditnota, betaling,
// advertentie) met bron, periode, valuta, btw-basis en synchronisatiestatus, ontdubbeling van PunchSite-facturen
// tussen agency en Billit op het factuurnummer, een verklaring per verschil, en een lijst van ontbrekende bronnen.
// Alleen lezen en rekenen: niets wordt naar Billit of Google geschreven.
export type Kind = "offerte" | "factuur" | "creditnota" | "betaling" | "advertentie";
export type Source = "agency" | "billit" | "google-ads" | "mollie";
export type Doc = { source: Source; kind: Kind; number: string; orderRef?: string; company: string; date: string; currency: string;
  exclCents: number; vatCents: number; totalCents: number; status: string; syncedAt: string | null };

/** PunchSite invoice made by the agency (sales_invoices.data). A credit note has creditFor and counts negative. */
export function fromAgencyInvoice(d: { number: string; orderReference?: string; issueDate: string; exclCents: number; vatCents: number; totalCents: number; creditFor?: string }): Doc {
  const credit = Boolean(d.creditFor), sign = credit ? -1 : 1;
  return { source: "agency", kind: credit ? "creditnota" : "factuur", number: d.number, orderRef: d.orderReference, company: "punchsite", date: d.issueDate, currency: "EUR",
    exclCents: sign * Math.abs(d.exclCents), vatCents: sign * Math.abs(d.vatCents), totalCents: sign * Math.abs(d.totalCents), status: credit ? "geboekt" : "betaald", syncedAt: d.issueDate };
}

const cents = (v: string) => { const s = String(v || "").trim().replace(/\s|€/g, ""); const n = Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s); if (!Number.isFinite(n)) throw new Error("Bedrag onleesbaar: " + v); return Math.round(n * 100); };
/** Reads a CSV export with a header row; ; or , as separator, quotes allowed. */
export function csvRows(text: string) {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).filter(l => l.trim());
  const sep = (lines[0].match(/;/g) || []).length >= (lines[0].match(/,/g) || []).length ? ";" : ",";
  const split = (l: string) => { const out: string[] = []; let cur = "", q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { out.push(cur); cur = ""; } else cur += ch; } out.push(cur); return out.map(s => s.trim()); };
  const head = split(lines[0]).map(h => h.toLowerCase());
  return lines.slice(1).map(l => Object.fromEntries(split(l).map((v, i) => [head[i], v])));
}

/**
 * Billit export. Expected columns (to confirm against a real export of the owner): type, nummer, datum, klant,
 * excl, btw, totaal, valuta, status, referentie. A credit note counts negative; a quote never counts as revenue.
 */
export function fromBillit(text: string, syncedAt: string): { docs: Doc[]; rejected: { row: number; reason: string }[] } {
  const docs: Doc[] = [], rejected: { row: number; reason: string }[] = [];
  csvRows(text).forEach((r, i) => {
    try {
      const t = (r.type || "").toLowerCase();
      const kind: Kind | null = /offerte|quote/.test(t) ? "offerte" : /credit/.test(t) ? "creditnota" : /factuur|invoice/.test(t) ? "factuur" : null;
      if (!kind) throw new Error("onbekend documenttype '" + r.type + "'");
      if (!r.nummer || !/^\d{4}-\d{2}-\d{2}$/.test(r.datum || "")) throw new Error("nummer of datum (JJJJ-MM-DD) ontbreekt");
      const sign = kind === "creditnota" ? -1 : 1;
      docs.push({ source: "billit", kind, number: r.nummer, orderRef: r.referentie || undefined, company: /hydrofluxx/i.test(r.klant || "") ? "hydrofluxx" : (r.merk || "onbekend"),
        date: r.datum, currency: (r.valuta || "EUR").toUpperCase(), exclCents: sign * Math.abs(cents(r.excl)), vatCents: sign * Math.abs(cents(r.btw)), totalCents: sign * Math.abs(cents(r.totaal)),
        status: (r.status || "onbekend").toLowerCase(), syncedAt });
    } catch (error) { rejected.push({ row: i + 2, reason: (error as Error).message }); }
  });
  return { docs, rejected };
}

/** Google Ads cost report (Dag, Campagne, Kosten, Valuta). Ad spend has no VAT base here: Google invoices it separately. */
export function fromGoogleAds(text: string, syncedAt: string): Doc[] {
  return csvRows(text).map(r => ({ source: "google-ads" as const, kind: "advertentie" as const, number: (r.dag || r.day) + ":" + (r.campagne || r.campaign), company: r.merk || "gevelzorg",
    date: r.dag || r.day, currency: (r.valuta || r.currency || "EUR").toUpperCase(), exclCents: cents(r.kosten || r.cost), vatCents: 0, totalCents: cents(r.kosten || r.cost), status: "gemeten", syncedAt }));
}

export type Difference = { number: string; reason: string; agencyCents: number; billitCents: number };
/**
 * PunchSite invoices live in the agency and, once the owner books the monthly folder, also in Billit. The invoice
 * number is the stable business key: the agency copy counts, the Billit copy is a confirmation. Any amount
 * difference is listed with its reason instead of silently picking one.
 */
export function reconcile(docs: Doc[], currentMonth = new Date().toISOString().slice(0, 7)) {
  const agency = new Map(docs.filter(d => d.source === "agency").map(d => [d.number, d]));
  const kept: Doc[] = [], differences: Difference[] = [], duplicates: string[] = [];
  for (const d of docs) {
    if (d.source === "billit" && agency.has(d.number)) {
      const a = agency.get(d.number)!; duplicates.push(d.number);
      if (a.totalCents !== d.totalCents) differences.push({ number: d.number, agencyCents: a.totalCents, billitCents: d.totalCents, reason: "bedrag verschilt tussen agency en Billit; de agencyfactuur telt, Billit nakijken" });
      continue;
    }
    kept.push(d);
  }
  for (const a of agency.values()) if (a.date < currentMonth &&!docs.some(d => d.source === "billit" && d.number === a.number) && docs.some(d => d.source === "billit"))
    differences.push({ number: a.number, agencyCents: a.totalCents, billitCents: 0, reason: "staat in de agency maar nog niet in Billit (maandmap nog niet geboekt?)" });
  return { kept, duplicates, differences };
}

/** Separate totals per kind for one period (YYYY-MM), per source, currency and sync status. Quotes never add to revenue. */
export function totals(docs: Doc[], period: string) {
  const inPeriod = docs.filter(d => d.date.startsWith(period));
  const sum = (k: Kind, f?: (d: Doc) => boolean) => {
    const list = inPeriod.filter(d => d.kind === k && (!f || f(d)));
    return { aantal: list.length, exclCents: list.reduce((a, d) => a + d.exclCents, 0), btwCents: list.reduce((a, d) => a + d.vatCents, 0), totaalCents: list.reduce((a, d) => a + d.totalCents, 0),
      bronnen: [...new Set(list.map(d => d.source))], valuta: [...new Set(list.map(d => d.currency))], laatsteSync: list.map(d => d.syncedAt).filter(Boolean).sort().pop() || null };
  };
  const facturen = sum("factuur"), credits = sum("creditnota");
  return {
    periode: period,
    offertes: sum("offerte"), offertesOpen: sum("offerte", d => !/aanvaard|gefactureerd|geweigerd/.test(d.status)),
    facturen, facturenOpen: sum("factuur", d => /open|onbetaald|verzonden/.test(d.status)), creditnotas: credits,
    netteOmzetExclCents: facturen.exclCents + credits.exclCents,
    betalingen: sum("betaling"), advertenties: sum("advertentie"),
  };
}

/** Sources the totals depend on, with whether they are present; a missing one is named, never shown as zero. */
export function missingSources(docs: Doc[]) {
  const has = (s: Source) => docs.some(d => d.source === s);
  return [
    !has("billit") && "Billit: geen export of koppeling. Offertes (ook Hydrofluxx), Billit-facturen en hun betaalstatus ontbreken.",
    !has("google-ads") && "Google Ads: geen kostenrapport of koppeling. Advertentiekosten ontbreken.",
    !has("mollie") && "Mollie: ontvangen betalingen alleen onrechtstreeks via betaalde PunchSite-facturen.",
  ].filter(Boolean) as string[];
}
