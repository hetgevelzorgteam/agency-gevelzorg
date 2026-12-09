import type { SqlClient } from "../../lib/db";

// Currencies enabled for the pilot. Extend only after checking provider conventions.
const decimals: Record<string, number> = { EUR: 2, USD: 2, GBP: 2, CAD: 2, JPY: 0 };
export function minor(value: string, currency: string): bigint {
  const scale = decimals[currency];
  if (scale === undefined || typeof value !== "string" || !/^-?\d{1,15}(\.\d+)?$/.test(value)) throw Error("Unsupported money");
  const [whole, fraction = ""] = value.replace(/^-/, "").split(".");
  if (/[1-9]/.test(fraction.slice(scale))) throw Error("Unrepresentable precision");
  const n = BigInt(whole + fraction.slice(0, scale).padEnd(scale, "0"));
  return value.startsWith("-") ? -n : n;
}
export type Movement = {
  entity: string; department: "ventures"; provider: "paypal" | "shopify"; account: string;
  mode: "test" | "live"; movement: string; reference: string; occurredAt: string; currency: string;
  kind: "receipt" | "refund" | "payout" | "adjustment"; gross: bigint; fee: bigint; net: bigint;
};
export async function record(tx: SqlClient, m: Movement) {
  if (![m.entity,m.account,m.movement,m.reference].every(v => typeof v === "string" && v.trim().length > 0)
    || m.gross - m.fee !== m.net) throw Error("Incomplete or unbalanced movement");
  const params = [m.entity,m.department,m.provider,m.account,m.mode,m.movement,m.reference,
    new Date(m.occurredAt).toISOString(),m.currency,m.kind,String(m.gross),String(m.fee),String(m.net)];
  const inserted = await tx.query(`INSERT INTO pay_journal
    (entity,department,provider,account,mode,movement,reference,occurred_at,currency,kind,gross_minor,fee_minor,net_minor)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) ON CONFLICT DO NOTHING RETURNING movement`,params);
  if (inserted.rows.length) return "recorded";
  const same = await tx.query(`SELECT 1 FROM pay_journal WHERE
    (entity,department,provider,account,mode,movement,reference,occurred_at,currency,kind,gross_minor,fee_minor,net_minor)
    = ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,params);
  if (!same.rows.length) throw Error("Conflicting provider movement; reconcile manually");
  return "duplicate";
}
