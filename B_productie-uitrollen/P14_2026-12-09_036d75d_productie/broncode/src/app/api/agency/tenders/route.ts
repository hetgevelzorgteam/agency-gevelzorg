// Aanbestedingsradar (masterprompt 30 nov 2026, punt 17). GET: de ontdubbelde aanbestedingen met bron-ID, deadline,
// opdrachtgever, regio, categorie en matchreden (elke aangemelde rol). POST (alleen eigenaar): bewaren, afwijzen of
// intern toewijzen. Er wordt nooit iets ingediend.
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { AppError, errorResponse, requireSameOrigin } from "@/lib/security";
import { listTenders, decideTender } from "@/lib/tenders";
export const runtime = "nodejs";
const headers = { "Cache-Control": "no-store" };
export async function GET(request: Request) {
  try {
    const user = await currentUser(request.headers); if (!user) throw new AppError(401, "Meld u eerst aan.");
    const all = new URL(request.url).searchParams.get("alle") === "1";
    return Response.json({ tenders: await listTenders({ includeRejected: all }), canDecide: user.role === "owner" }, { headers });
  } catch (error) { return errorResponse(error); }
}
export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const user = await currentUser(request.headers); if (!user) throw new AppError(401, "Meld u eerst aan.");
    const input = z.object({ id: z.string().regex(/^aanb-[0-9a-f]{16}$/), action: z.enum(["bewaren", "afwijzen", "toewijzen"]), reason: z.string().max(500).optional(), companyId: z.string().max(80).optional() }).strict().parse(await request.json());
    try { return Response.json(await decideTender(input.id, user, input), { headers }); }
    catch (error) { const status = (error as { status?: number }).status; if (status) throw new AppError(status, (error as Error).message); throw error; }
  } catch (error) { return errorResponse(error); }
}
