// YouTube-afdeling: publiceren zonder akkoord van de eigenaar (besluit 8 dec 2026), dus de COMPLIANCE-POORT in code.
// De poort vraagt nooit iets: ze keurt goed of blokkeert met een reden. Alleen een goedgekeurde video gaat naar de
// Publisher, en die post alleen via de officiële koppelingen.
//
// Platformlimieten (nagekeken 8 dec 2026, opnieuw nakijken bij het koppelen):
//  * YouTube Data API: standaardquotum 10.000 eenheden per dag, een upload kost er 1.600 -> 6 uploads per project.
//    Uploads van een project zonder audit blijven privé tot Google het project goedkeurt.
//  * Instagram Content Publishing: 100 posts per 24 uur (oudere pagina zegt 50), AI-label via is_ai_generated.
//  * Facebook Pagina-Reels (video_reels): 30 per 24 uur.
//  * TikTok Content Posting API: zonder audit alleen privé; dagelijkse limiet volgt uit de audit, hier voorzichtig.
import { campaignBlockers, type ClipCampaign } from "./clip-campaigns";
import { kidsGate, type KidsVideo } from "./kids-themes";

export type Platform = "youtube" | "tiktok" | "instagram" | "facebook";
export const PLATFORMS: Platform[] = ["youtube", "tiktok", "instagram", "facebook"];

export const DAILY_LIMITS: Record<Platform, number> = { youtube: 6, instagram: 100, facebook: 30, tiktok: 10 };

export type Line = "clip" | "verhaal" | "kids";

export type VideoJob = {
  id: string;
  line: Line;
  channel: "algemeen" | "kids";
  title: string;
  description: string;
  tags: string[];
  durationSeconds: number;
  width: number;
  height: number;
  aiGenerated: boolean;
  edit: { hook: boolean; captions: boolean; context: boolean };
  platforms: Platform[];
  campaign?: ClipCampaign;
  kids?: KidsVideo;
};

/** COMPLIANCE-POORT for every line. Empty list = approved. */
export function complianceGate(v: VideoJob): string[] {
  const r: string[] = [];
  if (v.line === "kids" && v.channel !== "kids") r.push("kindervideo hoort alleen op het kinderkanaal");
  if (v.line !== "kids" && v.channel === "kids") r.push("geen clips of verhalen op het kinderkanaal");
  if (v.line === "clip") {
    if (!v.campaign) r.push("clip zonder campagne of clip-toelating");
    else {
      r.push(...campaignBlockers(v.campaign).map(b => "campagne: " + b));
      if (v.durationSeconds < v.campaign.minSeconds || v.durationSeconds > v.campaign.maxSeconds) r.push(`lengte buiten de campagneregels (${v.campaign.minSeconds}-${v.campaign.maxSeconds} s)`);
      if (v.campaign.requiredMention && !v.description.includes(v.campaign.requiredMention)) r.push(`verplichte vermelding ontbreekt: ${v.campaign.requiredMention}`);
      for (const t of v.campaign.requiredTags) if (!v.tags.some(x => x.toLowerCase() === t.toLowerCase())) r.push(`verplichte hashtag ontbreekt: ${t}`);
      for (const p of v.platforms) if (!v.campaign.platforms.includes(p)) r.push(`campagne laat ${p} niet toe`);
    }
    if (!v.edit.hook || !v.edit.captions) r.push("eigen inbreng ontbreekt (hook en ondertitels verplicht)");
  }
  if (v.line === "kids") {
    // TikTok, Instagram and Facebook are 13+ and have no Made for Kids setting: kids videos only on YouTube.
    for (const p of v.platforms) if (p !== "youtube") r.push(`kindervideo niet op ${p} (13+, geen Made for Kids)`);
    if (!v.kids) r.push("kinderpoort-gegevens ontbreken");
    else r.push(...kidsGate(v.kids).map(b => "kinderpoort: " + b));
  }
  if (v.line === "verhaal" && !v.aiGenerated) r.push("verhaal-shorts zijn AI-gemaakt en moeten zo gelabeld worden");
  if (!v.title.trim() || v.title.length > 100) r.push("titel ontbreekt of is langer dan 100 tekens");
  if (v.description.length > 5000) r.push("beschrijving langer dan 5000 tekens");
  if (v.tags.join(",").length > 500) r.push("tags samen langer dan 500 tekens");
  if (v.durationSeconds <= 0) r.push("geen geldige duur");
  const vertical = v.height > v.width;
  if (v.line !== "kids" && !vertical) r.push("shorts moeten verticaal (9:16) zijn");
  if (!v.platforms.length) r.push("geen platform gekozen");
  return r;
}

/** The labels each platform needs, set by the server so no AI step can forget them. */
export function publishSettings(v: VideoJob, platform: Platform) {
  const kids = v.line === "kids";
  switch (platform) {
    // A paid clip campaign is a paid promotion for the streamer: disclose it where the platform has a switch for it.
    case "youtube": return { privacyStatus: "public", selfDeclaredMadeForKids: kids, containsSyntheticMedia: v.aiGenerated, hasPaidProductPlacement: Boolean(v.campaign) };
    case "instagram": return { media_type: "REELS", is_ai_generated: v.aiGenerated };
    case "facebook": return { endpoint: "video_reels", ai_generated: v.aiGenerated };
    case "tiktok": return { privacy_level: "PUBLIC_TO_EVERYONE", is_aigc: v.aiGenerated, brand_content_toggle: Boolean(v.campaign) };
  }
}

/** How many posts may still go out today on a platform, never below zero. */
export function remainingToday(platform: Platform, postedLast24h: number) {
  return Math.max(0, DAILY_LIMITS[platform] - postedLast24h);
}
