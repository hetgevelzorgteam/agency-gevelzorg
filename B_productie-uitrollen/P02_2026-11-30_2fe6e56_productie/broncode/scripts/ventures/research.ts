import { resolve, relative, isAbsolute } from "node:path";
import { closeDatabase } from "../../src/lib/db";
import { advance, initialResearch, install, snapshot } from "../../src/ventures/store";

const work = resolve(".agency-data/ventures");
const data = resolve(process.env.AGENCY_DATA_DIR || work);
const sub = relative(work, data);
if (process.env.DATABASE_URL || process.env.VERCEL || isAbsolute(sub) || sub.startsWith("..")) throw new Error("Deze ontwikkelopdracht vereist een lokale Ventures-database.");
process.env.AGENCY_DATA_DIR = data;
try {
  await install();
  await initialResearch("lokale-ontwikkeling");
  let steps = 0;
  while (steps < 100 && await advance()) steps++;
  const state = await snapshot();
  console.log(JSON.stringify({ steps, tasks: state.tasks.length, awaitingReview: state.tasks.filter(t => t.status === "review").length,
    opportunities: state.signals.length, events: state.events.length, prospects:state.prospects.length }, null, 2));
} finally { await closeDatabase(); }
