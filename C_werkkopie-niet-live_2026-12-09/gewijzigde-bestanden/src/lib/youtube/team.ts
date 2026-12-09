// YouTube-afdeling (owner 8 and 9 Dec 2026: "ik zie in de online agency enkel 2 medewerkers"): the parts of the chain
// that run as server code get a visible place in the team, so the owner sees who does what. They have a fixed job
// (team-roles.ts NO_ROUND_WORK), so manager rounds never hand them AI work: they cost nothing extra.
import { database, one } from "../db";
import { event } from "../store";
import { YOUTUBE_COMPANY } from "../ventures-company";

export const YT_DEPARTMENT = "ventures-media";
export const YT_MANAGER = "ventures-media-manager";

export type YoutubeStaff = { id: string; naam: string; functie: string; initialen: string; taak: string; instructies: string };

export const YOUTUBE_STAFF: YoutubeStaff[] = [
  { id: "youtube-campagnescout", naam: "Wout Claes", functie: "Campagnescout", initialen: "WC",
    taak: "Zoekt streamers die clippers betalen (Content Rewards en gelijkaardige platformen) en zet ze als kandidaat in de studio.",
    instructies: "Vaste taak, geen AI-ronde. Alleen campagnes met een brief die clippen toelaat. Gokken, crypto en 18+ worden geblokkeerd. Een campagne blijft 'kandidaat' tot de eigenaar zich heeft aangemeld en de brief gelezen is." },
  { id: "youtube-streamwatcher", naam: "Fien Maes", functie: "Streamwatcher", initialen: "FM",
    taak: "Leest de chat van livestreams mee en meet momenten (chatdrukte, lachen, clipverzoeken) tegen het eigen gemiddelde van de stream.",
    instructies: "Servercode, geen AI per seconde. Een moment telt vanaf score 60, 5 seconden aangehouden, daarna 90 seconden afkoelen. Clippen alleen bij een actieve, goedgekeurde campagne." },
  // Owner 9 Dec 2026: "er moet een medewerker zijn die gaat clippen op betaalde basis".
  { id: "youtube-clipper", naam: "Lars Wouters", functie: "Clipper betaalde campagnes", initialen: "LW",
    taak: "Knipt van elk gemeten moment een verticale clip (15 tot 59 s, hook, ondertitels, verplichte vermelding en tags) voor de actieve betaalde campagnes en dient ze in voor uitbetaling per 1.000 views.",
    instructies: "Alleen streamers met een actieve campagne waarvan de brief clippen toelaat; beeld alleen uit de bron die de campagne aanlevert. Geen gokken, crypto of 18+. Geen nepviews, geen gekochte views. Elke clip gaat langs de controle en de nalevingspoort voor hij gepost wordt." },
  { id: "youtube-publisher", naam: "Robbe Peeters", functie: "Publisher", initialen: "RP",
    taak: "Post goedgekeurde video's via de officiële API's van YouTube, TikTok, Instagram en Facebook, binnen de daglimieten en met tussentijd.",
    instructies: "Servercode. Alleen video's die door de nalevingspoort en de kinderpoort kwamen. AI-label en betaalde promotie altijd aangeven. Kindervideo's alleen op YouTube. Zonder koppeling: 'koppeling nodig', nooit iets anders proberen." },
];

/** Once per version: adds the YouTube staff (v1 three, v2 the paid clipper) to the YouTube department. Nothing is removed or overwritten. */
export async function ensureYoutubeStaff(actor: string) {
  if (!await one("SELECT id FROM departments WHERE id=$1 AND company_id=$2", [YT_DEPARTMENT, YOUTUBE_COMPANY])) return false;
  if (await one("SELECT key FROM settings WHERE key='youtube_staff_v2'")) return false;
  const added = await (await database()).transaction(async tx => {
    if (!(await tx.query("INSERT INTO settings(key,value) VALUES('youtube_staff_v2',$1::jsonb) ON CONFLICT(key) DO NOTHING RETURNING key", [JSON.stringify({ at: new Date().toISOString(), besluit: "eigenaar 9-12-2026", door: actor })])).rows.length) return [];
    const names: string[] = [];
    for (const w of YOUTUBE_STAFF) {
      const r = await tx.query("INSERT INTO employees(id,company_id,department_id,manager_id,name,title,role,intro,specialties,instructions,prompt_version,color,initials) VALUES($1,$2,$3,$4,$5,$6,'specialist',$7,$8::jsonb,$9,1,'#b23a3a',$10) ON CONFLICT(id) DO NOTHING RETURNING id",
        [w.id, YOUTUBE_COMPANY, YT_DEPARTMENT, YT_MANAGER, w.naam, w.functie, w.taak, JSON.stringify(["YouTube", w.functie]), w.instructies, w.initialen]);
      if (r.rows.length) names.push(w.naam + " (" + w.functie + ")");
    }
    return names;
  });
  if (added.length) await event({ companyId: YOUTUBE_COMPANY, agentId: YT_MANAGER, kind: "team_restructured",
    message: "YouTube-team uitgebreid (eigenaar 9 december): " + added.join(", ") + ". Vaste taak in code, geen extra AI-rondes." });
  return added.length > 0;
}
