import { createHash } from "node:crypto";
import { z } from "zod";
import { candidateFiles, assessProduct } from "../market";
import { digitalRegister,checkWorksite } from "../product";
import { studies,sources,observed } from "../research/evidence";
import type { Result } from "../store";
export const markets = ["BEL","NLD","DEU","FRA","XKX"];
export const streams = {
  goods: {dept:"trading", cpv:["34130000","43200000","44100000"]},
  building: {dept:"connect", cpv:["45261900","45261400"]},
  digital: {dept:"software", cpv:["72212000","72212900","72310000"]},
} as const;
type Stream = keyof typeof streams;
const language = z.record(z.string(), z.union([z.string(),z.array(z.string())]));
const entry = z.object({"publication-number":z.string().regex(/^\d{1,8}-20\d{2}$/),"notice-title":language,
  "buyer-name":language,"buyer-country":z.array(z.string()),"notice-type":z.enum(["cn-standard","can-standard"]),"publication-date":z.string(),
  "winner-name":language.nullish(),"tender-value":z.array(z.string()).nullish(),
  "deadline-receipt-tender-date-lot":z.array(z.string()).nullish()});
function translated(x: z.infer<typeof language> | null | undefined) {
  if (!x) return "";
  const a=x.nld || x.eng || x.deu || x.fra || Object.values(x)[0];
  return (Array.isArray(a)?a.join(", "):a || "").slice(0,900);
}
export const sha=(s:string)=>createHash("sha256").update(s).digest("hex");
export type Observation = { reference:string;title:string;buyer:string;countries:string[];url:string;published:string;
  kind:"aanvraag"|"gunning";seller:string;prices:string[];deadlines:string[];stream:Stream };
export async function discover(stream:Stream, date:Date, request:typeof fetch=fetch):Promise<Observation[]> {
  const group=streams[stream];
  const since=new Date(date.getTime()-7*86400000).toISOString().slice(0,10).replaceAll("-","");
  const clause=(field:string,values:readonly string[])=>"("+values.map(s=>field+" = "+s).join(" OR ")+")";
  const query=[clause("buyer-country",markets),clause("classification-cpv",group.cpv),
    clause("notice-type",["cn-standard","can-standard"]),"publication-date >= "+since].join(" AND ");
  const response=await request("https://api.ted.europa.eu/v3/notices/search",{method:"POST",redirect:"error",cache:"no-store",
    signal:AbortSignal.timeout(12000),headers:{"content-type":"application/json"},
    body:JSON.stringify({query,fields:Object.keys(entry.shape),limit:12,scope:"LATEST",sort:[{field:"publication-number",order:"DESC"}]})});
  if(!response.ok) throw new Error("TED HTTP "+response.status);
  const data=z.object({notices:z.array(entry).max(12)}).parse(await response.json());
  return data.notices.filter(n=>n["buyer-country"].some(c=>markets.includes(c))).map(n=>({
    reference:n["publication-number"],title:translated(n["notice-title"]),buyer:translated(n["buyer-name"]),
    countries:n["buyer-country"],url:"https://ted.europa.eu/en/notice/-/detail/"+n["publication-number"],
    published:n["publication-date"].slice(0,10),kind:n["notice-type"]==="can-standard"?"gunning":"aanvraag",
    seller:translated(n["winner-name"]),prices:n["tender-value"] || [],deadlines:n["deadline-receipt-tender-date-lot"] || [],stream
  }));
}
export function routes(n:Observation) {
  if(n.stream==="digital") return ["software","online","digital"];
  if(n.stream==="building") return ["connect","services","sales"];
  return n.kind==="gunning"?["trading","compare","stock"]:["trading","connect","sales"];
}
export const specialists:Record<string,number>={trading:1,compare:3,connect:3,sales:3,stock:3,software:2,online:2,digital:5,services:4,market:4};
export function brief(dept:string,n:Observation):Result{
  const business:Record<string,string>={
    trading:"Koppel de technische vraag aan een gecontroleerd leveranciersaanbod. Transport, douane, oorsprong en zoekvergoeding zijn nog open.",
    compare:"Controleer eenheidsprijs, hoeveelheden, valuta en perceel voordat een prijsvergelijking mogelijk is.",
    stock:"Onderzoek verhandelbare voorraad bij de leverancier. Een gunning bewijst geen beschikbaar overschot.",
    connect:"Bepaal opdrachtgever, verplichtingen, vergunningen, vergoeding en opeisbaarheid vóór een eventuele introductie.",
    sales:"Concept voor een bevoegde inschrijver: kunnen wij de bestekseisen voor ‘"+n.title+"’ in een leveranciersvergelijking verwerken? Controleer mandaat en contactgrond vóór verzending.",
    services:"Maak een documentenindex met aankondiging, bestek, termijn, ontbrekende stukken en controleverantwoordelijke.",
    software:"Toets het probleem uit deze aanvraag met een prototype op aangeleverde gegevens. Onderzoek prijsbereidheid en licentie.",
    online:"Ontwerp een vaste digitale opdracht met intake, afbakening en schriftelijke acceptatiecriteria op basis van dit bestek.",
    digital:"Onderzoek of een herbruikbaar werfsjabloon of rapportagebestand past bij deze concrete vraag.",
  };
  const fact=n.buyer+" · "+n.kind+" · "+n.title;
  return {findings:[fact,"Markt: "+n.countries.join(", "),"Bekende leverancier: "+(n.seller||"onbekend"),
    "Gepubliceerde bedragen: "+(n.prices.join(", ")||"onbekend")+" (valuta en perceel te controleren).",
    "Termijn(en): "+(n.deadlines.join(", ")||"onbekend")],
    gaps:["Voorraad en actuele offerte","Levering en transportkosten","Toepasselijke invoerregels en commerciële bevoegdheid",
      "Overeengekomen commissie, marge en opdrachtgever"],next:business[dept],recheck:n.deadlines[0]?.slice(0,10)||n.published,
    evidence:[{type:"TED Search API",url:n.url,fact,observed:n.published}]};
}
export function internalReview(dept:string, day:string):Result{
  const study=studies[dept];
  const analysis=dept==="market"?candidateFiles.map(p=>{
    const check=assessProduct(p,day,day);
    return p.item+" · "+check.gaps.join(", ")+" · bijdrage "+(check.contribution??"onbekend");
  }):dept==="digital"?["Oplevercontrole SHA-256 "+sha(digitalRegister()),"Intern getest. Licentie en klantlevering open."]:
  dept==="software"?checkWorksite({reference:"INTERNE-TEST",quantity:2},[]).issues:study.gaps;
  return {findings:study.findings,gaps:study.gaps,next:study.next,recheck:study.recheck,analysis,
    evidence:study.sources.map(id=>({type:sources[id][0],url:sources[id][1],fact:sources[id][2],observed}))};
}
