// Herkomsten die de pro-site (gevelzorg-b2b.com) mogen gebruiken voor aanvragen via gevelzorg.be.
const PRO_ORIGINS = new Set(['https://www.gevelzorg-b2b.com', 'https://gevelzorg-b2b.com']);
const PRO_PREVIEW = /^https:\/\/gevelzorg-b2b-git-[a-z0-9-]{1,80}-het-gevelzorg-team\.vercel\.app$/;
export function proOrigin(request: Request) {
  const origin = request.headers.get('origin') || '';
  return PRO_ORIGINS.has(origin) || PRO_PREVIEW.test(origin) ? origin : '';
}
export function withProCors(response: Response, origin: string) {
  const headers = new Headers(response.headers);
  headers.set('Access-Control-Allow-Origin', origin);
  headers.set('Vary', 'Origin');
  headers.set('Cache-Control', 'no-store');
  return new Response(response.body, { status: response.status, headers });
}
export function proPreflight(request: Request) {
  const origin = proOrigin(request);
  if (!origin) return new Response(null, { status: 403, headers: { Vary: 'Origin' } });
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST',
      'Access-Control-Max-Age': '600',
      Vary: 'Origin',
    },
  });
}
