import { publicStatus, detailedStatus, statusTokenMatches } from "@/lib/status";
import { classifyDatabaseError } from "@/lib/db-health";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
// GET /api/status — read-only. Detail tier only with "Authorization: Bearer <AGENCY_STATUS_TOKEN>".
export async function GET(request: Request) {
  const auth = statusTokenMatches(request.headers.get("authorization"));
  if (auth === "invalid") return Response.json({ error: "Niet toegestaan." }, { status: 401, headers });
  const base = await publicStatus(auth === "valid" ? "included" : "none");
  if (base.database !== "ok") return Response.json(base, { status: 503, headers: { ...headers, "Retry-After": "600" } });
  if (auth !== "valid") return Response.json(base, { headers });
  try { return Response.json({ ...base, details: await detailedStatus() }, { headers }); }
  catch (error) {
    // Never echo internal messages; the public part already says whether the database is reachable.
    const kind = classifyDatabaseError(error);
    return Response.json({ ...base, database: kind ? (kind === "quota" ? "quota" : "unavailable") : base.database, detail: "none", detailError: "Details konden niet worden opgehaald." }, { status: kind ? 503 : 500, headers });
  }
}
