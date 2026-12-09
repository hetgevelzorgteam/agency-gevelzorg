// Owner decision: may this local recovery copy send mail? Recorded with date and actor; reversible.
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { AppError, errorResponse, requireSameOrigin } from "@/lib/security";
import { setRecoveryOutbound } from "@/lib/recovery-import";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const user = await currentUser(request.headers); if (!user) throw new AppError(401, "Meld u eerst aan.");
    if (user.role !== "owner") throw new AppError(403, "Alleen de eigenaar beslist hierover.");
    const input = z.object({ allow: z.boolean(), reason: z.string().trim().min(10).max(1000) }).strict().parse(await request.json());
    return Response.json(await setRecoveryOutbound(input.allow, user.id, input.reason), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
