// KBO-bedrijvenregister: stand opvragen (aangemelde gebruiker) en een inlading starten (alleen de eigenaar).
// De inlading leest uitsluitend de vaste lokale map naast de database; er wordt geen pad uit het verzoek gebruikt.
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { AppError, errorResponse, requireSameOrigin } from "@/lib/security";
import { assertAutomationAllowed } from "@/lib/recovery-import";
import { kboStatus, startKboImport, findKboExtract, kboFinderRound } from "@/lib/kbo";
export const runtime = "nodejs";
export const maxDuration = 300;
const headers = { "Cache-Control": "no-store" };
export async function GET(request: Request) {
  try {
    const user = await currentUser(request.headers); if (!user) throw new AppError(401, "Meld u eerst aan.");
    const status = await kboStatus();
    return Response.json({ ...status, extractReady: Boolean(await findKboExtract()), folder: user.role === "owner" ? status.folder : undefined }, { headers });
  } catch (error) { return errorResponse(error); }
}
export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const user = await currentUser(request.headers); if (!user) throw new AppError(401, "Meld u eerst aan.");
    if (user.role !== "owner") throw new AppError(403, "Alleen de eigenaar mag het register inlezen.");
    const input = z.object({ action: z.enum(["import", "finder"]) }).strict().parse(await request.json());
    await assertAutomationAllowed("internal");
    if (input.action === "import") return Response.json(await startKboImport(user.id), { headers });
    return Response.json(await kboFinderRound(), { headers });
  } catch (error) { return errorResponse(error); }
}
