// Facebook- en advertentie-automaat PunchSite aan- of uitzetten en nakijken (eigenaar 30 nov 2026).
// Gebruik:  npx tsx --env-file=.env.local scripts/punchsite-facebook.ts <status|posts-aan|posts-uit|ads-aan|ads-uit|nu>
// "ads-aan" zet geen geld vrij buiten de budgetregel: €0 tot de eerste betaalde bestelling, daarna hoogstens 50% van
// de omzet van de vorige maand en nooit meer dan €150 per maand.
import { closeDatabase } from "../src/lib/db";
import { setAutopilot, autopilotStatus, runSocialAutopilot } from "../src/lib/social-autopilot";
import { setAdsAutopilot, adsSetting, runAdsAutopilot } from "../src/lib/meta-ads-autopilot";

const cmd = process.argv[2] || "status", by = "eigenaar (script)";
try {
  if (cmd === "posts-aan") console.log(await setAutopilot(true, by));
  else if (cmd === "posts-uit") console.log(await setAutopilot(false, by));
  else if (cmd === "ads-aan") console.log(await setAdsAutopilot(true, by));
  else if (cmd === "ads-uit") console.log(await setAdsAutopilot(false, by));
  else if (cmd === "nu") console.log(JSON.stringify({ posts: await runSocialAutopilot(new Date(), { force: true }), ads: await runAdsAutopilot(new Date(), { force: true }) }, null, 2));
  else console.log(JSON.stringify({ ...(await autopilotStatus()), ads: await adsSetting() }, null, 2));
} finally { await closeDatabase(); }
