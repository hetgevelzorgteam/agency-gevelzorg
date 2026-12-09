// YouTube-afdeling, pijplijn A: bewijs dat de momentdetectie op echte chat werkt.
//
// Gebruik: tsx scripts/youtube/clip-watch.ts <twitchkanaal> <minuten>
//
// Volgt de chat van een live Twitch-kanaal anoniem en alleen lezend (justinfan), meet elke seconde de momentscore en
// schrijft elk gevonden moment naar .agency-data/youtube/moments/<kanaal>-<datum>.jsonl. Op het einde volgt een
// samenvattingsregel. Geen opname, geen download, geen repost: dit script neemt nooit beeld op, ook niet als het
// kanaal een campagne heeft. Chat wordt bewaard zonder gebruikersnamen.
//
// Daarnaast komt elke seconde een regel in <kanaal>-<datum>-ticks.jsonl (score en signalen, geen chattekst), zodat
// drempels en wegingen achteraf op de echte verdeling doorgerekend kunnen worden.
import path from "node:path";
import { appendFile } from "node:fs/promises";
import { ensureMediaDir } from "../../src/lib/youtube/video-library";
import { TwitchStreamWatcher, type FoundMoment, type ScoreTick } from "../../src/lib/youtube/clips/stream-watcher";
import { normaliseChannel } from "../../src/lib/youtube/clips/twitch-chat";

const [channelArg, minutesArg] = process.argv.slice(2);
if (!channelArg || !minutesArg || !(Number(minutesArg) > 0)) {
  console.error("Gebruik: tsx scripts/youtube/clip-watch.ts <twitchkanaal> <minuten>");
  process.exit(2);
}
const channel = normaliseChannel(channelArg);
const minutes = Math.min(24 * 60, Number(minutesArg));
const day = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Brussels" });
const file = path.join(await ensureMediaDir("moments"), `${channel}-${day}.jsonl`);
const ticksFile = file.replace(/\.jsonl$/, "-ticks.jsonl");
let tickBuffer: string[] = [];
const flushTicks = async () => { if (!tickBuffer.length) return; const lines = tickBuffer.join(""); tickBuffer = []; await appendFile(ticksFile, lines); };
const flushTimer = setInterval(() => void flushTicks(), 10_000);

const startedAt = Date.now();
const top: ScoreTick[] = [];
const moments: FoundMoment[] = [];
let reconnects = 0;
let peakPerSecond = 0;
const histogram = new Map<number, number>(); // score bucket of 10 -> seconds

const round = (x: number) => Math.round(x * 100) / 100;
const iso = (ms: number) => new Date(ms).toISOString();

const watcher = new TwitchStreamWatcher(channel, {
  onEvent: e => {
    if (e.type === "reconnect") { reconnects++; console.log(`[${iso(Date.now())}] opnieuw verbinden over ${e.inMs} ms (${e.reason})`); }
    else console.log(`[${iso(Date.now())}] ${e.state}${e.detail ? " " + e.detail : ""}`);
  },
  onTick: t => {
    peakPerSecond = Math.max(peakPerSecond, t.messagesLastSecond);
    tickBuffer.push(JSON.stringify({ t: t.at, s: t.score, z: round(t.signals.chatZ), h: round(t.signals.hypeShare), c: t.signals.clipRequests, m: t.messagesLastSecond }) + "\n");
    const b = Math.min(9, Math.floor(t.score / 10)) * 10;
    histogram.set(b, (histogram.get(b) ?? 0) + 1);
    top.push(t); top.sort((a, b2) => b2.score - a.score); if (top.length > 5) top.length = 5;
    if ((t.at - startedAt) % 60_000 < 1000) console.log(`[${iso(t.at)}] ${watcher.engine.messages} berichten, score nu ${t.score}, chatZ ${round(t.signals.chatZ)}, lachen ${round(t.signals.hypeShare)}`);
  },
  onMoment: m => {
    moments.push(m);
    const record = {
      type: "moment", kanaal: m.channel, gevonden: iso(m.foundAt), piek: iso(m.peakAt), score: m.score,
      knip: { van: iso(m.clipStart), tot: iso(m.clipEnd) },
      signalen: { ...m.signals, chatZ: round(m.signals.chatZ), hypeShare: round(m.signals.hypeShare) },
      chatfragment: m.chat,
      opname: "geen (alleen meting, geen campagne gekoppeld)",
    };
    console.log(`[${iso(m.foundAt)}] MOMENT score ${m.score} (piek ${iso(m.peakAt)})`);
    void appendFile(file, JSON.stringify(record) + "\n");
  },
});

const finish = async () => {
  watcher.stop();
  clearInterval(flushTimer);
  await flushTicks();
  const summary = {
    type: "samenvatting", kanaal: channel, van: iso(startedAt), tot: iso(Date.now()),
    minuten: round((Date.now() - startedAt) / 60_000), berichten: watcher.engine.messages, piekBerichtenPerSeconde: peakPerSecond,
    herverbindingen: reconnects, momenten: moments.length,
    hoogsteScores: top.map(t => ({ tijd: iso(t.at), score: t.score, chatZ: round(t.signals.chatZ), hypeShare: round(t.signals.hypeShare), clipRequests: t.signals.clipRequests })),
    secondenPerScore: Object.fromEntries([...histogram.entries()].sort((a, b) => a[0] - b[0]).map(([k, v]) => [`${k}-${k + 9}`, v])),
  };
  await appendFile(file, JSON.stringify(summary) + "\n");
  console.log(JSON.stringify(summary, null, 2));
  console.log(`Geschreven naar ${path.relative(process.cwd(), file)}`);
  process.exit(0);
};

process.on("SIGINT", () => void finish());
watcher.start();
console.log(`Volg #${channel} gedurende ${minutes} min, alleen lezen. Momenten -> ${path.relative(process.cwd(), file)}`);
setTimeout(() => void finish(), minutes * 60_000);
