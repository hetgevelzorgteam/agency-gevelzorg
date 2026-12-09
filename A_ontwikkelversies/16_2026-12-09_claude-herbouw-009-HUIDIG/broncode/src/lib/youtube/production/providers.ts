// YouTube-afdeling, productie: de aanbieders achter één klein contract, zodat tests nep-aanbieders gebruiken en de
// echte run alleen de officiële OpenAI-REST-API. De sleutel komt uit de omgeving en wordt nooit gelogd of bewaard.
//
// Modellen nagekeken op 8 dec 2026 met GET /v1/models en de officiële prijspagina
// (developers.openai.com/api/docs/pricing):
//  * tekst: gpt-6-sol (USD 2 in / 10 uit per 1M tokens), staat met die prijs in budget.ts;
//  * beeld: gpt-image-2.5-sunburst (beeld-uitvoer USD 30 per 1M tokens, tekstinvoer USD 5 per 1M);
//  * stem: gpt-4o-mini-tts (tekstinvoer USD 0,60, audio-uitvoer USD 12 per 1M tokens). Let op: OpenAI zet dit model
//    stop op 6 januari 2027; daarna een opvolger kiezen die /v1/audio/speech ondersteunt.

export type Usage = { inputTokens: number; outputTokens: number };
export type JsonResult<T> = { data: T; usage: Usage; responseId: string; model: string };
export type ImageResult = { png: Buffer; usage: Usage | null; model: string };
export type SpeechResult = { audio: Buffer; format: "wav" | "mp3"; model: string };

export interface ProductionProviders {
  /** Structured JSON from a text model, validated against a strict JSON schema by the provider. */
  writeJson<T>(input: { system: string; user: string; schemaName: string; schema: Record<string, unknown>; maxOutputTokens: number }): Promise<JsonResult<T>>;
  image(input: { prompt: string; size: "1024x1536" | "1536x1024"; quality: "low" | "medium" | "high" }): Promise<ImageResult>;
  speech(input: { text: string; voice: string; instructions: string }): Promise<SpeechResult>;
  /** Optional CC0/public-domain search; null when not offered. */
  openverse?: ((q: string, aspect: "tall" | "wide") => Promise<OpenverseHit[]>) | null;
}

export type OpenverseHit = { url: string; landingUrl: string; license: string; licenseUrl: string; creator: string | null; title: string | null };

export const TEXT_MODEL = process.env.YOUTUBE_TEXT_MODEL || "gpt-6-sol";
export const IMAGE_MODEL = process.env.YOUTUBE_IMAGE_MODEL || "gpt-image-2.5-sunburst";
export const TTS_MODEL = process.env.YOUTUBE_TTS_MODEL || "gpt-4o-mini-tts";

const API = "https://api.openai.com/v1";

function key() {
  const k = process.env.OPENAI_API_KEY;
  if (!k) throw new Error("Koppeling nodig: OPENAI_API_KEY ontbreekt in de omgeving.");
  return k;
}

/** Error text from the provider without echoing request headers or the key. */
async function failure(r: Response, what: string) {
  let detail = "";
  try { const j = await r.json() as { error?: { message?: string; code?: string } }; detail = [j.error?.code, j.error?.message].filter(Boolean).join(": "); } catch { /* body not JSON */ }
  const e = new Error(`${what} mislukt (HTTP ${r.status})${detail ? ": " + detail.slice(0, 300) : ""}`) as Error & { status?: number };
  e.status = r.status;
  return e;
}

async function post(path: string, body: unknown, timeoutMs: number) {
  return fetch(API + path, {
    method: "POST", signal: AbortSignal.timeout(timeoutMs),
    headers: { Authorization: "Bearer " + key(), "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

type ResponsesBody = { id: string; status?: string; incomplete_details?: { reason?: string }; output?: { type: string; content?: { type: string; text?: string }[] }[]; usage?: { input_tokens?: number; output_tokens?: number } };

export function openAiProviders(): ProductionProviders {
  return {
    async writeJson<T>(input: { system: string; user: string; schemaName: string; schema: Record<string, unknown>; maxOutputTokens: number }) {
      const r = await post("/responses", {
        model: TEXT_MODEL, store: false, reasoning: { effort: "low" }, max_output_tokens: input.maxOutputTokens,
        input: [{ role: "system", content: input.system }, { role: "user", content: input.user }],
        text: { format: { type: "json_schema", name: input.schemaName, schema: input.schema, strict: true } },
      }, 180_000);
      if (!r.ok) throw await failure(r, "Tekstaanroep");
      const j = await r.json() as ResponsesBody;
      const usage = { inputTokens: j.usage?.input_tokens ?? 0, outputTokens: j.usage?.output_tokens ?? 0 };
      const text = (j.output || []).flatMap(o => o.content || []).filter(c => c.type === "output_text").map(c => c.text || "").join("");
      if (j.status === "incomplete" || !text) {
        const e = new Error("Tekstaanroep onvolledig: " + (j.incomplete_details?.reason || "geen tekst")) as Error & { usage?: Usage; responseId?: string };
        e.usage = usage; e.responseId = j.id; throw e;
      }
      return { data: JSON.parse(text) as T, usage, responseId: j.id, model: TEXT_MODEL };
    },
    async image(input) {
      const r = await post("/images/generations", { model: IMAGE_MODEL, prompt: input.prompt, size: input.size, quality: input.quality, n: 1, output_format: "png" }, 240_000);
      if (!r.ok) throw await failure(r, "Beeldaanroep");
      const j = await r.json() as { data?: { b64_json?: string; url?: string }[]; usage?: { input_tokens?: number; output_tokens?: number } };
      const item = j.data?.[0];
      let png: Buffer;
      if (item?.b64_json) png = Buffer.from(item.b64_json, "base64");
      else if (item?.url) { const d = await fetch(item.url, { signal: AbortSignal.timeout(60_000) }); if (!d.ok) throw new Error("Beeld downloaden mislukt."); png = Buffer.from(await d.arrayBuffer()); }
      else throw new Error("Beeldaanroep gaf geen beeld terug.");
      const usage = j.usage ? { inputTokens: j.usage.input_tokens ?? 0, outputTokens: j.usage.output_tokens ?? 0 } : null;
      return { png, usage, model: IMAGE_MODEL };
    },
    async speech(input) {
      const r = await post("/audio/speech", { model: TTS_MODEL, input: input.text, voice: input.voice, instructions: input.instructions, response_format: "wav" }, 120_000);
      if (!r.ok) throw await failure(r, "Stemaanroep");
      return { audio: Buffer.from(await r.arrayBuffer()), format: "wav", model: TTS_MODEL };
    },
    openverse: openverseSearch,
  };
}

/** Only these licences may be used without attribution or restrictions. */
export const OPENVERSE_LICENSES = ["cc0", "pdm"] as const;

/** Keeps only hits whose licence is CC0 or public-domain mark, with the evidence we store in the job. */
export function usableOpenverse(results: { url?: string; foreign_landing_url?: string; license?: string; license_url?: string; creator?: string | null; title?: string | null }[]): OpenverseHit[] {
  return results
    .filter(r => r.url && r.foreign_landing_url && (OPENVERSE_LICENSES as readonly string[]).includes(String(r.license || "").toLowerCase()))
    .map(r => ({ url: r.url!, landingUrl: r.foreign_landing_url!, license: String(r.license).toLowerCase(), licenseUrl: r.license_url || "", creator: r.creator ?? null, title: r.title ?? null }));
}

/** Openverse API, anonymous: only cc0/pdm, no mature content. */
export async function openverseSearch(q: string, aspect: "tall" | "wide"): Promise<OpenverseHit[]> {
  const u = new URL("https://api.openverse.org/v1/images/");
  u.searchParams.set("q", q.slice(0, 100)); u.searchParams.set("license", "cc0,pdm"); u.searchParams.set("mature", "false");
  u.searchParams.set("aspect_ratio", aspect); u.searchParams.set("page_size", "10");
  const r = await fetch(u, { signal: AbortSignal.timeout(30_000), headers: { "User-Agent": "agency-youtube-productie/1.0" } });
  if (!r.ok) return [];
  const j = await r.json() as { results?: Parameters<typeof usableOpenverse>[0] };
  return usableOpenverse(j.results || []);
}
