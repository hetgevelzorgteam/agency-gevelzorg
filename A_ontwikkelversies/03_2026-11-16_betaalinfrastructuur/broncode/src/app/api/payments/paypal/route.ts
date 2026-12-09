import { database } from "@/lib/db";
import { record } from "@/modules/payments/journal";
import { bodyBytes } from "@/modules/payments/http";
import { paypalWebhook } from "@/modules/payments/paypal";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    const movement = await paypalWebhook(request.headers, await bodyBytes(request));
    if (movement) await (await database()).transaction(tx => record(tx, movement));
    return new Response(null,{ status:204 });
  } catch {
    // A transient verification or database failure must be retried by PayPal.
    return new Response(null,{ status:503 });
  }
}
