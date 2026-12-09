import { z } from "zod";
import { database } from "@/lib/db";
import type { Result } from "./store";

const numberSchema = z.string().regex(/^\d{1,8}-20\d{2}$/);
const translations = z.record(z.string(), z.union([z.string(),z.array(z.string())]));
const noticeSchema = z.object({
  "publication-number": numberSchema, "notice-title": translations, "buyer-name": translations,
  "deadline-receipt-tender-date-lot": z.array(z.string()).optional(),
  "deadline-receipt-tender-time-lot": z.array(z.string()).optional(),
});
function translation(record: z.infer<typeof translations>) {
  const value = record.nld || record.deu || record.fra || record.eng || Object.values(record)[0];
  return (Array.isArray(value) ? value.join(", ") : value || "").slice(0,500);
}
export async function observeNotice(number: string, request: typeof fetch = fetch) {
  numberSchema.parse(number);
  const response = await request("https://api.ted.europa.eu/v3/notices/search", {
    method:"POST", redirect:"error", cache:"no-store", signal:AbortSignal.timeout(12000),
    headers:{"Content-Type":"application/json"}, body:JSON.stringify({query:"publication-number = " + number,
      fields:Object.keys(noticeSchema.shape),limit:1}),
  });
  if (!response.ok) throw new Error("De Europese aanbestedingsbron is tijdelijk onbereikbaar.");
  const parsed = z.object({notices:z.array(noticeSchema).max(1)}).parse(await response.json());
  const notice = parsed.notices[0];
  if (!notice || notice["publication-number"] !== number) throw new Error("Publicatie niet gevonden.");
  const title = translation(notice["notice-title"]), buyer = translation(notice["buyer-name"]);
  const deadlines = notice["deadline-receipt-tender-date-lot"] || [];
  return {title,buyer,deadlines,url:"https://ted.europa.eu/en/notice/-/detail/" + number,
    reference:number, observed:new Date().toISOString()};
}
export async function registerNotice(number: string, department: string, user: string, request: typeof fetch = fetch) {
  if (!["connect","trading","stock","sales"].includes(department)) throw new Error("Kies een onderzoeksafdeling.");
  const n = await observeNotice(number,request);
  const key = number === "774824-2026" ? "de-paderborn-6254" : "ted-" + number;
  const fact = "Aanbestedende dienst: " + n.buyer + ". Vermelde inschrijfdata: " + (n.deadlines.join(", ") || "niet beschikbaar") + ".";
  const day = n.observed.slice(0,10);
  const next = "Controleer de actuele procedurestatus, het lot, eventuele rectificaties en de geschiktheid van de afdeling.";
  const result: Result = {findings:[n.title,fact],gaps:["Mandaat, deelnamevoorwaarden, budget en leveranciersoffertes"],next,recheck:day,
    evidence:[{url:n.url,type:"Officiële TED Search API",fact,observed:day}]};
  return (await database()).transaction(async tx => {
    await tx.query(`INSERT INTO ventures.opportunities(id,title,source,facts,checked) VALUES($1,$2,$3,$4,$5)
      ON CONFLICT(id) DO UPDATE SET source=excluded.source,facts=excluded.facts,checked=excluded.checked`,[key,n.title,n.url,fact,day]);
    const id = "ted-" + number + "-" + department;
    await tx.query(`INSERT INTO ventures.tasks(id,department,title,created_by,reason,due,opportunity,status,result,next_step)
      VALUES($1,$2,$3,$4,'Onderzoek via de officiële TED API',$5,$6,'review',$7::jsonb,4) ON CONFLICT(opportunity,department) DO NOTHING`,
      [id,department,n.title,user,day,key,JSON.stringify(result)]);
    const task = (await tx.query<{id:string}>("SELECT id FROM ventures.tasks WHERE opportunity=$1 AND department=$2",[key,department])).rows[0];
    await tx.query("INSERT INTO ventures.events(task,actor,kind,detail) VALUES($1,$2,'source_read',$3)",[task.id,user,n.url+" · "+fact]);
    return {task:task.id,notice:n};
  });
}
