import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export const preferences = z.object({
  company: z.string().min(1).max(150),
  outbound: z.boolean(),
  priority: z.enum(["critical", "approvals", "both"]),
  start: z.number().int().min(0).max(23),
  end: z.number().int().min(1).max(24),
  daily: z.number().int().min(1).max(5),
  monthlyCents: z.number().int().min(0).max(10000)
}).refine(p => p.start < p.end, "Kies een einduur na het beginuur.");
export type Preferences = z.infer<typeof preferences>;
export const defaults: Preferences = { company: "", outbound: false, priority: "critical", start: 9, end: 18, daily: 1, monthlyCents: 0 };
export function inContactHours(p: Preferences, when = new Date()) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", {timeZone:"Europe/Brussels",hour:"2-digit",hourCycle:"h23"}).format(when));
  return hour >= p.start && hour < p.end;
}
export function normalizePhone(s: string) {
  const compact = s.replace(/[\s()-]/g,"").replace(/^\+3204/,"+324");
  if (!/^\+[1-9]\d{7,14}$/.test(compact)) throw new Error("Ongeldig internationaal nummer.");
  return compact;
}
export function secureEqual(left: string, right: string) {
  const a=Buffer.from(left), b=Buffer.from(right);
  return a.length===b.length && timingSafeEqual(a,b);
}
export function verifySignature(url: string, fields: URLSearchParams, token: string, signature: string) {
  if (!token || [...fields.keys()].length !== new Set(fields.keys()).size) return false;
  const payload = [...fields.keys()].sort().reduce((s,k)=>s+k+fields.get(k),url);
  return secureEqual(createHmac("sha1",token).update(payload).digest("base64"),signature);
}
export function config() {
  if (process.env.MANAGER_PHONE_LIVE !== "approved") return null;
  const sid=process.env.TWILIO_ACCOUNT_SID||"", token=process.env.TWILIO_AUTH_TOKEN||"";
  const origin=process.env.MANAGER_PHONE_ORIGIN||"";
  const reserve=Number(process.env.MANAGER_PHONE_RESERVE_CENTS);
  if (!/^AC[0-9a-f]{32}$/i.test(sid) || token.length<32 || !/^https:\/\/[a-z0-9.-]+$/i.test(origin) || !Number.isSafeInteger(reserve) || reserve<200 || reserve>10000) return null;
  const owner=normalizePhone(process.env.MANAGER_PHONE_OWNER||""), line=process.env.MANAGER_PHONE_LINE?normalizePhone(process.env.MANAGER_PHONE_LINE):"";
  if(owner===line) return null;
  return {sid,token,origin,owner,line,reserve};
}
export type Config = NonNullable<ReturnType<typeof config>>;
export function escapeXml(value: string) {
  return value.replace(/[<>&"']/g,c=>({"<":"&lt;",">":"&gt;","&":"&amp;",'"':"&quot;","'":"&apos;"}[c]!));
}
export function spoken(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();
}
