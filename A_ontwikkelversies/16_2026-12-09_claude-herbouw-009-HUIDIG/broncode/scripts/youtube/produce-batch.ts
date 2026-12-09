// YouTube-afdeling: één productierun. Maakt een verhaalserie van 3 delen (pijplijn B) en 2 kindervideo's met
// verschillende thema's (pijplijn C), schrijft MP4's en thumbnails onder youtubeMediaDir() en registreert ze in de
// videobibliotheek (testData=false). Elke betaalde aanroep loopt via het agencybudget; daarbovenop een runplafond.
//
//   node node_modules/tsx/dist/cli.mjs --env-file=.env.local scripts/youtube/produce-batch.ts [--limit-usd 6] [--lang en|nl] [--only story|kids]
//
// Opent de lokale database: draai dit niet terwijl de app draait (PGlite laat één proces tegelijk toe).
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { closeDatabase } from "../../src/lib/db";
import { aiSpend } from "../../src/lib/budget";
import { ensureMediaDir, youtubeMediaDir } from "../../src/lib/youtube/video-library";
import { openAiProviders, TEXT_MODEL, IMAGE_MODEL, TTS_MODEL } from "../../src/lib/youtube/production/providers";
import { RunCap, ensureYoutubeTeam } from "../../src/lib/youtube/production/costs";
import { produceStorySeries, produceKidsVideo, isBudgetStop, type Produced, type ProductionContext } from "../../src/lib/youtube/production/pipeline";
import { STORY_PREMISES, type Lang } from "../../src/lib/youtube/production/writer";

function arg(name: string, fallback: string) {
  const i = process.argv.indexOf("--" + name);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const usd = (micro: number) => "USD " + (micro / 1e6).toFixed(3);

async function main() {
  if (!process.env.OPENAI_API_KEY) { console.log("Koppeling nodig: OPENAI_API_KEY ontbreekt. Niets gedaan."); return; }
  const limitUsd = Math.min(6, Math.max(0.5, Number(arg("limit-usd", "5.5"))));
  const lang = (arg("lang", "en") === "nl" ? "nl" : "en") as Lang;
  const day = Math.floor(Date.now() / 86_400_000);
  const only = arg("only", "all"); // all | story | kids (e.g. after a budget stop)

  await ensureYoutubeTeam();
  const before = await aiSpend();
  console.log(`Start: maand ${usd(before.monthMicroUsd)}, laatste uur ${usd(before.hourMicroUsd)}, runplafond USD ${limitUsd.toFixed(2)}.`);
  console.log(`Modellen: tekst ${TEXT_MODEL}, beeld ${IMAGE_MODEL}, stem ${TTS_MODEL}. Taal: ${lang}. Media: ${youtubeMediaDir()}`);
  if (before.reached || before.braking) { console.log("Budget laat nu geen nieuwe aanroepen toe (maandlimiet of noodrem). Niets gedaan."); return; }

  const ctx: ProductionContext = {
    providers: openAiProviders(), cap: new RunCap(Math.round(limitUsd * 1e6)), lang, imageQuality: "medium",
    openverseFallback: true, testData: false, observedImageOutput: 0, log: m => console.log(m),
  };
  const results: Produced[] = [];
  let stopped = false;

  const premise = STORY_PREMISES[day % STORY_PREMISES.length];
  if (only !== "kids") try {
    console.log(`\nPijplijn B: ${premise}`);
    const story = await produceStorySeries(ctx, { premise, parts: 3 });
    results.push(...story.results);
    stopped = story.results.some(r => r.status === "gestopt" && /Runplafond|budget|noodrem|maandlimiet/i.test(r.blockers.join(" ")));
  } catch (e) { console.log("Pijplijn B mislukt: " + (e as Error).message); stopped = isBudgetStop(e); }

  const kids = [{ themeId: "werfvoertuigen", index: 1 }, { themeId: "dieren", index: 0 }];
  for (const k of only === "story" ? [] : kids) {
    if (stopped) { console.log(`Overgeslagen (budget): kindervideo ${k.themeId}`); continue; }
    console.log(`\nPijplijn C: ${k.themeId}`);
    const r = await produceKidsVideo(ctx, k);
    results.push(r);
    if (r.status === "gestopt" && /Runplafond|budget|noodrem|maandlimiet/i.test(r.blockers.join(" "))) stopped = true;
  }

  const after = await aiSpend();
  console.log("\nResultaat:");
  for (const r of results) console.log(`  [${r.status}] ${r.title} | ${r.file ?? "geen bestand"} | ${usd(r.costMicroUsd)}${r.blockers.length ? " | " + r.blockers.join("; ") : ""}`);
  console.log(`Run totaal ${usd(ctx.cap.booked)} (plafond USD ${limitUsd.toFixed(2)}); maand nu ${usd(after.monthMicroUsd)}.`);
  const dir = await ensureMediaDir("runs");
  const report = path.join(dir, `batch-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  await writeFile(report, JSON.stringify({ at: new Date().toISOString(), lang, limitUsd, bookedMicroUsd: ctx.cap.booked, results: results.map(r => ({ status: r.status, title: r.title, taskId: r.taskId, file: r.file ?? null, thumbnail: r.thumbnail ?? null, costMicroUsd: r.costMicroUsd, blockers: r.blockers })) }, null, 2));
  console.log("Verslag: " + report);
}

main().catch(e => { console.error("Run mislukt: " + ((e as Error)?.message || e)); process.exitCode = 1; }).finally(() => closeDatabase());
