// PunchSite order chain (masterprompt 30 Nov 2026, chat B). GET: the chain of one order number, the stuck orders and
// the Mollie readiness (no key value, only live/test and the profile). POST (owner only): the safe recovery of one order
// or a Mollie poll; both only add what is missing and never make a second build or invoice.
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { AppError, errorResponse, requireSameOrigin } from "@/lib/security";
import { orderChain, stuckOrders, recoverOrder, pollMolliePayments, mollieReadiness, REFERENCE } from "@/lib/order-chain";
export const runtime = "nodejs";
export const maxDuration = 60;
const headers = { "Cache-Control": "no-store" };
export async function GET(request: Request) {
  try {
    const user = await currentUser(request.headers); if (!user) throw new AppError(401, "Meld u eerst aan.");
    const reference = new URL(request.url).searchParams.get("ref")?.toUpperCase() || "";
    if (reference && !REFERENCE.test(reference)) throw new AppError(400, "Bestelnummer heeft de vorm PS gevolgd door 8 tekens.");
    return Response.json({ mollie: await mollieReadiness(), stuck: await stuckOrders(), chain: reference ? await orderChain(reference) : null }, { headers });
  } catch (error) { return errorResponse(error); }
}
export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const user = await currentUser(request.headers); if (!user) throw new AppError(401, "Meld u eerst aan.");
    if (user.role !== "owner") throw new AppError(403, "Alleen de eigenaar mag een bestelling herstellen.");
    const input = z.discriminatedUnion("action", [
      z.object({ action: z.literal("recover"), reference: z.string().regex(REFERENCE) }).strict(),
      z.object({ action: z.literal("poll") }).strict(),
    ]).parse(await request.json());
    if (input.action === "poll") return Response.json(await pollMolliePayments(), { headers });
    return Response.json(await recoverOrder(input.reference, user.id), { headers });
  } catch (error) { return errorResponse(error); }
}
