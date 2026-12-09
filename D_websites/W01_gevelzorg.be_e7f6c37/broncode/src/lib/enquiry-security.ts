import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { isEnquiryTest } from './config';
export function sign(value: string, secret = process.env.FORM_SIGNING_SECRET || '') {
  return createHmac('sha256', secret).update(value).digest('hex');
}
export function createFormToken(now = Date.now(), secret = process.env.FORM_SIGNING_SECRET || '') {
  const payload = `${now}.${randomUUID()}`;
  return `${payload}.${sign(payload, secret)}`;
}
export function verifyFormToken(
  token: string,
  now = Date.now(),
  secret = process.env.FORM_SIGNING_SECRET || '',
) {
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [date, id, mac] = parts;
  const elapsed = now - Number(date);
  if (
    !/^\d{13}$/.test(date) ||
    !/^[a-f0-9-]{36}$/.test(id) ||
    !/^[a-f0-9]{64}$/.test(mac) ||
    elapsed < 2000 ||
    elapsed > 2 * 60 * 60 * 1000
  )
    return false;
  return timingSafeEqual(
    Buffer.from(mac, 'hex'),
    Buffer.from(sign(`${date}.${id}`, secret), 'hex'),
  );
}
export async function redis(command: (string | number)[]) {
  const response = await fetch(process.env.UPSTASH_REDIS_REST_URL!, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
    signal: AbortSignal.timeout(6000),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error('rate-store-unavailable');
  const value = await response.json();
  if (value.error) throw new Error('rate-store-unavailable');
  return value.result;
}
export async function allowRequest(address: string) {
  const key = `gz:rate:${sign(address)}:${Math.floor(Date.now() / 900000)}`;
  const count = await redis([
    'EVAL',
    "local n=redis.call('INCR',KEYS[1]);if n==1 then redis.call('EXPIRE',KEYS[1],1800) end;return n",
    1,
    key,
  ]);
  return Number(count) <= 5;
}
export async function checkCaptcha(token: string) {
  if (!token || token.length > 4096) return false;
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY!, response: token }),
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) return false;
  const result = await r.json();
  if (isEnquiryTest() && process.env.TURNSTILE_SECRET_KEY === '1x0000000000000000000000000000000AA')
    return result.success === true;
  return (
    result.success === true &&
    result.hostname === process.env.TURNSTILE_HOSTNAME &&
    result.action === 'enquiry'
  );
}
