// Logo's voor alle merken: icoontegel met pictogram + woordmerk in twee tinten met een fijne boog (familieteken).
// Pictogrammen zijn eigen tekeningen (24x24, lijnstijl), geen externe iconensets.
export const ICONS = {
  keuken: '<path d="M4 9h16"/><path d="M7 9l2-5h6l2 5"/><rect x="4.5" y="12" width="15" height="8.5" rx="1.2"/><path d="M8.5 15.5h2.5M13 15.5h2.5"/><path d="M12 12v8.5"/>',
  badkamer: '<path d="M3 12.5h18v2.5a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5z"/><path d="M6 12.5V6.2a2.2 2.2 0 0 1 4.2-.9"/><path d="M7.5 20l-1 1.8M16.5 20l1 1.8"/><circle cx="13.5" cy="7" r=".8"/><circle cx="16" cy="9" r=".8"/>',
  raam: '<rect x="4" y="3" width="16" height="18" rx="1.4"/><path d="M12 3v18M4 12h16"/><path d="M14.5 13.5v2.5"/><path d="M6.5 5.5l3 3"/>',
  deur: '<path d="M6.5 21V4.2c0-.7.5-1.2 1.2-1.2h8.6c.7 0 1.2.5 1.2 1.2V21"/><path d="M3.5 21h17"/><circle cx="14.6" cy="12.5" r="1"/><path d="M9.5 6.5h5v4h-5z"/>',
  spaan: '<path d="M3 15.5h12.5l3.5-4H6.5z"/><path d="M12.5 11.5l1.4-4.6"/><path d="M12.4 6.9h4.4c.9 0 1.4.9 1 1.6l-.4.8"/><path d="M4.5 19.5h15"/>',
  groei: '<path d="M3.5 20.5h17"/><path d="M5 16.5l4.5-4.5 3.5 3 6.5-7.5"/><path d="M15.5 7.5h4v4"/>',
  handel: '<path d="M4 8h14.5"/><path d="M15 4.5L18.5 8 15 11.5"/><path d="M20 16H5.5"/><path d="M9 12.5L5.5 16 9 19.5"/>',
  steiger: '<path d="M5.5 3v18M18.5 3v18"/><path d="M5.5 8h13M5.5 14h13"/><path d="M5.5 8l13 6"/><path d="M3 21h18"/>',
};

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Icon tile as inline SVG (gradient in brand colour, white pictogram, soft highlight). */
export function iconTile(b, size = 40, idSuffix = "") {
  const id = "g-" + b.id + idSuffix;
  return `<svg class="logo-icon" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${b.color}"/><stop offset="1" stop-color="#1f3138"/></linearGradient></defs><rect width="48" height="48" rx="13" fill="url(#${id})"/><path d="M6 14c8-9 28-9 36 0" stroke="#fff" stroke-opacity=".18" stroke-width="10" fill="none"/><g transform="translate(12 12)" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[b.icon] || ICONS.groei}</g></svg>`;
}

/** Header logo: tile + two-tone wordmark with the family arc under the second word. */
const picto = (b, color, sw = 1.8) => `<g fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${ICONS[b.icon] || ICONS.groei}</g>`;
export function headerLogo(b) {
  const [a1, z1] = b.wordmark || [b.name, ""];
  if (b.logoStyle === "elegant") return `<a class="logo logo--elegant" href="/" aria-label="${esc(b.name)}, naar de startpagina"><svg class="logo-mark" width="46" height="46" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22.5" fill="#fff" stroke="${b.color}" stroke-width="1.5"/><circle cx="24" cy="24" r="18.5" fill="none" stroke="${b.color}" stroke-opacity=".25"/><g transform="translate(12 12)">${picto(b, b.color, 1.5)}</g></svg><span class="wordmark"><b>${esc(a1)}</b><i>${esc(z1)}</i></span></a>`;
  if (b.logoStyle === "industrial") return `<a class="logo logo--industrial" href="/" aria-label="${esc(b.name)}, naar de startpagina"><svg class="logo-mark" width="46" height="46" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="4" fill="#141414"/><path d="M0 40h48v8H0z" fill="${b.color}"/><path d="M4 40l4 8M14 40l4 8M24 40l4 8M34 40l4 8M44 40l4 8" stroke="#141414" stroke-width="3"/><g transform="translate(10 6) scale(1.15)">${picto(b, b.color, 2.1)}</g></svg><span class="wordmark"><span class="wm"><b>${esc(a1)}</b><i>${esc(z1)}</i></span><small>${esc(b.tagline)}</small></span></a>`;
  return headerLogoModern(b);
}
function headerLogoModern(b) {
  const [a, z] = b.wordmark || [b.name, ""];
  return `<a class="logo" href="/" aria-label="${esc(b.name)}, naar de startpagina">${iconTile(b, 42)}<span class="wordmark"><span class="wm"><b>${esc(a)}</b>${z ? `<i>${esc(z)}<svg class="arc" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><path d="M2 2c30 6 66 6 96 0" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></i>` : ""}</span><small>${esc(b.tagline)}</small></span></a>`;
}

/** Standalone horizontal logo (logo.svg) for mail signatures, documents and social media. */
export function logoSvg(b) {
  const [a, z] = b.wordmark || [b.name, ""];
  const w = Math.ceil(124 + Math.max((a.length + z.length) * 19, b.tagline.length * 7.6));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 96" width="${w}" height="96"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${b.color}"/><stop offset="1" stop-color="#1f3138"/></linearGradient></defs><rect x="8" y="8" width="80" height="80" rx="22" fill="url(#g)"/><path d="M18 30c13-15 47-15 60 0" stroke="#fff" stroke-opacity=".18" stroke-width="16" fill="none"/><g transform="translate(28 28) scale(1.67)" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[b.icon] || ICONS.groei}</g><text x="104" y="54" font-family="Segoe UI, Arial, sans-serif" font-size="34" letter-spacing="-.5"><tspan font-weight="800" fill="#1f3138">${esc(a)}</tspan><tspan font-weight="600" fill="${b.color}">${esc(z)}</tspan></text><text x="105" y="78" font-family="Segoe UI, Arial, sans-serif" font-size="14" fill="#576970">${esc(b.tagline)}</text></svg>`;
}

/** Favicon: the icon tile alone. */
export function faviconSvg(b) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${b.color}"/><stop offset="1" stop-color="#1f3138"/></linearGradient></defs><rect width="48" height="48" rx="13" fill="url(#g)"/><g transform="translate(12 12)" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[b.icon] || ICONS.groei}</g></svg>`;
}

/** Large faint watermark of the pictogram for coloured sections. */
export function watermark(b) {
  return `<svg class="watermark" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">${ICONS[b.icon] || ICONS.groei}</g></svg>`;
}
