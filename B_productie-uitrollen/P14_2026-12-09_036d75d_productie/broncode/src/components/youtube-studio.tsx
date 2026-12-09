"use client";
// YouTube-studio (8 december 2026): de zelfstandige contentfabriek. Toont wat er gemaakt is (met speler), wat de poorten
// blokkeerden, welke clipcampagnes er zijn, welke kanalen gekoppeld zijn en wat er nog bij de eigenaar ligt.
import { useCallback, useState } from "react";
import { AlertTriangle, CheckCircle2, Circle, ExternalLink, Film, OctagonX, Play, Radio, ShieldCheck, Sparkles, Tv } from "lucide-react";
import { usePolling } from "./use-polling";
import { MOMENT_THRESHOLD } from "@/lib/youtube/moment-score";
import "./youtube-studio.css";

type Post = { platform: string; state: string; ref?: string; reason?: string; at: string };
type Video = { id: string; line: "clip" | "verhaal" | "kids"; channel: string; title: string; status: string; blockers: string[]; posts: Post[]; platforms: string[];
  durationSeconds: number; width: number; height: number; description: string; tags: string[]; costUsd: number; created_at: string; hasThumb: boolean };
type Campaign = { id: string; streamer: string; url: string; source: string; payModel?: string; ratePer1kUsd: number; poolUsd?: number | null; budgetLeftUsd: number | null;
  description: string; status: string; blockers: string[]; priorityUsd: number };
type Lijn = { id: string; naam: string; wie: string; stand: "werkt" | "getest" | "koppeling" | "eigenaar"; uitleg: string };
type Data = { autopilot: { enabled: boolean; noodstop: boolean }; videos: Video[]; campaigns: Campaign[]; lines: Lijn[]; costMonthUsd: number; canDecide: boolean;
  platforms: { platform: string; ready: boolean; missing: string[]; today: number; limit: number }[]; moments: { file: string; count: number; top: number; minutes: number; messages: number }[] };
type Props = { busy: boolean; act: (fn: () => Promise<unknown>, success?: string) => Promise<void> };

const LINE: Record<Video["line"], string> = { clip: "Clip", verhaal: "Verhaal", kids: "Kids" };
const STATUS: Record<string, string> = { klaar: "Klaar om te posten", geblokkeerd: "Geblokkeerd door de poort", gepubliceerd: "Gepubliceerd", deels_gepubliceerd: "Deels gepubliceerd", mislukt: "Mislukt" };
const STAND: Record<Lijn["stand"], string> = { werkt: "Werkt", getest: "Gebouwd en getest", koppeling: "Koppeling nodig", eigenaar: "Wacht op eigenaar" };
const PLATFORM: Record<string, string> = { youtube: "YouTube", tiktok: "TikTok", instagram: "Instagram", facebook: "Facebook" };
const usd = (n: number) => "$" + n.toFixed(n < 10 ? 2 : 0);

async function call(body?: unknown) {
  const r = await fetch("/api/agency/youtube", body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" });
  const j = await r.json(); if (!r.ok) throw new Error(j?.error || "Mislukt"); return j;
}

export function YoutubeStudio({ busy, act }: Props) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"alle" | Video["line"]>("alle");
  const [open, setOpen] = useState<string | null>(null);
  const load = useCallback(async () => { try { setData(await call()); setError(""); } catch (e) { setError((e as Error).message); } }, []);
  usePolling(load, 30_000);
  if (!data) return <section className="yt-wrap"><p className="field-help">{error || "YouTube-studio laden…"}</p></section>;

  const shown = data.videos.filter(v => filter === "alle" || v.line === filter);
  const count = (s: string) => data.videos.filter(v => v.status === s).length;
  const toggle = (action: "noodstop" | "automaat", on: boolean, msg: string) => act(async () => { await call({ action, on }); await load(); }, msg);

  return <section className="yt-wrap">
    <header className="yt-head">
      <div className="yt-title"><Tv size={26} /><div><span className="eyebrow">YOUTUBE · TIKTOK · INSTAGRAM · FACEBOOK</span><h2>YouTube-studio</h2>
        <p>De afdeling maakt zelfstandig no-face shorts: spannende verhaalreeksen, kindervideo's met generieke thema's en clips voor streamers die ons betalen. Elke video gaat door de compliance-poort; wat goedgekeurd is, post de automaat zelf zodra een kanaal gekoppeld is.</p></div></div>
      {data.canDecide && <div className="yt-controls">
        <button className={"button " + (data.autopilot.noodstop ? "primary" : "danger")} disabled={busy} onClick={() => void toggle("noodstop", !data.autopilot.noodstop, data.autopilot.noodstop ? "Noodstop opgeheven." : "Noodstop aan: er wordt niets meer gepost.")}>
          <OctagonX size={16} />{data.autopilot.noodstop ? "Noodstop opheffen" : "Noodstop"}</button>
        <button className="button" disabled={busy} onClick={() => void toggle("automaat", !data.autopilot.enabled, data.autopilot.enabled ? "Automaat uit." : "Automaat aan.")}>{data.autopilot.enabled ? "Automaat uitzetten" : "Automaat aanzetten"}</button>
      </div>}
    </header>

    <div className="yt-kpis">
      <div><b>{data.videos.length}</b><span>video's gemaakt</span></div>
      <div><b>{count("klaar")}</b><span>klaar om te posten</span></div>
      <div><b>{count("gepubliceerd") + count("deels_gepubliceerd")}</b><span>online</span></div>
      <div><b>{count("geblokkeerd")}</b><span>tegengehouden door de poort</span></div>
      <div><b>{usd(data.costMonthUsd)}</b><span>AI-kosten deze maand</span></div>
      <div className={data.autopilot.noodstop ? "bad" : data.autopilot.enabled ? "good" : ""}><b>{data.autopilot.noodstop ? "Noodstop" : data.autopilot.enabled ? "Aan" : "Uit"}</b><span>publicatieautomaat</span></div>
    </div>

    <section className="yt-lines" aria-label="Werkketen">
      {data.lines.map(l => <div key={l.id} className={"yt-line stand-" + l.stand} title={l.uitleg}>
        {l.stand === "werkt" ? <CheckCircle2 size={16} /> : l.stand === "getest" ? <ShieldCheck size={16} /> : l.stand === "koppeling" ? <AlertTriangle size={16} /> : <Circle size={16} />}
        <div><b>{l.naam}</b><small>{l.wie}</small><em>{STAND[l.stand]} · {l.uitleg}</em></div></div>)}
    </section>

    <section>
      <div className="yt-bar"><h3><Film size={17} />Videobibliotheek</h3>
        <div className="yt-tabs">{(["alle", "verhaal", "kids", "clip"] as const).map(f => <button key={f} className={filter === f ? "on" : ""} onClick={() => setFilter(f)}>{f === "alle" ? "Alle" : LINE[f]} <small>{f === "alle" ? data.videos.length : data.videos.filter(v => v.line === f).length}</small></button>)}</div></div>
      {!shown.length && <p className="field-help">Nog geen video's in deze lijn. De productielijn maakt ze zelf; ze verschijnen hier met speler en status.</p>}
      <div className="yt-grid">{shown.map(v => <article key={v.id} className={"yt-card st-" + v.status}>
        <div className={"yt-media" + (v.height > v.width ? " portrait" : "")}>
          {open === v.id ? <video src={`/api/agency/youtube/media/${v.id}`} controls autoPlay playsInline poster={v.hasThumb ? `/api/agency/youtube/media/${v.id}?thumb=1` : undefined} />
            : <button className="yt-poster" onClick={() => setOpen(v.id)} aria-label={"Speel " + v.title}>{v.hasThumb ? <img src={`/api/agency/youtube/media/${v.id}?thumb=1`} alt="" /> : <span className="yt-noimg" />}<Play size={34} /></button>}
          <span className={"yt-chip line-" + v.line}>{LINE[v.line]}</span>
        </div>
        <div className="yt-body">
          <b className="yt-vtitle">{v.title}</b>
          <small>{Math.round(v.durationSeconds)} s · {v.width}x{v.height} · {usd(v.costUsd)} · {new Date(v.created_at).toLocaleString("nl-BE", { dateStyle: "short", timeStyle: "short" })}</small>
          <span className={"yt-status st-" + v.status}>{STATUS[v.status] || v.status}</span>
          {v.blockers.length > 0 && <ul className="yt-block">{v.blockers.map(b => <li key={b}>{b}</li>)}</ul>}
          <div className="yt-posts">{v.platforms.map(p => { const post = v.posts.find(x => x.platform === p);
            return <span key={p} className={"yt-post " + (post?.state || "wacht")} title={post?.reason || post?.ref || "Wacht op de automaat"}>{PLATFORM[p]}: {post ? (post.state === "geplaatst" ? "online" : post.state === "koppeling_nodig" ? "koppeling nodig" : "fout") : "in de rij"}</span>; })}</div>
          {v.tags.length > 0 && <small className="yt-tags">{v.tags.slice(0, 6).join(" ")}</small>}
        </div>
      </article>)}</div>
    </section>

    <section className="yt-two">
      <div>
        <h3><Radio size={17} />Kanalen</h3>
        <ul className="yt-platforms">{data.platforms.map(p => <li key={p.platform} className={p.ready ? "ready" : ""}>
          <b>{PLATFORM[p.platform]}</b><span>{p.ready ? `Gekoppeld · vandaag ${p.today}/${p.limit}` : "Koppeling nodig"}</span>
          {!p.ready && <small>Ontbreekt in de serverinstellingen: {p.missing.join(", ")}</small>}</li>)}</ul>
        <h3><Sparkles size={17} />Gemeten livestreams</h3>
        {!data.moments.length ? <p className="field-help">Nog geen metingen. De Stream Watcher schrijft hier elke sessie met het aantal gevonden momenten.</p>
          : <ul className="yt-moments">{data.moments.map(m => <li key={m.file}><b>{m.file.replace(/\.jsonl$/, "")}</b><span>{m.minutes} min · {m.messages.toLocaleString("nl-BE")} chatberichten · {m.count} momenten · hoogste score {m.top}/100 (drempel {MOMENT_THRESHOLD})</span></li>)}</ul>}
      </div>
      <div>
        <h3><ExternalLink size={17} />Betaalde clipcampagnes</h3>
        <p className="field-help">Gevonden door de Campagnescout. Een campagne geeft pas clipwerk als de eigenaar zich aanmeldde en de brief gelezen is; gokken en casino worden altijd geweigerd.</p>
        <ul className="yt-camps">{data.campaigns.map(c => <li key={c.id} className={"cs-" + c.status}>
          <div><a href={c.url} target="_blank" rel="noreferrer"><b>{c.streamer}</b></a><small>{c.payModel === "pool" ? `pot ${usd(Number(c.poolUsd || 0))}` : `${usd(c.ratePer1kUsd)} per 1.000 views`}{c.budgetLeftUsd !== null ? ` · nog ${usd(c.budgetLeftUsd)}` : ""}</small></div>
          <span className="yt-cstatus">{c.status}</span>
          <small className="yt-cnote">{c.description}{c.blockers.length ? " · " + c.blockers[0] : ""}</small>
        </li>)}</ul>
      </div>
    </section>
  </section>;
}
