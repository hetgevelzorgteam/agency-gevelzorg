import type { NextConfig } from "next";
import { withWorkflow } from "workflow/next";
// Local runs only: keep durable workflow state next to its own local database instead of inside .next,
// so a rebuild does not erase in-flight work and two local databases never share runs.
if (!process.env.VERCEL_DEPLOYMENT_ID && !process.env.VERCEL && !process.env.DATABASE_URL && !process.env.WORKFLOW_TARGET_WORLD) {
  process.env.WORKFLOW_TARGET_WORLD = "local";
  process.env.WORKFLOW_LOCAL_DATA_DIR ||= (process.env.AGENCY_DATA_DIR || ".agency-data/postgres").replace(/[\\/]+$/, "") + "-workflow";
}
const config: NextConfig = {
  // AGENCY_DIST_DIR lets a second local test server build next to a running one; the default is unchanged.
  distDir: process.env.AGENCY_DIST_DIR||(process.env.AGENCY_E2E==="1"?".next-e2e":".next"),
  experimental: { cpus: 2 },
  poweredByHeader: false,
  serverExternalPackages: ["@electric-sql/pglite", "pg", "better-auth", "kysely", "nodemailer", "imapflow", "mailparser"],
  async headers() { return [{ source: "/:path*", headers: [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" }
  ] }]; }
};
export default withWorkflow(config);
