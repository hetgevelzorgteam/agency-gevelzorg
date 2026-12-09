// Local clock for the separate local database. Online (Vercel) the hourly cron does this job.
// It only acts after the owner started the local work mode; otherwise each tick is a single settings read.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.VERCEL || process.env.DATABASE_URL || process.env.AGENCY_E2E === "1" || process.env.AGENCY_LOCAL_SCHEDULER === "0") return;
  const { startLocalClock } = await import("./lib/local-clock");
  startLocalClock();
}
