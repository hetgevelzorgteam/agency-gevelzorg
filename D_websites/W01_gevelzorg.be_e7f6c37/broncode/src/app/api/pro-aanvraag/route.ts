import { handleEnquiry } from '@/lib/enquiry-handler';
import { proOrigin, proPreflight, withProCors } from '@/lib/pro-origin';
export const runtime = 'nodejs';
export const maxDuration = 60;
export async function POST(request: Request) {
  const origin = proOrigin(request);
  if (!origin)
    return Response.json(
      { ok: false, message: 'De herkomst van de aanvraag is ongeldig.' },
      { status: 403, headers: { Vary: 'Origin' } },
    );
  return withProCors(await handleEnquiry(request, { pro: true }), origin);
}
export const OPTIONS = proPreflight;
