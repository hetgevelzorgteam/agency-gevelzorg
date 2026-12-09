import type { NextConfig } from "next";
import { withWorkflow } from "workflow/next";
const config: NextConfig = {
  distDir: process.env.AGENCY_E2E==="1"?".next-e2e":".next",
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
