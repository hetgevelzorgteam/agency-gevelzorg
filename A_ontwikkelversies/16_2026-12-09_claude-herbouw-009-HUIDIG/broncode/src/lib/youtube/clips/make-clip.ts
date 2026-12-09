// YouTube-afdeling, pijplijn A, stap A3 tot A7: van bronfragment tot een video in de bibliotheek.
//   1. stuk kiezen binnen de campagnelengte (einde behouden: piek en reactie);
//   2. geluid van dat stuk transcriberen (inplugbaar, standaard OpenAI whisper-1, met tijd per woord);
//   3. hook en titel (inplugbaar; standaard zonder AI);
//   4. ondertitels (ASS) + verticale montage + miniatuur;
//   5. VideoJob (line 'clip') en registerVideo(): de compliance-poort beslist 'klaar' of 'geblokkeerd'.
// Zonder transcript komen er geen woordondertitels, dan staat edit.captions op false en blokkeert de poort.
import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ClipCampaign } from "../clip-campaigns";
import type { VideoJob } from "../publish-rules";
import { registerVideo, youtubeMediaDir } from "../video-library";
import { buildAss, HOOK_SECONDS } from "./captions";
import { chooseCut, extractAudio, renderVertical, thumbnail } from "./montage";
import type { SourceFragment } from "./rolling-buffer";
import { openAiTranscriber, type Transcriber, type Transcript } from "./transcribe";

export type HookWriter = (input: { campaign: ClipCampaign; transcript: Transcript | null }) => Promise<{ hook: string; title: string }> | { hook: string; title: string };

/** No-AI fallback. Honest and generic: never promises something the clip does not show. */
export const plainHook: HookWriter = ({ campaign, transcript }) => {
  const first = transcript?.text.split(/(?<=[.!?])\s/)[0]?.trim() ?? "";
  const title = first.length >= 12 && first.length <= 80 ? first : `${campaign.streamer} live moment`;
  return { hook: "Wait for it…", title };
};

export function clipDescription(campaign: ClipCampaign, title: string) {
  const source = `https://www.twitch.tv/${campaign.streamer.toLowerCase().replace(/^@/, "")}`;
  return [title, "", `Full stream: ${source}`, campaign.requiredMention, campaign.requiredTags.join(" ")].filter(s => s !== undefined).join("\n").trim();
}

export function clipTags(campaign: ClipCampaign) {
  const seen = new Set<string>(); const out: string[] = [];
  for (const t of [...campaign.requiredTags, "#shorts"]) { const k = t.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push(t); } }
  return out;
}

export type MakeClipInput = {
  campaign: ClipCampaign;
  fragment: SourceFragment;
  transcriber?: Transcriber;
  hookWriter?: HookWriter;
  language?: string;
  testData?: boolean;
  id?: string;
};

export type MakeClipResult =
  | { ok: true; video: Awaited<ReturnType<typeof registerVideo>>; transcriptReason: string | null }
  | { ok: false; reason: string };

export async function makeClip(input: MakeClipInput): Promise<MakeClipResult> {
  const { campaign, fragment } = input;
  const cut = chooseCut(fragment, campaign);
  if (!cut.ok) return { ok: false, reason: cut.reason };

  const id = input.id ?? randomUUID();
  const root = youtubeMediaDir();
  const workDir = path.join(root, "work", id);
  const clipsDir = path.join(root, "clips");
  await mkdir(workDir, { recursive: true });
  await mkdir(clipsDir, { recursive: true });
  try {
    const audio = path.join(workDir, "audio.mp3");
    await extractAudio(fragment.file, cut.startSec, cut.durationSec, audio);
    const tr = await (input.transcriber ?? openAiTranscriber())(audio, { durationSec: cut.durationSec, language: input.language });
    const transcript = tr.ok ? tr.transcript : null;
    const words = transcript?.words ?? [];

    const { hook, title } = await (input.hookWriter ?? plainHook)({ campaign, transcript });
    await writeFile(path.join(workDir, "subs.ass"), buildAss({ durationSec: cut.durationSec, hook, mention: campaign.requiredMention, words }), "utf8");

    const outRel = path.posix.join("clips", `${id}.mp4`);
    const thumbRel = path.posix.join("clips", `${id}.jpg`);
    const probed = await renderVertical({ source: fragment.file, startSec: cut.startSec, durationSec: cut.durationSec, assFile: "subs.ass", workDir, out: path.join(root, outRel) });
    await thumbnail(path.join(root, outRel), Math.min(HOOK_SECONDS / 2, probed.durationSec / 2), path.join(root, thumbRel));

    const job: VideoJob = {
      id, line: "clip", channel: "algemeen",
      title: title.slice(0, 100),
      description: clipDescription(campaign, title),
      tags: clipTags(campaign),
      durationSeconds: Math.round(probed.durationSec * 10) / 10,
      width: probed.width, height: probed.height,
      aiGenerated: false,
      edit: { hook: hook.trim().length > 0, captions: words.length > 0, context: hook.trim().length > 0 },
      platforms: [...campaign.platforms],
      campaign,
    };
    const video = await registerVideo({ job, file: outRel, thumbnail: thumbRel, costMicroUsd: tr.costMicroUsd, testData: input.testData });
    return { ok: true, video, transcriptReason: tr.ok ? null : tr.reason };
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}
