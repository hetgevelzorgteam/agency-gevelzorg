import assert from 'node:assert/strict';

const origin = new URL(process.env.PREVIEW_URL || '').origin;
assert.ok(
  origin.startsWith('https://') && new URL(origin).hostname.endsWith('.vercel.app'),
  'Gebruik de bevestigde Vercel testlink.',
);
const paths = [
  '/',
  '/diensten',
  '/diensten/renovatie-restauratie',
  '/diensten/reiniging-behandeling',
  '/diensten/afwerking-isolatie',
  '/diensten/reiniging-onderhoud',
  '/diensten/betonherstel',
  '/diensten/steenstrips-gevelisolatie',
  '/diensten/stoomreiniging',
  '/diensten/industriele-reiniging',
  '/regios/oost-vlaanderen',
  '/offerte',
  '/offerte/uitgebreid',
  '/privacy',
];
for (const path of paths) {
  const response = await fetch(origin + path);
  assert.equal(response.status, 200, path);
  assert.match(response.headers.get('x-robots-tag') || '', /noindex/, path);
  const html = await response.text();
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/);
  assert.equal(
    new URL(canonical?.[1] || 'about:blank').href,
    new URL(path, origin).href,
    `Canonical: ${path}`,
  );
  if (path === '/diensten/betonherstel') assert.match(html, /"@type":"Service"/);
}
assert.match(await (await fetch(origin + '/robots.txt')).text(), /Disallow: \//);
assert.doesNotMatch(await (await fetch(origin + '/sitemap.xml')).text(), /<url>/);
assert.equal((await fetch(origin + '/diensten/renovatie-restauratie/onbestaand')).status, 404);
const image = await fetch(origin + '/opengraph-image');
assert.equal(image.status, 200);
assert.match(image.headers.get('content-type') || '', /image\/png/);

const form = new FormData();
for (const [key, value] of Object.entries({
  mode: 'simple',
  name: 'Voorbeeld test',
  email: 'preview@example.invalid',
  location: 'Gent',
  service: 'betonherstel',
  message: 'Technische test van uitgeschakelde ontvangst.',
  privacy: 'on',
}))
  form.set(key, value);
const response = await fetch(origin + '/api/aanvraag', {
  method: 'POST',
  headers: { origin },
  body: form,
});
assert.equal(response.status, 503, 'Preview mag geen echte aanvragen aannemen.');
const result = await response.json();
assert.equal(result.ok, false);
assert.match(result.message, /niet opgeslagen/);
console.log(
  `${paths.length} pagina’s, canonicals, noindex, structured data, robots, sitemap, 404, Open Graph en uitgeschakelde API bevestigd op ${origin}.`,
);
