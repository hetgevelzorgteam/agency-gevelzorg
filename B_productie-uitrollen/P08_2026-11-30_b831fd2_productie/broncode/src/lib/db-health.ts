// Classifies database failures so the owner sees a clear outage state instead of an opaque HTTP 500,
// and so a blocked provider is not hammered (and kept awake) by every poll, cron run or workflow step.
import { AppError } from "./security";

export type DatabaseOutageKind = "quota" | "unreachable";
export type DatabaseOutage = { kind: DatabaseOutageKind; code: string; since: string; retryAfter: string; message: string };

const QUOTA_BACKOFF_MS = 10 * 60_000;
const UNREACHABLE_BACKOFF_MS = 60_000;
const state = globalThis as unknown as { agencyDbOutage?: DatabaseOutage & { until: number } };

export class DatabaseUnavailableError extends AppError {
  constructor(public outage: DatabaseOutage) {
    super(503, outage.message, outage.kind === "quota" ? "DATABASE_QUOTA" : "DATABASE_UNAVAILABLE");
  }
}

const unreachableCodes = new Set(["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "ENOTFOUND", "EAI_AGAIN", "57P01", "57P03", "08000", "08001", "08003", "08004", "08006"]);

export function classifyDatabaseError(error: unknown): DatabaseOutageKind | null {
  if (error instanceof DatabaseUnavailableError) return error.outage.kind;
  if (!error || typeof error !== "object") return null;
  const outage = (error as { outage?: DatabaseOutage }).outage;
  if (outage && (outage.kind === "quota" || outage.kind === "unreachable")) return outage.kind;
  const code = String((error as { code?: unknown }).code || "");
  const message = String((error as { message?: unknown }).message || "");
  // SQLSTATE 53000 = insufficient_resources. Neon uses it for "exceeded the quota" (compute or data transfer).
  if (code === "53000" || /exceeded the (data transfer |compute time )?quota/i.test(message)) return "quota";
  if (unreachableCodes.has(code) || /connection terminated|timeout exceeded when trying to connect|getaddrinfo/i.test(message)) return "unreachable";
  return null;
}

export function describeOutage(kind: DatabaseOutageKind, now = new Date()): DatabaseOutage {
  const retry = new Date(now.getTime() + (kind === "quota" ? QUOTA_BACKOFF_MS : UNREACHABLE_BACKOFF_MS));
  return {
    kind,
    code: kind === "quota" ? "DATABASE_QUOTA" : "DATABASE_UNAVAILABLE",
    since: now.toISOString(),
    retryAfter: retry.toISOString(),
    message: kind === "quota"
      ? "De online database weigert tijdelijk verzoeken omdat het gratis providerquotum is bereikt. Er is niets gewist of overschreven. Deze serververbinding probeert het pas na een rustpauze opnieuw."
      : "De database is tijdelijk niet bereikbaar. Er is niets gewist. Deze serververbinding probeert het na een korte pauze opnieuw.",
  };
}

/** Records a classified failure and returns the error to throw. Unclassified errors are returned unchanged. */
export function noteDatabaseFailure(error: unknown, now = new Date()): unknown {
  const kind = classifyDatabaseError(error);
  if (!kind) return error;
  if (error instanceof DatabaseUnavailableError) return error;
  const outage = describeOutage(kind, now);
  state.agencyDbOutage = { ...outage, until: Date.parse(outage.retryAfter) };
  console.error("Agency database unavailable:", outage.code);
  return new DatabaseUnavailableError(outage);
}

/** Circuit breaker, local to this server process: while a recent outage is active, fail fast without contacting the provider. */
export function assertDatabaseAvailable(now = Date.now()) {
  const outage = state.agencyDbOutage;
  if (outage && outage.until > now) throw new DatabaseUnavailableError(outage);
}

export function currentOutage(now = Date.now()): DatabaseOutage | null {
  const outage = state.agencyDbOutage;
  if (!outage || outage.until <= now) return null;
  const { until: _until, ...rest } = outage;
  return rest;
}

export function clearDatabaseOutage() { state.agencyDbOutage = undefined; }
