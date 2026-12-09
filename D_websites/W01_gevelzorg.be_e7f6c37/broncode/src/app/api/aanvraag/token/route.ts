import { enquiriesReady, isBotIdActive } from '@/lib/config';
import { createFormToken } from '@/lib/enquiry-security';
import { verifyPublicBrowser } from '@/lib/bot-protection';
export const dynamic = 'force-dynamic';
export async function GET() {
  if (!enquiriesReady())
    return Response.json({ error: 'Verzending is nog niet beschikbaar.' }, { status: 503 });
  if (isBotIdActive() && !(await verifyPublicBrowser()))
    return Response.json({ error: 'De beveiligde sessie kon niet starten.' }, { status: 403 });
  return Response.json({ token: createFormToken() }, { headers: { 'Cache-Control': 'no-store' } });
}
