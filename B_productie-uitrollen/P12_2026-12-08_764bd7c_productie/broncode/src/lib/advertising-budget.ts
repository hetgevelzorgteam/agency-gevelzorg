// Owner-approved advertising budget (a hard monthly ceiling), not a payment and not a publication.
// The agency has no Google Ads write access: it only plans within this ceiling. Publishing and spend
// happen after the owner's final check, in the owner's own account.
import { database } from "./db";
import { event } from "./store";
import { AppError } from "./security";

export type AdvertisingBudget = { companyId: string; channel: "google-ads"; monthlyCapCents: number; approvedAt: string; approvedBy: string };
export const MAX_MONTHLY_AD_CENTS = 100_000;

export async function setAdvertisingBudget(input: { companyId: string; monthlyCapCents: number }, userId: string, now = new Date()): Promise<AdvertisingBudget> {
  if (!Number.isSafeInteger(input.monthlyCapCents) || input.monthlyCapCents < 0 || input.monthlyCapCents > MAX_MONTHLY_AD_CENTS) throw new AppError(400, "Ongeldig advertentiebudget.", "INVALID_BUDGET");
  const value: AdvertisingBudget = { companyId: input.companyId, channel: "google-ads", monthlyCapCents: input.monthlyCapCents, approvedAt: now.toISOString(), approvedBy: userId };
  await (await database()).transaction(async tx => {
    const marketing = (await tx.query<{ id: string }>("SELECT id FROM departments WHERE company_id=$1 AND kind='marketing'", [input.companyId])).rows[0];
    if (!marketing) throw new AppError(404, "De onderneming heeft geen marketingafdeling.", "NOT_FOUND");
    // One company-wide ceiling; the department display follows it so no older, higher figure remains visible.
    await tx.query("UPDATE departments SET advertising_cap_cents=$2 WHERE id=$1", [marketing.id, input.monthlyCapCents]);
    await tx.query("INSERT INTO settings(key,value) VALUES('advertising_budget',$1::jsonb) ON CONFLICT(key) DO UPDATE SET value=$1::jsonb", [JSON.stringify(value)]);
  });
  await event({ companyId: input.companyId, actorId: userId, kind: "advertising_budget_approved", message: `Eigenaar keurde een Google Ads-budget goed van maximaal EUR ${(input.monthlyCapCents / 100).toFixed(2)} per maand. Publicatie pas na eindcontrole door de eigenaar; de agency heeft geen schrijftoegang tot Google Ads.` });
  return value;
}
