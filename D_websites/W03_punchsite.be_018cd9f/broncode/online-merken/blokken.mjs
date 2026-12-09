// Gedeelde bouwblokken voor de pagina's van IronDeal en PunchSite.
export const lijst = (items) => `<ul class="vinkjes">${items.map((i) => `<li>${i}</li>`).join("")}</ul>`;
export const kaarten = (items, meer = "Bekijk") => `<div class="grid">${items.map(([t, d, href]) => href
  ? `<a class="card" href="${href}"><h3>${t}</h3><p>${d}</p><span class="pijl">${meer}</span></a>`
  : `<div class="card"><h3>${t}</h3><p>${d}</p></div>`).join("")}</div>`;
export const stappen = (items) => `<ol class="stappen">${items.map(([t, d]) => `<li><strong>${t}</strong><span>${d}</span></li>`).join("")}</ol>`;
export const sectie = (kop, inhoud, klasse = "") => `<section class="sectie ${klasse}"><div class="wrap"><h2>${kop}</h2>${inhoud}</div></section>`;
export const vragen = (items) => `<div class="faq">${items.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("")}</div>`;
export const band = (kop, knop, href) => `<section class="band"><div class="wrap"><h2>${kop}</h2><a class="button" href="${href}">${knop}</a></div></section>`;
export const kop = (titel, intro, boven = "") => `<section class="paginakop"><div class="wrap">${boven ? `<p class="eyebrow">${boven}</p>` : ""}<h1>${titel}</h1><p class="lead">${intro}</p></div></section>`;

export const veld = (label, naam, extra = "", type = "text") => `<label>${label}<input name="${naam}" type="${type}" ${extra}></label>`;
export const keuze = (label, naam, opties) => `<label>${label}<select name="${naam}">${opties.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select></label>`;

const FORM = {
  nl: { val: "Laat dit veld leeg", naam: "Naam", email: "E-mail", telefoon: "Telefoon", waarover: "Waarover gaat het", note: 'We gebruiken uw gegevens alleen om uw vraag te beantwoorden. Lees onze <a href="/privacy">privacyverklaring</a>.',
    geenScript: (b) => `Voor dit formulier is JavaScript nodig. Mail ons op <a href="mailto:${b.email}">${b.email}</a>${b.phoneLabel ? " of bel " + b.phoneLabel : ""}.` },
  en: { val: "Leave this field empty", naam: "Your name", email: "Email", telefoon: "Phone", waarover: "Product or service", note: 'We only use your details to answer your request. Read our <a href="/privacy">privacy notice</a>.',
    geenScript: (b) => `This form needs JavaScript. Email us at <a href="mailto:${b.email}">${b.email}</a> ${b.phone ? `or call ${b.phoneLabel}` : "and we reply by email"}.` },
};

// Veldnamen naam, email, gemeente, dienst en vraag zijn verplicht voor de serverfunctie.
export function formulier(b, { soort, diensten, extra, vraagLabel, knop }) {
  const t = FORM[b.taal || "nl"];
  return `<form class="quote" id="quote" method="post" action="/api/aanvraag" data-merk="${b.name}" data-email="${b.email}" data-telefoon="${b.phoneLabel}">
<div class="vangveld" aria-hidden="true"><label>${t.val}<input name="referentie_intern" tabindex="-1" autocomplete="off"></label></div>
<input type="hidden" name="soort" value="${soort}">
${veld(t.naam, "naam", 'required autocomplete="name"')}${veld(t.email, "email", 'required autocomplete="email"', "email")}${veld(t.telefoon, "telefoon", 'autocomplete="tel"', "tel")}
${keuze(t.waarover, "dienst", diensten)}${extra}
<label>${vraagLabel}<textarea name="vraag" rows="6" required></textarea></label>
<button class="button" type="submit">${knop}</button>
<p class="note">${t.note}</p></form>
<div id="quote-status" class="quote-status" role="status" tabindex="-1"></div>
<noscript><p>${t.geenScript(b)}</p></noscript>
<script src="/offerte.js" defer></script>`;
}

export const formulierPagina = (b, titel, intro, opties, zijkant) =>
  `${kop(titel, intro)}<section class="sectie"><div class="wrap twee"><div>${formulier(b, opties)}</div><aside class="card">${zijkant}${b.phone ? `<p><a class="button tweede" href="tel:${b.phone}">${b.phoneLabel}</a></p>` : ""}<p><a href="mailto:${b.email}">${b.email}</a></p></aside></div></section>`;
