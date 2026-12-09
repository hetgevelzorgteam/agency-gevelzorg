// Pijplijn A (campagneclips): chatlezer, herverbinden, rolbuffer, montage en register. Geen netwerk, geen AI-kosten:
// de transcriber en de WebSocket zijn nep, de video komt uit ffmpeg zelf (testsrc + sine).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, readdir, mkdir, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { closeDatabase } from "../src/lib/db";
import type { ClipCampaign } from "../src/lib/youtube/clip-campaigns";
import { getVideo } from "../src/lib/youtube/video-library";
import { MomentDetector } from "../src/lib/youtube/moment-score";
import { parseIrcLine, parseIrcFrame, TwitchChatReader, backoffMs, normaliseChannel, type SocketLike, type Timers, type ReaderEvent, type TwitchChatMessage } from "../src/lib/youtube/clips/twitch-chat";
import { MomentEngine, anonymiseChat } from "../src/lib/youtube/clips/stream-watcher";
import { kickChatStatus } from "../src/lib/youtube/clips/kick-chat";
import { SegmentBuffer, RollingRecorder, parseSegmentList, runFfmpeg, staticResolver, KEEP_MS } from "../src/lib/youtube/clips/rolling-buffer";
import { buildAss, groupWords, assTime } from "../src/lib/youtube/clips/captions";
import { chooseCut, ffprobe } from "../src/lib/youtube/clips/montage";
import { makeClip } from "../src/lib/youtube/clips/make-clip";
import { openAiTranscriber, cleanWords, scrub, dropNonSpeech, type Transcriber } from "../src/lib/youtube/clips/transcribe";

let tmp = "";
before(async () => {
  tmp = await mkdtemp(path.join(tmpdir(), "agency-clips-"));
  process.env.AGENCY_DATA_DIR = path.join(tmp, "postgres");
  process.env.YOUTUBE_MEDIA_DIR = path.join(tmp, "youtube");
  process.env.DATABASE_URL = "";
});
after(async () => { await closeDatabase(); });

const campaign = (o: Partial<ClipCampaign> = {}): ClipCampaign => ({
  id: "c-test", source: "content-rewards", streamer: "TestStreamer", url: "https://contentrewards.com/c/test",
  ratePer1kUsd: 1, maxPerClipUsd: 150, budgetLeftUsd: 5000, platforms: ["youtube", "tiktok"],
  minSeconds: 10, maxSeconds: 15, requiredMention: "@TestStreamer", requiredTags: ["#teststreamer"],
  description: "Clip the funniest moments", status: "actief", ...o,
});

// ---------- IRC-parsing ----------

test("irc: PRIVMSG met tags, ontsnapte waarden, prefix en tekst met dubbele punten", () => {
  const m = parseIrcLine("@badge-info=;display-name=Kijker_1;user-id=123;tmi-sent-ts=1700000000000;system-msg=hallo\\sdaar\\:ok :kijker_1!kijker_1@kijker_1.tmi.twitch.tv PRIVMSG #jynxzi :KEKW no way: he did it\r\n");
  assert.ok(m);
  assert.equal(m.command, "PRIVMSG");
  assert.equal(m.nick, "kijker_1");
  assert.equal(m.tags["display-name"], "Kijker_1");
  assert.equal(m.tags["user-id"], "123");
  assert.equal(m.tags["system-msg"], "hallo daar;ok");
  assert.equal(m.tags["badge-info"], "");
  assert.deepEqual(m.params, ["#jynxzi", "KEKW no way: he did it"]);
  assert.equal(m.trailing, "KEKW no way: he did it");
});

test("irc: PING, numerieke antwoorden en meerdere regels per frame", () => {
  assert.deepEqual(parseIrcLine("PING :tmi.twitch.tv"), { tags: {}, prefix: null, nick: null, command: "PING", params: ["tmi.twitch.tv"], trailing: "tmi.twitch.tv" });
  const frame = ":tmi.twitch.tv 001 justinfan123 :Welcome, GLHF!\r\n:tmi.twitch.tv CAP * ACK :twitch.tv/tags twitch.tv/commands\r\n\r\n:justinfan123!justinfan123@justinfan123.tmi.twitch.tv JOIN #jynxzi\r\n";
  const ms = parseIrcFrame(frame);
  assert.deepEqual(ms.map(m => m.command), ["001", "CAP", "JOIN"]);
  assert.equal(ms[2].nick, "justinfan123");
  assert.deepEqual(ms[2].params, ["#jynxzi"]);
  assert.equal(parseIrcLine("   "), null);
  assert.equal(normaliseChannel("https://www.twitch.tv/Jynxzi"), "jynxzi");
  assert.throws(() => normaliseChannel("bad name!"));
});

// ---------- herverbinden ----------

class FakeSocket implements SocketLike {
  sent: string[] = []; closed = false;
  onopen: ((ev: unknown) => void) | null = null;
  onmessage: ((ev: { data: unknown }) => void) | null = null;
  onclose: ((ev: unknown) => void) | null = null;
  onerror: ((ev: unknown) => void) | null = null;
  constructor(readonly url: string) {}
  send(d: string) { this.sent.push(d); }
  close() { this.closed = true; }
  serverSays(text: string) { this.onmessage?.({ data: text }); }
  serverCloses() { this.onclose?.({}); }
}

class FakeClock implements Timers {
  t = 1_000_000; private q: { at: number; fn: () => void; id: number }[] = []; private n = 0;
  now = () => this.t;
  setTimeout = (fn: () => void, ms: number) => { const id = ++this.n; this.q.push({ at: this.t + ms, fn, id }); return id; };
  clearTimeout = (h: unknown) => { this.q = this.q.filter(x => x.id !== h); };
  advance(ms: number) {
    const end = this.t + ms;
    for (;;) {
      this.q.sort((a, b) => a.at - b.at);
      const next = this.q[0];
      if (!next || next.at > end) break;
      this.q.shift(); this.t = next.at; next.fn();
    }
    this.t = end;
  }
}

test("herverbinden: anoniem alleen lezen, PONG op PING, backoff 1-2-4 s, RECONNECT en time-out, stop is definitief", () => {
  const sockets: FakeSocket[] = [];
  const clock = new FakeClock();
  const got: TwitchChatMessage[] = [];
  const events: ReaderEvent[] = [];
  const r = new TwitchChatReader("#Jynxzi", { onMessage: m => got.push(m), onEvent: e => events.push(e) },
    { socketFactory: url => { const s = new FakeSocket(url); sockets.push(s); return s; }, timers: clock, random: () => 0.5, idleTimeoutMs: 360_000 });
  r.start();
  assert.equal(sockets.length, 1);
  assert.equal(sockets[0].url, "wss://irc-ws.chat.twitch.tv:443");
  sockets[0].onopen?.({});
  assert.deepEqual(sockets[0].sent.slice(0, 2), ["CAP REQ :twitch.tv/tags twitch.tv/commands", "PASS SCHMOOPIIE"]);
  assert.match(sockets[0].sent[2], /^NICK justinfan\d+$/);
  assert.equal(sockets[0].sent[3], "JOIN #jynxzi");
  assert.ok(!sockets[0].sent.some(s => s.startsWith("PRIVMSG")), "de lezer schrijft nooit in de chat");

  sockets[0].serverSays(":justinfan5!justinfan5@justinfan5.tmi.twitch.tv JOIN #jynxzi\r\n");
  assert.equal(r.state, "verbonden");
  sockets[0].serverSays("@user-id=42 :fan!fan@fan.tmi.twitch.tv PRIVMSG #jynxzi :LUL\r\nPING :tmi.twitch.tv\r\n");
  assert.deepEqual(got.map(g => [g.user, g.text, g.channel, g.at]), [["42", "LUL", "jynxzi", clock.t]]);
  assert.equal(sockets[0].sent.at(-1), "PONG :tmi.twitch.tv");

  // 1) connection drops: wait 1 s (random 0.5 -> exactly the base), then a new socket.
  sockets[0].serverCloses();
  assert.equal(r.state, "wachten");
  clock.advance(999); assert.equal(sockets.length, 1);
  clock.advance(1); assert.equal(sockets.length, 2);
  // 2) the new socket fails before JOIN: the wait doubles to 2 s.
  sockets[1].serverCloses();
  clock.advance(1999); assert.equal(sockets.length, 2);
  clock.advance(1); assert.equal(sockets.length, 3);
  // 3) this one works (JOIN echo resets the backoff), then Twitch sends RECONNECT: back to 1 s.
  sockets[2].onopen?.({});
  sockets[2].serverSays(":justinfan5!justinfan5@justinfan5.tmi.twitch.tv JOIN #jynxzi");
  sockets[2].serverSays(":tmi.twitch.tv RECONNECT");
  assert.ok(sockets[2].closed);
  clock.advance(1000); assert.equal(sockets.length, 4);
  // 4) silence for 6 minutes = dead connection.
  sockets[3].onopen?.({});
  sockets[3].serverSays(":justinfan5!justinfan5@justinfan5.tmi.twitch.tv JOIN #jynxzi");
  clock.advance(360_000);
  assert.ok(sockets[3].closed, "time-out sluit de stille verbinding");
  assert.ok(events.some(e => e.type === "reconnect" && /time-out/.test(e.reason)));
  clock.advance(1000); assert.equal(sockets.length, 5);
  assert.equal(r.reconnects, 4);
  // stop: no more reconnects, whatever happens.
  r.stop();
  sockets[4].serverCloses();
  clock.advance(120_000);
  assert.equal(sockets.length, 5);
  assert.equal(r.state, "gestopt");
});

test("backoff: verdubbelt tot hoogstens 60 s, met ±20% spreiding", () => {
  assert.deepEqual([0, 1, 2, 3].map(a => backoffMs(a, () => 0.5)), [1000, 2000, 4000, 8000]);
  assert.equal(backoffMs(30, () => 0.5), 60_000);
  assert.equal(backoffMs(0, () => 0), 800);
  assert.equal(backoffMs(0, () => 1), 1200);
});

// ---------- momenten uit chat ----------

test("momentmotor: een echte golf geeft één moment met chatfragment zonder gebruikersnamen", () => {
  const e = new MomentEngine("teststreamer", new MomentDetector());
  const t0 = 1_700_000_000_000;
  let moment = null as ReturnType<MomentEngine["tick"]>["moment"];
  for (let s = 0; s < 140; s++) {
    const wave = s >= 120 && s < 132;
    const n = wave ? 40 : 3;
    for (let u = 0; u < n; u++) e.add({ at: t0 + s * 1000 + u, user: (wave ? "fan" : "kijker") + ((s * 7 + u) % 50), text: wave ? (u % 4 ? "KEKW @Kijker_12 no way" : "clip it") : "gg" });
    const r = e.tick(t0 + s * 1000 + 999);
    if (r.moment) { assert.equal(moment, null, "maar één moment per golf"); moment = r.moment; }
  }
  assert.ok(moment, "golf moet een moment geven");
  assert.ok(moment.score >= 70);
  assert.equal(moment.clipEnd - moment.clipStart, 60_000);
  assert.ok(moment.chat.length > 0 && moment.chat.length <= 25);
  assert.ok(moment.chat.every(c => !/kijker_12|fan\d/i.test(c)), "geen gebruikersnamen in het fragment");
  assert.equal(anonymiseChat("@SomeOne  zo grappig"), "@… zo grappig");
});

test("kick: Koppeling nodig met de reden, geen niet-officiële bron", () => {
  const k = kickChatStatus({});
  assert.equal(k.label, "Koppeling nodig");
  assert.match(k.reasons.join(" "), /OAuth/);
  assert.match(k.reasons.join(" "), /niet officieel/);
});

// ---------- rolbuffer ----------

test("rolbuffer: segmenten ouder dan 180 s verdwijnen van schijf, recente blijven", async () => {
  const dir = path.join(tmp, "buffer-prune");
  await mkdir(dir, { recursive: true });
  const buf = new SegmentBuffer(dir);
  const now = 10_000_000;
  for (let i = 0; i < 40; i++) {
    const file = `seg-${String(i).padStart(3, "0")}.ts`;
    await writeFile(path.join(dir, file), "x");
    buf.add({ file, startMs: now - (40 - i) * 6000, endMs: now - (39 - i) * 6000 });
  }
  const removed = await buf.prune(now);
  const left = await readdir(dir);
  assert.equal(buf.segments.length, left.length);
  assert.ok(removed > 0);
  assert.ok(buf.segments.every(s => s.endMs >= now - KEEP_MS));
  assert.ok(buf.segments.length * 6000 <= KEEP_MS + 6000, "hoogstens ~180 s bewaard");
  assert.ok(buf.covers(now - 170_000, now));
  assert.ok(buf.covers(now - 200_000, now), "begin al weg: korter, maar piek en reactie zijn er");
  assert.ok(!buf.covers(now - 400_000, now - 300_000), "helemaal ouder dan de buffer kan niet meer");
  assert.ok(!buf.covers(now - 60_000, now + 5_000), "reactie nog niet opgenomen");
  assert.deepEqual(parseSegmentList("seg-000.ts,0.000,6.006\nkapot\nseg-001.ts,6.006,12.012\n"), [
    { file: "seg-000.ts", start: 0, end: 6.006 }, { file: "seg-001.ts", start: 6.006, end: 12.012 }]);
});

test("opnemer: zonder campagne, met geblokkeerde campagne of zonder officiële bron wordt er niet opgenomen", async () => {
  const dir = path.join(tmp, "rec-refuse");
  assert.equal((await new RollingRecorder("teststreamer", null, { dir }).start()).state, "geen_campagne");
  const casino = await new RollingRecorder("teststreamer", campaign({ description: "slots and roulette" }), { dir }).start();
  assert.equal(casino.state, "geen_campagne");
  const other = await new RollingRecorder("andere", campaign(), { dir }).start();
  assert.equal(other.state, "geen_campagne");
  const noSource = await new RollingRecorder("teststreamer", campaign(), { dir }).start();
  assert.equal(noSource.state, "koppeling_nodig");
  assert.equal(noSource.label, "Koppeling nodig");
  assert.equal((await new RollingRecorder("teststreamer", campaign(), { dir, resolver: staticResolver({ teststreamer: "http://x/a.m3u8" }) }).start()).state, "koppeling_nodig", "alleen https");
});

// ---------- opname + montage + register (echte ffmpeg) ----------

/** A 30 s test stream as local HLS: testsrc (16:9) + a sine tone, like a live source. */
async function makeHls(dir: string) {
  await mkdir(dir, { recursive: true });
  await runFfmpeg("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error",
    "-f", "lavfi", "-i", "testsrc=size=1280x720:rate=30", "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000", "-t", "30",
    "-c:v", "libx264", "-preset", "ultrafast", "-g", "30", "-c:a", "aac", "-f", "hls", "-hls_time", "2", "-hls_playlist_type", "vod", "stream.m3u8"], { cwd: dir });
  return path.join(dir, "stream.m3u8");
}

const fakeTranscriber: Transcriber = async (_file, { durationSec }) => {
  const words = "no way he actually hit that shot what a play".split(" ").map((w, i) => ({ word: w, start: 1 + i * 0.6, end: 1.5 + i * 0.6 }));
  return { ok: true, costMicroUsd: 0, transcript: { text: words.map(w => w.word).join(" "), words: cleanWords(words, durationSec), model: "nep", costMicroUsd: 0 } };
};

test("opname -> bronfragment -> 1080x1920-clip binnen de campagnelengte -> register met testData", { timeout: 400_000 }, async () => {
  const hls = await makeHls(path.join(tmp, "hls"));
  const recDir = path.join(tmp, "rec");
  let clock = 2_000_000_000_000;
  const rec = new RollingRecorder("TestStreamer", campaign(), { dir: recDir, resolver: async () => ({ ok: true, url: hls, source: "test-HLS" }), now: () => clock, pollMs: 60_000 });
  const st = await rec.start();
  assert.equal(st.state, "opname");
  assert.equal(await rec.exited, 0, "ffmpeg segmenteert de HLS-bron zonder fout");
  // Pretend the segments finished one by one, 6 s apart, as on a live stream.
  const list = parseSegmentList(await import("node:fs/promises").then(f => f.readFile(path.join(recDir, "segments.csv"), "utf8")));
  assert.ok(list.length >= 4, `segmenten: ${list.length}`);
  for (const s of list) { clock += (s.end - s.start) * 1000; await rec.buffer.prune(clock); rec.buffer.add({ file: s.file, startMs: clock - (s.end - s.start) * 1000, endMs: clock }); }
  const total = rec.buffer.segments[rec.buffer.segments.length - 1].endMs - rec.buffer.segments[0].startMs;
  assert.ok(Math.abs(total - 30_000) < 1500, `buffer ${total} ms`);

  // A moment whose window (45 s before, 15 s after) is longer than the buffer: we get what is there.
  const peak = clock - 8_000;
  const frag = await rec.fragmentFor({ peakAt: peak, score: 88, clipStart: peak - 45_000, clipEnd: peak + 7_000 }, path.join(recDir, "fragment.ts"));
  assert.ok(frag, "fragment uit de buffer");
  const fp = await ffprobe(frag.file);
  assert.ok(fp.durationSec > 25, `fragment ${fp.durationSec}s`);
  rec.stop();

  const ok = await makeClip({ campaign: campaign(), fragment: frag, transcriber: fakeTranscriber, testData: true, id: "clip-test-ok" });
  assert.ok(ok.ok, ok.ok ? "" : ok.reason);
  const v = ok.video;
  assert.equal(v.status, "klaar", `geblokkeerd: ${v.blockers.join("; ")}`);
  assert.equal(v.test_data, true);
  assert.equal(v.line, "clip");
  assert.equal(v.file, "clips/clip-test-ok.mp4");
  const out = await ffprobe(path.join(process.env.YOUTUBE_MEDIA_DIR!, v.file));
  assert.equal(out.width, 1080);
  assert.equal(out.height, 1920);
  assert.equal(out.videoCodec, "h264");
  assert.ok(out.hasAudio);
  assert.ok(out.durationSec >= 10 && out.durationSec <= 15, `duur ${out.durationSec}`);
  assert.ok(Math.abs(out.durationSec - 14.75) < 0.15, `duur ${out.durationSec} hoort 14,75 s (max 15 min marge)`);
  assert.equal(v.job.durationSeconds, Math.round(out.durationSec * 10) / 10);
  assert.ok(v.job.description.includes("@TestStreamer"));
  assert.ok(v.job.tags.includes("#teststreamer"));
  assert.deepEqual(v.job.edit, { hook: true, captions: true, context: true });
  assert.ok((await stat(path.join(process.env.YOUTUBE_MEDIA_DIR!, v.thumbnail!))).size > 1000, "miniatuur");
  assert.ok(!(await readdir(process.env.YOUTUBE_MEDIA_DIR!)).includes("work") || (await readdir(path.join(process.env.YOUTUBE_MEDIA_DIR!, "work"))).length === 0, "werkmap opgeruimd");

  // Without a transcript: rendered, but the gate blocks it (no word captions = not enough own input).
  const none: Transcriber = async () => ({ ok: false, reason: "Koppeling nodig: geen OPENAI_API_KEY ingesteld.", costMicroUsd: 0 });
  const blocked = await makeClip({ campaign: campaign(), fragment: frag, transcriber: none, testData: true, id: "clip-test-blocked" });
  assert.ok(blocked.ok);
  assert.equal(blocked.video.status, "geblokkeerd");
  assert.equal(blocked.video.job.edit.captions, false);
  assert.match(blocked.video.blockers.join(), /eigen inbreng/);
  assert.match(blocked.transcriptReason ?? "", /Koppeling nodig/);
  assert.equal((await getVideo("clip-test-blocked"))?.test_data, true);

  // A campaign that wants longer clips than the source has: refused before rendering.
  const tooShort = await makeClip({ campaign: campaign({ minSeconds: 45, maxSeconds: 60 }), fragment: { ...frag, startSec: 0, endSec: 20 }, transcriber: fakeTranscriber, testData: true });
  assert.equal(tooShort.ok, false);
});

// ---------- kleine bouwstenen ----------

test("knippen: binnen de campagnelengte en het einde (piek + reactie) blijft", () => {
  assert.deepEqual(chooseCut({ startSec: 0, endSec: 60 }, { minSeconds: 15, maxSeconds: 59 }), { ok: true, startSec: 1.25, durationSec: 58.75 });
  assert.deepEqual(chooseCut({ startSec: 2, endSec: 32 }, { minSeconds: 10, maxSeconds: 60 }), { ok: true, startSec: 2, durationSec: 30 });
  assert.equal(chooseCut({ startSec: 0, endSec: 8 }, { minSeconds: 10, maxSeconds: 60 }).ok, false);
});

test("ondertitels: hook de eerste 1,5 s, vermelding de hele clip, elk woord één keer uitgelicht", () => {
  const words = [{ word: "no", start: 0.2, end: 0.4 }, { word: "way", start: 0.45, end: 0.7 }, { word: "{bad}", start: 0.8, end: 1 }, { word: "wow!", start: 1.1, end: 1.3 }, { word: "again", start: 3, end: 3.4 }];
  const ass = buildAss({ durationSec: 20, hook: "Wait for it", mention: "@TestStreamer", words });
  assert.match(ass, /PlayResX: 1080\nPlayResY: 1920/);
  assert.match(ass, /Dialogue: 2,0:00:00\.00,0:00:01\.50,Hook,,0,0,0,,\{\\fad\(0,150\)\}WAIT FOR IT/);
  assert.match(ass, /Dialogue: 1,0:00:00\.00,0:00:20\.00,Mention,,0,0,0,,@TestStreamer/);
  assert.equal((ass.match(/,Word,/g) ?? []).length, words.length);
  assert.equal((ass.match(/\\c&H00F0FF&/g) ?? []).length, words.length);
  assert.ok(!ass.includes("{bad}"), "accolades uit het transcript worden geen ASS-codes");
  assert.deepEqual(groupWords(words).map(g => g.map(w => w.word)), [["no", "way", "{bad}"], ["wow!"], ["again"]]);
  assert.equal(assTime(3723.456), "1:02:03.46");
});

test("transcriptie: juiste OpenAI-aanvraag, woorden opgeschoond, sleutel nooit in een melding", async () => {
  const audio = path.join(tmp, "a.mp3");
  await writeFile(audio, "fake");
  const calls: { url: string; body?: FormData }[] = [];
  const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), body: init?.body as FormData | undefined });
    if (String(url).endsWith("/models/whisper-1")) return new Response("{}", { status: 200 });
    return new Response(JSON.stringify({ text: "Hello there.", language: "english", words: [{ word: "Hello", start: 0.1, end: 0.5 }, { word: "", start: 0.5, end: 0.6 }, { word: "there", start: 0.6, end: 99 }] }), { status: 200 });
  }) as typeof fetch;
  const r = await openAiTranscriber({ key: "sk-test-1234567890abcdef", fetchImpl: fakeFetch })(audio, { durationSec: 12 });
  assert.ok(r.ok);
  assert.deepEqual(r.transcript.words, [{ word: "Hello", start: 0.1, end: 0.5 }, { word: "there", start: 0.6, end: 12 }]);
  assert.equal(r.transcript.costMicroUsd, 1200, "USD 0,006 per minuut");
  const form = calls[1].body!;
  assert.equal(form.get("model"), "whisper-1");
  assert.equal(form.get("response_format"), "verbose_json");
  assert.deepEqual(form.getAll("timestamp_granularities[]"), ["word", "segment"]);

  // Whisper on a pure tone, as measured 8 Dec 2026 with whisper-1: "Beeeeeeep" in an unsure, probably-no-speech segment.
  const tone = (async (url: string | URL | Request) => String(url).includes("/models/") ? new Response("{}")
    : new Response(JSON.stringify({ text: "Beeeeeeep", words: [{ word: "Beeeeeeep", start: 0, end: 1.24 }], segments: [{ start: 0, end: 1.24, no_speech_prob: 0.49, avg_logprob: -1.29 }] }))) as typeof fetch;
  const t = await openAiTranscriber({ key: "sk-test-tone-0000000000", fetchImpl: tone })(audio, { durationSec: 3 });
  assert.ok(t.ok);
  assert.deepEqual(t.transcript.words, [], "geen verzonnen ondertitels op geen-spraak");
  assert.equal(t.transcript.text, "");
  const speech = [{ word: "no", start: 0, end: 0.3 }, { word: "way", start: 0.3, end: 0.6 }];
  assert.deepEqual(dropNonSpeech(speech, [{ start: 0, end: 1, no_speech_prob: 0.05, avg_logprob: -0.4 }]), speech, "duidelijke spraak blijft");
  assert.deepEqual(dropNonSpeech(speech, [{ start: 0, end: 1, no_speech_prob: 0.7, avg_logprob: -0.4 }]), []);

  const failing = (async (url: string | URL | Request) => String(url).includes("/models/") ? new Response("{}") : new Response("bad key sk-test-1234567890abcdef", { status: 401 })) as typeof fetch;
  const bad = await openAiTranscriber({ key: "sk-test-1234567890abcdef", fetchImpl: failing })(audio, { durationSec: 12 });
  assert.equal(bad.ok, false);
  assert.ok(!bad.ok && !bad.reason.includes("1234567890abcdef"), "sleutel weggepoetst");
  const noKey = await openAiTranscriber({ key: "" })(audio, { durationSec: 12 });
  assert.ok(!noKey.ok && /Koppeling nodig/.test(noKey.reason));
  assert.equal(scrub("Authorization: Bearer abc.def"), "Authorization: Bearer …");
});
