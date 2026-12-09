import { classifyDatabaseError, currentOutage, describeOutage, noteDatabaseFailure, type DatabaseOutage } from "./db-health";

/** Runs page data loading; a known database outage becomes a value instead of an HTTP 500. Never call redirect() inside fn. */
export async function guardDatabase<T>(fn: () => Promise<T>): Promise<{ ok: true; value: T } | { ok: false; outage: DatabaseOutage }> {
  try { return { ok: true, value: await fn() }; }
  catch (error) {
    const kind = classifyDatabaseError(error);
    if (!kind) throw error;
    noteDatabaseFailure(error);
    return { ok: false, outage: currentOutage() || describeOutage(kind) };
  }
}
