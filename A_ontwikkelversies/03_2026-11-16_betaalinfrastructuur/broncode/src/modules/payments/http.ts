export function setting(key: string) {
  const value = process.env[key]?.trim();
  if (!value) throw Error("Provider configuration missing");
  return value;
}
export async function json(url: string, options: RequestInit = {}) {
  const response = await fetch(url, { ...options, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw Error("Provider HTTP " + response.status);
  return response.json();
}
export async function bodyBytes(request: Request, limit = 262144) {
  const reader = request.body?.getReader();
  if (!reader) throw Error("Missing body");
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.byteLength;
    if (size > limit) { await reader.cancel(); throw Error("Body too large"); }
    chunks.push(part.value);
  }
  return Buffer.concat(chunks);
}
