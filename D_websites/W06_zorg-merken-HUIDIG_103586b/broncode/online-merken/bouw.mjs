// Bouwt IronDeal en PunchSite naar dist/<merk>/. Gebruik: node online-merken/bouw.mjs [merk-id]
// Eigen kleine bouwer, zodat de gedeelde sjablonen van de renovatiemerken niet wijzigen.
// Het formulier gebruikt dezelfde serverfunctie als de andere sites; Engelstalige merken krijgen offerte-en.js.
import { mkdir, writeFile, readdir, rm, cp } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import merken, { INSTELLINGEN, TIJDELIJK } from "./merken.mjs";
import { stemBestanden } from "./film.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function instelling(merk, instellingen = INSTELLINGEN) {
  const i = instellingen[merk.id];
  const legalReady = Boolean(i.legal.entity && i.legal.enterpriseNumber);
  return { ...merk, ...(merk.bestellen ? { knop: ["/bestellen", "Bestel online"] } : {}), ...i, legalReady, indexable: legalReady && i.mailboxKlaar && i.live === true,
    email: i.mailboxKlaar ? "info@" + i.domain : TIJDELIJK.email, phone: TIJDELIJK.phone,
    phoneLabel: merk.taal === "en" ? TIJDELIJK.phoneLabelInternationaal : TIJDELIJK.phoneLabel,
    ...(merk.geenTelefoon ? { phone: "", phoneLabel: "" } : {}) };
}

export const TAAL = {
  nl: { html: "nl-BE", skip: "Naar de inhoud", hoofdmenu: "Hoofdmenu", nummer: "ondernemingsnummer", volgt: "Ondernemingsgegevens volgen.", privacy: "Privacy", cookies: "Geen cookies of trackers.",
    privacyTitel: "Privacy", privacyOmschrijving: (n) => `Hoe ${n} met uw gegevens omgaat.`, nietGevonden: "Pagina niet gevonden", bestaatNiet: "Deze pagina bestaat niet.", start: "Naar de startpagina" },
  en: { html: "en", skip: "Skip to content", hoofdmenu: "Main menu", nummer: "registration number", volgt: "Company details to follow.", privacy: "Privacy", cookies: "No cookies or trackers.",
    privacyTitel: "Privacy notice", privacyOmschrijving: (n) => `How ${n} handles your data.`, nietGevonden: "Page not found", bestaatNiet: "This page does not exist.", start: "Back to the home page" },
};

function privacyEn(b) {
  return `<section class="paginakop"><div class="wrap"><h1>Privacy notice</h1></div></section><section class="sectie"><div class="wrap tekst">
<p>When you contact us or send a request, we use your name, contact details, company details and message to answer you and, if you wish, to prepare and carry out a proposal. We do not sell your data.</p>
<h2>The forms</h2><p>What you enter is sent through our server as an email to ${esc(b.email)}. The website is hosted by Vercel; our email provider delivers and stores the message. The website keeps no database of requests.</p>
<p>To limit abuse the server briefly uses your IP address and checks the form for automated messages. The hosting provider also keeps technical logs.</p>
<h2>AI</h2><p>We use AI to prepare research and drafts.</p>${b.chat ? "\n<h2>Chat assistant</h2><p>The chat on this website is automated. Nothing is sent to us until you press send; your request then reaches us by email, including the chat. When the AI function is switched on, the messages you type are also processed by our AI provider OpenAI to understand your request, and we ask them not to store the conversation. Do not type passwords, bank details or identity documents.</p>" : ""}
<h2>Cookies</h2><p>This website uses no cookies, no analytics and no advertising trackers.</p>
<h2>Retention and your rights</h2><p>We keep requests as long as needed for follow up and legal retention periods. You may ask for access, correction or deletion at <a href="mailto:${esc(b.email)}">${esc(b.email)}</a>. You may also complain to the Belgian Data Protection Authority.</p>
<p>${b.legalReady ? esc(b.legal.tradeName ? `${b.legal.tradeName}, VAT ${b.legal.enterpriseNumber}. ${b.legal.tradeName} is a trade name of ${b.legal.entityEn || b.legal.entity}.` : `${b.legal.entity}, registration number ${b.legal.enterpriseNumber}`) : "Our company details will be published here as soon as they are available."}</p></div></section>`;
}

function privacy(b) {
  if (b.taal === "en") return privacyEn(b);
  return `<section class="paginakop"><div class="wrap"><h1>Privacy</h1></div></section><section class="sectie"><div class="wrap tekst">
<p>Wanneer u ons contacteert of een aanvraag verstuurt, gebruiken we uw naam, contactgegevens, ondernemingsgegevens en uw vraag om uw aanvraag te beantwoorden en, als u dat wenst, een voorstel op te maken en uit te voeren. We verkopen uw gegevens niet.</p>
<h2>Het formulier</h2><p>Wat u invult, gaat via onze server als e-mail naar ${esc(b.email)}. De website draait bij hostingbedrijf Vercel; onze e-maildienst bezorgt en bewaart het bericht. Deze website houdt zelf geen databank met aanvragen bij.</p>
<p>Om misbruik te beperken gebruikt de server kort uw IP-adres en controleert hij het formulier op automatisch ingevulde berichten. De hostingdienst houdt daarnaast technische logboeken bij.</p>
${b.bestellen ? "<h2>Online bestellen</h2><p>Bij een bestelling verwerken we uw keuze en uw ondernemings- en contactgegevens om de bestelling uit te voeren en te factureren. Betaalt u online, dan verloopt dat via betaaldienst Mollie, die daarvoor uw gegevens en uw bestelling ontvangt. Wij zien of bewaren geen bank- of kaartgegevens.</p>\n" : ""}<h2>AI</h2><p>We gebruiken AI om onderzoek en teksten voor te bereiden.</p>
${b.metaPixel ? `<h2 id="meting">Cookies en meting</h2><p>Bij uw eerste bezoek vragen we of we mogen meten. Kiest u <strong>Meting toestaan</strong>, dan laden we de Meta-pixel van Meta Platforms Ireland. Die zet cookies en meldt aan Meta welke pagina's u bekijkt, wanneer u begint met bestellen en, na een betaling, het bedrag van uw bestelling. Zo zien we welke advertenties werken. Meta verwerkt die gegevens volgens zijn eigen privacybeleid.</p><p>Kiest u <strong>Alleen noodzakelijk</strong> of kiest u niets, dan laden we niets van Meta en meten we niets. Uw keuze bewaren we in uw eigen browser. U kunt ze altijd wijzigen via <button type="button" class="voorkeuren" data-cookievoorkeuren>Cookievoorkeuren</button> onderaan elke pagina.</p>` : "<h2>Cookies</h2><p>Deze website gebruikt geen cookies, geen analysetools en geen advertentietrackers.</p>"}
<h2>Bewaren en uw rechten</h2><p>We bewaren aanvragen zolang nodig is voor de opvolging en de wettelijke bewaartermijnen. U kunt altijd inzage, verbetering of verwijdering vragen via <a href="mailto:${esc(b.email)}">${esc(b.email)}</a>. U kunt ook een klacht indienen bij de Gegevensbeschermingsautoriteit.</p>
<p>${b.legalReady ? esc(b.legal.tradeName ? `${b.legal.tradeName}, btw ${b.legal.enterpriseNumber}. ${b.legal.tradeName} is een handelsnaam van ${b.legal.entity}.` : `${b.legal.entity}, ondernemingsnummer ${b.legal.enterpriseNumber}`) : "De ondernemingsgegevens worden hier vermeld zodra ze beschikbaar zijn."}</p></div></section>`;
}

function shell(b, route, page) {
  // Voorbeeldsites (eigenaar 8 dec 2026) hebben hun eigen volledige HTML, buiten de opmaak van het merk.
  if (page.raw) return page.raw;
  const t = TAAL[b.taal || "nl"];
  const url = "https://" + b.domain + (route === "/" ? "/" : route);
  const nav = b.nav.map(([h, l]) => `<a href="${h}"${h === route ? ' aria-current="page"' : ""}>${l}</a>`).join("");
  const cta = `<a class="button" href="${b.knop[0]}">${b.knop[1]}</a>`;
  const kolommen = b.voetkolommen ? `<div class="kolommen">${b.voetkolommen.map(([titel, links]) => `<div><h4>${titel}</h4><ul>${links.map(([h, l]) => `<li><a href="${h}">${l}</a></li>`).join("")}</ul></div>`).join("")}</div>` : "";
  return `<!doctype html><html lang="${page.lang || t.html}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(page.title)}</title><meta name="description" content="${esc(page.description)}"><link rel="canonical" href="${url}">
${b.indexable ? "" : '<meta name="robots" content="noindex,nofollow">'}
<meta property="og:title" content="${esc(page.title)}"><meta property="og:description" content="${esc(page.description)}"><meta property="og:url" content="${url}"><meta property="og:type" content="website">
<meta name="theme-color" content="${b.color}"><link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/fonts.css"><link rel="stylesheet" href="/stijl.css"><link rel="stylesheet" href="/formulier.css">${b.film && page.body.includes("data-film>") ?`<link rel="stylesheet" href="/film.css"><script src="/film.js" defer></script>` : ""}${b.knal ? '<link rel="stylesheet" href="/knal.css"><script src="/knal.js" defer></script>' : ""}${page.body.includes('class="showreel') ? '<link rel="stylesheet" href="/showreel.css">' : ""}${page.body.includes('class="vb-galerij') ? '<link rel="stylesheet" href="/voorbeelden.css"><script src="/voorbeelden.js" defer></script>' : ""}${b.metaPixel ? `<script src="/meting.js" defer data-pixel="${esc(b.metaPixel)}"></script>` : ""}${b.webAnalytics ? '<script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};</script><script defer src="/_vercel/insights/script.js"></script>' : ""}${page.jsonld ? `<script type="application/ld+json">${JSON.stringify(page.jsonld).replace(/</g, "\\u003c")}</script>` : ""}${/id="bestel"|data-betaalstatus/.test(page.body) ? '<script src="/bestel.js" defer></script>' : ""}${b.chat ? `<link rel="stylesheet" href="/chat.css"><script src="/chat.js" defer data-email="${esc(b.email)}" data-phone="${esc(b.phoneLabel)}"></script>` : ""}</head>
<body class="${b.thema}"><a class="skip" href="#main">${t.skip}</a>
<header class="top"><div class="wrap"><a class="logo" href="/" aria-label="${b.name}">${b.logo}</a><nav class="nav" aria-label="${t.hoofdmenu}">${nav}${cta}</nav>
<details class="menu"><summary>Menu</summary><nav aria-label="Menu">${nav}${cta}</nav></details></div></header>
<main id="main">${page.body}</main>
<footer class="voet"><div class="wrap"><p class="logo">${b.logo}</p><p>${esc(b.voetnoot)}</p>${kolommen}
<p>${b.phone ? `<a href="tel:${b.phone}">${b.phoneLabel}</a> · ` : ""}<a href="mailto:${b.email}">${b.email}</a></p>
<p>${b.legalReady ? esc(b.legal.tradeName ? `${b.legal.tradeName} · ${b.taal === "en" ? "VAT" : "btw"} ${b.legal.enterpriseNumber}` : [b.legal.entity, t.nummer + " " + b.legal.enterpriseNumber, b.legal.address].filter(Boolean).join(" · ")) : t.volgt} · <a href="/privacy">${t.privacy}</a> · ${b.metaPixel ? 'Meting alleen met uw toestemming · <button type="button" class="voorkeuren" data-cookievoorkeuren>Cookievoorkeuren</button>' : t.cookies}</p>${b.legalReady && b.legal.tradeName ? `<p class="wettelijk"><small>${esc(b.taal === "en" ? `${b.legal.tradeName} is a trade name of ${b.legal.entityEn || b.legal.entity}.` : `${b.legal.tradeName} is een handelsnaam van ${b.legal.entity}.`)}</small></p>` : ""}</div></footer>
</body></html>`;
}

export function paginas(b) {
  const uit = b.pages(b);
  const t = TAAL[b.taal || "nl"];
  uit["/privacy"] = { title: `${t.privacyTitel} | ${b.name}`, description: t.privacyOmschrijving(b.name), body: privacy(b) };
  uit["/404"] = { title: `${t.nietGevonden} | ${b.name}`, description: t.bestaatNiet, body: `<section class="paginakop"><div class="wrap"><h1>${t.nietGevonden}</h1><p><a class="button" href="/">${t.start}</a></p></div></section>` };
  return uit;
}

// Merk, diensten en toegestane velden voor de serverfunctie, afgeleid uit alle formulieren.
export function serverMerk(b, alle) {
  // Het bestelformulier en het aanvulformulier op /bedankt hebben een eigen serverfunctie; zijn velden horen niet bij de aanvragen.
  const html = Object.values(alle).map((p) => p.body).filter((body) => !/id="(bestel|nagegevens)"/.test(body)).join("");
  const velden = [...new Set([...html.matchAll(/<(?:input|select|textarea)\b[^>]*?\bname="([^"]+)"/g)].map((m) => m[1]))].filter((n) => n !== "referentie_intern");
  const keuzes = [...html.matchAll(/<select name="dienst">(.*?)<\/select>/gs)].flatMap((m) => [...m[1].matchAll(/<option value="([^"]+)">([^<]+)<\/option>/g)]);
  return { id: b.id, naam: b.name, email: b.email, telefoon: b.phoneLabelInternationaal || b.phoneLabel || "", diensten: Object.fromEntries(keuzes.map((m) => [m[1], m[2]])), velden };
}

export async function bouw(b, dist = path.join(root, "dist")) {
  const dir = path.join(dist, b.id);
  // Oude pagina's verdwijnen; de Vercel-koppeling in dist/<merk> blijft staan.
  await mkdir(dir, { recursive: true });
  const BEHOUD = [".vercel", ".env.local", ".gitignore"];
  for (const naam of await readdir(dir)) if (!BEHOUD.includes(naam)) await rm(path.join(dir, naam), { recursive: true, force: true });
  const alle = paginas(b);
  for (const [route, page] of Object.entries(alle)) {
    const file = route === "/" ? path.join(dir, "index.html") : route === "/404" ? path.join(dir, "404.html") : path.join(dir, route.slice(1), "index.html");
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, shell(b, route, page), "utf8");
  }
  const sjabloon = path.join(root, "template");
  for (const f of ["fonts.css", "formulier.css"]) await cp(path.join(sjabloon, f), path.join(dir, f));
  await cp(b.taal === "en" ? path.join(root, "online-merken", "offerte-en.js") : path.join(sjabloon, "offerte.js"), path.join(dir, "offerte.js"));
  await cp(path.join(sjabloon, "fonts"), path.join(dir, "fonts"), { recursive: true });
  await cp(path.join(root, "online-merken", "stijl.css"), path.join(dir, "stijl.css"));
  await mkdir(path.join(dir, "api"), { recursive: true });
  for (const f of ["aanvraag.js", "_kern.js"]) await cp(path.join(sjabloon, "server", f), path.join(dir, "api", f));
  // Een merk kan eigen serverbestanden meegeven (IronDeal: foto's bij de aanvraag).
  for (const [naar, van] of Object.entries(b.api || {})) await cp(path.join(root, "online-merken", "server", van), path.join(dir, "api", naar));
  await writeFile(path.join(dir, "api", "_merk.js"), `export default ${JSON.stringify(serverMerk(b, alle), null, 2)};\n`);
  if (b.film) {
    for (const f of ["film.js", "film.css"]) await cp(path.join(root, "online-merken", f), path.join(dir, f));
    const stem = b.stem ? stemBestanden() : [];
    if (stem.length) await mkdir(path.join(dir, "stem"), { recursive: true });
    for (const f of stem) await cp(path.join(root, "online-merken", "stem", f), path.join(dir, "stem", f));
  }
  if (b.voorbeeldsites) {
    for (const f of ["voorbeeldsite.css", "voorbeeldstijlen.css", "voorbeeldsite.js", "voorbeelden.css", "voorbeelden.js"]) await cp(path.join(root, "online-merken", f), path.join(dir, f));
    const beelden = path.join(root, "online-merken", "voorbeeld-beelden");
    if (existsSync(beelden)) await cp(beelden, path.join(dir, "voorbeeld-beelden"), { recursive: true });
  }
  if (b.metaPixel) await cp(path.join(root, "online-merken", "meting.js"), path.join(dir, "meting.js"));
  if (b.knal) for (const f of ["knal.js", "knal.css", "showreel.css"]) await cp(path.join(root, "online-merken", f), path.join(dir, f));
  if (b.bestellen) {
    const eigen = path.join(root, "online-merken");
    await cp(path.join(eigen, "bestel.js"), path.join(dir, "bestel.js"));
    for (const [van, naar] of [["bestel.js", "bestel.js"], ["betaling.js", "betaling.js"], ["bestel-kern.js", "_bestelkern.js"]]) await cp(path.join(eigen, "server", van), path.join(dir, "api", naar));
    await writeFile(path.join(dir, "api", "_prijzen.js"), `export default ${JSON.stringify(b.prijslijst(b), null, 2)};\n`);
  }
  if (b.chat) {
    const eigen = path.join(root, "online-merken");
    for (const f of ["chat.js", "chat.css"]) await cp(path.join(eigen, f), path.join(dir, f));
    await cp(path.join(eigen, "server", "chat.js"), path.join(dir, "api", "chat.js"));
    await cp(path.join(eigen, "server", "chat-kern.js"), path.join(dir, "api", "_chatkern.js"));
  }
  await writeFile(path.join(dir, "package.json"), JSON.stringify({ name: b.id, private: true, type: "module", dependencies: { nodemailer: "10.5.0" } }, null, 2) + "\n");
  await writeFile(path.join(dir, "favicon.svg"), b.icon);
  const urls = Object.keys(alle).filter((r) => r !== "/404" && r !== "/bedankt" && !alle[r].voorbeeld);
  await writeFile(path.join(dir, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>https://${b.domain}${u}</loc></url>`).join("")}</urlset>\n`);
  await writeFile(path.join(dir, "robots.txt"), b.indexable ? `User-agent: *\nAllow: /\nSitemap: https://${b.domain}/sitemap.xml\n` : "User-agent: *\nDisallow: /\n");
  await writeFile(path.join(dir, "vercel.json"), JSON.stringify({ cleanUrls: true, trailingSlash: false, headers: [{ source: b.voorbeeldsites ? "/((?!voorbeelden/).*)" : "/(.*)", headers: [
    { key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }, { key: "X-Frame-Options", value: "DENY" },
    ...(b.indexable ? [] : [{ key: "X-Robots-Tag", value: "noindex, nofollow" }])] },
    // Voorbeeldsites: alleen als miniatuur op de eigen site te tonen en nooit in Google (verzonnen zaken).
    ...(b.voorbeeldsites ? [{ source: "/voorbeelden/(.*)", headers: [{ key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }, { key: "X-Frame-Options", value: "SAMEORIGIN" }, { key: "X-Robots-Tag", value: "noindex, follow" }] }] : [])] }, null, 2));
  return urls.length;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const merk of merken) {
    if (process.argv[2] && merk.id !== process.argv[2]) continue;
    const b = instelling(merk);
    console.log(b.id, (await bouw(b)) + " pagina's", b.indexable ? "indexeerbaar" : "noindex", b.email);
  }
}
