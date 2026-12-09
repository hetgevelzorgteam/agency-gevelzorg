// Rekenmodel PunchSite (masterprompt deel 4 en 5, chat D, 30 nov 2026). VOORSTEL: berekent, activeert niets.
// Alle bedragen in eurocent, excl. btw tenzij "Incl" in de naam. Bronnen staan in
// docs/online-handel/masterprompt/D-aanbod-zekerheid.md (Mollie en Vercel gelezen op 30 nov 2026).

export const VAT = 0.21;
export const USD_TO_EUR = 0.92; // vaste rekenkoers voor ramingen; herbekijken bij >5% verschil

/** Mollie België, pay as you go (mollie.com/be/pricing, 30 nov 2026). Terugbetaalkost staat niet op die pagina. */
export const MOLLIE = { bancontactCents: 39, cardFixedCents: 25, cardPct: 0.018 };
export function mollieFeeCents(amountInclCents: number, method: "bancontact" | "card") {
  return method === "bancontact" ? MOLLIE.bancontactCents : Math.round(MOLLIE.cardFixedCents + amountInclCents * MOLLIE.cardPct);
}

export const PACKAGES = { basic: 17500, professional: 21900, ultra: 29900 } as const;
export type PackageId = keyof typeof PACKAGES;

export type CostAssumptions = {
  hourCents: number;             // waarde van een uur eigen werk (review, support, herstel)
  aiUsdPerSite: number;          // OpenAI per site: bouw + 2 correctierondes (dakwaarde 4 runs x USD 0,40)
  buildCheckMin: number; reviewMin: number; supportMin: number; repairMin: number;
  cardShare: number;             // aandeel kaartbetalingen (rest Bancontact)
  refundRate: number;            // kans op terugbetaling onder de garantie
  referralShare: number;         // aandeel bestellingen via een doorverwijzer
  referralCents: number;
  hostingYearCents: number;      // hostingaandeel per site per jaar
  domainYearCents: number;       // domein per jaar, als PunchSite het registreert
};

/** Eerste 5 sites: alles duurt langer (nieuwe keten), dus ruime minuten. */
export const FIRST_FIVE: CostAssumptions = {
  hourCents: 4000, aiUsdPerSite: 1.6, buildCheckMin: 30, reviewMin: 20, supportMin: 20, repairMin: 10,
  cardShare: 0.4, refundRate: 0.1, referralShare: 0.2, referralCents: 2500, hostingYearCents: 1200, domainYearCents: 1500,
};
/** Vanaf ongeveer 20 klanten: geoefende keten. */
export const STEADY: CostAssumptions = { ...FIRST_FIVE, buildCheckMin: 15, reviewMin: 10, supportMin: 10, repairMin: 5, refundRate: 0.05 };

export function siteMargin(pkg: PackageId, a: CostAssumptions) {
  const price = PACKAGES[pkg];
  const incl = Math.round(price * (1 + VAT));
  const mollie = Math.round(a.cardShare * mollieFeeCents(incl, "card") + (1 - a.cardShare) * mollieFeeCents(incl, "bancontact"));
  const ai = Math.round(a.aiUsdPerSite * USD_TO_EUR * 100);
  const minutes = a.buildCheckMin + a.reviewMin + a.supportMin + a.repairMin;
  const labour = Math.round(minutes / 60 * a.hourCents);
  // Bij een terugbetaling is het werk gedaan en de Mollie-kost betaald; de prijs gaat terug. Verwachte waarde.
  const refund = Math.round(a.refundRate * price);
  const referral = Math.round(a.referralShare * a.referralCents);
  const hostingFirstYear = a.hostingYearCents + a.domainYearCents;
  const costs = { mollie, ai, labour, refund, referral, hostingFirstYear };
  const total = Object.values(costs).reduce((s, v) => s + v, 0);
  const margin = price - total;
  return { pkg, price, costs, total, margin, marginPct: Math.round(margin / price * 1000) / 10, minutes,
    // Maximale acquisitiekost: wat één klant mag kosten zonder verlies (break-even) en met 50% marge behouden.
    maxCacBreakEven: margin, maxCacKeepHalf: Math.round(margin / 2) };
}

// ---- Hosting: Vercel Pro tegenover een statisch alternatief ----

/** Vercel Pro (vercel.com/pricing, 30 nov 2026): USD 20 per ontwikkelaarsplaats, USD 20 tegoed inbegrepen, 1 TB data. */
export const VERCEL_PRO = { seatUsd: 20, creditUsd: 20, includedGb: 1000, overGbUsd: 0.15, includedRequestsM: 10, overRequestsMUsd: 2 };
/** Cloudflare Pages Free (developers.cloudflare.com/pages/platform/limits): 100 projecten, 100 domeinen per project, 500 builds/maand. */
export const CF_PAGES_FREE = { projects: 100, domainsPerProject: 100, buildsPerMonth: 500 };

export type Traffic = { gbPerSiteMonth: number; requestsMPerSiteMonth: number; buildsPerSiteMonth: number };
export const SMALL_SITE: Traffic = { gbPerSiteMonth: 2, requestsMPerSiteMonth: 0.05, buildsPerSiteMonth: 2 };

export function hostingCompare(customers: number, t: Traffic = SMALL_SITE, seats = 1) {
  const gb = customers * t.gbPerSiteMonth, req = customers * t.requestsMPerSiteMonth;
  const usage = Math.max(0, gb - VERCEL_PRO.includedGb) * VERCEL_PRO.overGbUsd + Math.max(0, req - VERCEL_PRO.includedRequestsM) * VERCEL_PRO.overRequestsMUsd;
  const vercelUsd = seats * VERCEL_PRO.seatUsd + Math.max(0, usage - VERCEL_PRO.creditUsd);
  const builds = customers * t.buildsPerSiteMonth;
  // Eén klant per project houdt rechten en overdracht apart; vanaf 100 klanten past dat niet meer in één gratis account.
  const cfOk = customers <= CF_PAGES_FREE.projects && builds <= CF_PAGES_FREE.buildsPerMonth;
  return {
    customers, gb, vercelUsdMonth: Math.round(vercelUsd * 100) / 100,
    vercelEurPerCustomerMonth: Math.round(vercelUsd * USD_TO_EUR / customers * 100) / 100,
    cloudflareFreeFits: cfOk, cloudflareBuilds: builds,
    cloudflareNote: cfOk ? "past binnen gratis limieten; commercieel gebruik in de voorwaarden nog na te lezen" : "boven 100 projecten of 500 builds: betaald plan of meerdere sites per project",
  };
}

// ---- Abonnement hosting en onderhoud ----

export type Plan = { id: string; monthCents: number; includes: string[]; supportMinMonth: number };
export const PLANS: Plan[] = [
  { id: "hosting", monthCents: 900, supportMinMonth: 10, includes: ["hosting en certificaat", "domeinverlenging .be", "back-up", "beveiligingsupdates", "1 kleine tekstwijziging per maand"] },
  { id: "hosting-plus", monthCents: 1500, supportMinMonth: 30, includes: ["alles van hosting", "tot 30 min wijzigingen per maand", "maandelijkse controle van formulier en snelheid", "Google-profiel: openingsuren en foto's bijwerken"] },
];
export function planMargin(plan: Plan, customers: number, a: CostAssumptions = STEADY) {
  const host = hostingCompare(customers);
  const hostingCents = Math.round(host.vercelEurPerCustomerMonth * 100);
  const domainCents = Math.round(a.domainYearCents / 12);
  const mollieCents = MOLLIE.cardFixedCents + Math.round(plan.monthCents * (1 + VAT) * MOLLIE.cardPct); // terugkerend = kaart of SEPA-incasso
  // Gemiddeld gebruikt een klant maar een deel van de inbegrepen minuten; reken met de helft.
  const labourCents = Math.round(plan.supportMinMonth / 2 / 60 * a.hourCents);
  const cost = hostingCents + domainCents + mollieCents + labourCents;
  return { plan: plan.id, customers, priceCents: plan.monthCents, split: { hostingCents, domainCents, mollieCents, labourCents }, marginCents: plan.monthCents - cost };
}

/** Meerwerk en upsells: prijs = tijd x uurwaarde + werkelijke kost, afgerond naar boven op 5 euro. */
export function upsellPrice(minutes: number, realCostCents = 0, hourCents = 4000) {
  return Math.ceil((minutes / 60 * hourCents + realCostCents) / 500) * 500;
}

// ---- Simulatie: 20 fictieve dossiers, resterend handwerk ----

export type DomainCase = "new" | "existing" | "preview";
export type Dossier = { id: string; domain: DomainCase; hasMail: boolean; correctionRounds: number; customerNeedsDnsHelp: boolean };

/** Vaste, reproduceerbare reeks (geen toeval): 8 nieuw domein, 9 bestaand (6 met mail), 3 alleen preview. */
export function fictiveDossiers(): Dossier[] {
  return Array.from({ length: 20 }, (_, i) => {
    const domain: DomainCase = i < 8 ? "new" : i < 17 ? "existing" : "preview";
    return { id: "FICTIEF-" + String(i + 1).padStart(2, "0"), domain, hasMail: domain === "existing" && i % 3 !== 2, correctionRounds: [0, 1, 1, 2][i % 4], customerNeedsDnsHelp: domain === "existing" && i % 2 === 0 };
  });
}

/** Stappen die vandaag nog met de hand gebeuren, in minuten. Automatisch = 0 (Mollie-bewijs, bouw, certificaat). */
export const MANUAL_MIN = { review: 10, correctionRound: 8, buyDomain: 6, addDomainToProject: 3, dnsHelp: 15, mailRecordsCheck: 5, publishApproval: 2, invoiceCheck: 2 };

export function manualWork(d: Dossier) {
  const steps: Record<string, number> = { review: MANUAL_MIN.review, correcties: d.correctionRounds * MANUAL_MIN.correctionRound, publicatie: MANUAL_MIN.publishApproval, factuur: MANUAL_MIN.invoiceCheck };
  if (d.domain === "new") { steps.domeinKopen = MANUAL_MIN.buyDomain; steps.domeinKoppelen = MANUAL_MIN.addDomainToProject; }
  if (d.domain === "existing") { steps.domeinKoppelen = MANUAL_MIN.addDomainToProject; if (d.customerNeedsDnsHelp) steps.dnsHulp = MANUAL_MIN.dnsHelp; if (d.hasMail) steps.mailrecords = MANUAL_MIN.mailRecordsCheck; }
  return { id: d.id, steps, minutes: Object.values(steps).reduce((s, v) => s + v, 0) };
}

export function simulate(dossiers = fictiveDossiers()) {
  const rows = dossiers.map(manualWork);
  const total = rows.reduce((s, r) => s + r.minutes, 0);
  const byStep: Record<string, number> = {};
  for (const r of rows) for (const [k, v] of Object.entries(r.steps)) byStep[k] = (byStep[k] || 0) + v;
  return { dossiers: rows.length, totalMinutes: total, avgMinutes: Math.round(total / rows.length * 10) / 10, byStep, rows,
    // 100 klanten in 14 dagen (10 werkdagen) = 10 per werkdag.
    hoursPerWorkdayAt100In14Days: Math.round(total / rows.length * 10 / 60 * 10) / 10 };
}

// ---- Garantie, bonus, doorverwijzing ----

/** Doorverwijzing: betaald pas na de garantietermijn, één keer per nieuwe klant, niet bij terugbetaling of eigen bestelling. */
export function referralPayable(r: { referrerEmail: string; customerEmail: string; customerDomain: string; paidAt: string; refunded: boolean; earlierCustomerDomains: string[] }, now: Date, guaranteeDays = 14) {
  if (r.refunded) return { pay: false, reason: "terugbetaald" };
  if (r.referrerEmail.trim().toLowerCase() === r.customerEmail.trim().toLowerCase()) return { pay: false, reason: "eigen bestelling" };
  if (r.earlierCustomerDomains.includes(r.customerDomain.toLowerCase())) return { pay: false, reason: "geen nieuwe klant (domein al klant)" };
  const due = Date.parse(r.paidAt) + (guaranteeDays + 1) * 86_400_000;
  if (now.getTime() < due) return { pay: false, reason: "garantietermijn loopt nog" };
  return { pay: true, reason: "nieuwe betalende klant na de garantietermijn" };
}
