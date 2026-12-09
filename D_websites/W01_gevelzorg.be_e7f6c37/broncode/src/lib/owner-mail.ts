import type { Enquiry } from './enquiry-validation';
import { C, FONT, esc, isCallback, parseSimple, serviceLabel } from './receipt-mail';

// Meldingsmail voor GevelZorg zelf: in één oogopslag wie, waar, wat, en meteen kunnen bellen.

function telHref(phone: string) {
  let d = phone.replace(/[^\d+]/g, '');
  if (d.startsWith('00')) d = '+' + d.slice(2);
  else if (d.startsWith('0')) d = '+32' + d.slice(1);
  return d;
}

export type OwnerMailInfo = { photos: number; documents: number; dossier: string };

export function ownerMail(data: Enquiry, id: string, info: OwnerMailInfo) {
  const callback = isCallback(data);
  const loc = data.location.trim();
  // Volledig adres ("Straat 1, 9000 Gent"): onderwerp en kop tonen postcode en gemeente.
  const pcCity = loc.match(/\b(\d{4}\s+[^,]+)$/);
  const place = /^\d{4}$/.test(loc) ? `postcode ${loc}` : pcCity ? pcCity[1] : loc;
  const simple = parseSimple(data.message);
  const werk = simple && simple.werk !== '-' ? simple.werk : serviceLabel(data.service);
  const what = callback ? 'Terugbelverzoek' : werk;
  const pro = data.source === 'pro';
  const subject = `${pro ? '[GevelZorg Pro] ' : ''}Nieuwe aanvraag: ${what} – ${place} – ${data.name}`.slice(0, 180);

  const job: [string, string][] = [];
  if (pro) job.push(['Herkomst', 'GevelZorg Pro (gevelzorg-b2b.com)']);
  if (callback) job.push(['Soort aanvraag', 'Terugbelverzoek: klant wil gebeld worden']);
  else {
    job.push(['Dienst', werk]);
    if (simple && simple.gebouw !== '-') job.push(['Type woning', simple.gebouw]);
    if (simple && simple.start !== 'niet opgegeven') job.push(['Gewenste start', simple.start]);
    if (data.building) job.push(['Gebouw', data.building]);
    if (data.extent) job.push(['Omvang', data.extent]);
    if (data.timing) job.push(['Timing', data.timing]);
    if (data.access) job.push(['Bereikbaarheid', data.access]);
    if (data.requester) job.push(['Aanvrager', data.requester]);
  }
  job.push(['Hoe gevonden', data.herkomst || 'Niet bekend']);
  job.push(['Foto’s', info.photos ? `${info.photos} als bijlage bij deze mail` : 'Geen']);
  if (info.documents) job.push(['Documenten', `${info.documents} pdf als bijlage`]);
  const freeText = !callback && !simple ? data.message : '';

  const tel = data.phone ? telHref(data.phone) : '';
  const wa = tel ? `https://wa.me/${tel.replace('+', '')}` : '';

  const text = [
    `NIEUWE AANVRAAG${callback ? ' (TERUGBELVERZOEK)' : ''}`,
    '',
    `Naam:      ${data.name}`,
    `Telefoon:  ${data.phone || '-'}`,
    `Adres:     ${data.location}`,
    `E-mail:    ${data.email}`,
    '',
    ...job.map(([k, v]) => `${k}: ${v}`),
    ...(freeText ? ['', 'Bericht van de klant:', freeText] : []),
    '',
    'De klant kreeg een bevestiging dat we binnen 1 werkdag bellen.',
    ...(info.documents
      ? [
          'Let op: PDF bestanden blijven privé in quarantaine en vereisen veilige beoordeling. De kopie in deze mail is niet automatisch op veiligheid gecontroleerd. Beoordeel PDF bijlagen voorzichtig voordat u ze opent.',
        ]
      : []),
    `Referentie: ${id}${data.landingPath ? ` | Via pagina: ${data.landingPath}` : ''} | Dossier: ${info.dossier}`,
  ].join('\n');

  const btn = (href: string, label: string, primary: boolean) =>
    `<a href="${esc(href)}" style="display:inline-block;background:${primary ? C.brick : '#ffffff'};color:${primary ? '#ffffff' : C.ink};text-decoration:none;font-weight:700;font-size:15px;padding:${primary ? '12px 20px' : '11px 19px'};border-radius:6px;${primary ? '' : `border:1px solid ${C.line};`}margin:0 8px 8px 0">${esc(label)}</a>`;
  const rows = (list: [string, string][]) =>
    list
      .map(
        ([k, v], i) =>
          `<tr><td style="padding:9px 0;${i ? `border-top:1px solid ${C.line};` : ''}color:${C.muted};font-size:14px;width:38%;vertical-align:top">${esc(k)}</td><td style="padding:9px 0;${i ? `border-top:1px solid ${C.line};` : ''}color:${C.ink};font-size:15px;font-weight:600;vertical-align:top">${esc(v)}</td></tr>`,
      )
      .join('');

  const html = `<!doctype html>
<html lang="nl-BE"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:${C.bg};font-family:${FONT};color:${C.ink}">
<div style="display:none;max-height:0;overflow:hidden">${esc(`${what}, ${place}. Bel ${data.phone || data.email}`)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg}"><tr><td align="center" style="padding:20px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid ${C.line};border-radius:10px;overflow:hidden">
<tr><td style="background:${C.ink};padding:16px 28px"><span style="font-weight:800;letter-spacing:.14em;font-size:16px;color:#ffffff">GEVELZORG</span><span style="font-size:13px;color:#c9ccd0;padding-left:10px">Nieuwe ${callback ? 'terugbelvraag' : 'aanvraag'} via de website</span></td></tr>
<tr><td style="height:4px;background:${C.brick};line-height:4px;font-size:0">&nbsp;</td></tr>
<tr><td style="padding:26px 28px 6px">
<div style="font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:${C.brick}">${callback ? 'Terugbelverzoek' : esc(werk)}</div>
<h1 style="font-size:26px;line-height:1.25;margin:6px 0 4px;color:${C.ink}">${esc(data.name)}</h1>
<div style="font-size:16px;color:${C.ink2}">${esc(loc === place ? place.charAt(0).toUpperCase() + place.slice(1) : loc)}</div>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:14px 0 0"><tr><td>
${data.phone ? `<a href="tel:${esc(tel)}" style="font-size:22px;font-weight:800;color:${C.ink};text-decoration:none">${esc(data.phone)}</a><br>` : ''}
<a href="mailto:${esc(data.email)}" style="font-size:15px;color:${C.brick};text-decoration:none">${esc(data.email)}</a>
</td></tr></table>
<div style="margin-top:16px">${tel ? btn(`tel:${tel}`, 'Bel klant', true) : ''}${wa ? btn(wa, 'WhatsApp', false) : ''}${btn(`mailto:${data.email}?subject=${encodeURIComponent('Uw aanvraag bij GevelZorg')}`, 'Mail klant', !tel)}${loc !== place ? btn(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(loc)}`, 'Adres op kaart', false) : ''}</div>
</td></tr>
<tr><td style="padding:16px 28px 6px">
<div style="font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:${C.brick};margin-bottom:6px">De aanvraag</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg};border-radius:8px;padding:6px 16px">${rows(job)}</table>
${freeText ? `<div style="font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:${C.brick};margin:18px 0 6px">Bericht van de klant</div><div style="font-size:15px;line-height:1.55;color:${C.ink};white-space:pre-wrap;border-left:3px solid ${C.line};padding:2px 0 2px 12px">${esc(freeText)}</div>` : ''}
</td></tr>
<tr><td style="padding:16px 28px 24px;font-size:13px;line-height:1.55;color:${C.muted}">
De klant kreeg automatisch een bevestiging dat we binnen 1 werkdag bellen.
${info.documents ? `<br><b style="color:${C.brick}">Let op:</b> PDF bestanden blijven privé in quarantaine en vereisen veilige beoordeling. De kopie in deze mail is niet automatisch op veiligheid gecontroleerd. Beoordeel PDF bijlagen voorzichtig voordat u ze opent.` : ''}
</td></tr>
<tr><td style="background:${C.bg};border-top:1px solid ${C.line};padding:12px 28px;font-size:11px;line-height:1.6;color:${C.muted}">
Referentie ${esc(id)}${data.landingPath ? ` &middot; via pagina ${esc(data.landingPath)}` : ''} &middot; dossier ${esc(info.dossier)}
</td></tr>
</table></td></tr></table></body></html>`;
  return { subject, text, html };
}
