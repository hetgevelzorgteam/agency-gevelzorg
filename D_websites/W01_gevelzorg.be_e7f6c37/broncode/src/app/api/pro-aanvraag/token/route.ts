import { enquiriesReady } from '@/lib/config';
import { createFormToken } from '@/lib/enquiry-security';
import { proOrigin, proPreflight, withProCors } from '@/lib/pro-origin';
export const dynamic = 'force-dynamic';
export function GET(request: Request) {
  const origin = proOrigin(request);
  if (!origin)
    return Response.json(
      { error: 'Ongeldige herkomst.' },
      { status: 403, headers: { Vary: 'Origin' } },
    );
  if (!enquiriesReady())
    return withProCors(
      Response.json({ error: 'Verzending is nog niet beschikbaar.' }, { status: 503 }),
      origin,
    );
  return withProCors(Response.json({ token: createFormToken() }), origin);
}
export const OPTIONS = proPreflight;
