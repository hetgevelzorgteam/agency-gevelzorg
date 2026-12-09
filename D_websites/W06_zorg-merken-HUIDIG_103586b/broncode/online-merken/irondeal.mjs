// IronDeal: international trading office. Engelstalig, domein irondeal.eu (eigenaar, 28 november 2026).
// Regels: geen verzonnen kantoren, cijfers, klanten, voorraad of prijzen; geen streepjes als scheiding.
// De productlijnen staan in aanbod.mjs.
import { readFileSync } from "node:fs";
import { lijst, kaarten, stappen, sectie, vragen, band, kop, veld, keuze, formulierPagina } from "./blokken.mjs";
import { film, verhaal, sectorTegels } from "./irondeal-film.mjs";
import { CATEGORIES } from "./aanbod.mjs";

export { CATEGORIES };
// Eigen stijl en filmscript gaan in de pagina zelf, zodat de gedeelde bouwer niet moet wijzigen.
const eigen = (naam) => readFileSync(new URL("./" + naam, import.meta.url), "utf8");
const STIJL = `<style>${eigen("irondeal-stijl.css")}</style>`;
const SCRIPT = `<script>${eigen("irondeal-film.js")}</script><script>${eigen("irondeal-wereld.js")}</script>`;
const meer = (items) => kaarten(items, "Explore");
const ctas = (a, b) => `<div class="ctas"><a class="button" href="${a[0]}">${a[1]}</a><a class="button tweede" href="${b[0]}">${b[1]}</a></div>`;
const PRODUCTS = CATEGORIES.flatMap((c) => c.products.map((p) => ({ ...p, group: c, route: `/trade/${c.slug}/${p.slug}` })));
const UITGELICHT = ["steel-halls", "tractor-units", "excavators", "curtainsiders", "tipper-trucks", "factory-relocation", "tractors", "imaging", "generators", "concrete-plants", "tower-cranes", "food-lines"].map((s) => PRODUCTS.find((p) => p.slug === s));

export const SERVICES = [
  { slug: "sourcing", title: "Sourcing", short: "We look for suppliers that match your specification.", points: ["A written brief with specification, budget and destination", "Search for candidate suppliers in public and trade sources", "Comparison with source and date for every price", "A clear list of what is still unverified"] },
  { slug: "selling", title: "Selling and clearing", short: "Machines, vehicles, plants or stock you want gone: we look for a buyer.", points: ["Review of your goods and documents", "A sales sheet in clear language", "Search for business buyers across borders", "You approve every offer"] },
  { slug: "verification", title: "Supplier and buyer checks", short: "Registers, documents and warning signs before money moves.", points: ["Company registration and contact details checked", "Serial numbers, ownership and certificates requested", "Sanctions and restricted party screening", "A written result: passed, incomplete or rejected"] },
  { slug: "inspection-logistics", title: "Inspection and delivery", short: "Someone on site when you want it, and carrier quotes so you can book delivery.", points: ["Independent inspector on site before payment, for a fee agreed in advance", "We find carriers and forwarders and collect their quotes", "You book the carrier you choose and pay that carrier directly", "Delivery terms, insurance and loading written down with a named place"] },
  { slug: "documentation", title: "Trade documentation", short: "Contracts, certificates and customs files kept in order.", points: ["Checklist of documents per route", "Coordination with a licensed customs representative", "Proof of export and transport documents collected", "One file per transaction"] },
  { slug: "partnerships", title: "Projects and partners", short: "Manufacturers, contractors and partners for complete projects.", points: ["Search for manufacturers and contractors", "Introductions only with consent of both sides", "Fees agreed in writing before the introduction", "Each partner stays responsible for its own work"] },
];

const STEPS = [
  ["Request", "You tell us what you want to buy or sell, with quantity, budget, destination and timing."],
  ["Mandate", "We agree the scope and our fee in writing before work starts."],
  ["Search", "We look for suppliers or buyers and collect offers with sources."],
  ["Verification", "We check companies and documents and report what is missing."],
  ["Proposal", "You receive the offers with all known costs listed separately."],
  ["Execution", "You inspect, contract and pay the seller. You book the carrier you choose. We help keep the documents together."],
];

const ARTICLES = [
  { slug: "check-a-supplier", title: "How to check a supplier before you pay", short: "Five checks that stop the most common trade fraud.",
    sections: [["Register", "Look up the company in an official business register and compare name, address and number."], ["Phone", "Call back on a number you found yourself, not the one in the email."], ["Goods", "Ask for serial numbers, proof of ownership and dated photos. Arrange an inspection."], ["Bank account", "Confirm account details by phone. A changed account number by email means stop."], ["Pressure", "A very low price, urgency and advance payment by money transfer are warning signs."]] },
  { slug: "delivery-terms", title: "Delivery terms in plain English", short: "What Incoterms decide and why the named place matters.",
    sections: [["What they cover", "Incoterms rules say who arranges transport, where risk passes and who handles export and import formalities."], ["Named place", "Always write the exact place after the rule, for example the loading address or the destination port."], ["Common choices", "EXW puts most work on the buyer. FCA lets the seller handle export and hand over to a carrier. DAP delivers to a named place without import clearance. DDP includes import duties."], ["What they do not cover", "Incoterms do not transfer ownership or set payment terms. Put those in the contract."]] },
  { slug: "used-machinery", title: "Buying used machinery abroad", short: "Documents and costs to settle before you decide.",
    sections: [["Documents", "Serial number, proof of ownership, service history and conformity documents."], ["Condition", "Operating hours alone say little. Have the machine inspected under load."], ["Total cost", "Add transport, insurance, duties, taxes and any adaptation to the price."], ["Rules", "Check the destination country's import and safety rules before you pay a deposit."]] },
  { slug: "price-gaps", title: "Why the same goods cost different amounts", short: "Where value differences between countries come from, and when they disappear.",
    sections: [["Labour", "Goods with much welding, assembly or repair work depend on wages in the country where the work is done."], ["Fleet cycles", "Large operators replace vehicles and machines on a schedule. Other markets use them for many more years."], ["Local demand", "Building booms, harvests and power shortages raise demand faster than new supply arrives."], ["Rules", "Emission, safety and age rules close some markets and open others."], ["The real test", "A gap only counts after transport, duties, taxes, inspection, adaptation and risk. We compare real offers before anyone speaks of profit."]] },
];

const CHOICES = [...CATEGORIES.map((c) => [c.slug, c.title]), ...SERVICES.map((s) => ["service-" + s.slug, "Service: " + s.title])];
const EXCLUDED = ["Weapons, ammunition and military goods", "Export controlled dual use goods without the required licence", "Medicines, controlled substances and tobacco or alcohol", "Live animals and protected species or their products", "Counterfeit, stolen or untraceable goods", "Hazardous waste", "Any deal with sanctioned parties or banned destinations"];

function pages(b) {
  const uit = {};
  const page = (route, title, description, body) => { uit[route] = { title: title + " | IronDeal", description, body }; };
  const company = veld("Company", "onderneming", 'required autocomplete="organization"') + veld("Company registration number", "ondernemingsnummer", "required");
  const productKaarten = (list) => meer(list.map((p) => [p.name, p.what, p.route]));

  const snel = `<form class="quote" id="quote" method="post" action="/api/aanvraag" data-merk="${b.name}" data-email="${b.email}" data-telefoon="${b.phoneLabel}">
<div class="vangveld" aria-hidden="true"><label>Leave this field empty<input name="referentie_intern" tabindex="-1" autocomplete="off"></label></div>
<input type="hidden" name="soort" value="Buying request">
<label class="breed">What are you looking for?<textarea name="vraag" rows="2" required placeholder="For example: 20 tonne excavator on tracks, needed next month"></textarea></label>
${keuze("Sector", "dienst", [["service-sourcing", "Not sure yet"], ...CHOICES.filter(([v]) => !v.startsWith("service-"))])}${veld("Deliver to (country and city)", "gemeente", "required")}${veld("Your name", "naam", 'required autocomplete="name"')}${veld("Business email", "email", 'required autocomplete="email"', "email")}${veld("Company", "onderneming", 'required autocomplete="organization"')}${veld("Phone (optional)", "telefoon", 'autocomplete="tel"', "tel")}
<button class="button" type="submit">Find it for me</button>
<p class="note">For businesses. Sending commits you to nothing. <a href="/privacy">Privacy</a></p></form>
<div id="quote-status" class="quote-status" role="status" tabindex="-1"></div>
<noscript><p>This form needs JavaScript. Email us at <a href="mailto:${b.email}">${b.email}</a>.</p></noscript>
<script src="/offerte.js" defer></script>`;

  uit["/"] = { title: "IronDeal | Steel halls, trucks and machines", description: b.description, body: `
<div class="id-podium"><div class="id-lucht" aria-hidden="true"><canvas></canvas></div><section class="id-start" id="ask"><p class="eyebrow">Worldwide requests for big goods</p><h1>You say what you need. <em>We do the legwork.</em></h1>
<p class="lead">Steel halls, trucks and machines first. Factory lines, medical equipment and more. From the first search to delivery at your door.</p>
<nav class="id-kies" aria-label="What do you want to do?"><a href="#ask" aria-current="true">I want to buy</a><a href="/sell">Sell once</a><a href="/vendors">Become a vendor</a></nav><div class="id-vraag">${snel}</div></section>
${film()}${verhaal()}</div>
${sectie("Selling? Join in.", kaarten([["Sell once", "A machine, a truck, a hall or a batch you want gone. Describe it and add photos if you like. We look for a buyer.", "/sell"], ["Become a vendor", "Do you supply regularly? Join our vendor list. We send you matching buyer requests and you decide whether to make an offer.", "/vendors"]], "Start here"), "id-verkopers")}
${sectie("Pick your world", sectorTegels() + `<p><a class="button" href="/what-we-trade">See all ${PRODUCTS.length} product lines</a></p>`)}
${sectie("Everything that costs you time", kaarten([["Searching", "Suppliers and buyers across borders, with the source for every offer."], ["Checking", "Company, serial numbers and documents, with open points marked."], ["Calculating", "Asking price, transport, duties and fees on separate lines."], ["Looking on site", "An independent inspector for a large purchase, for a fee agreed in advance."], ["Delivery", "Carrier quotes collected for you. You choose and book."], ["Paperwork", "One file per deal, from first offer to proof of delivery."]]), "donker")}
${sectie("Safe by design", lijst(["Business customers only", "Fees agreed in writing before we start", "You pay the seller directly", "No deal without your yes", "Sanctions and export rules screened per file"]) + `<p><a class="button tweede" href="/security">Security rules</a> <a class="button tweede" href="/compliance">Compliance</a></p>`)}
${band("What do you want found?", "Tell us now", "#ask")}${SCRIPT}` };

  page("/what-we-trade", "What we trade", `${PRODUCTS.length} product lines: vehicles, trailers, machinery, steel constructions, energy, factory lines, medical equipment and materials.`,
    `${kop("What we trade", `${PRODUCTS.length} product lines. The list shows where we start, not where we stop.`, "Trade")}${CATEGORIES.filter((c) => c.products.length).map((c) => sectie(`<a href="/trade/${c.slug}">${c.title}</a>`, productKaarten(c.products.map((p) => ({ ...p, route: `/trade/${c.slug}/${p.slug}` }))))).join("")}${sectie("What we never trade", lijst(EXCLUDED) + `<p><a class="button tweede" href="/compliance">Read our compliance rules</a></p>`, "donker")}${band("Not on the list?", "Ask us", "/request?dienst=custom-sourcing")}`);

  for (const c of CATEGORIES) {
    const eigen = PRODUCTS.filter((p) => p.group.slug === c.slug);
    page("/trade/" + c.slug, c.title, c.short,
      `${kop(c.title, c.intro, "Trade")}${eigen.length ? sectie("Product lines", productKaarten(eigen)) : ""}<section class="sectie"><div class="wrap twee"><div><h2>What we ask you</h2>${lijst(c.ask)}</div><aside class="card"><h3>Checks and rules</h3><p>${c.rules}</p><p><a class="button" href="/request?dienst=${c.slug}">I want to buy</a></p><p><a class="button tweede" href="/sell?dienst=${c.slug}">I want to sell</a></p></aside></div></section>${sectie("How it works", stappen(STEPS), "donker")}${band("Tell us about your deal", "Send a request", "/request?dienst=" + c.slug)}`);
    for (const p of eigen) {
      const vraag = `?dienst=${c.slug}&item=${encodeURIComponent(p.name)}`;
      page(p.route, p.name, p.what,
        `${kop(p.name, p.what, c.title)}<section class="sectie"><div class="wrap twee"><div class="tekst"><h2>Where the value is</h2><p>${p.value}</p><h2>Check before you deal</h2><p>${p.check}</p><p>${c.rules}</p><h2>What we ask you</h2>${lijst(c.ask)}</div><aside class="card"><h3>${p.name}</h3><p>Tell us what you need or what you offer.</p><p><a class="button" href="/request${vraag}">I want to buy</a></p><p><a class="button tweede" href="/sell${vraag}">I want to sell</a></p></aside></div></section>${sectie("More in " + c.title.toLowerCase(), productKaarten(eigen.filter((o) => o !== p)))}${band("Is this your deal?", "Send a request", "/request" + vraag)}`);
    }
  }

  page("/services", "Services", "Sourcing, selling, verification, inspection and logistics, trade documentation and projects.",
    `${kop("Services", "Take one service or the whole chain.", "Services")}${sectie("What we do", meer(SERVICES.map((s) => [s.title, s.short, "/services/" + s.slug])))}${band("Which service do you need?", "Send a request", "/request")}`);
  for (const s of SERVICES) page("/services/" + s.slug, s.title, s.short,
    `${kop(s.title, s.short, "Services")}${sectie("What is included", lijst(s.points))}${sectie("The process", stappen(STEPS), "donker")}${sectie("Other services", meer(SERVICES.filter((o) => o !== s).map((o) => [o.title, o.short, "/services/" + o.slug])))}${band("Ask for a written proposal", "Send a request", "/request?dienst=service-" + s.slug)}`);

  page("/industries", "Industries we serve", "Construction, transport, industry, farming, energy, healthcare and logistics.",
    `${kop("Industries", "Business customers who buy and sell real assets.")}${sectie("Who we work for", kaarten([["Transport companies", "Trucks, trailers, fleet renewals and disposals.", "/trade/trailers"], ["Contractors and developers", "Machines, steel structures and complete projects.", "/trade/steel-constructions"], ["Farms and agricultural traders", "Tractors, harvesters, greenhouses and dairy equipment.", "/trade/agriculture"], ["Manufacturers", "Machine tools, production lines and relocations.", "/trade/industrial-equipment"], ["Energy", "Generators, transformers, tanks and solar.", "/trade/energy-fuel"], ["Healthcare providers", "Hospital, dental and laboratory equipment.", "/trade/medical"], ["Building material traders", "Steel, aluminium, stone, panels and timber.", "/trade/building-materials"], ["Ports and warehouses", "Containers, racking and yard equipment.", "/trade/containers-logistics"]], "Explore"))}${band("Your sector is not here?", "Ask us", "/request")}`);

  page("/markets", "Markets and trade routes", "Based in Belgium, open to requests from anywhere, with checks per route.",
    `${kop("Markets and trade routes", "We start from Belgium and take requests from anywhere. Each route is checked before we commit.")}${sectie("Regions", kaarten([["European Union", "Trade between member states with the right VAT treatment and proof of transport."], ["Western Balkans", "A starting focus: vehicle age rules, import duties and proof of origin checked per country."], ["Türkiye, Middle East and North Africa", "Sourcing and sales on request, with documentation and transport per route."], ["Africa, Asia and the Americas", "On request, after screening of sanctions, import rules and shipping options."]]))}${sectie("What we check per route", lijst(["Whether the goods may be exported and imported", "Duties, taxes and certificates", "Transport options and cost", "Payment risk and parties involved"]), "donker")}${band("Which route do you need?", "Send a request", "/request")}`);

  page("/how-we-work", "How we work", "Six steps from request to delivery, with a written mandate and checks.",
    `${kop("How we work", "Six steps, in writing.")}${sectie("From request to delivery", stappen(STEPS))}${sectie("What we expect from you", lijst(["A registered business", "A concrete request with specification, quantity and destination", "Honest information about the goods you sell", "Your own decision on inspection, contract and payment"]))}${band("Ready to start?", "Send a request", "/request")}`);

  page("/fees", "Fees", "Search fee and success commission, agreed in writing before work starts.",
    `${kop("Fees", "You know the cost before we begin.")}${sectie("Two parts", kaarten([["Search fee", "A fixed amount for the search and verification work, set in your proposal."], ["Success commission", "Due only on a completed deal. The proposal says who pays, on which amount and when."]]) + "<p>Transport, inspection, insurance, duties and taxes are shown separately.</p>")}${band("Ask for a proposal", "Send a request", "/request")}`);

  page("/security", "Security rules", "How we reduce fraud in cross border trade.",
    `${kop("Security", "Cross border trade attracts fraud. These rules apply to every file.")}${sectie("Before any payment", stappen([["Company", "Checked in an official register and called back on an independently found number."], ["Goods", "Serial numbers, ownership documents and any outstanding finance requested."], ["Inspection", "You inspect on site or send an inspector you choose."], ["Account", "Bank details confirmed by phone. A change by email means stop."], ["Payment", "Paid to the seller directly. Goods leave only when the money has arrived."]]))}${sectie("Our promise on money", "<p class=\"lead\">IronDeal does not ask you to pay the purchase price into our account. We invoice only our own fee.</p>", "donker")}${band("Questions about security?", "Contact us", "/contact")}`);

  page("/compliance", "Compliance", "Sanctions, export controls, excluded goods and regulated categories.",
    `${kop("Compliance", "A wide trading range needs clear limits.")}${sectie("What we never trade", lijst(EXCLUDED))}${sectie("Regulated goods", kaarten([["Sanctions and export control", "Parties, destinations and goods are screened. Contracts may forbid re export to restricted countries."], ["Product safety", "Machines, building products and equipment need the right conformity documents."], ["Medical devices", "EU rules set duties for importers and sellers."], ["Waste and recyclables", "Registrations and shipment rules apply, also for some damaged vehicles."], ["Carbon border rules", "Certain imports such as iron, steel and aluminium can carry EU reporting and cost."], ["Know your customer", "We ask who you are, who the end user is and where the goods go."]]), "donker")}${sectie("Our right to stop", "<p>We decline or stop a file when information is missing, when something does not add up or when the law requires it.</p>")}${band("Unsure whether your goods qualify?", "Ask us", "/contact")}`);

  page("/about", "About IronDeal", "IronDeal is an international trading office working for business customers.",
    `${kop("About IronDeal", "An international trading office that works on mandate.")}${sectie("Who we are", "<p class=\"lead\">IronDeal brings buyers and sellers of valuable goods together across borders. We work on your request, verify what can be verified and say plainly what cannot.</p>")}${sectie("How we think", kaarten([["Real value", "Vehicles, machines, plants, constructions and materials."], ["Complete projects", "From one truck to a whole steel hall or factory line."], ["Plain language", "Offers with costs listed separately and open questions marked."], ["AI supported", "AI helps with research and drafts. People decide, sign and pay."]]))}${band("Work with us", "Become a partner", "/partner")}`);

  page("/faq", "Frequently asked questions", "Answers about products, customers, stock, inspection, payment and countries.",
    `${kop("Frequently asked questions", "Short answers.")}${sectie("About trading with us", vragen([["What can you trade?", "Vehicles, trailers, machinery, steel constructions, energy and factory equipment, medical equipment, building materials and other legal goods with real value."], ["Can you deliver a complete project?", "We look for manufacturers and contractors. Scope and responsibility are written down per project."], ["Do you hold stock?", "No. We search for the supplier or buyer and coordinate the deal."], ["Do you work with private persons?", "No. IronDeal works for registered businesses."], ["Which countries?", "We take requests from anywhere and check each route first."], ["Who inspects the goods?", "You or an inspector you choose, before payment."], ["Who receives the purchase price?", "The seller, directly."], ["What does it cost?", "A search fee and a success commission, set in your written proposal."]]))}${band("Still a question?", "Contact us", "/contact")}`);

  page("/insights", "Trade insights", "Practical notes on price gaps, supplier checks, delivery terms and used machinery.",
    `${kop("Insights", "Practical notes for buyers and sellers.")}${sectie("Articles", meer(ARTICLES.map((a) => [a.title, a.short, "/insights/" + a.slug])))}${band("Planning a purchase?", "Send a request", "/request")}`);
  for (const a of ARTICLES) page("/insights/" + a.slug, a.title, a.short,
    `${kop(a.title, a.short, "Insights")}<article class="sectie"><div class="wrap tekst">${a.sections.map(([h, p]) => `<h2>${h}</h2><p>${p}</p>`).join("")}<p class="klein">General information, not legal or tax advice.</p></div></article>${band("Need help with a deal?", "Send a request", "/request")}`);

  page("/contact", "Contact", "Contact the IronDeal trading office by email or through the website.",
    `${kop("Contact", "Write to us. Please mention your company and what you want to buy or sell.")}${sectie("Reach us", kaarten([["Email", `<a href="mailto:${b.email}">${b.email}</a>`], ["Base", "Belgium"]]))}${sectie("Or use a form", meer([["Source a product", "Tell us what you need.", "/request"], ["Sell your goods", "Tell us what you offer.", "/sell"], ["Become a partner", "Suppliers, manufacturers and agents.", "/partner"]]))}`);

  page("/request", "Source a product", "Send IronDeal your buying request.",
    formulierPagina(b, "Source a product", "The more precise your request, the faster we can search.", { soort: "Buying request", diensten: CHOICES, extra: company + veld("Destination country and city", "gemeente", "required") + veld("Quantity", "aantal") + veld("Budget and currency", "budget") + veld("Required timing", "termijn"), vraagLabel: "What do you need? Specification, quality and documents", knop: "Send buying request" }, "<h3>What happens next</h3><p>You first receive a written proposal with the scope and fee. We search after your approval.</p>"));
  page("/sell", "Sell your goods", "Offer vehicles, machines, plants or materials through IronDeal.",
    formulierPagina(b, "Sell once", "Describe what you want gone and add photos if you like. They reach us by email with your offer.", { soort: "Sales offer", diensten: CHOICES, extra: company + veld("Location of the goods (country and city)", "gemeente", "required") + veld("Quantity", "aantal") + veld("Year, hours or mileage", "stand") + veld("Asking price excluding VAT, with currency", "vraagprijs") + veld("Available from", "termijn") + '<label>Photos (optional, up to 3)<input type="file" accept="image/*" multiple data-fotos></label>', vraagLabel: "Describe the goods, their condition and the documents you have", knop: "Send sales offer" }, '<h3>Honest data</h3><p>We only present what we can support. Please mention defects.</p><p><a href="/vendors">Do you supply regularly? Become a vendor.</a></p>'));
  page("/vendors", "Become a vendor", "Regular suppliers join the IronDeal vendor list, receive matching buyer requests and decide whether to offer.",
    formulierPagina(b, "Become a vendor", "Do you supply regularly? Join our vendor list. When a buyer asks for what you supply, we send you the request.", { soort: "Vendor registration", diensten: CHOICES, extra: company + veld("Country and city", "gemeente", "required") + veld("Website", "website") + veld("Countries you can deliver to", "markten") + '<label class="akkoord"><input type="checkbox" name="akkoord_vragen" value="Yes" required> Email me buyer requests that match what I supply. I can stop at any time.</label>', vraagLabel: "What do you supply? Types, brands and how often", knop: "Join as vendor" }, "<h3>How it works</h3><ul class=\"vinkjes\"><li>We check your company</li><li>You receive matching buyer requests</li><li>You choose whether to make an offer</li><li>Fees are agreed in writing first</li></ul>"));
  page("/partner", "Become a partner", "Suppliers, manufacturers, contractors, carriers and agents can apply.",
    formulierPagina(b, "Become a partner", "For manufacturers, suppliers, contractors, carriers, inspectors and agents.", { soort: "Partnership", diensten: CHOICES, extra: company + veld("Country and city", "gemeente", "required") + keuze("Your role", "rol", [["Supplier", "Supplier or manufacturer"], ["Contractor", "Contractor or installer"], ["Distributor", "Distributor or wholesaler"], ["Transport", "Carrier or forwarder"], ["Inspection", "Inspector or surveyor"], ["Agent", "Agent or broker"]]) + veld("Website", "website") + veld("Markets you cover", "markten"), vraagLabel: "What can you offer, and what proof can you share?", knop: "Send partnership request" }, "<h3>Before we work together</h3><p>We check your company and agree terms in writing. Introductions only happen with consent.</p>"));

  uit["/nl"] = { lang: "nl-BE", title: "IronDeal | Internationaal handelskantoor", description: "IronDeal is een internationaal handelskantoor voor voertuigen, machines, constructies, installaties en materialen.", body: `${kop("Internationaal handelskantoor", "Metalen loodsen, vrachtwagens en opleggers, graafmachines en tractoren, productielijnen en ziekenhuisapparatuur. U zegt wat uw onderneming zoekt of wil verkopen, wij zoeken de andere partij, controleren en leggen u een voorstel voor.", "Nederlands")}${sectie("Zo verloopt het", stappen([["Aanvraag", "Wat u zoekt of verkoopt, met aantal, budget, bestemming en termijn."], ["Afspraak", "Opdracht en vergoeding schriftelijk, vóór we starten."], ["Zoeken en controleren", "Kandidaten met bron, en wat nog ontbreekt."], ["Afhandeling", "U keurt, tekent en betaalt de verkoper. U boekt zelf de vervoerder. Wij zoeken offertes en helpen met de documenten."]]))}${sectie("Contact", `<p>Alleen voor ondernemingen. Mail <a href="mailto:${b.email}">${b.email}</a> of gebruik de formulieren op deze website. U mag de formulieren in het Nederlands invullen.</p>${ctas(["/request", "Ik zoek"], ["/sell", "Ik verkoop"])}`)}` };
  for (const p of Object.values(uit)) p.body = STIJL + p.body;
  return uit;
}

export default {
  id: "irondeal", name: "IronDeal", thema: "iron", taal: "en", chat: true, geenTelefoon: true, api: { "aanvraag.js": "irondeal-aanvraag.js", "_fotos.js": "irondeal-fotos.js" }, color: "#0b1f3a",
  description: "IronDeal is an international trading office for steel halls, trucks, trailers, machinery, factory lines, medical equipment and materials.",
  logo: `<span class="logo-a">Iron</span><span class="logo-b">Deal</span>`,
  icon: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="32" fill="#0b1f3a"/><path d="M14 25h28l-8-9 6-5 17 17H14zM50 39H22l8 9-6 5-17-17h43z" fill="#ffb81c"/></svg>`,
  nav: [["/what-we-trade", "Trade"], ["/sell", "Sell"], ["/vendors", "Vendors"], ["/services", "Services"], ["/how-we-work", "How we work"], ["/contact", "Contact"], ["/nl", "NL"]],
  knop: ["/request", "Send a request"],
  voetnoot: "International trading office for business customers. IronDeal works on mandate and holds no stock of its own.",
  voetkolommen: [
    ["Trade", CATEGORIES.map((c) => ["/trade/" + c.slug, c.title])],
    ["Services", SERVICES.map((s) => ["/services/" + s.slug, s.title])],
    ["Company", [["/about", "About"], ["/industries", "Industries"], ["/markets", "Markets"], ["/how-we-work", "How we work"], ["/fees", "Fees"], ["/security", "Security"], ["/compliance", "Compliance"], ["/insights", "Insights"], ["/faq", "FAQ"]]],
    ["Start", [["/request", "Source a product"], ["/sell", "Sell once"], ["/vendors", "Become a vendor"], ["/partner", "Become a partner"], ["/contact", "Contact"], ["/nl", "Nederlands"]]],
  ],
  pages,
};
