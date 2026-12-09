import { z } from "zod";
import { company, departments } from "./catalogue";

const cents = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
export const financeSnapshot = z.object({
  companyId: z.literal(company), departmentId: z.enum(departments.map(d => d.id) as [string, ...string[]]),
  currency: z.literal("EUR"), asOf: z.iso.datetime(), sourceReference: z.string().min(1),
  recognisedRevenueCents: cents, receivedCents: cents, directCostsCents: cents, allocatedCostsCents: cents,
  refundedCents: cents, outstandingCents: cents, payingCustomers: cents, repeatOrders: cents,
  recurringRevenueCents: cents, confirmedOperatingMarginCents: z.number().int(),
  netProfitAfterTaxCents: z.number().int().nullable(),
});
export interface FinanceReader {
  // Only the verified ledger adapter may implement this port. Values cover the same period.
  readDepartment(companyId: typeof company, departmentId: string): Promise<unknown>;
}
export async function financials(departmentId: string, reader?: FinanceReader) {
  if (!reader) return null;
  const data = financeSnapshot.parse(await reader.readDepartment(company, departmentId));
  if (data.departmentId !== departmentId) throw new Error("Financiële gegevens horen bij een andere afdeling.");
  return data;
}
export type UnitEconomics = { netSales: number | null; wholesale: number | null; transport: number | null;
  payment: number | null; packaging: number | null; advertising: number | null; returns: number | null; other: number | null };
export function estimatedContribution(input: UnitEconomics): number | null {
  const amounts = [input.netSales, input.wholesale, input.transport, input.payment, input.packaging, input.advertising, input.returns, input.other];
  if (amounts.some(n => n === null || !Number.isSafeInteger(n) || n < 0)) return null;
  const [revenue, ...costs] = amounts as number[];
  const result = costs.reduce((total, cost) => total - BigInt(cost), BigInt(revenue));
  return result < BigInt(Number.MIN_SAFE_INTEGER) ? null : Number(result);
}
