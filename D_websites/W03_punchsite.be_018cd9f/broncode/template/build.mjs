// Bouwt per merk een snelle statische website (schone URL's, SEO, sitemap) in dist/<merk>/.
// Gebruik: node template/build.mjs [merk-id]
import { mkdir, writeFile, readFile, readdir, rm, cp } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { homeShowroom, homeShop, productShop, productShowroom } from "./layouts.mjs";
import { headerLogo, logoSvg, faviconSvg, watermark, iconTile } from "./logo.mjs";
import { LEGAL, REGIONS, SEGMENTS, STEPS, KLANTEN, TIMING } from "./shared.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const legalReady = Boolean(LEGAL.entity && LEGAL.enterpriseNumber);
// METING_CONFIG is alleen bedoeld om met testlabels te bouwen; zonder die variabele geldt template/meting.mjs.
const meting = (await import(pathToFileURL(process.env.METING_CONFIG ? path.resolve(process.env.METING_CONFIG) : path.join(root, "template", "meting.mjs")).href)).default;
if (process.env.METING_CONFIG) console.warn("LET OP: gebouwd met testmeting uit " + process.env.METING_CONFIG + ". Niet publiceren.");

// Geeft alleen een instelling terug als er echt iets te meten valt: een geldig Ads-ID en minstens één label.
function metingVoor(b) {
  const m = meting.merken?.[b.id] || {};
  const label = (v) => (/^[A-Za-z0-9_-]+$/.test(v || "") ? v : "");
  const cfg = { ads: m.adsId || meting.adsId || "", formulier: label(m.formulier), whatsapp: label(m.whatsapp), bellen: label(m.bellen) };
  return /^AW-\d+$/.test(cfg.ads) && (cfg.formulier || cfg.whatsapp || cfg.bellen) ? cfg : null;
}

// Vindbaarheid: HomeAndConstructionBusiness (een LocalBusiness) met werkgebied. Geen adres of score: die zijn er (nog) niet.
const business = (b) => ({ "@context": "https://schema.org", "@type": "HomeAndConstructionBusiness", "@id": "https://" + b.domain + "/#bedrijf", name: b.name, url: "https://" + b.domain + "/",
  telephone: b.phone, email: b.email, description: b.description, areaServed: REGIONS.map((r) => ({ "@type": "AdministrativeArea", name: r.name })) });
// Alleen segmenten waarvoor het merk tekst heeft; zo bouwen merken zonder bv. investeerderspagina gewoon verder.
const segmentsFor = (b) => SEGMENTS.filter((s) => b.b2b?.[s.slug]);

function shell(b, { route, title, description, body, schema }) {
  const meet = metingVoor(b);
  const url = "https://" + b.domain + (route === "/" ? "/" : route);
  const indexable = legalReady && b.live === true;
  const nav = `<a href="/diensten">${esc(b.servicesLabel||"Diensten")}</a><a href="/bedrijven">Voor bedrijven</a><a href="/regios">Regio's</a>${b.photos?.length ? `<a href="/${b.galleryPath || "realisaties"}">${esc(b.galleryLabel || "Realisaties")}</a>` : ""}<a href="/kennisbank">Kennisbank</a><a href="/over-ons">Over ons</a>`;
  // Bedrijfsgegevens staan op elke pagina; een pagina kan er schema's bij geven (FAQ, dienst). Bewust zonder adres of beoordelingen.
  const ld = [business(b), ...[].concat(schema || [])];
  return `<!doctype html><html lang="nl-BE"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="${url}">
${indexable ? "" : '<meta name="robots" content="noindex,nofollow">'}
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${url}"><meta property="og:type" content="website"><meta property="og:locale" content="nl_BE">
<meta name="theme-color" content="${b.color}"><link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/inter-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/fonts.css"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/motion.css">${b.layout ? `<link rel="stylesheet" href="/${b.layout}.css">` : ""}${b.css ? `<link rel="stylesheet" href="/brand.css">` : ""}<link rel="stylesheet" href="/formulier.css"><link rel="stylesheet" href="/b2b.css"><script src="/motion.js" defer></script>${meet ? `<script type="application/json" id="meting-config">${JSON.stringify(meet)}</script><script src="/meting.js" defer></script>` : ""}<style>:root{--accent:${b.color};--tint:${b.tint}}</style>
${ld.map((s) => `<script type="application/ld+json">${JSON.stringify(s).replace(/</g, "\\u003c")}</script>`).join("")}</head><body class="layout-${b.layout || "standard"} font-${b.logoStyle || "modern"}">${b.layout === "shop" ? `<div class="topbar"><div class="wrap"><span><span>✓ Nieuw materiaal</span><span>✓ Levering in heel België</span><span>✓ Prijzen excl. btw</span></span><span>Advies: <a href="tel:${b.phone}">${esc(b.phoneLabel)}</a> · <a href="mailto:${b.email}">${esc(b.email)}</a></span></div></div>` : ""}
<a class="skip" href="#main">Naar de inhoud</a>
<header class="top"><div class="wrap">${headerLogo(b)}
<nav class="nav" aria-label="Hoofdmenu">${nav}<a class="button" href="/offerte">Gratis offerte</a></nav>
<details class="menu"><summary>Menu</summary><nav aria-label="Menu">${nav}<a href="/offerte"><strong>Gratis offerte</strong></a></nav></details></div></header>
<main id="main">${body}</main>
<footer class="foot"><div class="wrap"><div class="cols">
<div><h4>${esc(b.name)}</h4><p>${esc(b.description)}</p><p><a href="tel:${b.phone.replace(/\s/g, "")}">${esc(b.phoneLabel)}</a><br><a href="mailto:${b.email}">${esc(b.email)}</a></p></div>
<div><h4>${esc(b.servicesLabel||"Diensten")}</h4><ul>${b.services.map((s) => `<li><a href="/diensten/${s.slug}">${esc(s.title)}</a></li>`).join("")}</ul></div>
<div><h4>Voor bedrijven</h4><ul>${segmentsFor(b).map((s) => `<li><a href="/bedrijven/${s.slug}">${esc(s.name)}</a></li>`).join("")}</ul></div>
<div><h4>Regio's</h4><ul>${REGIONS.map((r) => `<li><a href="/regios/${r.slug}">${esc(r.name)}</a></li>`).join("")}</ul></div></div>
<div class="group">
<p>${legalReady ? (LEGAL.tradeName ? `${esc(b.name)} · btw ${esc(LEGAL.enterpriseNumber)}` : `${esc(LEGAL.entity)} · ondernemingsnummer ${esc(LEGAL.enterpriseNumber)}${LEGAL.address ? " · " + esc(LEGAL.address) : ""}`) : "Ondernemingsgegevens volgen."} · <a href="/privacy">Privacy</a> · ${meet ? '<button type="button" class="voorkeuren" data-cookievoorkeuren>Cookievoorkeuren</button>' : "Geen cookies of trackers."}</p>
${legalReady && LEGAL.tradeName ? `<p class="wettelijk"><small>${esc(b.name)} is een handelsnaam van ${esc(LEGAL.entity)}.</small></p>` : ""}
<p>Zustermerken: ${b.siblings.map((s) => `<a href="https://${s.domain}/" rel="noopener">${esc(s.name)}</a>`).join(" · ")}</p></div></div></footer>
</body></html>`;
}

const crumbs = (items) => `<div class="wrap crumbs"><a href="/">Home</a>${items.map(([href, label]) => href ? ` › <a href="${href}">${esc(label)}</a>` : ` › ${esc(label)}`).join("")}</div>`;
const cta = (b, text) => `<section class="cta-band">${watermark(b)}<div class="wrap"><h2>${esc(text || "Klaar voor een vrijblijvende offerte?")}</h2><p>Beschrijf kort uw project. We nemen snel contact op voor een bezoek of bespreking.</p><a class="button" href="/offerte">Offerte aanvragen</a></div></section>`;
const faqBlock = (items) => `<div class="faq">${items.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div>`;
const faqSchema = (items) => ({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: items.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) });

// Offerteformulier, gedeeld door /offerte en de segmentpagina's (één formulier per pagina, id="quote").
// buildApi leest de toegestane velden uit /offerte, dus elk veld hier mag ook mee naar de server.
// klant/dienst: vooraf gekozen waarde. De projectvelden zijn niet verplicht.
// project: segmentpagina. Dan vallen de consumentenvelden van het merk (quote.extra, bv. budget voor één keuken) weg.
const sel = (v, keuze) => (v === keuze ? " selected" : "");
const quoteForm = (b, { klant = "", dienst = "", project = false } = {}) => `<form class="quote" id="quote" method="post" action="/api/aanvraag" data-merk="${esc(b.name)}" data-email="${esc(b.email)}" data-telefoon="${esc(b.phoneLabel)}"><div class="vangveld" aria-hidden="true"><label>Laat dit veld leeg<input name="referentie_intern" tabindex="-1" autocomplete="off"></label></div><label>Naam<input name="naam" required autocomplete="name"></label><label>E-mail<input name="email" type="email" required autocomplete="email"></label>
<label>Telefoon<input name="telefoon" type="tel" autocomplete="tel"></label><label>Postcode en gemeente<input name="gemeente" required autocomplete="postal-code"></label>
<label>Ik ben<select name="klant">${KLANTEN.map((k) => `<option${sel(k, klant)}>${esc(k)}</option>`).join("")}</select></label>
<label>${esc(b.selectLabel||"Dienst")}<select name="dienst">${b.services.map((s) => `<option value="${s.slug}"${sel(s.slug, dienst)}>${esc(s.title)}</option>`).join("")}<option value="andere">Iets anders</option></select></label>
<fieldset class="project-velden${project ? " open" : ""}"><legend>Bij een project${project ? "" : " (niet verplicht)"}</legend><label>Aantal ${esc(b.project?.units || "eenheden")}<input name="eenheden" inputmode="numeric" maxlength="40" placeholder="bijvoorbeeld 12"></label>
<label>Gewenste timing<select name="projectplanning"><option value="">Nog niet bekend</option>${TIMING.map((t) => `<option>${esc(t)}</option>`).join("")}</select></label></fieldset>
${project ? "" : b.quote?.extra || b.quoteExtra || ""}<label>${project ? "Uw project" : "Uw vraag"}<textarea name="vraag" rows="5" required${project ? ' placeholder="Type project, locatie, plannen die u kunt doorsturen, bijzonderheden"' : ""}></textarea></label><button class="button" type="submit">${esc(project ? "Projectaanvraag verzenden" : b.quote?.submit || "Aanvraag verzenden")}</button>
<p class="note">We gebruiken uw gegevens alleen om uw vraag te beantwoorden. Lees onze <a href="/privacy">privacyverklaring</a>.</p></form>
<div id="quote-status" class="quote-status" role="status" tabindex="-1"></div><noscript><p>Voor dit formulier is JavaScript nodig. Mail ons op <a href="mailto:${esc(b.email)}">${esc(b.email)}</a> of bel ${esc(b.phoneLabel)}.</p></noscript>`;
const contactCard = (b, title = "Liever meteen contact?") => `<div><div class="card"><h3>${esc(title)}</h3><p>Bel of stuur een bericht:</p><p><a class="button secondary" href="tel:${b.phone.replace(/\s/g, "")}">${esc(b.phoneLabel)}</a></p>
<p style="margin-top:10px"><a class="button secondary" href="https://wa.me/${b.phone.replace(/[^0-9]/g, "")}">WhatsApp</a></p><p style="margin-top:10px">E-mail: <a href="mailto:${b.email}">${esc(b.email)}</a></p></div></div>`;

const gallery = (b, max) => b.photos?.length ? `<section class="section"><div class="wrap"><p class="eyebrow">${esc(b.galleryLabel || "Realisaties")}</p><h2>${esc(b.galleryHeading || "Recent werk van onze ploegen")}</h2><div class="gallery">${b.photos.slice(0, max).map((p) => `<figure><img src="/img/${p.src}" alt="${esc(p.alt)}" decoding="async"><figcaption>${esc(p.alt)}</figcaption></figure>`).join("")}</div>${max < b.photos.length ? `<p style="margin-top:16px"><a class="button secondary" href="/${b.galleryPath || "realisaties"}">Alle ${esc((b.galleryLabel || "Realisaties").toLowerCase())}</a></p>` : ""}</div></section>` : "";
const heroVisual = (b) => b.photos?.length >= 3
  ? `<div class="hero-visual tilt" aria-hidden="true"><div class="stack">${b.photos.slice(0, 3).map((p) => `<img src="/img/${p.src}" alt="">`).join("")}</div></div>`
  : `<div class="hero-visual" aria-hidden="true"><div class="cube-wrap"><div class="cube"><span class="big">${iconTile(b, 120, "-cube")}</span>${b.services.slice(0, 4).map((s) => `<span>${esc(s.title)}</span>`).join("")}<span>${esc(b.name)}</span></div><div class="cube-shadow"></div></div></div>`;
// B2B-landingspagina per segment, voor merken met een projectpakket (b.project uit b2b/<merk>.mjs).
// Geen prijzen, referenties of garanties: de prijs per eenheid is altijd "op aanvraag".
const B2B_STEPS = [
  ["Plannen en aantallen", "U stuurt plannen, een lijst van eenheden of een korte beschrijving. Een eerste gesprek kan ook telefonisch."],
  ["Voorstel per eenheid", "We stellen per type eenheid een pakket samen, met wat inbegrepen is en wat als optie kan."],
  ["Vaste prijs en planning", "U krijgt een prijs per eenheid en een planning per fase, afgestemd op uw werf of verhuur."],
  ["Uitvoering per fase", "Levering en plaatsing volgens afspraak, met één aanspreekpunt voor uw werfleider of beheerder."],
  ["Oplevering per eenheid", "Elke eenheid wordt samen nagekeken en opgeleverd, zodat u per fase kunt afronden."],
];
const packCard = (b, points) => `<aside class="b2b-pack"><p class="eyebrow">Projectpakket</p><h2>${esc(b.project.title)}</h2>
<p class="b2b-price"><span>Prijs per ${esc(b.project.unit)}</span><b>Op aanvraag</b></p><p class="note">${esc(b.project.priceNote || `Vaste prijs per ${b.project.unit}, na ontvangst van plannen en aantallen.`)}</p>
<ul class="b2b-ticks">${(points || b.b2bWhy).map((p) => `<li>${esc(p)}</li>`).join("")}</ul></aside>`;
function segmentPage(b, seg, t) {
  const p = b.project, [lead, ...rest] = t.body;
  return `${crumbs([["/bedrijven", "Voor bedrijven"], [null, seg.name]])}
<section class="b2b-hero"><div class="wrap b2b-hero-in"><div><p class="eyebrow">Voor ${esc(seg.name.toLowerCase())}</p><h1>${esc(t.h1)}</h1><p class="lead">${esc(lead)}</p>${rest.map((x) => `<p>${esc(x)}</p>`).join("")}
<div class="ctas"><a class="button" href="#aanvraag">Project voorleggen</a><a class="button secondary" href="tel:${b.phone.replace(/\s/g, "")}">Bel ${esc(b.phoneLabel)}</a></div></div>
${packCard(b, t.points)}</div></section>
<section class="section"><div class="wrap"><p class="eyebrow">Per ${esc(p.unit)}</p><h2>${esc(t.unitHeading || `Wat u per ${p.unit} krijgt`)}</h2>${p.intro ? `<p class="lead">${esc(p.intro)}</p>` : ""}
<div class="b2b-units">${p.perUnit.map(([h, d], i) => `<div class="b2b-unit"><span>${String(i + 1).padStart(2, "0")}</span><h3>${esc(h)}</h3><p>${esc(d)}</p></div>`).join("")}</div>
${p.options?.length ? `<div class="b2b-options"><h3>Mogelijke opties</h3><ul class="towns">${p.options.map((o) => `<li>${esc(o)}</li>`).join("")}</ul></div>` : ""}</div></section>
<section class="section alt"><div class="wrap"><p class="eyebrow">Werkwijze</p><h2>Zo verloopt een project</h2><ol class="steps">${(p.steps || B2B_STEPS).map(([h, d]) => `<li><strong>${esc(h)}</strong>${esc(d)}</li>`).join("")}</ol>
<div class="b2b-needs"><h3>Hiermee maken we sneller een prijs</h3><ul class="b2b-ticks">${p.needs.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div></div></section>
${t.faq ? `<section class="section"><div class="wrap prose"><p class="eyebrow">Vragen</p><h2>Goed om te weten</h2>${faqBlock(t.faq)}</div></section>` : ""}
<section class="section b2b-form" id="aanvraag"><div class="wrap split"><div><p class="eyebrow">Projectaanvraag</p><h2>Leg uw project voor</h2><p>Vul in wat u al weet. Aantallen en timing mogen een schatting zijn. We nemen contact op om plannen en details te bespreken.</p>
${quoteForm(b, { klant: seg.klant, dienst: p.dienst, project: true })}</div>
${contactCard(b, "Liever eerst bellen?")}</div></section>
<script src="/offerte.js" defer></script>`;
}
const serviceSchema = (b, seg, t) => ({ "@context": "https://schema.org", "@type": "Service", name: t.h1, serviceType: b.project.title, description: t.meta,
  provider: { "@id": "https://" + b.domain + "/#bedrijf" }, areaServed: REGIONS.map((r) => ({ "@type": "AdministrativeArea", name: r.name })),
  audience: { "@type": "BusinessAudience", name: seg.name }, url: "https://" + b.domain + "/bedrijven/" + seg.slug });

function pages(b) {
  const out = {};
  // Home
  const helpers = { iconTile, faqBlock, cta, crumbs, STEPS, esc, gallery };
  if (typeof b.home === "function") out["/"] = { title: b.homeTitle, description: b.homeDescription, body: b.home(b, helpers) };
  else if (b.layout === "showroom") out["/"] = { title: b.homeTitle, description: b.homeDescription, body: homeShowroom(b, helpers) };
  else if (b.layout === "shop") out["/"] = { title: b.homeTitle, description: b.homeDescription, body: homeShop(b, helpers) };
  else out["/"] = { title: b.homeTitle, description: b.homeDescription, body: `
<section class="hero"><div class="hero-bg" aria-hidden="true">${b.photos?.length ? `<span class="hero-photo" data-depth="0.18" style="background-image:url(/img/${b.photos[0].src})"></span>` : `<span class="beams"></span>`}<span class="grain"></span><span class="orb o1" data-depth="0.25"></span><span class="orb o2" data-depth="0.12"></span><span class="orb o3" data-depth="0.35"></span><span class="grid3d" data-depth="0.08"></span></div><div class="wrap hero-grid"><div class="hero-copy"><p class="eyebrow">${esc(b.eyebrow)}</p><h1>${esc(b.h1)}</h1><p class="lead">${esc(b.intro)}</p>
<div class="ctas"><a class="button" href="/offerte">Gratis offerte aanvragen</a><a class="button secondary" href="/bedrijven">${esc(b.secondaryCta||"Voor aannemers en ontwikkelaars")}</a></div>
<ul class="trust">${b.usps.map((u) => `<li>${esc(u)}</li>`).join("")}</ul></div>${heroVisual(b)}</div></section>
<section class="section"><div class="wrap"><p class="eyebrow">${esc(b.servicesLabel||"Diensten")}</p><h2>${esc(b.servicesHeading)}</h2><div class="grid">${b.services.map((s) => `<a class="card" href="/diensten/${s.slug}"><h3>${esc(s.title)}</h3><p>${esc(s.short)}</p></a>`).join("")}</div></div></section>
${gallery(b, 6)}<section class="section alt atmos">${watermark(b)}<div class="wrap split"><div><p class="eyebrow">Particulieren</p><h2>${esc(b.privateHeading)}</h2><p>${esc(b.privateText)}</p><a class="button" href="/offerte">Vraag uw offerte</a></div>
<div><p class="eyebrow">Bedrijven</p><h2>${esc(b.b2bHeading)}</h2><p>${esc(b.b2bText)}</p><a class="button secondary" href="/bedrijven">Samenwerken</a></div></div></section>
<section class="section"><div class="wrap"><p class="eyebrow">Werkwijze</p><h2>Zo verloopt het</h2><ol class="steps">${(b.steps||STEPS).map(([t, d]) => `<li><strong>${esc(t)}</strong>${esc(d)}</li>`).join("")}</ol></div></section>
<section class="section alt"><div class="wrap"><p class="eyebrow">Werkgebied</p><h2>Actief in vijf regio's</h2><div class="grid">${REGIONS.map((r) => `<a class="card" href="/regios/${r.slug}"><h3>${esc(r.name)}</h3><p>${esc(r.towns.slice(0, 4).join(", "))} en omgeving</p></a>`).join("")}</div></div></section>
<section class="section"><div class="wrap prose"><p class="eyebrow">Veelgestelde vragen</p><h2>Goed om te weten</h2>${faqBlock(b.faq)}</div></section>${cta(b)}` };
  out["/diensten"] = { title: `${b.servicesLabel||"Diensten"} | ${b.name}`, description: `Overzicht van alle diensten van ${b.name}: ${b.services.map((s) => s.title.toLowerCase()).join(", ")}.`,
    body: `${crumbs([[null, b.servicesLabel||"Diensten"]])}<section class="section"><div class="wrap"><h1>${esc(b.servicesHeading)}</h1><p class="lead">${esc(b.intro)}</p><div class="grid">${b.services.map((s) => `<a class="card" href="/diensten/${s.slug}"><h3>${esc(s.title)}</h3><p>${esc(s.short)}</p></a>`).join("")}</div></div></section>${cta(b)}` };
  for (const [idx, s] of b.services.entries()) out["/diensten/" + s.slug] = b.layout === "showroom" ? { title: `${s.seoTitle || s.title} | ${b.name}`, description: s.meta || s.short, body: productShowroom(b, s, helpers, idx), schema: s.faq ? faqSchema(s.faq) : undefined } : b.layout === "shop" ? { title: `${s.seoTitle || s.title} | ${b.name}`, description: s.meta || s.short, body: productShop(b, s, helpers), schema: s.faq ? faqSchema(s.faq) : undefined } : { title: `${s.seoTitle || s.title} | ${b.name}`, description: s.meta || s.short, body: `
${crumbs([["/diensten", b.servicesLabel||"Diensten"], [null, s.title]])}<section class="section"><div class="wrap split"><div class="prose"><h1>${esc(s.h1 || s.title)}</h1>${s.body.map((p) => `<p>${esc(p)}</p>`).join("")}
${s.packages ? `<h2>${esc(s.packagesHeading||"Pakketten")}</h2><div class="grid">${s.packages.map(([t, d, price]) => `<a class="card" href="/offerte?dienst=${s.slug}&pakket=${encodeURIComponent(t)}"><h3>${esc(t)}</h3><p>${esc(d)}</p><p style="margin-top:8px"><strong>${price ? esc(price) + " excl. btw" : "Prijs op aanvraag"}</strong></p></a>`).join("")}${s.priceNote ? `<p class="note" style="margin-top:10px">${esc(s.priceNote)}</p>` : ""}</div>` : ""}<h2>${esc(b.includesHeading||"Wat is inbegrepen")}</h2><ul>${s.includes.map((i) => `<li>${esc(i)}</li>`).join("")}</ul></div>
<div>${s.image ? `<figure class="svc-photo tilt"><img src="/img/${s.image}" alt="${esc(s.imageAlt || s.title)}" decoding="async">${s.imageAlt ? `<figcaption>${esc(s.imageAlt)}</figcaption>` : ""}</figure>` : ""}<div class="card"><h3>Voor particulieren en bedrijven</h3><p>${esc(s.who || "Voor eigenaars van een woning of appartement, en voor aannemers, ontwikkelaars en beheerders die een betrouwbare partner zoeken.")}</p><p style="margin-top:14px"><a class="button" href="/offerte?dienst=${s.slug}">Offerte voor ${esc(s.title.toLowerCase())}</a></p></div></div></div></section>
${s.faq ? `<section class="section alt"><div class="wrap prose"><h2>Vragen over ${esc(s.title.toLowerCase())}</h2>${faqBlock(s.faq)}</div></section>` : ""}${cta(b)}`, schema: s.faq ? faqSchema(s.faq) : undefined };
  // Brand-owned product pages (like home): only the body changes; title, description and FAQ schema stay.
  if (typeof b.servicesIndex === "function") out["/diensten"] = { ...out["/diensten"], body: b.servicesIndex(b, helpers) };
  if (typeof b.servicePage === "function") for (const [idx, s] of b.services.entries()) out["/diensten/" + s.slug] = { ...out["/diensten/" + s.slug], body: b.servicePage(b, s, helpers, idx) };
  // B2B
  out["/bedrijven"] = { title: `${b.b2bHeading} | ${b.name}`, description: b.b2bText.slice(0, 155), body: `
${crumbs([[null, "Voor bedrijven"]])}<section class="section"><div class="wrap"><h1>${esc(b.b2bHeading)}</h1><p class="lead">${esc(b.b2bText)}</p>${b.project ? packCard(b) : ""}<div class="grid">${segmentsFor(b).map((s) => `<a class="card" href="/bedrijven/${s.slug}"><h3>${esc(s.name)}</h3><p>${esc(s.short)}</p></a>`).join("")}</div>
<div class="b2b-band"><p class="eyebrow">Samenwerken</p><h2>Waarom bouwpartners met ons werken</h2><div class="grid">${b.b2bWhy.map((w) => `<div class="card"><h3>${esc(w)}</h3></div>`).join("")}</div><h3 style="margin-top:28px">Zo starten we samen</h3><ol class="b2b-steps"><li>Stuur plannen, aantallen of een korte beschrijving van uw project.</li><li>U krijgt binnen korte tijd een prijs per eenheid, fase of project.</li><li>We stemmen planning en aanspreekpunten af met uw werfleider.</li><li>Levering en uitvoering volgens afspraak, met een duidelijke oplevering.</li></ol><p style="margin-top:22px"><a class="button" href="/offerte">Project bespreken</a></p></div></div></section>${cta(b, "Een project of samenwerking bespreken?")}` };
  for (const seg of segmentsFor(b)) { const t = b.b2b[seg.slug];
    const title = t.title ? `${t.title} | ${b.name}` : `${b.short} voor ${seg.name.toLowerCase()} | ${b.name}`;
    out["/bedrijven/" + seg.slug] = b.project ? { title, description: t.meta, body: segmentPage(b, seg, t), schema: [serviceSchema(b, seg, t), ...(t.faq ? [faqSchema(t.faq)] : [])] } : { title, description: t.meta, body: `
${crumbs([["/bedrijven", "Voor bedrijven"], [null, seg.name]])}<section class="section"><div class="wrap prose"><h1>${esc(t.h1)}</h1>${t.body.map((p) => `<p>${esc(p)}</p>`).join("")}
<h2>Wat u van ons mag verwachten</h2><ul>${t.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div></section>${cta(b, "Plannen of aantallen doorsturen?")}` }; }
  // Regions
  out["/regios"] = { title: `Werkgebied | ${b.name}`, description: `${b.name} werkt in Oost-Vlaanderen, Antwerpen, West-Vlaanderen, Brussel en Henegouwen.`, body: `
${crumbs([[null, "Regio's"]])}<section class="section"><div class="wrap"><h1>Ons werkgebied</h1><p class="lead">${esc(b.name)} werkt voor particulieren en bedrijven in vijf regio's.</p><div class="grid">${REGIONS.map((r) => `<a class="card" href="/regios/${r.slug}"><h3>${esc(r.name)}</h3><p>${esc(r.towns.join(", "))}</p></a>`).join("")}</div></div></section>${cta(b)}` };
  for (const r of REGIONS) out["/regios/" + r.slug] = { title: `${b.short} ${r.name} | ${b.name}`, description: `${b.short} in ${r.name}: ${r.towns.slice(0, 4).join(", ")} en omgeving. Voor particulieren en bedrijven. Vraag een vrijblijvende offerte.`, body: `
${crumbs([["/regios", "Regio's"], [null, r.name]])}<section class="section"><div class="wrap prose"><h1>${esc(b.short)} in ${esc(r.name)}</h1><p class="lead">${esc(b.regionIntro(r))}</p><p>${esc(r.note)}</p>
<h2>Diensten in ${esc(r.name)}</h2><ul>${b.services.map((s) => `<li><a href="/diensten/${s.slug}">${esc(s.title)}</a>: ${esc(s.short)}</li>`).join("")}</ul>
<h2>Gemeenten</h2><ul class="towns">${r.towns.map((t) => `<li>${esc(t)}</li>`).join("")}</ul><p>Uw gemeente staat er niet bij? Vraag het gerust; we werken in de hele regio.</p>
<h2>Voor bedrijven in ${esc(r.name)}</h2><p>${esc(b.b2bRegion(r))}</p></div></section>${cta(b)}` };
  if (b.photos?.length) out["/" + (b.galleryPath || "realisaties")] = { title: `${b.galleryLabel || "Realisaties"} | ${b.name}`, description: b.galleryDescription || `Foto's van recent werk van ${b.name}.`, body: `${crumbs([[null, b.galleryLabel || "Realisaties"]])}<section class="section"><div class="wrap"><p class="eyebrow">${esc(b.galleryLabel || "Realisaties")}</p><h1>${esc(b.galleryHeading || "Recent werk van onze ploegen")}</h1>${b.galleryIntro ? `<p class="lead">${esc(b.galleryIntro)}</p>` : ""}<div class="story">${b.photos.map((p, i) => { const [t, ...rest] = p.alt.split(": "); const title = rest.length ? t : p.alt; const text = rest.length ? rest.join(": ") : ""; return `<div class="story-row"><div class="story-media" data-depth="0.12" data-relative><img src="/img/${p.src}" alt="${esc(p.alt)}" decoding="async"></div><div class="story-text"><div class="story-num">${String(i + 1).padStart(2, "0")}</div><h3>${esc(title)}</h3>${text ? `<p>${esc(text)}.</p>` : ""}<p>${esc(b.storyLine || "Benieuwd wat dit voor uw woning of project betekent? We maken een voorstel op maat.")}</p><a class="text-link" href="/offerte">Vrijblijvende offerte →</a></div></div>`; }).join("")}</div></div></section>${cta(b)}` };
  // Knowledge base
  out["/kennisbank"] = { title: `Kennisbank | ${b.name}`, description: `Praktische uitleg en advies van ${b.name}.`, body: `
${crumbs([[null, "Kennisbank"]])}<section class="section"><div class="wrap"><h1>Kennisbank</h1><div class="grid">${b.articles.map((a) => `<a class="card" href="/kennisbank/${a.slug}"><h3>${esc(a.title)}</h3><p>${esc(a.meta)}</p></a>`).join("")}</div></div></section>` };
  for (const a of b.articles) out["/kennisbank/" + a.slug] = { title: `${a.title} | ${b.name}`, description: a.meta, body: `
${crumbs([["/kennisbank", "Kennisbank"], [null, a.title]])}<article class="section"><div class="wrap prose"><h1>${esc(a.title)}</h1>${a.sections.map(([h, ps]) => `${h ? `<h2>${esc(h)}</h2>` : ""}${ps.map((p) => `<p>${esc(p)}</p>`).join("")}`).join("")}</div></article>${cta(b)}` };
  // About, quote, privacy, 404
  out["/over-ons"] = { title: `Over ons | ${b.name}`, description: `Wie is ${b.name}? ${b.description}`, body: `
${crumbs([[null, "Over ons"]])}<section class="section"><div class="wrap prose"><h1>Over ${esc(b.name)}</h1>${b.about.map((p) => `<p>${esc(p)}</p>`).join("")}${b.aboutPoints ? `<h2>Waar we voor staan</h2><ul>${b.aboutPoints.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}
<h2>Een familie van vakmerken</h2><p>Samen met ${b.siblings.map((s) => s.name).join(", ")} vormen we één aanspreekpunt voor wie een woning of gebouw renoveert of bouwt.</p></div></section>${cta(b)}` };
  out["/offerte"] = { title: `${b.quote?.title || "Gratis offerte aanvragen"} | ${b.name}`, description: `Vraag vrijblijvend een offerte aan bij ${b.name}, voor particulieren en bedrijven.`, body: `
${crumbs([[null, "Offerte"]])}<section class="section"><div class="wrap split"><div><h1>${esc(b.quote?.h1 || "Vrijblijvende offerte")}</h1><p>${esc(b.quote?.intro || "Vertel kort wat u zoekt. We nemen snel contact op om een bezoek of bespreking af te spreken.")}</p>
${quoteForm(b)}</div>
${contactCard(b)}</div></section>
<script src="/offerte.js" defer></script>` };
  const meet = metingVoor(b);
  out["/privacy"] = { title: `Privacy | ${b.name}`, description: `Hoe ${b.name} met uw gegevens omgaat.`, body: `
${crumbs([[null, "Privacy"]])}<section class="section"><div class="wrap prose"><h1>Privacy</h1>
<p>Wanneer u ons contacteert of een offerte aanvraagt, gebruiken we uw naam, contactgegevens en uw vraag uitsluitend om uw aanvraag te beantwoorden en, als u dat wenst, een offerte op te maken en uit te voeren. We verkopen uw gegevens niet.</p>
<h2>Het offerteformulier</h2>
<p>Wat u invult, gaat via onze server rechtstreeks als e-mail naar ${esc(b.email)}. De website draait bij hostingbedrijf Vercel; onze e-maildienst bezorgt en bewaart het bericht. Deze website houdt zelf geen databank met aanvragen bij.</p>
<p>Om misbruik te beperken gebruikt de server kort uw IP-adres en controleert hij het formulier op automatisch ingevulde berichten. De hostingdienst houdt daarnaast technische logboeken bij.</p>
<h2>Cookies en advertentiemeting</h2>
${meet ? `<p>Zonder uw toestemming laden we niets van Google en plaatsen we geen meetcookies.</p>
<p>Als u toestemt, gebruiken we Google Ads van Google Ireland Limited om te meten of een advertentie leidt tot een verzonden aanvraag of een klik op bellen of WhatsApp. Google krijgt daarbij technische gegevens zoals uw IP-adres, uw browser, de bezochte pagina en een advertentiekenmerk, en kan cookies plaatsen (onder meer _gcl_au en _gcl_aw, meestal 90 dagen). Google kan gegevens ook buiten de Europese Unie verwerken. Wat u in het formulier typt, sturen we niet naar Google. We gebruiken geen gepersonaliseerde advertenties.</p>
<p>Uw keuze bewaren we 180 dagen in uw browser. U kunt ze op elk moment wijzigen:</p>
<p><button type="button" class="button secondary" data-cookievoorkeuren>Cookievoorkeuren</button></p>` : "<p>Deze website gebruikt geen cookies, geen analysetools en geen advertentietrackers.</p>"}
<h2>Bewaren en uw rechten</h2>
<p>We bewaren aanvragen zolang nodig is voor de opvolging en de wettelijke bewaartermijnen. U kunt altijd inzage, verbetering of verwijdering vragen via <a href="mailto:${b.email}">${esc(b.email)}</a>. U kunt ook een klacht indienen bij de Gegevensbeschermingsautoriteit.</p>
<p>${legalReady ? esc(LEGAL.tradeName ? `${b.name}, btw ${LEGAL.enterpriseNumber}. ${b.name} is een handelsnaam van ${LEGAL.entity}.` : LEGAL.entity + ", ondernemingsnummer " + LEGAL.enterpriseNumber) : "De volledige ondernemingsgegevens worden hier vermeld zodra ze beschikbaar zijn."}</p></div></section>` };
  out["/404"] = { title: `Pagina niet gevonden | ${b.name}`, description: "Deze pagina bestaat niet (meer).", body: `<section class="section"><div class="wrap"><h1>Pagina niet gevonden</h1><p>Deze pagina bestaat niet (meer).</p><p><a class="button" href="/">Naar de startpagina</a></p></div></section>` };
  return out;
}

// De serverfunctie /api/aanvraag. Merk, diensten en toegestane velden worden hier vastgelegd,
// zodat een bezoeker ze niet kan vervalsen. Nieuwe velden in quote.extra komen vanzelf mee.
async function buildApi(b, dir, formulier) {
  const velden = [...new Set([...formulier.matchAll(/<(?:input|select|textarea)\b[^>]*?\bname="([^"]+)"/g)].map((m) => m[1]))].filter((n) => n !== "referentie_intern");
  const merk = { id: b.id, naam: b.name, email: b.email, diensten: Object.fromEntries(b.services.map((s) => [s.slug, s.title])), velden };
  await mkdir(path.join(dir, "api"), { recursive: true });
  for (const f of ["aanvraag.js", "_kern.js"]) await cp(path.join(root, "template", "server", f), path.join(dir, "api", f));
  await writeFile(path.join(dir, "api", "_merk.js"), `export default ${JSON.stringify(merk, null, 2)};\n`);
  await writeFile(path.join(dir, "package.json"), JSON.stringify({ name: b.id, private: true, type: "module", dependencies: { nodemailer: "10.5.0" } }, null, 2) + "\n");
}

async function build(b) {
  const dir = path.join(root, "dist", b.id);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const all = pages(b);
  for (const [route, page] of Object.entries(all)) {
    const file = route === "/" ? path.join(dir, "index.html") : route === "/404" ? path.join(dir, "404.html") : path.join(dir, route.slice(1), "index.html");
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, shell(b, { route, ...page }), "utf8");
  }
  if (existsSync(path.join(root, "assets", b.id))) await cp(path.join(root, "assets", b.id), path.join(dir, "img"), { recursive: true });
  await writeFile(path.join(dir, "style.css"), await readFile(path.join(root, "template", "style.css"), "utf8"));
  await cp(path.join(root, "template", "fonts"), path.join(dir, "fonts"), { recursive: true });
  if (b.css) await writeFile(path.join(dir, "brand.css"), await readFile(path.join(root, b.css), "utf8"));
  const assets = ["motion.css", "motion.js", "fonts.css", "showroom.css", "shop.css", "formulier.css", "b2b.css", "offerte.js", ...(metingVoor(b) ? ["meting.js"] : [])];
  for (const asset of assets) await writeFile(path.join(dir, asset), await readFile(path.join(root, "template", asset), "utf8"));
  // Formulierfouten die anders stil gebeuren, stoppen de bouw:
  // twee velden met dezelfde naam (de laatste wint), of een veld dat niet op /offerte staat (de server laat het vallen).
  const veldnamen = (html) => [...html.matchAll(/<(?:input|select|textarea)\b[^>]*?\bname="([^"]+)"/g)].map((m) => m[1]);
  const toegestaan = new Set(veldnamen(all["/offerte"].body));
  for (const [route, page] of Object.entries(all)) {
    if (!page.body.includes('id="quote"')) continue;
    const namen = veldnamen(page.body);
    const dubbel = namen.filter((n, i) => namen.indexOf(n) !== i);
    if (dubbel.length) throw new Error(`${b.id} ${route}: dubbele formuliervelden ${[...new Set(dubbel)].join(", ")}`);
    const vreemd = namen.filter((n) => !toegestaan.has(n));
    if (vreemd.length) throw new Error(`${b.id} ${route}: velden die niet op /offerte staan en dus niet verzonden worden: ${vreemd.join(", ")}`);
  }
  await buildApi(b, dir, all["/offerte"].body);
  await writeFile(path.join(dir, "favicon.svg"), faviconSvg(b));
  await writeFile(path.join(dir, "logo.svg"), logoSvg(b));
  const indexable = legalReady && b.live === true;
  const urls = Object.keys(all).filter((r) => r !== "/404");
  await writeFile(path.join(dir, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>https://${b.domain}${u === "/" ? "/" : u}</loc></url>`).join("")}</urlset>\n`);
  await writeFile(path.join(dir, "robots.txt"), indexable ? `User-agent: *\nAllow: /\nSitemap: https://${b.domain}/sitemap.xml\n` : "User-agent: *\nDisallow: /\n");
  await writeFile(path.join(dir, "vercel.json"), JSON.stringify({ cleanUrls: true, trailingSlash: false, headers: [{ source: "/(.*)", headers: [
    { key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }, { key: "X-Frame-Options", value: "DENY" },
    ...(indexable ? [] : [{ key: "X-Robots-Tag", value: "noindex, nofollow" }])] }] }, null, 2));
  return urls.length;
}

const brandFiles = (await readdir(path.join(root, "brands"))).filter((f) => f.endsWith(".mjs"));
const brands = [];
for (const f of brandFiles) brands.push((await import(pathToFileURL(path.join(root, "brands", f)).href)).default);
// B2B-aanbod per merk staat los van het merkbestand, in b2b/<merk>.mjs: { project, segments }.
// segments vult b.b2b aan of overschrijft per segment (velden samengevoegd).
for (const b of brands) {
  const f = path.join(root, "b2b", b.id + ".mjs");
  if (!existsSync(f)) continue;
  const x = (await import(pathToFileURL(f).href)).default;
  if (x.project) b.project = x.project;
  b.b2b = { ...b.b2b };
  for (const [slug, t] of Object.entries(x.segments || {})) b.b2b[slug] = { ...b.b2b[slug], ...t };
}
const only = process.argv[2];
for (const b of brands) {
  // Only names the owner approved (28 Nov 2026) appear as sister brands.
  const APPROVED = ["keukensvoordeel", "badkamervoordeel", "ramen-en-deurenvoordeel", "binnendeurenvoordeel", "steigerdirect"];
  b.siblings = [{ name: "GevelZorg", domain: "www.gevelzorg.be" }, ...brands.filter((o) => o.id !== b.id && APPROVED.includes(o.id)).map((o) => ({ name: o.name, domain: o.domain }))];
  if (only && b.id !== only) continue;
  console.log(b.id, (await build(b)) + " pagina's", legalReady && b.live ? "indexeerbaar" : "noindex");
}
