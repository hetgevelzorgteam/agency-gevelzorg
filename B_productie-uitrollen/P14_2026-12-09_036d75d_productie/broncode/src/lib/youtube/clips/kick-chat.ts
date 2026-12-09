// YouTube-afdeling, pijplijn A: Kick-chat. Status "Koppeling nodig" (nagekeken 8 dec 2026).
//
// Waarom geen lezer:
//  * De officiële Kick-API (api.kick.com/public/v1) antwoordt 401 zonder token. Je hebt een geregistreerde Kick-app
//    (client id en secret, OAuth) nodig, en chatberichten komen daar alleen als webhook naar een publieke server.
//  * De webchat van kick.com zelf gebruikt een interne, niet-gedocumenteerde API en een Pusher-sleutel uit de eigen
//    websitecode. Dat is geen officiële bron, kan elk moment veranderen of achter botdetectie verdwijnen, en is
//    daarom niet geschikt als 24/7-bron. We bouwen er niets op.
//
// Wat de eigenaar moet doen om Kick te koppelen: een Kick-ontwikkelaarsapp aanmaken (kick.com > instellingen >
// developer), de sleutels zelf invullen, en een altijd-aan-server met publieke URL voor de webhook (zie het
// openstaande besluit over hosting in docs/youtube-afdeling.md).

export type KickStatus = { platform: "kick"; state: "koppeling_nodig"; label: "Koppeling nodig"; reasons: string[]; ownerAction: string };

export function kickChatStatus(env: Record<string, string | undefined> = process.env): KickStatus {
  const reasons = [
    "De officiële Kick-API vraagt een geregistreerde app met OAuth-token (zonder token: 401).",
    "Chatberichten komen via de officiële API alleen als webhook naar een publieke, altijd-aan server.",
    "De interne webchat-API van kick.com is niet officieel en wordt niet gebruikt.",
  ];
  if (env.KICK_CLIENT_ID && env.KICK_CLIENT_SECRET) reasons.unshift("Kick-app-sleutels zijn ingevuld, maar de webhook-ontvanger is nog niet gebouwd.");
  return {
    platform: "kick", state: "koppeling_nodig", label: "Koppeling nodig", reasons,
    ownerAction: "Kick-ontwikkelaarsapp aanmaken, sleutels zelf invullen en een altijd-aan-server met publieke URL goedkeuren.",
  };
}
