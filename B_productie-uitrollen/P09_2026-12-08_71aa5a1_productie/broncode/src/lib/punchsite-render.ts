// Renders a PunchSite build (structured AI content) into plain static HTML with the sector's theme. Pure: no
// database, no scripts, no external requests. Every text is escaped, so customer or AI text can never inject markup.
import { sectorOf, type Site, type SectorId } from "./punchsite-studio";
import { zip } from "./invoice-files";
import { planRound } from "./punchsite-rounds";

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const para = (s: string) => esc(s).split(/\n{2,}/).map(p => "<p>" + p.replace(/\n/g, "<br>").replace(/\[nog aan te leveren\]/gi, '<mark>[nog aan te leveren]</mark>') + "</p>").join("");

/** rounds: correction rounds the customer already used (owner 30 Nov 2026: 2 included, then EUR 9,99 excl. btw). */
export type RenderMode = { kind: "preview"; base: string; token?: string; status?: string; rounds?: number } | { kind: "export" };
const STATE: Record<string, string> = { correcting: "we verwerken uw wensen", customer_approved: "goedgekeurd, wordt online gezet", owner_review: "wordt nagekeken door ons team", live: "staat online" };

function css(sector: SectorId) {
  const t = sectorOf(sector).theme;
  return `*{box-sizing:border-box}body{margin:0;font-family:${t.font};color:#1d2329;background:#fff;line-height:1.6}
a{color:${t.primary}}header{position:sticky;top:0;background:#fff;border-bottom:1px solid #e6e8eb;z-index:2}
.wrap{max-width:1080px;margin:0 auto;padding:0 20px}.bar{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:64px;flex-wrap:wrap}
.logo{font-weight:800;font-size:1.2rem;color:${t.primary};text-decoration:none}nav a{margin-left:18px;text-decoration:none;color:#33404d;font-weight:600;font-size:.95rem}nav a.on{color:${t.primary};border-bottom:2px solid ${t.accent}}
.hero{background:linear-gradient(135deg,${t.primary},${t.primary}dd);color:#fff;padding:72px 0 64px}.hero h1{font-size:clamp(1.8rem,4vw,2.8rem);line-height:1.15;margin:0 0 14px;max-width:760px}
.hero p{max-width:680px;font-size:1.1rem;opacity:.92}.btn{display:inline-block;margin-top:18px;background:${t.accent};color:#1d2329;padding:12px 22px;border-radius:8px;font-weight:700;text-decoration:none}
.photo{margin:36px 0 0;border:2px dashed ${t.accent};border-radius:12px;padding:28px;text-align:center;color:#56616d;background:${t.soft}}
main section{padding:44px 0;border-bottom:1px solid #eef0f2}main section:nth-child(even){background:${t.soft}}h2{color:${t.primary};font-size:1.5rem;margin:0 0 10px}
mark{background:#fff3c4;padding:0 3px}footer{background:#1d2329;color:#cfd5db;padding:36px 0;font-size:.95rem}footer strong{color:#fff}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:18px}
.review{position:sticky;bottom:0;background:#101820;color:#fff;padding:14px 0;z-index:3}.review form{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.review textarea{flex:1 1 260px;min-height:44px;border-radius:8px;border:0;padding:10px;font:inherit}.review button{border:0;border-radius:8px;padding:11px 18px;font-weight:700;cursor:pointer}
.ok{background:#3ccf7c}.no{background:#e8ecef}.tag{font-size:.8rem;opacity:.8}@media(max-width:640px){nav a{margin:0 14px 0 0}.hero{padding:48px 0}}`;
}

const href = (mode: RenderMode, slug: string) => mode.kind === "export" ? (slug === "home" ? "index.html" : slug + ".html") : mode.base + (slug === "home" ? "" : "/" + slug);

export function renderPage(site: Site, sector: SectorId, slug: string, mode: RenderMode): string | null {
  const page = site.pages.find(p => p.slug === slug) || (slug === "home" ? site.pages[0] : undefined);
  if (!page) return null;
  const nav = site.pages.map(p => `<a href="${esc(href(mode, p.slug))}"${p === page ? ' class="on"' : ""}>${esc(p.title)}</a>`).join("");
  const sections = page.sections.map(s => `<section><div class="wrap"><h2>${esc(s.heading)}</h2>${para(s.text)}</div></section>`).join("");
  const contactPage = site.pages.find(p => /contact|afspraak|reserv|offerte/i.test(p.slug + p.title));
  const contact = [site.contact.phone && "Tel. " + esc(site.contact.phone), site.contact.email && esc(site.contact.email), site.contact.address && esc(site.contact.address)].filter(Boolean).join(" · ");
  const round = mode.kind === "preview" ? planRound(mode.rounds || 0) : null;
  const bar = mode.kind === "preview" && mode.token && (mode.status === "preview_sent" || mode.status === "dormant")
    ? `<div class="review"><div class="wrap"><form method="post" action="/site/${esc(mode.token)}/akkoord"><span class="tag">Testversie, nog niet online. Ik wil iets anders: ${esc(round!.label)}, zet alles in één bericht.</span><textarea name="note" maxlength="2000" placeholder="Wat wilt u anders? Of laat leeg en klik op Akkoord."></textarea><button class="ok" name="besluit" value="akkoord">Akkoord, zet online</button><button class="no" name="besluit" value="aanpassen">Ik wil iets anders</button></form></div></div>`
    : mode.kind === "preview" && mode.status === "sample_ready" ? `<div class="review"><div class="wrap"><form><span class="tag">Gratis voorbeeld van PunchSite. Bevalt het? Dan werken we het voor u af.</span><a class="ok btn" href="https://punchsite.be/bestellen">Bestel uw website</a></form></div></div>`
    : mode.kind === "preview" ? `<div class="review"><div class="wrap"><span class="tag">Testversie van PunchSite, nog niet online${mode.status && STATE[mode.status] ? " · " + esc(STATE[mode.status]) : ""}.</span></div></div>` : "";
  return `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(page.title)} | ${esc(site.businessName)}</title><meta name="description" content="${esc(page.intro.slice(0, 155))}">${mode.kind === "preview" ? '<meta name="robots" content="noindex,nofollow">' : ""}
<style>${css(sector)}</style></head><body><header><div class="wrap bar"><a class="logo" href="${esc(href(mode, "home"))}">${esc(site.businessName)}</a><nav>${nav}</nav></div></header>
<main><div class="hero"><div class="wrap"><h1>${esc(page.heading)}</h1>${para(page.intro)}${page.cta ? `<a class="btn" href="${esc(href(mode, contactPage?.slug || "home"))}">${esc(page.cta)}</a>` : ""}${page === site.pages[0] ? '<div class="photo">Foto van de klant [nog aan te leveren]</div>' : ""}</div></div>${sections}</main>
<footer><div class="wrap grid"><div><strong>${esc(site.businessName)}</strong><br>${esc(site.tagline)}</div><div>${contact || "Contactgegevens [nog aan te leveren]"}${site.contact.hours ? "<br>" + esc(site.contact.hours) : ""}</div></div></footer>${bar}</body></html>`;
}

/** Static files for the live site: one HTML file per page, ready for any host. */
export function exportSite(site: Site, sector: SectorId) {
  return zip(site.pages.map(p => ({ name: (p.slug === "home" ? "index" : p.slug) + ".html", data: Buffer.from(renderPage(site, sector, p.slug, { kind: "export" })!, "utf8") })));
}

export function simplePage(title: string, body: string) {
  return `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title>
<style>body{font-family:system-ui,sans-serif;max-width:560px;margin:60px auto;padding:0 20px;color:#1d2329;line-height:1.6}h1{color:#263238}input,button{font:inherit;padding:10px;border-radius:8px;border:1px solid #c9d0d6}button{background:#3fa7d6;color:#fff;border:0;font-weight:700;cursor:pointer}</style></head><body><h1>${esc(title)}</h1>${body}</body></html>`;
}
export { esc };
