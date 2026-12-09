// Campagnescout (YouTube-afdeling). Eerste echte ronde op 8 december 2026, door Claude, uit publieke bronnen:
//  * Content Rewards, "Which Streamers Allow Clipping? 2026 List" (bijgewerkt 4 dec 2026): campagnelinks en resterend budget;
//  * Clyper, "Streamers who pay clippers" (bijgewerkt 20 nov 2026): tarieven per 1.000 views.
// Tarieven op Content Rewards zelf staan pas in de brief achter een aanmelding; daarom zijn alle campagnes hier
// 'kandidaat'. Ze leveren pas clipwerk op als de eigenaar zich aanmeldde, de brief gelezen is en de status naar
// 'actief' gaat met de echte regels (platformen, lengte, vermelding).
//
// Bewust weggelaten:
//  * gokken en casino (Stake, Roobet, Duel, CrownCoins, Novig, Polymarket): gokreclame is in België grotendeels verboden;
//  * trading-cursussen (TJR, Dovy fx): financiële beloftes, risico op misleidende reclame;
//  * Kai Cenat (pot gestopt op 24 nov), N3on, Clavicular, KreekCraft (gepauzeerd).
import { saveCampaign, type ClipCampaign } from "./clip-campaigns";

const CR = "https://contentrewards.com/c/campaigns/";
const base = { source: "content-rewards" as const, maxPerClipUsd: null, platforms: [] as ClipCampaign["platforms"], minSeconds: 10, maxSeconds: 60, requiredMention: "", requiredTags: [] as string[], status: "kandidaat" as const };

export const SCOUT_ROUND_2026_12_08: ClipCampaign[] = [
  { ...base, id: "cr-sypherpk", streamer: "SypherPK", url: CR + "f2c529a0-6777-4e8a-b50b-4c8bd4e4d90f", payModel: "per_1k", ratePer1kUsd: 2, budgetLeftUsd: 1530, description: "Fortnite en Twitch-streams, campagne via Reach. Tarief volgens Clyper (20 nov)." },
  { ...base, id: "cr-threadguy", streamer: "ThreadGuy", url: CR + "34ad9d5b-87dd-4d9c-b439-b12a36d81778", payModel: "per_1k", ratePer1kUsd: 1, budgetLeftUsd: 4700, description: "Campagne via Reach. Tarief volgens Clyper (20 nov)." },
  { ...base, id: "cr-ishowspeed-expedia", streamer: "IShowSpeed", url: CR + "afeca1a0-f44c-46ad-8194-09d62b56589e", payModel: "per_1k", ratePer1kUsd: 1, budgetLeftUsd: 7200, description: "Expedia x IShowSpeed via Reach. Alleen de stream van 6 november 2026 telt." },
  { ...base, id: "cr-cartier2real", streamer: "Cartier2Real", url: CR + "74fcae70-3739-42e7-b532-312582b1f15c", payModel: "per_1k", ratePer1kUsd: 1, budgetLeftUsd: 1000, description: "Kick-streamherhalingen, eigen campagne. Tarief volgens Clyper (20 nov)." },
  { ...base, id: "cr-lacy-main", streamer: "Lacy", url: CR + "dc7183a8-7779-4b54-99a8-b7ac8c8452ec", payModel: "pool", ratePer1kUsd: 0, poolUsd: 25000, budgetLeftUsd: null, description: "Twitch-streamer, pot van $25.000 over 30 dagen via Reach (TikTok, Reels en Shorts volgens Clyper)." },
  { ...base, id: "cr-core", streamer: "CORE (groep)", url: CR + "2886f500-f062-48dd-a9b4-9de5725f8186", payModel: "pool", ratePer1kUsd: 0, poolUsd: 20000, budgetLeftUsd: null, description: "Pot van $20.000 voor clips van de CORE-groep, via Reach." },
  { ...base, id: "cr-silky", streamer: "Silky", url: CR + "37f68297-664c-4820-a020-9bbb4a703bf9", payModel: "pool", ratePer1kUsd: 0, poolUsd: 7500, budgetLeftUsd: null, description: "Just Chatting-streams, pot van $7.500 via Reach." },
  { ...base, id: "cr-yourrage", streamer: "YourRAGE", url: CR + "2064cdb1-4357-4380-b99c-119c5b320d31", payModel: "pool", ratePer1kUsd: 0, poolUsd: 7500, budgetLeftUsd: null, description: "Pot van $7.500 via Reach." },
  { ...base, id: "cr-directoricy", streamer: "DirectorICY", url: CR + "e584aad2-21c0-4521-9e55-de4397d51d7c", payModel: "per_1k", ratePer1kUsd: 1, budgetLeftUsd: 930, description: "Eigen campagne; tarief niet publiek, $1 per 1.000 aangenomen als marktmediaan tot de brief gelezen is." },
];

/** Stores this round. Idempotent: running it again only refreshes the same ids. */
export async function saveScoutRound(campaigns = SCOUT_ROUND_2026_12_08) {
  const out: { id: string; blockers: string[] }[] = [];
  for (const c of campaigns) out.push({ id: c.id, blockers: await saveCampaign(c) });
  return out;
}
