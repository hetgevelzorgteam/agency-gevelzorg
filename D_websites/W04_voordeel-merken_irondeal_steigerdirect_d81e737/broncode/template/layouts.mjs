// Sector-specific home and product pages.
// showroom: kitchen/bathroom/doors/windows maker (full-bleed mood photos, style choice, free design, steps, inspiration).
// shop: professional scaffold webshop (top bar, category cards with "vanaf" prices, package tables, specs).
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const title = (p) => p.alt.split(": ")[0];
const sub = (p) => p.alt.split(": ").slice(1).join(": ");
const ICON = {
  check: '<path d="M4 12.5l5 5L20 6.5"/>', truck: '<path d="M2.5 6.5h11v9h-11z"/><path d="M13.5 9.5h4l3 3v3h-7"/><circle cx="6.5" cy="17.5" r="1.6"/><circle cx="17" cy="17.5" r="1.6"/>',
  ruler: '<path d="M3 16.5l13.5-13.5 4.5 4.5L7.5 21z"/><path d="M7 12.5l2 2M10 9.5l2 2M13 6.5l2 2"/>', euro: '<path d="M17.5 6.5a6.5 6.5 0 1 0 0 11"/><path d="M4 10.5h9M4 13.5h9"/>',
  pencil: '<path d="M4 20l4.5-1 10-10-3.5-3.5-10 10z"/><path d="M13.5 7l3.5 3.5"/>', shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  box: '<path d="M3.5 7.5L12 3l8.5 4.5v9L12 21l-8.5-4.5z"/><path d="M3.5 7.5L12 12l8.5-4.5M12 12v9"/>', chat: '<path d="M4 5h16v11H9l-5 4z"/>',
};
const icon = (n) => `<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICON[n]}</svg>`;

export function homeShowroom(b, h) {
  const photos = b.photos || [];
  const slides = photos.slice(0, 5);
  const styleTiles = photos.slice(0, 4);
  const inspiration = photos.slice(4, 10);
  const sv = b.showroom || {};
  return `
<section class="sr-hero">${slides.length ? `<div class="sr-slides" aria-hidden="true">${slides.map((p, i) => `<div class="sr-slide${i === 0 ? " on" : ""}" style="background-image:url(/img/${p.src})"></div>`).join("")}</div>` : `<div class="sr-slides sr-noimg" aria-hidden="true"></div>`}
<div class="sr-shade"></div><div class="wrap sr-hero-in"><p class="sr-kicker">${esc(b.eyebrow)}</p><h1>${esc(sv.h1 || b.h1)}</h1><p class="sr-lead">${esc(sv.lead || b.intro)}</p>
<div class="sr-ctas"><a class="button" href="/offerte">${esc(sv.cta || "Gratis ontwerp aanvragen")}</a>${b.photos?.length ? `<a class="button ghost" href="/${b.galleryPath || "realisaties"}">${esc(sv.cta2 || "Bekijk inspiratie")}</a>` : `<a class="button ghost" href="/diensten">Ons aanbod</a>`}</div></div>
${slides.length > 1 ? `<div class="sr-dots" aria-hidden="true">${slides.map((_, i) => `<span${i === 0 ? ' class="on"' : ""}></span>`).join("")}</div>` : ""}</section>
<section class="sr-usps"><div class="wrap"><ul>${(sv.usps || [["euro", b.usps[0]], ["pencil", b.usps[1]], ["ruler", b.usps[2]], ["truck", b.usps[3]]]).map(([ic, t]) => `<li>${icon(ic)}<span>${esc(t)}</span></li>`).join("")}</ul></div></section>
${styleTiles.length ? `<section class="section"><div class="wrap"><div class="sr-head"><div><p class="eyebrow">${esc(sv.stylesKicker || "Inspiratie")}</p><h2>${esc(sv.stylesTitle || "Kies uw stijl")}</h2></div><a class="text-link" href="/${b.galleryPath || "realisaties"}">Alle ${esc((b.galleryLabel || "stijlen").toLowerCase())} →</a></div>
<div class="sr-styles">${styleTiles.map((p) => `<a class="sr-style" href="/${b.galleryPath || "realisaties"}"><img src="/img/${p.src}" alt="${esc(p.alt)}" decoding="async"><span><b>${esc(title(p))}</b><small>${esc(sub(p))}</small></span></a>`).join("")}</div></div></section>` : ""}
<section class="section sr-offer"><div class="wrap"><p class="eyebrow">Ons aanbod</p><h2>${esc(b.servicesHeading)}</h2><div class="sr-cards">${b.services.map((s, i) => { const p = photos.length ? photos[(i + 4) % photos.length] : null; return `<a class="sr-card" href="/diensten/${s.slug}">${p ? `<img src="/img/${p.src}" alt="" decoding="async">` : `<div class="sr-card-ph">${h.iconTile(b, 64, "-c" + i)}</div>`}<div><h3>${esc(s.title)}</h3><p>${esc(s.short)}</p><span class="text-link">Meer info →</span></div></a>`; }).join("")}</div></div></section>
<section class="sr-design"><div class="wrap sr-design-in"><div><p class="eyebrow">${esc(sv.designKicker || "Gratis en vrijblijvend")}</p><h2>${esc(sv.designTitle || "Uw ontwerp op maat, met een duidelijke prijs")}</h2><p>${esc(sv.designText || b.privateText)}</p>
<ul class="sr-checks">${(sv.designPoints || ["Opmeting bij u thuis", "Ontwerp op maat van uw ruimte", "Prijs vooraf, zonder verrassingen", "Levering en plaatsing geregeld"]).map((t) => `<li>${icon("check")}${esc(t)}</li>`).join("")}</ul><a class="button" href="/offerte">${esc(sv.cta || "Gratis ontwerp aanvragen")}</a></div>
${photos[1] ? `<div class="sr-design-img"><img src="/img/${photos[1].src}" alt="${esc(photos[1].alt)}" decoding="async"></div>` : `<div class="sr-design-img sr-design-mark">${h.iconTile(b, 220, "-d")}</div>`}</div></section>
<section class="section"><div class="wrap"><p class="eyebrow">Werkwijze</p><h2>${esc(sv.stepsTitle || "Van eerste idee tot plaatsing")}</h2><ol class="sr-steps">${(b.steps || h.STEPS).map(([t, d], i) => `<li><span class="n">${String(i + 1).padStart(2, "0")}</span><b>${esc(t)}</b><p>${esc(d)}</p></li>`).join("")}</ol></div></section>
${inspiration.length ? `<section class="section sr-insp"><div class="wrap"><div class="sr-head"><div><p class="eyebrow">Inspiratie</p><h2>${esc(sv.inspTitle || "Laat u inspireren")}</h2></div><a class="text-link" href="/${b.galleryPath || "realisaties"}">Bekijk alles →</a></div><div class="sr-masonry">${inspiration.map((p) => `<a href="/${b.galleryPath || "realisaties"}"><img src="/img/${p.src}" alt="${esc(p.alt)}" decoding="async"><span>${esc(title(p))}</span></a>`).join("")}</div></div></section>` : ""}
<section class="section"><div class="wrap"><div class="b2b-band"><p class="eyebrow">Voor professionals</p><h2>${esc(b.b2bHeading)}</h2><p>${esc(b.b2bText)}</p><div class="grid">${b.b2bWhy.map((w) => `<div class="card"><h3>${esc(w)}</h3></div>`).join("")}</div><p style="margin-top:22px"><a class="button" href="/bedrijven">Samenwerken</a></p></div></div></section>
<section class="section"><div class="wrap sr-faq"><div><p class="eyebrow">Veelgestelde vragen</p><h2>Goed om te weten</h2><p>Staat uw vraag er niet bij? Bel of mail ons gerust.</p><p><a class="text-link" href="tel:${b.phone}">${esc(b.phoneLabel)}</a></p></div>${h.faqBlock(b.faq)}</div></section>${h.cta(b, sv.ctaTitle)}`;
}

const minPrice = (s) => { const v = (s.packages || []).map((p) => p[2]).filter(Boolean).map((x) => Number(String(x).replace(/[^0-9]/g, ""))); return v.length ? "€ " + Math.min(...v).toLocaleString("nl-BE") : null; };

export function homeShop(b, h) {
  const hero = (b.photos || [])[0];
  const rows = b.services.flatMap((s) => (s.packages || []).filter((p) => p[2]).slice(0, 2).map((p) => ({ s, p })));
  return `
<section class="sh-hero"><div class="wrap sh-hero-in"><div><p class="eyebrow">${esc(b.eyebrow)}</p><h1>${esc(b.h1)}</h1><p class="lead">${esc(b.intro)}</p>
<form class="sh-finder" action="/offerte" method="get"><label>Type<select name="dienst">${b.services.map((s) => `<option value="${s.slug}">${esc(s.title)}</option>`).join("")}</select></label><button class="button" type="submit">Prijs aanvragen</button></form>
<ul class="sh-mini">${b.usps.map((u) => `<li>${icon("check")}${esc(u)}</li>`).join("")}</ul></div>
${hero ? `<div class="sh-hero-img"><img src="/img/${hero.src}" alt="${esc(hero.alt)}" decoding="async"><span class="sh-badge">Uit voorraad leverbaar</span></div>` : ""}</div></section>
<section class="sh-trust"><div class="wrap"><ul><li>${icon("box")}<span><b>Nieuw materiaal</b>Complete pakketten</span></li><li>${icon("truck")}<span><b>Levering</b>Op werf of magazijn</span></li><li>${icon("chat")}<span><b>Advies</b>Van mensen uit de bouw</span></li><li>${icon("euro")}<span><b>Grote afname</b>Scherpere prijs per e-mail</span></li></ul></div></section>
<section class="section"><div class="wrap"><div class="sr-head"><div><p class="eyebrow">Assortiment</p><h2>${esc(b.servicesHeading)}</h2></div><a class="text-link" href="/diensten">Alle producten →</a></div>
<div class="sh-cats">${b.services.map((s) => `<a class="sh-cat" href="/diensten/${s.slug}"><div class="sh-cat-img">${s.image ? `<img src="/img/${s.image}" alt="${esc(s.imageAlt || s.title)}" decoding="async">` : h.iconTile(b, 90, "-" + s.slug)}</div><h3>${esc(s.title)}</h3><p>${esc(s.short)}</p><div class="sh-price">${minPrice(s) ? `<small>vanaf</small> ${minPrice(s)} <small>excl. btw</small>` : "<small>Prijs op aanvraag</small>"}</div><span class="button small">Bekijk pakketten</span></a>`).join("")}</div></div></section>
${(() => { const ph = b.photos || []; const band = ph.find((p) => /levering/.test(p.src)); const mosaic = ph.filter((p) => p !== band && !/gevelsteiger-|rolsteiger-/.test(p.src)).slice(1, 9);
  return (band ? `<section class="sh-band" style="background-image:url(/img/${band.src})" data-depth="0.08"><div class="sh-band-shade"></div><div class="wrap sh-band-in"><p class="eyebrow">Levering</p><h2>Op uw werf of in uw magazijn</h2><p>Pakketten uit voorraad, netjes gebundeld en geladen. U kiest de leverdag, wij brengen het materiaal tot bij u.</p><a class="button" href="/offerte">Levering aanvragen</a></div></section>` : "") +
  (mosaic.length ? `<section class="section"><div class="wrap"><div class="sr-head"><div><p class="eyebrow">Uit ons magazijn</p><h2>Wat u krijgt, in beeld</h2></div><a class="text-link" href="/${b.galleryPath || "realisaties"}">Alle foto's →</a></div><div class="sh-mosaic">${mosaic.map((p, i) => `<a href="/${b.galleryPath || "realisaties"}" class="m${i}"><img src="/img/${p.src}" alt="${esc(p.alt)}" decoding="async"><span>${esc(p.alt)}</span></a>`).join("")}</div></div></section>` : ""); })()}
${rows.length ? `<section class="section alt"><div class="wrap"><p class="eyebrow">Populaire pakketten</p><h2>Direct een prijs</h2><div class="sh-table-wrap"><table class="sh-table"><thead><tr><th>Pakket</th><th>Geschikt voor</th><th>Prijs excl. btw</th><th></th></tr></thead><tbody>${rows.map(({ s, p }) => `<tr><td><b>${esc(p[0])}</b></td><td>${esc(p[1])}</td><td class="pr">${esc(p[2])}</td><td><a class="button small" href="/offerte?dienst=${s.slug}&pakket=${encodeURIComponent(p[0])}">Offerte</a></td></tr>`).join("")}</tbody></table></div><p class="note">Standaardprijzen exclusief 21% btw. Bij grotere afname maken we per e-mail een scherpere prijs.</p></div></section>` : ""}
<section class="section"><div class="wrap split"><div><p class="eyebrow">Kopen of huren?</p><h2>Eigen steiger, sneller terugverdiend</h2><p>${esc(b.privateText)}</p><a class="button" href="/offerte">Advies vragen</a></div><div class="b2b-band" style="margin-top:0"><p class="eyebrow">Professionals</p><h2>${esc(b.b2bHeading)}</h2><p>${esc(b.b2bText)}</p><ul>${b.b2bWhy.map((w) => `<li>${esc(w)}</li>`).join("")}</ul><a class="button" href="/bedrijven">Zakelijk bestellen</a></div></div></section>
<section class="section"><div class="wrap sr-faq"><div><p class="eyebrow">Veelgestelde vragen</p><h2>Goed om te weten</h2><p><a class="text-link" href="tel:${b.phone}">${esc(b.phoneLabel)}</a></p></div>${h.faqBlock(b.faq)}</div></section>${h.cta(b, "Prijs voor uw werf nodig?")}`;
}

export function productShop(b, s, h) {
  const pk = s.packages || [];
  return `${h.crumbs([["/diensten", b.servicesLabel || "Producten"], [null, s.title]])}
<section class="section sh-product"><div class="wrap sh-prod-in"><div class="sh-prod-img">${s.image ? `<img src="/img/${s.image}" alt="${esc(s.imageAlt || s.title)}" decoding="async">${s.imageAlt ? `<small>${esc(s.imageAlt)}</small>` : ""}` : h.iconTile(b, 160, "-p")}</div>
<div><p class="eyebrow">${esc(b.servicesLabel || "Product")}</p><h1>${esc(s.h1 || s.title)}</h1><p class="lead">${esc(s.short)}</p>${minPrice(s) ? `<p class="sh-from"><small>vanaf</small> ${minPrice(s)} <small>excl. btw</small></p>` : ""}
<ul class="sh-mini">${s.includes.map((i) => `<li>${icon("check")}${esc(i)}</li>`).join("")}</ul><a class="button" href="/offerte?dienst=${s.slug}">Offerte of bestelling</a></div></div></section>
${pk.length ? `<section class="section alt"><div class="wrap"><h2>${esc(s.packagesHeading || "Pakketten")}</h2><div class="sh-table-wrap"><table class="sh-table"><thead><tr><th>Pakket</th><th>Geschikt voor</th><th>Prijs excl. btw</th><th></th></tr></thead><tbody>${pk.map((p) => `<tr><td><b>${esc(p[0])}</b></td><td>${esc(p[1])}</td><td class="pr">${p[2] ? esc(p[2]) : "Op aanvraag"}</td><td><a class="button small" href="/offerte?dienst=${s.slug}&pakket=${encodeURIComponent(p[0])}">Offerte</a></td></tr>`).join("")}</tbody></table></div>${s.priceNote ? `<p class="note">${esc(s.priceNote)}</p>` : ""}</div></section>` : ""}
<section class="section"><div class="wrap prose"><h2>Productinformatie</h2>${s.body.map((p) => `<p>${esc(p)}</p>`).join("")}</div></section>
${s.faq ? `<section class="section alt"><div class="wrap prose"><h2>Vragen over ${esc(s.title.toLowerCase())}</h2>${h.faqBlock(s.faq)}</div></section>` : ""}${h.cta(b, "Prijs voor uw werf nodig?")}`;
}

export function productShowroom(b, s, h, idx) {
  const photos = b.photos || [];
  const img = s.image || (photos.length ? photos[(idx + 4) % photos.length].src : null);
  const sv = b.showroom || {};
  const others = b.services.filter((o) => o.slug !== s.slug).slice(0, 3);
  return `<section class="sr-sub">${img ? `<div class="sr-sub-img" style="background-image:url(/img/${img})"></div>` : ""}<div class="sr-shade"></div><div class="wrap sr-sub-in">${h.crumbs([["/diensten", b.servicesLabel || "Aanbod"], [null, s.title]]).replace('class="wrap crumbs"', 'class="crumbs"')}<h1>${esc(s.h1 || s.title)}</h1><p class="sr-lead">${esc(s.short)}</p></div></section>
<section class="section"><div class="wrap sr-prod"><div class="prose">${s.body.map((p) => `<p>${esc(p)}</p>`).join("")}<h2>${esc(b.includesHeading || "Wat is inbegrepen")}</h2><ul class="sr-checks dark">${s.includes.map((i) => `<li>${icon("check")}${esc(i)}</li>`).join("")}</ul></div>
<aside class="sr-aside"><h3>${esc(sv.designTitle || "Gratis ontwerp op maat")}</h3><p>${esc(s.who || "Voor wie verbouwt, renoveert of bouwt, en voor aannemers en ontwikkelaars.")}</p><a class="button" href="/offerte?dienst=${s.slug}">${esc(sv.cta || "Gratis ontwerp aanvragen")}</a><p class="note" style="margin-top:12px">Of bel <a href="tel:${b.phone}">${esc(b.phoneLabel)}</a></p></aside></div></section>
${s.faq ? `<section class="section alt"><div class="wrap sr-faq"><div><p class="eyebrow">Veelgestelde vragen</p><h2>Over ${esc(s.title.toLowerCase())}</h2></div>${h.faqBlock(s.faq)}</div></section>` : ""}
<section class="section"><div class="wrap"><p class="eyebrow">Ontdek ook</p><div class="sr-cards">${others.map((o, i) => { const p = photos.length ? photos[(i + 7) % photos.length] : null; return `<a class="sr-card" href="/diensten/${o.slug}">${p ? `<img src="/img/${p.src}" alt="" decoding="async">` : `<div class="sr-card-ph">${h.iconTile(b, 64, "-o" + i)}</div>`}<div><h3>${esc(o.title)}</h3><p>${esc(o.short)}</p><span class="text-link">Meer info →</span></div></a>`; }).join("")}</div></div></section>${h.cta(b, sv.ctaTitle)}`;
}
