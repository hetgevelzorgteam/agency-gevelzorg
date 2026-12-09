import pages from './pages.json';

// Het ontwerp als vaste HTML per route, gegenereerd uit de goedgekeurde preview.
// Kop, voet en formulier staan één keer in `_parts` en worden hier ingevuld.
export type DesignPage = { title: string; description: string; body: string };
type Parts = { header: string; footer: string; form: string; scenes: Record<string, string> };
const raw = pages as unknown as Record<string, DesignPage> & { _parts: Parts };
const parts = raw._parts;

function form(service: string, werk: string, title: string) {
  let f = parts.form.replace('{{SVC}}', service);
  if (!service) f = f.replace(' data-service=""', '');
  if (werk) f = f.replace(`value="${werk}">`, `value="${werk}" checked>`);
  if (title) f = f.replace('<h2>Gratis plaatsbezoek aanvragen</h2>', `<h2>${title}</h2>`);
  return f;
}

function expand(body: string) {
  return body
    .replace('{{HEADER}}', parts.header)
    .replace('{{FOOTER}}', parts.footer)
    .replace(/\{\{SCENE\|([a-z]+)\}\}/g, (_m, k: string) => parts.scenes[k] ?? '')
    .replace(/\{\{FORM\|([^|]*)\|([^|]*)\|([^}]*)\}\}/g, (_m, s: string, w: string, t: string) => form(s, w, t));
}

export function designPage(route: string): DesignPage | undefined {
  if (route.startsWith('/_') || !Object.prototype.hasOwnProperty.call(raw, route)) return undefined;
  const page = raw[route];
  return { ...page, body: expand(page.body) };
}

export function designRoutes(): string[] {
  return Object.keys(raw).filter((route) => route !== '/404' && !route.startsWith('/_'));
}
