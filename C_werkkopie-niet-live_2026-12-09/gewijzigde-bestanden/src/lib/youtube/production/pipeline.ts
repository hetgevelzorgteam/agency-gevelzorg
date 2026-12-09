// YouTube-afdeling, productie: pijplijn B (verhaalseries) en pijplijn C (kindervideo's) van script tot bibliotheek.
// Volgorde per video: opdracht aanmaken -> script (AI, strikte JSON) -> poorten op de tekst (vóór er geld naar beeld
// gaat) -> beelden (AI, vaste stijl; bij weigering eventueel CC0/publiek domein via Openverse) -> stem per zin (vaste
// stem per serie) -> render met ffmpeg -> metingen (duur, luidheid, scènewissels) -> registerVideo (de compliance- en
// kinderpoort beslissen 'klaar' of 'geblokkeerd'). Elke betaalde aanroep loopt via het agencybudget.
import { rm, writeFile, readdir } from "node:fs/promises";
import path from "node:path";
import { kidsGate, type KidsVideo } from "../kids-themes";
import type { Platform, VideoJob } from "../publish-rules";
import { registerVideo, ensureMediaDir, type VideoRecord } from "../video-library";
import { IMAGE_MODEL, TEXT_MODEL, TTS_MODEL, type ProductionProviders, type OpenverseHit } from "./providers";
import { createVideoTask, finishVideoTask, imageBound, imageCost, speechBound, VideoLedger, RunCap, RunCapError } from "./costs";
import * as W from "./writer";
import * as M from "./media";

export type ProductionContext = {
  providers: ProductionProviders;
  cap: RunCap;
  lang: W.Lang;
  imageQuality: "low" | "medium" | "high";
  /** Use Openverse CC0/PD images when the image model refuses a prompt. */
  openverseFallback: boolean;
  testData: boolean;
  /** Largest image output seen in this run, to keep later image bounds honest. */
  observedImageOutput: number;
  log: (msg: string) => void;
};

export type Produced = { status: "klaar" | "geblokkeerd" | "gestopt"; taskId: string; title: string; record?: VideoRecord; blockers: string[]; costMicroUsd: number; file?: string; thumbnail?: string };

const NO_FACE = "No visible human faces (silhouettes, hands, backs or no people at all). No text, letters, numbers, signs, logos or watermarks anywhere in the image.";
const KIDS_LOOK = "Soft, rounded 3D cartoon picture-book style, bright friendly pastel colours, gentle light, simple clean background. Vehicles have no faces and no eyes. No people. No text, letters, numbers or logos.";

export const isBudgetStop = (e: unknown) => e instanceof RunCapError || ["BUDGET_EXCEEDED", "AGENCY_PAUSED", "TASK_PAUSED"].includes(String((e as { code?: string })?.code));

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>) {
  const out: R[] = new Array(items.length); let next = 0; let failed: unknown = null;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length && !failed) {
      const i = next++;
      try { out[i] = await fn(items[i], i); } catch (e) { failed ??= e; }
    }
  }));
  if (failed) throw failed;
  return out;
}

type Spec = {
  taskId: string; line: "verhaal" | "kids"; dims: M.Dims; sentences: W.Sentence[]; hook: string; partLabel?: string;
  title: string; description: string; tags: string[]; style: string; voice: string; voiceInstructions: string;
  platforms: Platform[]; kidsThemeId?: string; extra: Record<string, unknown>;
  /** Sentences per image (default 1). */
  perImage?: number;
};

/** Images, voice, render, measurements and registration for one scripted video. */
async function renderVideo(ctx: ProductionContext, spec: Spec, ledger: VideoLedger): Promise<Produced> {
  const id = spec.taskId;
  // Absolute paths: ffmpeg runs some steps inside the work folder, and YOUTUBE_MEDIA_DIR/AGENCY_DATA_DIR may be relative.
  const work = path.resolve(await ensureMediaDir(path.join("work", id)));
  const outDir = path.resolve(await ensureMediaDir(spec.line));
  const kids = spec.line === "kids";
  const vertical = spec.dims.height > spec.dims.width;
  const size = vertical ? "1024x1536" as const : "1536x1024" as const;
  await writeFile(path.join(work, "script.json"), JSON.stringify({ title: spec.title, hook: spec.hook, sentences: spec.sentences, style: spec.style, voice: spec.voice }, null, 2));

  // 1. Stem per zin (eerst: goedkoop, dus een fout kost hier bijna niets); de echte duur meet ffprobe.
  const speech = await mapLimit(spec.sentences, 3, async (s, i) => {
    const raw = path.join(work, `voice_${i}.wav`);
    const r = await ledger.bounded(`stem ${i + 1}`, TTS_MODEL, speechBound(s.text, spec.voiceInstructions),
      () => ctx.providers.speech({ text: s.text, voice: spec.voice, instructions: spec.voiceInstructions }));
    await writeFile(raw, r.audio);
    return M.duration(raw);
  });
  ctx.log(`  stem klaar (${speech.reduce((a, b) => a + b, 0).toFixed(1)} s gesproken)`);

  // 2. Beelden, in een vaste stijl per serie. Openverse (CC0/PD) alleen als het beeldmodel een prompt weigert.
  //    Eén beeld per `perImage` zinnen (kids: 2, rustiger tempo); het beeld volgt de eerste zin van zijn groep.
  const perImage = Math.max(1, spec.perImage ?? 1);
  const groups = Array.from({ length: Math.ceil(spec.sentences.length / perImage) }, (_, g) => spec.sentences.slice(g * perImage, (g + 1) * perImage));
  const sources: ({ kind: "ai"; model: string } | ({ kind: "openverse" } & OpenverseHit))[] = [];
  await mapLimit(groups.map(g => g[0]), 3, async (s, i) => {
    const prompt = `${s.imagePrompt}\nStyle (keep identical for every frame): ${spec.style}\n${kids ? KIDS_LOOK : NO_FACE}`;
    const file = path.join(work, `img_${i}.png`);
    try {
      const r = await ledger.bounded(`beeld ${i + 1}`, IMAGE_MODEL, imageBound(prompt, ctx.imageQuality, ctx.observedImageOutput),
        () => ctx.providers.image({ prompt, size, quality: ctx.imageQuality }), r => (r.usage ? imageCost(r.usage) : null));
      if (r.usage) ctx.observedImageOutput = Math.max(ctx.observedImageOutput, r.usage.outputTokens);
      await writeFile(file, r.png);
      sources[i] = { kind: "ai", model: r.model };
    } catch (e) {
      const refused = /moderation|safety|content.?policy/i.test((e as Error)?.message || "");
      if (isBudgetStop(e) || !refused || !ctx.openverseFallback || !ctx.providers.openverse) throw e;
      const hits = await ctx.providers.openverse(s.searchTerms, vertical ? "tall" : "wide");
      const hit = hits[0];
      if (!hit) throw e;
      const d = await fetch(hit.url, { signal: AbortSignal.timeout(60_000) });
      if (!d.ok) throw e;
      await writeFile(file, Buffer.from(await d.arrayBuffer()));
      sources[i] = { kind: "openverse", ...hit };
      ctx.log(`  beeld ${i + 1}: AI weigerde (${(e as Error).message.slice(0, 80)}), CC0/PD-beeld van Openverse gebruikt (${hit.license}).`);
    }
  });
  ctx.log(`  ${groups.length} beelden klaar`);

  // 3. Per zin: gesproken duur plus een adempauze, op hele frames. Per beeld: de som van zijn zinnen.
  const gap = kids ? 0.7 : 0.3;
  const seg = speech.map((d, i) => M.onFrame(d + gap + (i === speech.length - 1 ? 1.0 : 0)));
  const timed: M.Timed[] = []; let t = 0;
  for (let i = 0; i < seg.length; i++) { timed.push({ text: spec.sentences[i].text, start: t, speech: speech[i] }); t += seg[i]; }
  const total = t;
  const shot = groups.map((_, g) => seg.slice(g * perImage, (g + 1) * perImage).reduce((a, b) => a + b, 0));
  await mapLimit(seg, 3, (s, i) => M.padVoice(path.join(work, `voice_${i}.wav`), s, path.join(work, `v_${i}.wav`)));
  await mapLimit(shot, 2, (s, g) => M.stillSegment(path.join(work, `img_${g}.png`), s, path.join(work, `s_${g}.mp4`), spec.dims, g, kids));
  await M.concat(seg.map((_, i) => `v_${i}.wav`), "voice.wav", work);
  await M.concat(shot.map((_, g) => `s_${g}.mp4`), "video.mp4", work);
  await M.synthPad(kids ? "kids" : "story", total, path.join(work, "music.wav"));
  await writeFile(path.join(work, "subs.ass"), M.buildAss({ dims: spec.dims, sentences: timed, hook: spec.hook, hookSeconds: Math.min(2.2, total), partLabel: spec.partLabel, total, kids }));

  // 4. Eindrender en thumbnail.
  const file = `${spec.line}/${id}.mp4`, thumb = `${spec.line}/${id}.jpg`;
  await M.finalRender({ cwd: work, video: "video.mp4", voice: "voice.wav", music: "music.wav", ass: "subs.ass", out: path.join(outDir, `${id}.mp4`), targetLufs: kids ? -20 : -16, musicVolume: kids ? 0.22 : 0.3 });
  await writeFile(path.join(work, "thumb.ass"), M.thumbnailAss(spec.dims, kids ? spec.title : spec.hook, spec.partLabel));
  await M.thumbnail("img_0.png", "thumb.ass", spec.dims, path.join(outDir, `${id}.jpg`), work);

  // 5. Metingen op het eindbestand.
  const finalPath = path.join(outDir, `${id}.mp4`);
  const probe = await M.probe(finalPath);
  const loud = await M.measureLoudness(finalPath);
  const cuts = await M.measureCuts(finalPath);
  ctx.log(`  render ${probe.width}x${probe.height}, ${probe.duration.toFixed(1)} s, ${loud.integratedLufs} LUFS, ${cuts.cuts} wissels`);

  // 6. Opruimen van tussenbestanden; beelden, stem, ondertitels en script blijven als bewijs.
  for (const f of await readdir(work)) if (/^(s_|v_)\d+\.(mp4|wav)$|^(video\.mp4|voice\.wav|music\.wav)(\.txt)?$/.test(f)) await rm(path.join(work, f), { force: true });

  const text = spec.sentences.map(s => s.text).join(" ");
  const kidsData: KidsVideo | undefined = kids ? {
    themeId: spec.kidsThemeId!, title: spec.title, description: spec.description, tags: spec.tags, script: text,
    visualPrompts: spec.sentences.map(s => s.imagePrompt),
    render: { maxLoudnessLufs: loud.integratedLufs, flashesPerSecond: cuts.flashesPerSecond, durationSeconds: probe.duration },
  } : undefined;
  const job: VideoJob & { production: Record<string, unknown> } = {
    id, line: spec.line, channel: kids ? "kids" : "algemeen", title: spec.title, description: spec.description, tags: spec.tags,
    durationSeconds: Number(probe.duration.toFixed(2)), width: probe.width, height: probe.height, aiGenerated: true,
    edit: { hook: true, captions: true, context: true }, platforms: spec.platforms, kids: kidsData,
    production: {
      ...spec.extra, taskId: spec.taskId, lang: ctx.lang, models: { text: TEXT_MODEL, image: IMAGE_MODEL, tts: TTS_MODEL }, voice: spec.voice, style: spec.style,
      hook: spec.hook, partLabel: spec.partLabel ?? null, script: text, sentences: spec.sentences.length,
      sources, music: "zelf gegenereerde synth-pad (ffmpeg aevalsrc), geen licentie nodig",
      measurements: { ...loud, ...cuts, video: probe }, subtitles: `work/${id}/subs.ass`,
      cost: ledger.summary(),
    },
  };
  const record = await registerVideo({ job, file, thumbnail: thumb, costMicroUsd: ledger.totalMicroUsd, testData: ctx.testData });
  await finishVideoTask(spec.taskId, {
    ok: record.status === "klaar",
    code: record.status === "klaar" ? undefined : "POORT",
    message: record.status === "klaar"
      ? `Video klaar voor de Publisher: ${spec.title} (${probe.duration.toFixed(0)} s, USD ${(ledger.totalMicroUsd / 1e6).toFixed(3)}).`
      : `Video geblokkeerd door de poort: ${record.blockers.join("; ")}`,
    detail: { videoId: record.id, file, costMicroUsd: ledger.totalMicroUsd },
  });
  return { status: record.status === "klaar" ? "klaar" : "geblokkeerd", taskId: spec.taskId, title: spec.title, record, blockers: record.blockers, costMicroUsd: ledger.totalMicroUsd, file, thumbnail: thumb };
}

async function stop(ctx: ProductionContext, taskId: string, title: string, ledger: VideoLedger, e: unknown): Promise<Produced> {
  const msg = (e as Error)?.message || String(e);
  ctx.log(`  GESTOPT (${title}): ${msg}`);
  await finishVideoTask(taskId, { ok: false, code: isBudgetStop(e) ? "BUDGET" : "PRODUCTIE", message: "Productie gestopt: " + msg, detail: { cost: ledger.summary() } }).catch(() => undefined);
  return { status: "gestopt", taskId, title, blockers: [msg], costMicroUsd: ledger.totalMicroUsd };
}

const STORY_VOICE = { en: "onyx", nl: "onyx" } as const;
const KIDS_VOICE = { en: "coral", nl: "coral" } as const;

/** Pipeline B: one series plan, then `parts` scripted, voiced and rendered parts (vertical shorts).
 *  standalone (owner 9 Dec 2026, "losse scripts"): one self-contained story with a twist, no "Part" label. */
export async function produceStorySeries(ctx: ProductionContext, input: { premise: string; parts: number; produce?: number; standalone?: boolean }) {
  const parts = input.standalone ? 1 : Math.min(7, Math.max(3, Math.round(input.parts)));
  const produce = Math.min(parts, input.produce ?? parts);
  const results: Produced[] = [];
  let plan: W.SeriesPlan | null = null;
  const told: string[] = [];
  for (let k = 1; k <= produce; k++) {
    const taskId = await createVideoTask({ title: `${input.standalone ? "Losse verhaal-short" : "Verhaal-short " + W.partLabel(ctx.lang, k, parts)}: ${input.premise.slice(0, 80)}`, brief: `Pijplijn B. Premisse: ${input.premise}`, line: "verhaal" });
    const ledger = new VideoLedger(taskId, ctx.cap);
    let title = "";
    try {
      if (!plan) {
        const p = W.planPrompt({ premise: input.premise, parts, lang: ctx.lang });
        plan = await ledger.text("tekst serieplan", TEXT_MODEL, Buffer.byteLength(p.system + p.user), 3000,
          () => ctx.providers.writeJson<W.SeriesPlan>({ ...p, schemaName: "series_plan", schema: W.PLAN_SCHEMA, maxOutputTokens: 3000 }));
        if (plan.parts.length !== parts) plan.parts = plan.parts.slice(0, parts);
        if (plan.parts.length < parts) throw new Error(`Serieplan heeft ${plan.parts.length} delen in plaats van ${parts}.`);
        const bad = W.forbiddenNames([plan.seriesTitle, plan.logline, plan.visualStyle, ...plan.parts.map(x => x.title + " " + x.beats)].join(" "));
        if (bad.length) throw new Error("Serieplan noemt merk of franchise: " + bad.join(", "));
        ctx.log(`Serie: ${plan.seriesTitle} (${parts} delen)`);
      }
      let script: W.StoryScript | null = null; let problems: string[] = [];
      for (let attempt = 1; attempt <= 2 && !script; attempt++) {
        const p = W.partPrompt({ plan, part: k, previous: told, lang: ctx.lang });
        const user = problems.length ? p.user + `\nThe previous attempt was rejected: ${problems.join("; ")}. Fix that.` : p.user;
        const s = await ledger.text(`tekst deel ${k}${attempt > 1 ? " (2e poging)" : ""}`, TEXT_MODEL, Buffer.byteLength(p.system + user), 4000,
          () => ctx.providers.writeJson<W.StoryScript>({ system: p.system, user, schemaName: "story_part", schema: W.SCRIPT_SCHEMA, maxOutputTokens: 4000 }));
        problems = W.storyProblems(s);
        if (!problems.length) script = s;
      }
      if (!script) throw new Error("Script voldoet niet aan de regels: " + problems.join("; "));
      told.push(script.sentences.map(s => s.text).join(" "));
      const label = input.standalone ? undefined : W.partLabel(ctx.lang, k, parts);
      const clean = script.partTitle.replace(/\s*\(?(part|deel)\s*\d+\s*\/\s*\d+\)?/gi, "").trim().slice(0, 70);
      title = label ? `${clean} | ${label}` : clean;
      const disclosure = ctx.lang === "nl" ? "Fictie. Stem en beelden gemaakt met AI." : "Fiction. Narration and images made with AI.";
      const description = label ? `${script.description.trim()}\n\n${label} of "${plan.seriesTitle}". ${disclosure}` : `${script.description.trim()}\n\n${disclosure}`;
      ctx.log(`Deel ${k}: ${title} (${W.wordCount(script.sentences)} woorden, ${script.sentences.length} zinnen)`);
      results.push(await renderVideo(ctx, {
        taskId, line: "verhaal", dims: M.VERTICAL, sentences: script.sentences, hook: script.hook, partLabel: label, title, description,
        tags: [...new Set([...script.tags.map(x => x.replace(/^#/, "").trim()).filter(Boolean), "shorts", "story"])].slice(0, 12),
        style: plan.visualStyle, voice: STORY_VOICE[ctx.lang],
        voiceInstructions: `${plan.narratorTone}. Calm, low, suspenseful storyteller; clear diction; short pauses for tension.${ctx.lang === "nl" ? " Speak natural Flemish Dutch." : ""}`,
        platforms: ["youtube", "tiktok", "instagram", "facebook"],
        extra: { series: { title: plan.seriesTitle, logline: plan.logline, part: k, parts, premise: input.premise, ...(input.standalone ? { standalone: true } : {}) } },
      }, ledger));
    } catch (e) {
      results.push(await stop(ctx, taskId, title || `Deel ${k}`, ledger, e));
      break; // a series needs its parts in order: one failed part stops the rest
    }
  }
  return { plan, results };
}

/** Pipeline C: one calm learning video on a generic theme (landscape, kids channel only). */
export async function produceKidsVideo(ctx: ProductionContext, input: { themeId: string; index: number }) {
  const { theme, subject, goal } = W.pickKids(input.themeId, input.index);
  const taskId = await createVideoTask({ title: `Kindervideo ${theme.name}: ${subject}, ${goal}`, brief: `Pijplijn C. Thema ${theme.id}, onderwerp ${subject}, leerdoel ${goal}.`, line: "kids" });
  const ledger = new VideoLedger(taskId, ctx.cap);
  let title = "";
  try {
    const p = W.kidsPrompt({ theme, subject, goal, lang: ctx.lang });
    const script = await ledger.text("tekst kindervideo", TEXT_MODEL, Buffer.byteLength(p.system + p.user), 4000,
      () => ctx.providers.writeJson<W.KidsScript>({ ...p, schemaName: "kids_video", schema: W.KIDS_SCHEMA, maxOutputTokens: 4000 }));
    title = script.title.replace(/([!?])\1+/g, "$1").trim().slice(0, 70);
    const description = `${script.description.trim()}\n\n${ctx.lang === "nl" ? "Gemaakt voor kinderen. Stem en tekeningen gemaakt met AI." : "Made for kids. Voice and pictures made with AI."}`;
    const tags = [...new Set(script.tags.map(x => x.replace(/^#/, "").trim()).filter(Boolean))].slice(0, 10);
    // KINDERPOORT op de tekst, vóór er geld naar beelden en stem gaat. Na de render beslist de poort opnieuw met de metingen.
    const problems = [...W.kidsProblems(script), ...kidsGate({ themeId: theme.id, title, description, tags, script: script.sentences.map(s => s.text).join(" "), visualPrompts: script.sentences.map(s => s.imagePrompt), render: { maxLoudnessLufs: -30, flashesPerSecond: 0, durationSeconds: 60 } })];
    if (problems.length) {
      await finishVideoTask(taskId, { ok: false, code: "KINDERPOORT", message: "Kinderpoort blokkeerde het script vóór de productie: " + problems.join("; "), detail: { title, problems, cost: ledger.summary() } });
      ctx.log(`Kindervideo geblokkeerd: ${problems.join("; ")}`);
      return { status: "geblokkeerd", taskId, title, blockers: problems, costMicroUsd: ledger.totalMicroUsd } as Produced;
    }
    ctx.log(`Kindervideo: ${title} (${script.sentences.length} zinnen)`);
    return await renderVideo(ctx, {
      taskId, line: "kids", dims: M.LANDSCAPE, sentences: script.sentences, hook: script.hook, title, description, tags,
      style: `Friendly ${theme.name.toLowerCase()} world for toddlers`, voice: KIDS_VOICE[ctx.lang],
      voiceInstructions: `Warm, gentle, cheerful preschool teacher. Slow and clear, smiling voice, never loud or sudden.${ctx.lang === "nl" ? " Speak natural Flemish Dutch." : ""}`,
      platforms: ["youtube"], kidsThemeId: theme.id, perImage: 2,
      extra: { kids: { themeId: theme.id, subject, goal } },
    }, ledger);
  } catch (e) {
    return stop(ctx, taskId, title || `Kindervideo ${theme.name}`, ledger, e);
  }
}
