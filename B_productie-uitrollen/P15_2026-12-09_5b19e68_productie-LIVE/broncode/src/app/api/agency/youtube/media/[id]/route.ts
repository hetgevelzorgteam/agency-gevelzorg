// Video's en thumbnails van de YouTube-studio, alleen voor aangemelde gebruikers, met Range voor de videospeler.
// Het pad komt uit de database (nooit uit de URL), zodat er geen bestand buiten de YouTube-map gelezen kan worden.
import { open, stat } from "node:fs/promises";
import path from "node:path";
import { currentUser } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/security";
import { getVideo, youtubeMediaDir } from "@/lib/youtube/video-library";
export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await currentUser(request.headers); if (!user) throw new AppError(401, "Meld u eerst aan.");
    const { id } = await context.params;
    const v = await getVideo(id); if (!v) throw new AppError(404, "Video niet gevonden.");
    const thumb = new URL(request.url).searchParams.get("thumb") === "1";
    const rel = thumb ? v.thumbnail : v.file; if (!rel) throw new AppError(404, "Geen thumbnail.");
    const root = path.resolve(youtubeMediaDir()), file = path.resolve(root, rel);
    if (!file.startsWith(root + path.sep)) throw new AppError(400, "Ongeldig pad.");
    const size = (await stat(file)).size;
    const type = thumb ? (rel.endsWith(".png") ? "image/png" : "image/jpeg") : "video/mp4";
    const range = /bytes=(\d*)-(\d*)/.exec(request.headers.get("range") || "");
    let start = 0, end = size - 1, status = 200;
    if (range && !thumb) { start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2])); end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : range[1] ? Math.min(size - 1, start + 4_194_303) : size - 1; status = 206; }
    if (start > end || start >= size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    const fh = await open(file, "r"); const buf = Buffer.alloc(end - start + 1); await fh.read(buf, 0, buf.length, start); await fh.close();
    return new Response(buf, { status, headers: { "Content-Type": type, "Content-Length": String(buf.length), "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=300",
      ...(status === 206 ? { "Content-Range": `bytes ${start}-${end}/${size}` } : {}) } });
  } catch (error) { return errorResponse(error); }
}
