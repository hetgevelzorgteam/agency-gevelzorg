// Internal PunchSite proof order through the whole chain (masterprompt 30 Nov 2026, chat B, task 4).
// Reference site https://bouwwerkendelillej.be/, internal contact proef@punchsite.be. Runs in a throwaway local
// database under .agency-data/ with a simulated Mollie TEST mode and a simulated VIES: no provider is called, nothing
// is paid, mailed or published, and no number of the legal invoice series is used. The private preview is served by
// the real route code (src/app/site/[token]). Output: .agency-data/proefketen-<day>/ (git-ignored).
//   node node_modules/tsx/dist/cli.mjs scripts/punchsite-proefketen.ts
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const REF = "PSE0F00001", REFERENCE_SITE = "https://bouwwerkendelillej.be/", CONTACT = "proef@punchsite.be";
const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(new Date());
const out = path.join(process.cwd(), ".agency-data", "proefketen-" + day);

async function main() {
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "punchsite-proefketen-")), "postgres");
  for (const k of ["DATABASE_URL", "VERCEL", "OPENAI_API_KEY", "AGENCY_PUBLIC_URL"]) delete process.env[k];
  process.env.AGENCY_COMMUNICATION_KEY = Buffer.alloc(32, 7).toString("base64");
  process.env.MOLLIE_API_KEY = "test_simulatie_geen_echte_sleutel";

  const { query, one, closeDatabase } = await import("../src/lib/db");
  const { ensureCommunications } = await import("../src/lib/communications");
  const { ensureVenturesCompany } = await import("../src/lib/ventures-company");
  const { applyCompanySplit } = await import("../src/lib/split-companies");
  const { sealCommunicationSecret } = await import("../src/lib/communication-security");
  const { handleMollieNotice, orderChain } = await import("../src/lib/order-chain");
  const studio = await import("../src/lib/punchsite-studio");
  const { invoiceSeller } = await import("../src/lib/invoices");
  const { invoicePdf, invoiceUbl } = await import("../src/lib/invoice-files");
  const { orderExtras } = await import("../src/lib/invoice-orders");
  const vat = await import("../src/lib/punchsite-vat");
  const route = await import("../src/app/site/[token]/[[...page]]/route");

  await ensureCommunications(); await ensureVenturesCompany("proef-eigenaar"); await applyCompanySplit("proef-eigenaar"); await ensureCommunications();
  await query("UPDATE agency_mailboxes SET status='connected',connected_at=now(),credentials=$1 WHERE id IN ('mail-punchsite','mail-punchsite-orders')",
    [sealCommunicationSecret({ email: "info@punchsite.be", password: "Proef-Alleen-Lokaal", login: "proef@punchsite.be" })]);

  // ---- simulated Mollie (test mode) and VIES ----
  const metadata = { merk: "punchsite", ref: REF, pakket: "basic", extras: ["pagina"], paginas: 1, naam: "Interne Proef", onderneming: "Bouwwerken De Lille J (interne proef)",
    email: CONTACT, btwnummer: "BE 0799.832.009", straat: "Proefstraat 1", postcode: "9990", gemeente: "Maldegem", website: REFERENCE_SITE, land: "BE", klanttype: "business" };
  const rule = vat.vatTreatment({ customerType: "business", country: "BE" });
  const lines = [{ description: "Website Basic (4 pagina's)", quantity: 1, unitCents: 17500 }, { description: "Extra pagina", quantity: orderExtras(metadata).extraPages, unitCents: 1900 }];
  const amounts = vat.vatAmounts(lines, rule);
  const payments: Record<string, unknown> = {
    tr_proefbetaald1: { id: "tr_proefbetaald1", status: "paid", mode: "test", paidAt: new Date().toISOString(), amount: { value: vat.mollieValue(amounts.totalCents), currency: "EUR" }, metadata },
    tr_proefgeannul1: { id: "tr_proefgeannul1", status: "canceled", mode: "test", paidAt: null, amount: { value: vat.mollieValue(amounts.totalCents), currency: "EUR" }, metadata: { ...metadata, ref: "PSE0F00002" } },
    tr_proefmislukt1: { id: "tr_proefmislukt1", status: "failed", mode: "test", paidAt: null, amount: { value: vat.mollieValue(amounts.totalCents), currency: "EUR" }, metadata: { ...metadata, ref: "PSE0F00003" } },
  };
  const calls: string[] = [];
  const fake = (async (input: string | URL) => {
    const url = String(input); calls.push(url.replace(/\?.*$/, ""));
    if (url.includes("ec.europa.eu")) return new Response(JSON.stringify({ valid: true, requestDate: new Date().toISOString(), requestIdentifier: "SIMULATIE-VIES" }));
    const p = payments[url.split("/payments/")[1]];
    return p ? new Response(JSON.stringify(p)) : new Response("{}", { status: 404 });
  }) as unknown as typeof fetch;
  globalThis.fetch = fake;

  const result: Record<string, unknown> = { referentie: REF, referentiesite: REFERENCE_SITE, contact: CONTACT, mollie: "gesimuleerde testmodus (geen echte sleutel)", bedrag: amounts };
  result.betaald = await handleMollieNotice("tr_proefbetaald1", "webhook", fake);
  result.dubbeleMelding = await handleMollieNotice("tr_proefbetaald1", "webhook", fake);
  result.geannuleerd = await handleMollieNotice("tr_proefgeannul1", "webhook", fake);
  result.mislukt = await handleMollieNotice("tr_proefmislukt1", "webhook", fake);
  result.bouwopdrachten = Number((await one<{ c: number }>("SELECT count(*)::int c FROM assignments WHERE work_key LIKE 'punchsite-order:PSE0F0000%'"))!.c);
  await (await import("../src/lib/invoices")).ensureSchema();
  result.wettelijkeFacturen = Number((await one<{ c: number }>("SELECT count(*)::int c FROM sales_invoices"))!.c);

  // ---- private preview: a fixed internal proof site (no AI), served by the real route ----
  await studio.setBuild(REF, { sector: "bouw", status: "preview_waiting", site: {
    businessName: "Bouwwerken De Lille J (interne proef)", tagline: "Interne proefsite van PunchSite, geen echte klant.",
    pages: [{ slug: "home", title: "Home", heading: "Interne proef van de PunchSite-bestelketen", intro: "Deze pagina bestaat alleen om de privépreview te controleren. Referentie van de bestelling: " + REFERENCE_SITE, sections: [{ heading: "Wat dit bewijst", text: "De link werkt alleen met het geheime token, de pagina wordt niet geïndexeerd en toont geen gegevens van andere bestellingen." }], cta: "Contact" }],
    contact: { phone: "", email: CONTACT, address: "", hours: "" }, openPoints: [] } });
  const token = await studio.newPreviewToken(REF);
  const params = (t: string) => ({ params: Promise.resolve({ token: t, page: [] as string[] }) });
  const good = await route.GET(new Request("http://localhost/site/" + token), params(token));
  const wrong = await route.GET(new Request("http://localhost/site/fout"), params("A".repeat(32)));
  const html = await good.text();
  result.privepreview = { status: good.status, noindex: good.headers.get("x-robots-tag"), cache: good.headers.get("cache-control"), verkeerdeLink: wrong.status, tokenOpgeslagen: "alleen de sha256-hash" };

  // ---- PROOF invoice: same lines and VAT rule, number outside the legal series, clearly marked ----
  const seller = await invoiceSeller();
  const proof = { number: "PROEF-" + REF, issueDate: day, paidDate: day, orderReference: REF, paymentReference: "tr_proefbetaald1 (TESTMODUS)",
    seller, buyer: { name: metadata.onderneming, enterpriseNumber: "0799832009", street: metadata.straat, zip: metadata.postcode, city: metadata.gemeente, email: CONTACT },
    lines, exclCents: amounts.exclCents, vatCents: amounts.vatCents, totalCents: amounts.totalCents, vat: { rate: amounts.rate, reverseCharge: false, mention: null } };
  result.chain = await orderChain(REF);
  result.mollieAanroepen = calls.length;

  await mkdir(out, { recursive: true });
  await writeFile(path.join(out, "privepreview.html"), html);
  await writeFile(path.join(out, "PROEF-factuur-" + REF + ".pdf"), invoicePdf(proof));
  await writeFile(path.join(out, "PROEF-factuur-" + REF + ".xml"), invoiceUbl(proof));
  await writeFile(path.join(out, "samenvatting.json"), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
  console.log("Bestanden in " + out);
  await closeDatabase();
}
main().catch(error => { console.error(error); process.exit(1); });
