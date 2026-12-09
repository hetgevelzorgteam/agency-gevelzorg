// Read the agency status as Claude (or anyone with shell access) without an owner session.
// Usage: tsx --env-file=.env.local scripts/agency-status.ts [base-url]
//   base-url defaults to AGENCY_STATUS_URL or http://127.0.0.1:3100.
// With AGENCY_STATUS_TOKEN set, the read-only detail tier is requested. The token is sent only as a
// header and never printed. Nothing is written, started or sent.
const base = (process.argv[2] || process.env.AGENCY_STATUS_URL || "http://127.0.0.1:3100").replace(/\/+$/, "");
const url = new URL("/api/status", base);
if (url.protocol !== "https:" && !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)) throw new Error("Gebruik https voor een niet-lokaal adres; het statustoken gaat nooit over onversleuteld http.");
const token = process.env.AGENCY_STATUS_TOKEN;
const response = await fetch(url, { headers: token ? { Authorization: "Bearer " + token } : {}, signal: AbortSignal.timeout(20000), cache: "no-store" });
const body = await response.json().catch(() => ({ error: "Geen JSON-antwoord" }));
console.log(JSON.stringify({ url: url.toString(), httpStatus: response.status, tokenSent: Boolean(token), ...body }, null, 1));
process.exitCode = response.ok ? 0 : 1;
export {};
