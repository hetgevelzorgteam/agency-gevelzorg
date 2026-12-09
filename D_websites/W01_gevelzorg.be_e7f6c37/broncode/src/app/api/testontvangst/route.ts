import { isEnquiryTest } from '@/lib/config';
import { inspectTestEnquiry, removeTestEnquiry } from '@/lib/enquiry-test-store';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  if (!isEnquiryTest()) return new Response(null, { status: 404 });
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!/^[a-f0-9]{32}$/.test(id)) return new Response(null, { status: 400 });
  const proof = await inspectTestEnquiry(id);
  return Response.json(proof || { stored: false }, {
    status: proof ? 200 : 404,
    headers: { 'Cache-Control': 'no-store' },
  });
}
export async function DELETE(request: Request) {
  if (!isEnquiryTest()) return new Response(null, { status: 404 });
  if (request.headers.get('origin') !== new URL(request.url).origin)
    return new Response(null, { status: 403 });
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!/^[a-f0-9]{32}$/.test(id)) return new Response(null, { status: 400 });
  await removeTestEnquiry(id);
  return Response.json({ removed: true });
}
