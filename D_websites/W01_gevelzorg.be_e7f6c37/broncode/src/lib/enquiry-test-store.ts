import { get, put, del, list, BlobPreconditionFailedError } from '@vercel/blob';
import { createHmac, randomUUID } from 'node:crypto';
import type { Enquiry } from './enquiry-validation';
import { mailConfigured } from './config';
import { sendEnquiryMail } from './enquiry-mail';
import {
  testNotification,
  testMailFailureCode,
  testMailAttachments,
} from './enquiry-test-notification';

const digest = (text: string) =>
  createHmac('sha256', process.env.FORM_SIGNING_SECRET!).update(text).digest('hex');
const options = () => ({
  access: 'private' as const,
  addRandomSuffix: false,
  ttlDays: 7,
  cacheControlMaxAge: 60,
  abortSignal: AbortSignal.timeout(12000),
});
export async function inspectTestEnquiry(id: string) {
  const record = await read(`test-enquiries/${id}/aanvraag.json`);
  if (!record) return null;
  const mail = await read(`test-enquiries/${id}/mailstatus.json`);
  return {
    id,
    service: record.value.data.service,
    mode: record.value.data.mode,
    requester: record.value.data.requester,
    building: record.value.data.building,
    photoCount: record.value.photos.length,
    documentCount: record.value.documents.length,
    documentReview: record.value.documents.map((d: { review: string }) => d.review),
    stored: true,
    emailAccepted: mail?.value.emailAccepted === true,
    attachmentCount: Number(mail?.value.attachmentCount) || 0,
    mailFailure: mail?.value.mailFailure || null,
    expiresAfterDays: record.value.expiresAfterDays,
  };
}
export async function removeTestEnquiry(id: string) {
  let cursor: string | undefined;
  do {
    const result = await list({ prefix: `test-enquiries/${id}/`, cursor });
    if (result.blobs.length) await del(result.blobs.map((blob) => blob.url));
    cursor = result.hasMore ? result.cursor : undefined;
  } while (cursor);
}
async function read(path: string) {
  const file = await get(path, {
    access: 'private',
    useCache: false,
    abortSignal: AbortSignal.timeout(10000),
  });
  if (!file || file.statusCode !== 200) return null;
  return { value: await new Response(file.stream).json(), etag: file.blob.etag };
}
// Bestaande objecten worden nooit stilzwijgend overschreven. CAS beschermt gelijktijdige tests.
async function claim(path: string, ttlMs: number) {
  const old = await read(path);
  if (old && Number(old.value.expiresAt) > Date.now()) return false;
  try {
    await put(path, JSON.stringify({ expiresAt: Date.now() + ttlMs }), {
      ...options(),
      ttlDays: 1,
      contentType: 'application/json',
      ...(old ? { ifMatch: old.etag } : { allowOverwrite: false }),
    });
    return true;
  } catch (error) {
    if (error instanceof BlobPreconditionFailedError || (await read(path))) return false;
    throw error;
  }
}
export async function allowTestRequest(address: string) {
  const key = `test-security/rate/${digest(address)}/${Math.floor(Date.now() / 900000)}`;
  // Tien expliciet goedgekeurde functietests; de publieke productielimiet blijft vijf.
  for (let slot = 0; slot < 10; slot++) if (await claim(`${key}/${slot}.json`, 900000)) return true;
  return false;
}
export const testLock = (token: string) => `test-security/locks/${digest(token)}.json`;
export const claimTestLock = (token: string) => claim(testLock(token), 120000);
export const releaseTestLock = (token: string) => del(testLock(token));

export async function receiveTestEnquiry(
  data: Enquiry,
  photos: Buffer[],
  documents: Buffer[],
  token: string,
) {
  const id = digest(token).slice(0, 32),
    prefix = `test-enquiries/${id}`,
    key = prefix + '/aanvraag.json';
  const existing = await read(key);
  if (existing) {
    const mail = await read(prefix + '/mailstatus.json');
    return { id, duplicate: true, emailAccepted: mail?.value.emailAccepted === true };
  }
  const written: string[] = [];
  const attempt = prefix + '/' + randomUUID();
  try {
    for (const [index, bytes] of photos.entries()) {
      const path = `${attempt}/foto-${index + 1}.webp`;
      await put(path, bytes, { ...options(), contentType: 'image/webp', allowOverwrite: false });
      written.push(path);
    }
    for (const [index, bytes] of documents.entries()) {
      const path = `${attempt}/quarantine/document-${index + 1}.bin`;
      await put(path, bytes, {
        ...options(),
        contentType: 'application/octet-stream',
        allowOverwrite: false,
      });
      written.push(path);
    }
    await put(
      key,
      JSON.stringify({
        schemaVersion: 3,
        eventType: 'enquiry.received',
        test: true,
        id,
        receivedAt: new Date().toISOString(),
        data,
        photos: written.filter((p) => p.endsWith('.webp')),
        documents: written
          .filter((p) => p.endsWith('.bin'))
          .map((path) => ({ path, review: 'pending' })),
        status: 'received',
        statusHistory: [{ status: 'received', at: new Date().toISOString() }],
        appSync: 'pending',
        emailAccepted: false,
        expiresAfterDays: 7,
      }),
      { ...options(), contentType: 'application/json', allowOverwrite: false },
    );
  } catch (error) {
    if (written.length) await del(written).catch(() => undefined);
    throw error;
  }
  let emailAccepted = false;
  let mailFailure: string | null = 'unconfigured';
  const attachments = testMailAttachments(photos, documents);
  if (mailConfigured())
    try {
      const notification = testNotification(data, id, photos.length, documents.length);
      emailAccepted = await sendEnquiryMail(
        process.env.TEST_ENQUIRY_TO!,
        notification.subject,
        notification.text,
        `${id}-test`,
        attachments,
      );
      mailFailure = emailAccepted ? null : 'recipient-not-accepted';
    } catch (error) {
      mailFailure = testMailFailureCode(error);
      /* Opslag is ontvangen; mailbezorging blijft expliciet onbevestigd. */
    }
  await put(
    prefix + '/mailstatus.json',
    JSON.stringify({
      emailAccepted,
      attachmentCount: attachments.length,
      mailFailure,
      transport: process.env.MAIL_TRANSPORT || 'unconfigured',
      checkedAt: new Date().toISOString(),
    }),
    { ...options(), contentType: 'application/json', allowOverwrite: false },
  ).catch(() => undefined);
  return { id, duplicate: false, emailAccepted };
}
