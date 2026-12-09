import { createHash } from "node:crypto";
import { minor, type Movement } from "./journal";
import { json, setting } from "./http";

const api = "https://api-m.sandbox.paypal.com";
function merchant() { return setting("VENTURES_PAYPAL_MERCHANT_ID"); }
export async function sandboxHeaders() {
  if (setting("PAYPAL_ENV") !== "sandbox") throw Error("Sandbox required");
  const basic = Buffer.from(setting("PAYPAL_CLIENT_ID") + ":" + setting("PAYPAL_CLIENT_SECRET")).toString("base64");
  const result = await json(api + "/v1/oauth2/token", { method: "POST", headers: {
    Authorization: "Basic " + basic, "Content-Type": "application/x-www-form-urlencoded",
  }, body: "grant_type=client_credentials" });
  if (typeof result.access_token !== "string" || !result.access_token) throw Error("Missing PayPal access");
  return { Authorization: "Bearer " + result.access_token, "Content-Type": "application/json" };
}
export async function sandboxOrder(order: { id: string; eurCents: number }) {
  if (!/^[\w-]{1,100}$/.test(order.id) || !Number.isSafeInteger(order.eurCents) || order.eurCents < 1) throw Error("Invalid order");
  const value = String(Math.floor(order.eurCents / 100)) + "." + String(order.eurCents % 100).padStart(2,"0");
  const key = createHash("sha256").update(merchant() + ":" + order.id).digest("hex").slice(0,32);
  const res = await json(api + "/v2/checkout/orders", { method: "POST",
    headers: { ...await sandboxHeaders(), "PayPal-Request-Id": key, Prefer: "return=representation" },
    body: JSON.stringify({ intent: "CAPTURE", purchase_units: [{ reference_id: order.id, payee: {merchant_id: merchant()},
      amount: { currency_code: "EUR", value } }] }) });
  const unit = res.purchase_units?.[0];
  if (res.purchase_units?.length !== 1 || unit?.reference_id !== order.id || unit.payee?.merchant_id !== merchant()
    || unit.amount?.currency_code !== "EUR" || minor(unit.amount.value,"EUR") !== BigInt(order.eurCents)) throw Error("Order binding mismatch");
  const link = new URL(res.links?.find((l: {rel: string}) => l.rel === "approve" || l.rel === "payer-action")?.href);
  if (link.origin !== "https://www.sandbox.paypal.com" || link.username || link.password) throw Error("Invalid hosted checkout");
  return { providerOrder: res.id as string, checkout: link.href };
}
export function captureMovement(c: any, expectedMerchant: string, entity: string): Movement {
  if (c.payee?.merchant_id !== expectedMerchant || !["COMPLETED","REFUNDED","PARTIALLY_REFUNDED"].includes(c.status) || !c.id) throw Error("Unverified capture");
  const b = c.seller_receivable_breakdown;
  const currency = c.amount?.currency_code;
  if (!currency || [b?.gross_amount,b?.paypal_fee,b?.net_amount].some(x => x?.currency_code !== currency)) throw Error("Unreconciled currency");
  const gross = minor(b.gross_amount.value,currency), fee = minor(b.paypal_fee.value,currency), net = minor(b.net_amount.value,currency);
  if (minor(c.amount.value,currency) !== gross || gross <= 0n || fee < 0n || gross - fee !== net) throw Error("Unbalanced capture");
  return { entity,department:"ventures",provider:"paypal",account:expectedMerchant,mode:"test",movement:c.id,
    reference:c.supplementary_data?.related_ids?.order_id,occurredAt:c.create_time,currency,kind:"receipt",gross,fee,net };
}
export async function readCapture(id: string) {
  if (!/^[A-Z0-9]{1,64}$/.test(id)) throw Error("Invalid capture id");
  const c = await json(api + "/v2/payments/captures/" + id, { headers:await sandboxHeaders() });
  if (c.id !== id) throw Error("Capture mismatch");
  const parent = parentId(c,"checkout/orders");
  const order = await json(api + "/v2/checkout/orders/" + parent,{headers:await sandboxHeaders()});
  const units = order.purchase_units?.filter((unit:any) => unit.payments?.captures?.some((entry:any) => entry.id === id));
  if (order.id !== parent || units?.length !== 1 || units[0].payee?.merchant_id !== merchant()
    || (c.payee && c.payee.merchant_id !== merchant())) throw Error("Capture order ownership mismatch");
  return captureMovement({...c,payee:units[0].payee,supplementary_data:{related_ids:{order_id:parent}}}, merchant(), setting("VENTURES_LEGAL_ENTITY_ID"));
}
function parentId(resource:any, path:string) {
  const link = resource.links?.find((v:any)=>v.rel === "up")?.href;
  const url = new URL(link);
  const prefix = "/v2/" + path + "/";
  const id = url.pathname.slice(prefix.length);
  if (!["https://api.sandbox.paypal.com",api].includes(url.origin) || !url.pathname.startsWith(prefix) || !/^[A-Z0-9]{1,64}$/.test(id)) throw Error("Invalid resource relation");
  return id;
}
export async function readRefund(id:string):Promise<Movement> {
  if (!/^[A-Z0-9]{1,64}$/.test(id)) throw Error("Invalid refund id");
  const refund = await json(api + "/v2/payments/refunds/" + id,{headers:await sandboxHeaders()});
  if (refund.id !== id || refund.status !== "COMPLETED") throw Error("Unconfirmed refund");
  const capture = await readCapture(parentId(refund,"payments/captures"));
  const b = refund.seller_payable_breakdown, currency = capture.currency;
  if ([refund.amount,b?.gross_amount,b?.paypal_fee,b?.net_amount].some(m => m?.currency_code !== currency)) throw Error("Unreconciled refund currency");
  const gross = -minor(b.gross_amount.value,currency), fee = -minor(b.paypal_fee.value,currency), net = -minor(b.net_amount.value,currency);
  if (gross !== -minor(refund.amount.value,currency) || gross >= 0n || -gross > capture.gross || fee > 0n || gross-fee !== net) throw Error("Unbalanced refund");
  return {...capture,movement:"refund:" + id,reference:capture.movement,occurredAt:refund.create_time,kind:"refund",gross,fee,net};
}
export async function paypalWebhook(headers: Headers, raw: Buffer) {
  const fields: Record<string,string> = {};
  for (const key of ["auth_algo","cert_url","transmission_id","transmission_sig","transmission_time"]) {
    const value = headers.get("paypal-" + key.replaceAll("_","-"));
    if (!value) throw Error("Missing PayPal signature");
    fields[key] = value;
  }
  const cert = new URL(fields.cert_url);
  if (!["https://api.sandbox.paypal.com","https://api-m.sandbox.paypal.com"].includes(cert.origin)
    || !cert.pathname.startsWith("/v1/notifications/certs/") || cert.username || cert.password) throw Error("Invalid certificate origin");
  const event = JSON.parse(raw.toString("utf8"));
  const verdict = await json(api + "/v1/notifications/verify-webhook-signature", { method:"POST", headers:await sandboxHeaders(),
    body:JSON.stringify({ ...fields,webhook_id:setting("VENTURES_PAYPAL_WEBHOOK_ID"),webhook_event:event }) });
  if (verdict.verification_status !== "SUCCESS") throw Error("PayPal signature refused");
  if (event.event_type === "PAYMENT.CAPTURE.REFUNDED") return readRefund(event.resource?.id);
  if (event.event_type !== "PAYMENT.CAPTURE.COMPLETED") return null;
  return readCapture(event.resource?.id);
}

// Called after the sandbox buyer returns. The host supplies its persisted order reference and price.
export async function captureSandboxOrder(providerOrder:string, order:{id:string;eurCents:number}) {
  if (!/^[A-Z0-9]{1,64}$/.test(providerOrder) || !Number.isSafeInteger(order.eurCents) || order.eurCents < 1) throw Error("Invalid order");
  const headers = await sandboxHeaders();
  const url = api + "/v2/checkout/orders/" + providerOrder;
  const current = await json(url,{headers});
  const unit = current.purchase_units?.[0];
  if (current.id !== providerOrder || current.purchase_units?.length !== 1 || unit?.reference_id !== order.id ||
    unit.payee?.merchant_id !== merchant() || unit.amount?.currency_code !== "EUR" || minor(unit.amount.value,"EUR") !== BigInt(order.eurCents)) throw Error("Order ownership or price mismatch");
  let result = current;
  if (current.status !== "COMPLETED") {
    if (current.status !== "APPROVED") throw Error("Sandbox order not approved");
    const key = createHash("sha256").update("capture:" + merchant() + ":" + providerOrder).digest("hex").slice(0,32);
    result = await json(url + "/capture",{method:"POST",headers:{...headers,"PayPal-Request-Id":key,Prefer:"return=representation"},body:"{}"});
  }
  const captures = result.purchase_units?.[0]?.payments?.captures;
  if (result.id !== providerOrder || result.status !== "COMPLETED" || captures?.length !== 1) throw Error("Pending reconciliation");
  const movement = await readCapture(captures[0].id);
  if (movement.currency !== "EUR" || movement.gross !== BigInt(order.eurCents) || movement.reference !== providerOrder) throw Error("Settlement mismatch");
  return movement;
}
