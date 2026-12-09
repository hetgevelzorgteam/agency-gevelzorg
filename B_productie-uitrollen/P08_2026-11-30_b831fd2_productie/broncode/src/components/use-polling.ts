"use client";
import { useEffect, useRef } from "react";

/**
 * Refreshes only while the page is visible. A hidden or background tab makes no database requests,
 * and after a storage outage (HTTP 503) the next attempt waits ten minutes instead of seconds.
 * This keeps an open dashboard from holding a free serverless database awake around the clock.
 */
export function usePolling(load: () => Promise<unknown>, intervalMs: number, deps: unknown[] = []) {
  const latest = useRef(load);
  latest.current = load;
  useEffect(() => {
    let timer: number | undefined, stopped = false, running = false;
    const schedule = (delay: number) => { window.clearTimeout(timer); if (!stopped) timer = window.setTimeout(tick, delay); };
    async function tick() {
      if (stopped || running) return;
      if (document.visibilityState !== "visible") return; // resumes on visibilitychange
      running = true;
      let delay = intervalMs;
      try { await latest.current(); } catch (error) { if (error instanceof Error && /DATABASE_(QUOTA|UNAVAILABLE)/.test(String((error as { code?: string }).code))) delay = 10 * 60_000; else delay = Math.min(intervalMs * 2, 120_000); }
      finally { running = false; }
      schedule(delay);
    }
    const onVisible = () => { if (document.visibilityState === "visible") schedule(0); else window.clearTimeout(timer); };
    document.addEventListener("visibilitychange", onVisible);
    schedule(0);
    return () => { stopped = true; window.clearTimeout(timer); document.removeEventListener("visibilitychange", onVisible); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intervalMs, ...deps]);
}

export class ApiError extends Error { constructor(message: string, public code?: string, public status?: number) { super(message); } }
