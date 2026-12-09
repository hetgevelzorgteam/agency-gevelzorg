// YouTube-afdeling op de lokale klok (elke 10 minuten zolang de app draait; geen 24/7-hosting).
// 1. Publisher: post wat de poorten goedkeurden, binnen de daglimieten.
// 2. Productie: houdt een kleine voorraad klaarstaande video's aan (zie production-schedule), binnen het AI-budget.
import { runYoutubePublisher } from "./autopilot";

export async function youtubeLocalTick(now = new Date()) {
  const notes: string[] = [];
  const pub = await runYoutubePublisher(now);
  const placed = pub.results.filter(r => r.result.state === "geplaatst").length;
  if (placed) notes.push(`${placed} post(s) geplaatst`);
  try {
    const sched = await import("./production-schedule").catch(() => null);
    if (sched?.productionTick) { const p = await sched.productionTick(now); if (p?.note) notes.push(p.note); }
  } catch (error) { notes.push("productie: " + ((error as Error)?.message || "fout")); }
  return { note: notes.join(" · "), publisher: pub.status };
}
