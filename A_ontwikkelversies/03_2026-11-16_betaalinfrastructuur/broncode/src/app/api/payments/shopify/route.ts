import { database } from "@/lib/db";
import { bodyBytes } from "@/modules/payments/http";
import { shopifySignal } from "@/modules/payments/shopify";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    const raw = await bodyBytes(request);
    await (await database()).transaction(tx => shopifySignal(request.headers,raw,tx));
    return new Response(null,{status:204});
  } catch { return new Response(null,{status:503}); }
}
