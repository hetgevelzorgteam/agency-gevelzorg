// Process-local timer. One per server process; ticks never overlap. Not 24/7 hosting:
// it stops when the PC sleeps or the local app is closed, and resumes from saved checkpoints.
import { LOCAL_HEARTBEAT_MINUTES } from "./local-work";

const state = globalThis as unknown as { agencyLocalClock?: { timer: ReturnType<typeof setInterval>; busy: boolean } };

export function startLocalClock() {
  if (state.agencyLocalClock) return;
  const clock = { timer: undefined as unknown as ReturnType<typeof setInterval>, busy: false };
  const tick = async () => {
    if (clock.busy) return;
    clock.busy = true;
    try {
      const { localHeartbeat } = await import("./local-work");
      const beat = await localHeartbeat();
      if (beat.status !== "off" && beat.status !== "not_local") console.log("Agency local clock:", beat.status, beat.day || "");
    } catch (error) {
      console.error("Agency local clock failed:", (error as Error)?.message || "unknown");
    }
    // De Lille Ventures: bounded local rounds with free public sources only (no paid model, no contact).
    try {
      const { venturesLocalTick } = await import("../ventures/operations/local");
      const ventures = await venturesLocalTick();
      if (ventures.status === "error") console.error("Ventures local clock failed:", ventures.detail);
    } catch (error) {
      console.error("Ventures local clock failed:", (error as Error)?.message || "unknown");
    } finally { clock.busy = false; }
  };
  clock.timer = setInterval(() => void tick(), LOCAL_HEARTBEAT_MINUTES * 60_000);
  clock.timer.unref?.();
  state.agencyLocalClock = clock;
  // First tick after the server is listening, so the workflow queue can reach its own endpoint.
  setTimeout(() => void tick(), 20_000).unref?.();
}
