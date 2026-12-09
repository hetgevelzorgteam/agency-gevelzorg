// Mollie webhook for PunchSite payments (masterprompt 30 Nov 2026, chat B). Mollie posts only "id=tr_…"; the agency
// then asks Mollie itself with its own key, so a forged call can at most make the agency look up a real payment.
// Doubles and retries are counted and never start a second build or invoice (see order-chain.ts).
import { handleMollieNotice, PAYMENT_ID } from "@/lib/order-chain";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(request: Request) {
  if (Number(request.headers.get("content-length")) > 2048) return new Response("Te groot.", { status: 413 });
  const form = await request.text().catch(() => "");
  const id = new URLSearchParams(form).get("id") || "";
  if (!PAYMENT_ID.test(id)) return new Response("Geen betalingsnummer.", { status: 400 });
  try {
    const outcome = await handleMollieNotice(id, "webhook");
    return Response.json({ ok: true, status: outcome.status, started: outcome.started, duplicate: outcome.duplicate }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    // A non-2xx answer makes Mollie try again later, which is safe: the handling is idempotent.
    return new Response("Tijdelijk niet verwerkt.", { status: 503 });
  }
}
