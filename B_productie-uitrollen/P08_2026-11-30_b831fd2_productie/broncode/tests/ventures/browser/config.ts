import { defineConfig } from "@playwright/test";
const data = ".agency-data/ventures/browser-" + Date.now();
export default defineConfig({
  testDir:".", testMatch:"office.spec.ts", workers:1,timeout:150000,expect:{timeout:30000},
  use:{baseURL:"http://localhost:3217",channel:"chrome",trace:"retain-on-failure"},
  webServer:{
    cwd:process.cwd(),
    command:"node node_modules/tsx/dist/cli.mjs scripts/ventures/research.ts && node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3217",
    url:"http://localhost:3217/setup",timeout:120000,reuseExistingServer:false,
    env:{AGENCY_E2E:"1",AGENCY_DATA_DIR:data,DATABASE_URL:"",OPENAI_API_KEY:"",AGENCY_PIN_HASH:"",BETTER_AUTH_SECRET:"ventures-private-local-test-session-secret-005",OWNER_EMAIL:"owner@example.test",ADMIN_SETUP_TOKEN:"ventures-local-browser-test",BETTER_AUTH_URL:"http://localhost:3217"}
  }
});
