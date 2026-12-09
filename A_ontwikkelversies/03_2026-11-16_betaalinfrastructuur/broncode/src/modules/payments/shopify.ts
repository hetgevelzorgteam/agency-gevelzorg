import { createHmac, timingSafeEqual } from "node:crypto";
import type { SqlClient } from "../../lib/db";
import { minor, record, type Movement } from "./journal";
import { json, setting } from "./http";

export const balancesQuery = `query VenturesBalances($after:String){
  shop { id myshopifyDomain }
  shopifyPaymentsAccount { id balanceTransactions(first:100,after:$after) {
    pageInfo { hasNextPage endCursor }
    nodes { id type test transactionDate sourceOrderTransactionId sourceId
      associatedPayout { id } amount { amount currencyCode } fee { amount currencyCode } net { amount currencyCode } }
  } }
}`;
function shop() {
  const domain = setting("VENTURES_SHOP_DOMAIN");
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(domain)) throw Error("Invalid shop");
  return domain;
}
export function verifyShopify(headers: Headers, raw: Buffer, domain: string, secret: string) {
  if (!secret || headers.get("x-shopify-shop-domain") !== domain) throw Error("Wrong shop");
  const expected = createHmac("sha256",secret).update(raw).digest();
  const hmac = headers.get("x-shopify-hmac-sha256") || "";
  if (!/^[A-Za-z0-9+/]{43}=$/.test(hmac) || !timingSafeEqual(expected,Buffer.from(hmac,"base64"))) throw Error("Invalid Shopify signature");
}
export async function shopifySignal(headers: Headers, raw: Buffer, tx: SqlClient) {
  verifyShopify(headers,raw,shop(),setting("VENTURES_SHOP_WEBHOOK_SECRET"));
  if (!["orders/paid","refunds/create"].includes(headers.get("x-shopify-topic") || "")) throw Error("Unexpected topic");
  // A signed notification is a reconciliation hint only; never book the order payload.
  const digest = createHmac("sha256",setting("VENTURES_SHOP_WEBHOOK_SECRET")).update(raw).digest("hex");
  await tx.query("INSERT INTO pay_shop_signals(shop,digest) VALUES($1,$2) ON CONFLICT DO NOTHING",[shop(),digest]);
}
export function shopMovement(row: any, account: string, entity: string): Movement {
  if (row.test !== true) throw Error("Expected Shopify test transaction");
  const kinds: Record<string,Movement["kind"]> = { CHARGE:"receipt", REFUND:"refund", TRANSFER:"payout", TRANSFER_CANCEL:"adjustment", TRANSFER_FAILURE:"adjustment", TRANSFER_REFUND:"adjustment", ADJUSTMENT:"adjustment" };
  const currency = row.amount?.currencyCode;
  if (!Object.hasOwn(kinds,row.type) || !currency || row.fee?.currencyCode !== currency || row.net?.currencyCode !== currency) throw Error("Unrecognized balance transaction");
  const gross = minor(row.amount.amount,currency), net = minor(row.net.amount,currency);
  const fee = minor(row.fee.amount,currency);
  if (gross - fee !== net) throw Error("Fee or FX requires reconciliation");
  return { entity,department:"ventures",provider:"shopify",account,mode:"test",movement:row.id,
    reference:String(row.sourceOrderTransactionId ?? row.sourceId ?? row.associatedPayout?.id ?? row.id),
    occurredAt:row.transactionDate,currency,kind:kinds[row.type],gross,fee,net };
}
export async function reconcileShop(db: {transaction<T>(fn:(tx:SqlClient)=>Promise<T>):Promise<T>}) {
  let after: string | null = null;
  const seen = new Set<string>();
  let inserted = 0;
  for (;;) {
    const result = await json("https://" + shop() + "/admin/api/2026-10/graphql.json", { method:"POST",
      headers:{ "X-Shopify-Access-Token":setting("VENTURES_SHOP_ADMIN_TOKEN"),"Content-Type":"application/json" },
      body:JSON.stringify({query:balancesQuery,variables:{after}}) });
    const data = result.data, account = data?.shopifyPaymentsAccount;
    if (result.errors || data?.shop?.myshopifyDomain !== shop() || data.shop.id !== setting("VENTURES_SHOP_GID")
      || account?.id !== setting("VENTURES_SHOP_PAYMENTS_GID")) throw Error("Shopify account or scope mismatch");
    const page = account.balanceTransactions;
    if (!Array.isArray(page?.nodes) || typeof page.pageInfo?.hasNextPage !== "boolean") throw Error("Incomplete Shopify page");
    await db.transaction(async tx => {
      for (const row of page.nodes) if (await record(tx,shopMovement(row,account.id,setting("VENTURES_LEGAL_ENTITY_ID"))) === "recorded") inserted++;
    });
    if (!page.pageInfo.hasNextPage) return { inserted };
    after = page.pageInfo.endCursor;
    if (!after || seen.has(after)) throw Error("Invalid Shopify cursor");
    seen.add(after);
  }
}
