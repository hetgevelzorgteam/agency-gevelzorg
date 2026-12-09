import type { Enquiry } from './enquiry-validation';
import { serviceNames } from './service-catalog';

// Bevestigingsmail voor de klant, in de huisstijl van de website.
// Alleen inline stijlen en tabellen: zo ziet de mail er ook in Outlook en Gmail goed uit.

const PHONE = '0470 98 70 76';
const PHONE_LINK = 'tel:+32470987076';
const WHATSAPP = 'https://wa.me/32470987076';
const SITE = 'https://www.gevelzorg.be/';
const VAT = 'BE0799832009';

export const C = {
  ink: '#23272b',
  ink2: '#3a4046',
  muted: '#5d646b',
  line: '#e2e0dc',
  bg: '#f5f4f1',
  brick: '#a8462a',
  ok: '#2f6b4f',
};
export const FONT = "'Inter','Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export function esc(s: string) {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
}

function firstName(name: string) {
  const first = name.trim().split(/\s+/)[0] || '';
  return first.length >= 2 ? first : name.trim();
}

export function isCallback(data: Enquiry) {
  return data.message.startsWith('Terugbelverzoek');
}

export function serviceLabel(slug: string) {
  if (slug === 'gevelrenovatie') return 'Gevelrenovatie';
  return serviceNames[slug] || 'Nog te bepalen, wij adviseren u graag';
}

export function parseSimple(message: string) {
  const m = message.match(/Werk: (.*?)\. Gebouw: (.*?)\. Start: (.*?)\.$/);
  return m ? { werk: m[1], gebouw: m[2], start: m[3] } : null;
}

// Het eenvoudige formulier stuurt "Aanvraag gratis plaatsbezoek. Werk: … Gebouw: … Start: …".
function details(data: Enquiry): [string, string][] {
  const rows: [string, string][] = [];
  const m = data.message.match(/Werk: (.*?)\. Gebouw: (.*?)\. Start: (.*?)\.$/);
  if (isCallback(data)) rows.push(['Uw vraag', 'Terugbelverzoek']);
  else if (m) {
    rows.push(['Wat u wilt laten doen', m[1] === '-' ? serviceLabel(data.service) : m[1]]);
    if (m[2] !== '-') rows.push(['Type woning of gebouw', m[2]]);
    if (m[3] !== 'niet opgegeven') rows.push(['Gewenste start', m[3]]);
  } else {
    rows.push(['Dienst', serviceLabel(data.service)]);
    rows.push(['Uw vraag', data.message]);
  }
  rows.push([/\d{4}\s+\S/.test(data.location) && data.location.includes(',') ? 'Adres' : 'Postcode of gemeente', data.location]);
  if (data.phone) rows.push(['Telefoon', data.phone]);
  rows.push(['E-mail', data.email]);
  return rows;
}

export function receiptMail(data: Enquiry, id: string) {
  const name = firstName(data.name);
  const callback = isCallback(data);
  const subject = callback
    ? 'We bellen u terug | GevelZorg'
    : 'Uw aanvraag voor een gratis plaatsbezoek is ontvangen | GevelZorg';
  const lead = callback
    ? 'Uw terugbelverzoek is goed ontvangen. We bellen u binnen 1 werkdag terug om uw vraag te bespreken.'
    : 'Uw aanvraag is goed ontvangen. We bellen u binnen 1 werkdag om samen een moment te kiezen voor uw gratis plaatsbezoek.';
  const steps = callback
    ? [
        ['We bellen u terug', 'Binnen 1 werkdag, op het nummer dat u opgaf.'],
        ['We bespreken uw vraag', 'Wat u wilt laten doen, en of een plaatsbezoek zinvol is.'],
        [
          'Gratis plaatsbezoek',
          'Als u dat wilt, komen we vrijblijvend langs voor een heldere offerte.',
        ],
      ]
    : [
        ['We bekijken uw aanvraag', 'Een vakman leest uw vraag en uw eventuele foto’s.'],
        ['We bellen u binnen 1 werkdag', 'Om een moment voor het plaatsbezoek af te spreken.'],
        [
          'Gratis plaatsbezoek en offerte',
          'Eerlijk advies ter plaatse en een heldere offerte, vrijblijvend.',
        ],
      ];
  const rows = details(data);

  const text = [
    `Beste ${name},`,
    '',
    lead,
    '',
    'Uw gegevens',
    ...rows.map(([k, v]) => `- ${k}: ${v}`),
    '',
    'Wat gebeurt er nu?',
    ...steps.map(([t, d], i) => `${i + 1}. ${t}: ${d}`),
    '',
    `Dringend of een vraag? Bel ${PHONE} of stuur een WhatsApp: ${WHATSAPP}`,
    '',
    'Met vriendelijke groet,',
    'Het GevelZorg-team',
    '',
    `GevelZorg | Uw gevel, onze zorg. | btw ${VAT} | ${SITE}`,
    `Referentie: ${id}. Dit is een automatische bevestiging en nog geen offerte.`,
  ].join('\n');

  const rowHtml = rows
    .map(
      ([k, v], i) =>
        `<tr><td style="padding:10px 0;${i ? `border-top:1px solid ${C.line};` : ''}color:${C.muted};font-size:14px;width:42%;vertical-align:top">${esc(k)}</td><td style="padding:10px 0;${i ? `border-top:1px solid ${C.line};` : ''}color:${C.ink};font-size:14px;font-weight:600;vertical-align:top">${esc(v)}</td></tr>`,
    )
    .join('');
  const stepHtml = steps
    .map(
      ([t, d], i) =>
        `<tr><td style="width:40px;vertical-align:top;padding:0 0 16px"><div style="width:28px;height:28px;line-height:28px;border-radius:14px;background:${i === 0 ? C.brick : '#ffffff'};border:1.5px solid ${i === 0 ? C.brick : '#cfccc6'};color:${i === 0 ? '#ffffff' : C.ink};text-align:center;font-weight:700;font-size:13px">${i + 1}</div></td><td style="vertical-align:top;padding:3px 0 16px"><div style="font-weight:700;color:${C.ink};font-size:15px">${esc(t)}</div><div style="color:${C.muted};font-size:14px;line-height:1.5;margin-top:2px">${esc(d)}</div></td></tr>`,
    )
    .join('');

  const html = `<!doctype html>
<html lang="nl-BE"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:${C.bg};font-family:${FONT};color:${C.ink}">
<div style="display:none;max-height:0;overflow:hidden">${esc(lead)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid ${C.line};border-radius:10px;overflow:hidden">
<tr><td style="background:${C.ink};padding:22px 32px">
<div style="font-family:${FONT};font-weight:800;letter-spacing:.14em;font-size:20px;color:#ffffff">GEVELZORG</div>
<div style="font-size:13px;color:#c9ccd0;margin-top:2px">Uw gevel, onze zorg.</div>
</td></tr>
<tr><td style="height:4px;background:${C.brick};line-height:4px;font-size:0">&nbsp;</td></tr>
<tr><td style="padding:32px 32px 8px">
<div style="display:inline-block;background:#e9f2ed;color:${C.ok};font-weight:700;font-size:12px;letter-spacing:.08em;text-transform:uppercase;padding:6px 10px;border-radius:4px">&#10003; ${callback ? 'Terugbelverzoek ontvangen' : 'Aanvraag ontvangen'}</div>
<h1 style="font-size:24px;line-height:1.3;margin:16px 0 10px;color:${C.ink}">Bedankt, ${esc(name)}.</h1>
<p style="font-size:16px;line-height:1.6;margin:0;color:${C.ink2}">${esc(lead)}</p>
</td></tr>
<tr><td style="padding:24px 32px 8px">
<div style="font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:${C.brick};margin-bottom:6px">Uw gegevens</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg};border-radius:8px;padding:6px 16px">${rowHtml}</table>
<p style="font-size:13px;color:${C.muted};margin:8px 0 0">Klopt er iets niet? Bel of WhatsApp ons even, dan passen we het aan.</p>
</td></tr>
<tr><td style="padding:24px 32px 4px">
<div style="font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:${C.brick};margin-bottom:12px">Wat gebeurt er nu?</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${stepHtml}</table>
</td></tr>
<tr><td style="padding:8px 32px 28px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${C.line};border-radius:8px"><tr><td style="padding:18px 20px">
<div style="font-weight:700;font-size:15px;color:${C.ink}">Dringend of een vraag?</div>
<div style="font-size:14px;color:${C.muted};margin:4px 0 14px">Bellen? U krijgt de zaakvoerder zelf aan de lijn.</div>
<a href="${PHONE_LINK}" style="display:inline-block;background:${C.brick};color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:12px 20px;border-radius:6px;margin:0 8px 8px 0">Bel ${PHONE}</a>
<a href="${WHATSAPP}" style="display:inline-block;background:#ffffff;color:${C.ink};text-decoration:none;font-weight:700;font-size:15px;padding:11px 19px;border-radius:6px;border:1px solid ${C.line};margin:0 0 8px">WhatsApp ons</a>
</td></tr></table>
<p style="font-size:15px;line-height:1.6;margin:24px 0 0;color:${C.ink2}">Met vriendelijke groet,<br><b style="color:${C.ink}">Het GevelZorg-team</b></p>
</td></tr>
<tr><td style="background:${C.bg};border-top:1px solid ${C.line};padding:18px 32px;font-size:12px;line-height:1.6;color:${C.muted}">
<b style="color:${C.ink}">GevelZorg</b> &middot; Gevelreiniging, gevelrenovatie, kalei en isolatie &middot; btw ${VAT}<br>
<a href="${SITE}" style="color:${C.brick};text-decoration:none">www.gevelzorg.be</a> &middot; ${PHONE}<br>
Referentie ${esc(id)}. Dit is een automatische bevestiging en nog geen offerte.
</td></tr>
</table>
</td></tr></table>
</body></html>`;
  return { subject, text, html };
}
