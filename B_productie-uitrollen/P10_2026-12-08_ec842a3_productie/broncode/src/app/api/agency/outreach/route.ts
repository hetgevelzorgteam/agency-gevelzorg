// Owner switch for autonomous B2B mail. A static segment, so it takes precedence over the [...path] catch-all.
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { AppError, errorResponse, requireSameOrigin } from "@/lib/security";
import { assertAutomationAllowed } from "@/lib/recovery-import";
import { setAutoOutreachPolicy, autoOutreachStatus } from "@/lib/auto-outreach";
import { AUTO_OUTREACH_MAX_PER_DAY } from "@/lib/communications";
export const runtime = "nodejs";
const headers = { "Cache-Control": "no-store" };
export async function GET(request: Request) {
  try {
    const user = await currentUser(request.headers); if (!user) throw new AppError(401, "Meld u eerst aan.");
    return Response.json(await autoOutreachStatus(), { headers });
  } catch (error) { return errorResponse(error); }
}
export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const user = await currentUser(request.headers); if (!user) throw new AppError(401, "Meld u eerst aan.");
    if (user.role !== "owner") throw new AppError(403, "Alleen de eigenaar mag zelfstandige verzending wijzigen.");
    const input = z.object({ enabled: z.boolean(), dailyLimit: z.number().int().min(0).max(AUTO_OUTREACH_MAX_PER_DAY), autoReplies: z.boolean() }).strict().parse(await request.json());
    if (input.enabled) await assertAutomationAllowed("outbound");
    await setAutoOutreachPolicy(input, user.id);
    return Response.json(await autoOutreachStatus(), { headers });
  } catch (error) { return errorResponse(error); }
}
