// YouTube-studio (8 dec 2026). GET: video's, campagnes, koppelingen, lijnen en kosten uit de database.
// POST (alleen eigenaar): noodstop, automaat aan/uit, campagne activeren of pauzeren na het lezen van de brief.
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { AppError, errorResponse, requireSameOrigin } from "@/lib/security";
import { youtubeStudio } from "@/lib/youtube/studio";
import { setYoutubeAutopilot } from "@/lib/youtube/autopilot";
import { allCampaigns, saveCampaign } from "@/lib/youtube/clip-campaigns";
import { PLATFORMS } from "@/lib/youtube/publish-rules";
export const runtime = "nodejs";
const headers = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  try {
    const user = await currentUser(request.headers); if (!user) throw new AppError(401, "Meld u eerst aan.");
    return Response.json({ ...(await youtubeStudio()), canDecide: user.role === "owner" }, { headers });
  } catch (error) { return errorResponse(error); }
}

const action = z.discriminatedUnion("action", [
  z.object({ action: z.literal("noodstop"), on: z.boolean() }).strict(),
  z.object({ action: z.literal("automaat"), on: z.boolean() }).strict(),
  z.object({ action: z.literal("campagne"), id: z.string().max(80), status: z.enum(["actief", "gepauzeerd", "afgelopen"]),
    platforms: z.array(z.enum(PLATFORMS as [string, ...string[]])).max(4).optional(), minSeconds: z.number().int().min(5).max(180).optional(),
    maxSeconds: z.number().int().min(5).max(180).optional(), requiredMention: z.string().max(120).optional(), requiredTags: z.array(z.string().max(60)).max(10).optional(),
    ratePer1kUsd: z.number().min(0).max(50).optional() }).strict(),
]);

export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const user = await currentUser(request.headers); if (!user) throw new AppError(401, "Meld u eerst aan.");
    if (user.role !== "owner") throw new AppError(403, "Alleen de eigenaar.");
    const input = action.parse(await request.json());
    const by = user.email || "eigenaar";
    if (input.action === "noodstop") return Response.json(await setYoutubeAutopilot({ noodstop: input.on }, by), { headers });
    if (input.action === "automaat") return Response.json(await setYoutubeAutopilot({ enabled: input.on }, by), { headers });
    const row = (await allCampaigns()).find(c => c.data.id === input.id); if (!row) throw new AppError(404, "Campagne niet gevonden.");
    const { action: _a, id: _i, ...rest } = input;
    const blockers = await saveCampaign({ ...row.data, ...rest, platforms: (rest.platforms ?? row.data.platforms) as typeof row.data.platforms });
    return Response.json({ blockers }, { headers });
  } catch (error) { return errorResponse(error); }
}
