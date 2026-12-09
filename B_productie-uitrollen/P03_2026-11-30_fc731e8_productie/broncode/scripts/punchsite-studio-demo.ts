// Demo of the PunchSite-studio in an ISOLATED TEST DATABASE only: two fixture orders (marked "testdata") run through
// the real production line with a fake AI. No provider is called, no mailbox is connected, nothing is sent.
// Usage: AGENCY_DATA_DIR=.agency-data/claude-studio-test/postgres tsx scripts/punchsite-studio-demo.ts
import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { query, one, closeDatabase } from "../src/lib/db";
import { ensureCommunications, ingestMail, type Mailbox } from "../src/lib/communications";
import { ensureVenturesCompany } from "../src/lib/ventures-company";
import { officePolicy } from "../src/lib/office-controls";
import { processStage, type AgentExecutor } from "../src/lib/agent-engine";
import { DISPATCHER, CONTENT_SUPERVISOR, RULES_SUPERVISOR, getBuild } from "../src/lib/punchsite-studio";

const dir = process.env.AGENCY_DATA_DIR || "";
if (process.env.DATABASE_URL || process.env.VERCEL || !/test|demo/i.test(dir)) throw new Error("Alleen in een lokale testdatabase (AGENCY_DATA_DIR met 'test' of 'demo', geen DATABASE_URL).");
delete process.env.OPENAI_API_KEY; delete process.env.MOLLIE_API_KEY;

const orders = [
  { ref: "PS7E570001", pkg: "Basic", sector: "winkel", name: "Testbakkerij De Proef (testdata)", body: "zaak_omschrijving: Ambachtelijke bakker in Gent, brood en taart op bestelling\ntelefoon: 09 000 00 00\nwensen: home, aanbod, over ons, contact", publicUrl: "" },
  { ref: "PS7E570002", pkg: "Professional", sector: "zorg", name: "Testpraktijk Kine Fixture (testdata)", body: "zaak_omschrijving: Kinesitherapiepraktijk in Brugge, sportletsels en revalidatie\ntelefoon: 050 00 00 00\nwensen: home, behandelingen, team, afspraak, praktisch", publicUrl: "https://agency.test.example" },
];
const page = (slug: string, title: string, heading: string, intro: string, sections: [string, string][], cta = "Contact") => ({ slug, title, heading, intro, sections: sections.map(([h, t]) => ({ heading: h, text: t })), cta });
const sites: Record<string, unknown> = {
  winkel: { businessName: orders[0].name, tagline: "Ambachtelijk brood en taart in Gent", contact: { phone: "09 000 00 00", email: "", address: "", hours: "" }, openPoints: ["logo", "foto's", "openingsuren"], pages: [
    page("home", "Start", "Elke dag vers gebakken in Gent", "Bij ons vindt u ambachtelijk brood en taart, met zorg gebakken. Taarten maken we graag op bestelling, voor elk feest.", [["Op bestelling", "Bestel uw taart vooraf, dan staat ze klaar wanneer u ze nodig hebt."], ["Ons verhaal", "[nog aan te leveren]"]], "Bestel een taart"),
    page("aanbod", "Aanbod", "Brood, gebak en taart", "Ons aanbod wisselt met de seizoenen. Hieronder vindt u wat u bij ons kunt verwachten.", [["Brood", "[nog aan te leveren]"], ["Taart op bestelling", "Laat ons weten voor wanneer en voor hoeveel personen."]]),
    page("over-ons", "Over ons", "Bakken met de hand", "Wij zijn een ambachtelijke bakkerij in Gent. Ons verhaal en ons team stellen we hier graag voor.", [["Wie we zijn", "[nog aan te leveren]"]]),
    page("contact", "Contact", "Kom langs of bel ons", "Bel ons gerust voor een bestelling of een vraag. Onze openingsuren en het adres volgen nog.", [["Bellen", "09 000 00 00"]], "") ] },
  zorg: { businessName: orders[1].name, tagline: "Kinesitherapie in Brugge", contact: { phone: "050 00 00 00", email: "", address: "", hours: "" }, openPoints: ["RIZIV-nummer en conventie", "teamfoto's", "adres en uren"], pages: [
    page("home", "Start", "Kinesitherapie in Brugge", "Onze praktijk begeleidt u bij sportletsels en revalidatie, in een rustige omgeving en met persoonlijke aandacht.", [["Waarvoor kunt u bij ons terecht", "Sportletsels en revalidatie na een operatie of blessure."], ["Bij nood", "Bij levensbedreigende nood belt u 112. Buiten de uren kunt u terecht bij de wachtdienst op 1733."]], "Maak een afspraak"),
    page("behandelingen", "Behandelingen", "Sportletsels en revalidatie", "We stellen per patiënt een behandelplan op, samen met u en uw arts.", [["Sportletsels", "[nog aan te leveren]"], ["Revalidatie", "[nog aan te leveren]"]]),
    page("team", "Team", "Ons team", "Maak kennis met de kinesitherapeuten van de praktijk.", [["Kinesitherapeuten", "[nog aan te leveren]"]]),
    page("afspraak", "Afspraak", "Een afspraak maken", "Bel de praktijk om een afspraak te maken. Breng uw voorschrift mee naar de eerste behandeling.", [["Bellen", "050 00 00 00"]], ""),
    page("praktisch", "Praktisch", "Praktische informatie", "Adres, openingsuren, parking en toegankelijkheid van de praktijk.", [["Adres en uren", "[nog aan te leveren]"]], "") ] },
};

async function main() {
  await ensureCommunications(); await ensureVenturesCompany("test-owner"); await ensureCommunications();
  await query("UPDATE settings SET value=$1::jsonb WHERE key='office_policy'", [JSON.stringify({ ...await officePolicy(), enabled: true, infrastructureApproved: true })]);
  const box = (await one<Mailbox>("SELECT * FROM agency_mailboxes WHERE id='mail-punchsite-orders'"))!;
  const links: string[] = [];
  for (const o of orders) {
    if (await getBuild(o.ref)) continue;
    const mail = (subject: string, body: string) => ({ externalId: "demo:" + randomUUID(), sender: "bestellingen@punchsite.be", subject, body, messageId: "<demo-" + randomUUID() + "@punchsite.be>", inReplyTo: "", receivedAt: new Date().toISOString(), automatic: false, uid: 1, recipients: ["bestellingen@punchsite.be"], replyTo: "klant-" + o.ref.toLowerCase() + "@example.test" });
    await ingestMail(box, mail(`Bestelling ${o.ref} (wacht op betaling): ${o.pkg}`, o.body));
    await ingestMail(box, mail(`Betaalde bestelling ${o.ref}: ${o.pkg}`, "Betaald (testdata, geen Mollie-betaling)"));
    let rules = 0;
    const fake: AgentExecutor = async (_t, person, _p, schema) => schema.parse(
      person.id === DISPATCHER ? { businessName: o.name, sector: o.sector, sectorReason: "testdata", goal: "meer klanten via de website", wanted: ["website"], missing: ["logo", "foto's"], risks: [], replyBody: "Bedankt voor uw bestelling. Mag u ons uw logo en enkele foto's bezorgen?" }
      : person.id === CONTENT_SUPERVISOR ? { approved: true, issues: [], summary: "Doet wat de klant vroeg." }
      : person.id === RULES_SUPERVISOR ? (o.sector === "zorg" && rules++ === 0 ? { approved: false, issues: ["Vermeld de wachtdienst 1733 ook op de afspraakpagina."], summary: "Sectorregel zorg." } : { approved: true, issues: [], summary: "Niets verzonnen, sectorregels in orde." })
      : sites[o.sector]) as never;
    process.env.AGENCY_PUBLIC_URL = o.publicUrl; if (!o.publicUrl) delete process.env.AGENCY_PUBLIC_URL;
    const task = await one<{ id: string }>("SELECT id FROM assignments WHERE work_key=$1", ["punchsite-order:" + o.ref]);
    const result = task ? await processStage(task.id, 0, fake) : "geen opdracht";
    console.log(o.ref, JSON.stringify(result));
    const b = await getBuild(o.ref);
    console.log(o.ref, b?.status, b?.blocker || "");
    const preview = await one<{ body: string }>("SELECT body FROM communication_outbox WHERE purpose='site_preview' AND idempotency_key LIKE $1", ["%" + o.ref + "%"]);
    const token = preview?.body.match(/\/site\/([A-Za-z0-9_-]+)/)?.[1];
    if (token) links.push(o.ref + " /site/" + token);
  }
  if (links.length && process.env.DEMO_LINKS_FILE) await writeFile(process.env.DEMO_LINKS_FILE, links.join("\n"));
  await closeDatabase();
}
main().catch(async e => { console.error(e); await closeDatabase(); process.exit(1); });
