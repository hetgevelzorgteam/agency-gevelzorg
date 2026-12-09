import products from "./research/market.json";
import { estimatedContribution, type UnitEconomics } from "./finance";
export const campaign = ["2026-11-27","2026-11-30","2026-12-06","2026-12-25"];
export type ProductFile = { supplier:string | null; stockChecked:string | null; stock:number | null; arrival:string | null;
  specification:string | null; safetyEvidence:string | null; taxTreatment:string | null; returnAddress:string | null;
  euOperator:string | null; sellingPriceCents:number | null; localDemandEvidence:string | null; costs:UnitEconomics };
export function assessProduct(file:ProductFile,asOf:string,promiseDate:string) {
  const gaps:string[]=[];
  for (const [key,label] of [["supplier","Leverancier"],["specification","Specificaties"],["safetyEvidence","Veiligheidsbewijs"],
    ["taxTreatment","Btw-behandeling"],["returnAddress","Retouradres"],["euOperator","Verantwoordelijke marktdeelnemer"],
    ["localDemandEvidence","Lokale vraag"]] as const) if (!file[key]?.trim()) gaps.push(label);
  if (!Number.isSafeInteger(file.stock) || (file.stock ?? 0)<1 || file.stockChecked!==asOf) gaps.push("Actuele voorraad");
  if (!file.arrival || file.arrival>promiseDate || file.arrival<asOf) gaps.push("Haalbare levering");
  if (!Number.isSafeInteger(file.sellingPriceCents) || (file.sellingPriceCents??0)<=0) gaps.push("Verkoopprijs");
  const contribution=estimatedContribution(file.costs);
  if (contribution===null || contribution<=0) gaps.push("Positieve geraamde bijdrage");
  return {gaps,contribution,readyForOwnerReview:gaps.length===0};
}
export const candidateFiles = products.map(p=>({...p,supplier:null,stockChecked:null,stock:null,arrival:null,specification:null,
  safetyEvidence:null,taxTreatment:null,returnAddress:null,euOperator:null,sellingPriceCents:null,localDemandEvidence:null,
  costs:{netSales:null,wholesale:null,transport:null,payment:null,packaging:null,advertising:null,returns:null,other:null}}));

// Local rehearsal only. The result type cannot be imported as a confirmed ledger receipt.
export const rehearsalSteps = ["concept","betaaltest bevestigd","orderbevestiging","verwerking getest","retour aangevraagd","retour beoordeeld","terugbetaling getest"] as const;
export function nextRehearsalStep(current:number,requested:number) {
  if (!Number.isInteger(current) || !Number.isInteger(requested) || requested!==current+1 || requested>=rehearsalSteps.length || current<0) throw new Error("Ongeldige testovergang.");
  return requested;
}
