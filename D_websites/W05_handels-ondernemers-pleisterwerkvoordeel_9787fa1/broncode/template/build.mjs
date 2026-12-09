// Bouwt per merk een snelle statische website (schone URL's, SEO, sitemap) in dist/<merk>/.
// Gebruik: node template/build.mjs [merk-id]
import { mkdir, writeFile, readFile, readdir, rm, cp } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { headerLogo, logoSvg, faviconSvg, watermark, iconTile } from "./logo.mjs";
import { GROUP_LINE, GROUP_NAME, PARTNER_NAME, LEGAL, REGIONS, SEGMENTS, STEPS } from "./shared.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const legalReady = Boolean(LEGAL.entity && LEGAL.enterpriseNumber);

function shell(b, { route, title, description, body, schema }) {
  const url = "https://" + b.domain + (route === "/" ? "/" : route);
  const indexable = legalReady && b.live === true;
  const nav = `<a href="/diensten">${esc(b.servicesLabel||"Diensten")}</a><a href="/bedrijven">Voor bedrijven</a><a href="/regios">Regio's</a>${b.photos?.length ? `<a href="/${b.galleryPath || "realisaties"}">${esc(b.galleryLabel || "Realisaties")}</a>` : ""}<a href="/kennisbank">Kennisbank</a><a href="/over-ons">Over ons</a>`;
  const ld = schema || { "@context": "https://schema.org", "@type": "HomeAndConstructionBusiness", name: b.name, url: "https://" + b.domain + "/", telephone: b.phone, email: b.email,
    areaServed: REGIONS.map((r) => r.name), description: b.description, parentOrganization: { "@type": "Organization", name: GROUP_NAME } };
  return `<!doctype html><html lang="nl-BE"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="${url}">
${indexable ? "" : '<meta name="robots" content="noindex,nofollow">'}
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${url}"><meta property="og:type" content="website"><meta property="og:locale" content="nl_BE">
<meta name="theme-color" content="${b.color}"><link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/motion.css"><script src="/motion.js" defer></script><style>:root{--accent:${b.color};--tint:${b.tint}}</style>
<script type="application/ld+json">${JSON.stringify(ld)}</script></head><body>
<a class="skip" href="#main">Naar de inhoud</a>
<header class="top"><div class="wrap">${headerLogo(b)}
<nav class="nav" aria-label="Hoofdmenu">${nav}<a class="button" href="/offerte">Gratis offerte</a></nav>
<details class="menu"><summary>Menu</summary><nav aria-label="Menu">${nav}<a href="/offerte"><strong>Gratis offerte</strong></a></nav></details></div></header>
<main id="main">${body}</main>
<footer class="foot"><div class="wrap"><div class="cols">
<div><h4>${esc(b.name)}</h4><p>${esc(b.description)}</p><p><a href="tel:${b.phone.replace(/\s/g, "")}">${esc(b.phoneLabel)}</a><br><a href="mailto:${b.email}">${esc(b.email)}</a></p></div>
<div><h4>${esc(b.servicesLabel||"Diensten")}</h4><ul>${b.services.map((s) => `<li><a href="/diensten/${s.slug}">${esc(s.title)}</a></li>`).join("")}</ul></div>
<div><h4>Voor bedrijven</h4><ul>${SEGMENTS.map((s) => `<li><a href="/bedrijven/${s.slug}">${esc(s.name)}</a></li>`).join("")}</ul></div>
<div><h4>Regio's</h4><ul>${REGIONS.map((r) => `<li><a href="/regios/${r.slug}">${esc(r.name)}</a></li>`).join("")}</ul></div></div>
<div class="group"><p><strong>${esc(GROUP_LINE(b.name))}</strong></p>
<p>${legalReady ? `${esc(LEGAL.entity)} · ondernemingsnummer ${esc(LEGAL.enterpriseNumber)}${LEGAL.address ? " · " + esc(LEGAL.address) : ""}` : "Ondernemingsgegevens volgen."} · <a href="/privacy">Privacy</a> · Geen cookies of trackers.</p>
<p>Zustermerken: ${b.siblings.map((s) => `<a href="https://${s.domain}/" rel="noopener">${esc(s.name)}</a>`).join(" · ")}</p></div></div></footer>
</body></html>`;
}

const crumbs = (items) => `<div class="wrap crumbs"><a href="/">Home</a>${items.map(([href, label]) => href ? ` › <a href="${href}">${esc(label)}</a>` : ` › ${esc(label)}`).join("")}</div>`;
const cta = (b, text) => `<section class="cta-band">${watermark(b)}<div class="wrap"><h2>${esc(text || "Klaar voor een vrijblijvende offerte?")}</h2><p>Beschrijf kort uw project. We nemen snel contact op voor een bezoek of bespreking.</p><a class="button" href="/offerte">Offerte aanvragen</a></div></section>`;
const faqBlock = (items) => `<div class="faq">${items.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div>`;
const faqSchema = (items) => ({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: items.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) });

const gallery = (b, max) => b.photos?.length ? `<section class="section"><div class="wrap"><p class="eyebrow">${esc(b.galleryLabel || "Realisaties")}</p><h2>${esc(b.galleryHeading || "Recent werk van onze ploegen")}</h2><div class="gallery">${b.photos.slice(0, max).map((p) => `<figure><img src="/img/${p.src}" alt="${esc(p.alt)}" decoding="async"><figcaption>${esc(p.alt)}</figcaption></figure>`).join("")}</div>${max < b.photos.length ? `<p style="margin-top:16px"><a class="button secondary" href="/${b.galleryPath || "realisaties"}">Alle ${esc((b.galleryLabel || "Realisaties").toLowerCase())}</a></p>` : ""}</div></section>` : "";
const heroVisual = (b) => b.photos?.length >= 3
  ? `<div class="hero-visual tilt" aria-hidden="true"><div class="stack">${b.photos.slice(0, 3).map((p) => `<img src="/img/${p.src}" alt="">`).join("")}</div></div>`
  : `<div class="hero-visual" aria-hidden="true"><div class="cube-wrap"><div class="cube"><span class="big">${iconTile(b, 120, "-cube")}</span>${b.services.slice(0, 4).map((s) => `<span>${esc(s.title)}</span>`).join("")}<span>${esc(b.name)}</span></div><div class="cube-shadow"></div></div></div>`;
function pages(b) {
  const out = {};
  // Home
  out["/"] = { title: b.homeTitle, description: b.homeDescription, body: `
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
  for (const s of b.services) out["/diensten/" + s.slug] = { title: `${s.seoTitle || s.title} | ${b.name}`, description: s.meta || s.short, body: `
${crumbs([["/diensten", b.servicesLabel||"Diensten"], [null, s.title]])}<section class="section"><div class="wrap split"><div class="prose"><h1>${esc(s.h1 || s.title)}</h1>${s.body.map((p) => `<p>${esc(p)}</p>`).join("")}
${s.packages ? `<h2>${esc(s.packagesHeading||"Pakketten")}</h2><div class="grid">${s.packages.map(([t, d, price]) => `<a class="card" href="/offerte?dienst=${s.slug}&pakket=${encodeURIComponent(t)}"><h3>${esc(t)}</h3><p>${esc(d)}</p><p style="margin-top:8px"><strong>${price ? esc(price) + " excl. btw" : "Prijs op aanvraag"}</strong></p></a>`).join("")}${s.priceNote ? `<p class="note" style="margin-top:10px">${esc(s.priceNote)}</p>` : ""}</div>` : ""}<h2>${esc(b.includesHeading||"Wat is inbegrepen")}</h2><ul>${s.includes.map((i) => `<li>${esc(i)}</li>`).join("")}</ul></div>
<div>${s.image ? `<figure class="svc-photo tilt"><img src="/img/${s.image}" alt="${esc(s.imageAlt || s.title)}" decoding="async">${s.imageAlt ? `<figcaption>${esc(s.imageAlt)}</figcaption>` : ""}</figure>` : ""}<div class="card"><h3>Voor particulieren en bedrijven</h3><p>${esc(s.who || "Voor eigenaars van een woning of appartement, en voor aannemers, ontwikkelaars en beheerders die een betrouwbare partner zoeken.")}</p><p style="margin-top:14px"><a class="button" href="/offerte?dienst=${s.slug}">Offerte voor ${esc(s.title.toLowerCase())}</a></p></div></div></div></section>
${s.faq ? `<section class="section alt"><div class="wrap prose"><h2>Vragen over ${esc(s.title.toLowerCase())}</h2>${faqBlock(s.faq)}</div></section>` : ""}${cta(b)}`, schema: s.faq ? faqSchema(s.faq) : undefined };
  // B2B
  out["/bedrijven"] = { title: `${b.b2bHeading} | ${b.name}`, description: b.b2bText.slice(0, 155), body: `
${crumbs([[null, "Voor bedrijven"]])}<section class="section"><div class="wrap"><h1>${esc(b.b2bHeading)}</h1><p class="lead">${esc(b.b2bText)}</p><div class="grid">${SEGMENTS.map((s) => `<a class="card" href="/bedrijven/${s.slug}"><h3>${esc(s.name)}</h3><p>${esc(s.short)}</p></a>`).join("")}</div>
<div class="b2b-band"><p class="eyebrow">Samenwerken</p><h2>Waarom bouwpartners met ons werken</h2><div class="grid">${b.b2bWhy.map((w) => `<div class="card"><h3>${esc(w)}</h3></div>`).join("")}</div><h3 style="margin-top:28px">Zo starten we samen</h3><ol class="b2b-steps"><li>Stuur plannen, aantallen of een korte beschrijving van uw project.</li><li>U krijgt binnen korte tijd een prijs per eenheid, fase of project.</li><li>We stemmen planning en aanspreekpunten af met uw werfleider.</li><li>Levering en uitvoering volgens afspraak, met een duidelijke oplevering.</li></ol><p style="margin-top:22px"><a class="button" href="/offerte">Project bespreken</a></p></div></div></section>${cta(b, "Een project of samenwerking bespreken?")}` };
  for (const seg of SEGMENTS) { const t = b.b2b[seg.slug];
    out["/bedrijven/" + seg.slug] = { title: `${b.short} voor ${seg.name.toLowerCase()} | ${b.name}`, description: t.meta, body: `
${crumbs([["/bedrijven", "Voor bedrijven"], [null, seg.name]])}<section class="section"><div class="wrap prose"><h1>${esc(t.h1)}</h1>${t.body.map((p) => `<p>${esc(p)}</p>`).join("")}
<h2>Wat u van ons mag verwachten</h2><ul>${t.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div></section>${cta(b, "Plannen of aantallen doorsturen?")}` }; }
  // Regions
  out["/regios"] = { title: `Werkgebied | ${b.name}`, description: `${b.name} werkt in Oost-Vlaanderen, Antwerpen, West-Vlaanderen, Brussel en Henegouwen.`, body: `
${crumbs([[null, "Regio's"]])}<section class="section"><div class="wrap"><h1>Ons werkgebied</h1><p class="lead">${esc(b.name)} werkt voor particulieren en bedrijven in vijf regio's.</p><div class="grid">${REGIONS.map((r) => `<a class="card" href="/regios/${r.slug}"><h3>${esc(r.name)}</h3><p>${esc(r.towns.join(", "))}</p></a>`).join("")}</div></div></section>${cta(b)}` };
  for (const r of REGIONS) out["/regios/" + r.slug] = { title: `${b.short} ${r.name} | ${b.name}`, description: `${b.short} in ${r.name}: ${r.towns.slice(0, 4).join(", ")} en omgeving. Voor particulieren en bedrijven. Vraag een vrijblijvende offerte.`, body: `
${crumbs([["/regios", "Regio's"], [null, r.name]])}<section class="section"><div class="wrap prose"><h1>${esc(b.short)} in ${esc(r.name)}</h1><p class="lead">${esc(b.regionIntro(r))}</p><p>${esc(r.note)}</p>
<h2>Diensten in ${esc(r.name)}</h2><ul>${b.services.map((s) => `<li><a href="/diensten/${s.slug}">${esc(s.title)}</a> — ${esc(s.short)}</li>`).join("")}</ul>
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
${crumbs([[null, "Over ons"]])}<section class="section"><div class="wrap prose"><h1>Over ${esc(b.name)}</h1>${b.about.map((p) => `<p>${esc(p)}</p>`).join("")}
<h2>Een familie van vakmerken</h2><p>${esc(GROUP_LINE(b.name))}. Samen met ${b.siblings.map((s) => s.name).join(", ")} vormen we één aanspreekpunt voor wie een woning of gebouw renoveert of bouwt.</p></div></section>${cta(b)}` };
  out["/offerte"] = { title: `Gratis offerte aanvragen | ${b.name}`, description: `Vraag vrijblijvend een offerte aan bij ${b.name}, voor particulieren en bedrijven.`, body: `
${crumbs([[null, "Offerte"]])}<section class="section"><div class="wrap split"><div><h1>Vrijblijvende offerte</h1><p>Vertel kort wat u zoekt. We nemen snel contact op om een bezoek of bespreking af te spreken.</p>
<form class="quote" id="quote"><label>Naam<input name="naam" required autocomplete="name"></label><label>E-mail<input name="email" type="email" required autocomplete="email"></label>
<label>Telefoon<input name="telefoon" type="tel" autocomplete="tel"></label><label>Postcode en gemeente<input name="gemeente" required autocomplete="postal-code"></label>
<label>Ik ben<select name="klant"><option>Particulier</option><option>Aannemer of renovatiebedrijf</option><option>Projectontwikkelaar</option><option>Vastgoedbeheerder of syndicus</option><option>Architect of studiebureau</option></select></label>
<label>${esc(b.selectLabel||"Dienst")}<select name="dienst">${b.services.map((s) => `<option value="${s.slug}">${esc(s.title)}</option>`).join("")}<option value="andere">Iets anders</option></select></label>
${b.quoteExtra||""}<label>Uw vraag<textarea name="vraag" rows="5" required></textarea></label><button class="button" type="submit">Aanvraag verzenden via e-mail</button>
<p class="note">Uw e-mailprogramma opent met de ingevulde aanvraag aan ${esc(b.email)}. We gebruiken uw gegevens alleen om uw vraag te beantwoorden.</p></form></div>
<div><div class="card"><h3>Liever meteen contact?</h3><p>Bel of stuur een bericht:</p><p><a class="button secondary" href="tel:${b.phone.replace(/\s/g, "")}">${esc(b.phoneLabel)}</a></p>
<p style="margin-top:10px"><a class="button secondary" href="https://wa.me/${b.phone.replace(/[^0-9]/g, "")}">WhatsApp</a></p><p style="margin-top:10px">E-mail: <a href="mailto:${b.email}">${esc(b.email)}</a></p></div></div></div></section>
<script>(function(){var f=document.getElementById('quote');var q=new URLSearchParams(location.search).get('dienst');var pk=new URLSearchParams(location.search).get("pakket");if(pk&&f.vraag)f.vraag.value="Interesse in: "+pk;if(q&&f.dienst.querySelector('option[value="'+q+'"]'))f.dienst.value=q;
f.addEventListener('submit',function(e){e.preventDefault();var d=new FormData(f),l=[];d.forEach(function(v,k){l.push(k+': '+v);});
location.href='mailto:${b.email}?subject='+encodeURIComponent('Offerteaanvraag ${b.name} — '+f.dienst.options[f.dienst.selectedIndex].text)+'&body='+encodeURIComponent(l.join('\\n'));});})();</script>` };
  out["/privacy"] = { title: `Privacy | ${b.name}`, description: `Hoe ${b.name} met uw gegevens omgaat.`, body: `
${crumbs([[null, "Privacy"]])}<section class="section"><div class="wrap prose"><h1>Privacy</h1>
<p>Deze website gebruikt geen cookies, geen analysetools en geen advertentietrackers.</p>
<p>Wanneer u ons contacteert of een offerte aanvraagt, gebruiken we uw naam, contactgegevens en uw vraag uitsluitend om uw aanvraag te beantwoorden en, als u dat wenst, een offerte op te maken en uit te voeren. We verkopen of delen uw gegevens niet voor marketing.</p>
<p>We bewaren aanvragen zolang nodig is voor de opvolging en de wettelijke bewaartermijnen. U kunt altijd inzage, verbetering of verwijdering vragen via <a href="mailto:${b.email}">${esc(b.email)}</a>.</p>
<p>${esc(GROUP_LINE(b.name))}. ${legalReady ? esc(LEGAL.entity + ", ondernemingsnummer " + LEGAL.enterpriseNumber) : "De volledige ondernemingsgegevens worden hier vermeld zodra ze beschikbaar zijn."}</p></div></section>` };
  out["/404"] = { title: `Pagina niet gevonden | ${b.name}`, description: "Deze pagina bestaat niet (meer).", body: `<section class="section"><div class="wrap"><h1>Pagina niet gevonden</h1><p>Deze pagina bestaat niet (meer).</p><p><a class="button" href="/">Naar de startpagina</a></p></div></section>` };
  return out;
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
  for (const asset of ["motion.css", "motion.js"]) await writeFile(path.join(dir, asset), await readFile(path.join(root, "template", asset), "utf8"));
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
const only = process.argv[2];
for (const b of brands) {
  b.siblings = [{ name: "GevelZorg", domain: "www.gevelzorg.be" }, ...brands.filter((o) => o.id !== b.id).map((o) => ({ name: o.name, domain: o.domain }))];
  if (only && b.id !== only) continue;
  console.log(b.id, (await build(b)) + " pagina's", legalReady && b.live ? "indexeerbaar" : "noindex");
}
