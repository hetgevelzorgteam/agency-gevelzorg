export const criteria = [
  ["demand","Aangetoonde vraag"],["value","Opdrachtwaarde"],["fee","Vergoeding vastgelegd"],
  ["conversion","Onderbouwde conversiekans"],["cost","Uitvoeringskosten beheersbaar"],["urgency","Tijdsgevoeligheid"],
  ["legal","Juridische haalbaarheid"],["technical","Technische haalbaarheid"],["fraud","Herkomst gecontroleerd"],
  ["returns","Retour- of klachtenrisico beheersbaar"],["capacity","Partnercapaciteit"],
] as const;
export type Criterion = typeof criteria[number][0];
export type Assessment = Partial<Record<Criterion,{ evidence:string; judgment:"supported"|"risk" }>>;
export function qualify(assessment:Assessment) {
  const verified = criteria.filter(([key])=>assessment[key]?.judgment==="supported" && assessment[key]!.evidence.trim());
  const risks = criteria.filter(([key])=>assessment[key]?.judgment==="risk");
  const missing = criteria.filter(([key])=>!assessment[key]?.evidence.trim());
  return {supported:verified.length,possible:criteria.length,risks:risks.map(([,label])=>label),
    missing:missing.map(([,label])=>label),needsReview:risks.length>0 || ["legal","fraud","fee"].some(k=>!verified.some(([key])=>key===k))};
}
export const initialAssessments: Record<string,Assessment> = {
  "de-paderborn-6254": {demand:{judgment:"supported",evidence:"TED 774824-2026"},urgency:{judgment:"supported",evidence:"De gepubliceerde indieningsdatum is 17 december 2026."}},
  "be-eindejaar-accessoires":{returns:{judgment:"risk",evidence:"Geen leverancier heeft een retouradres en defectregeling bevestigd."}},
  "be-industriele-dakrenovatie":{technical:{judgment:"supported",evidence:"Uitgevoerde dakrenovatie WDP Puurs."}},
};
