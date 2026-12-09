import {
  get,
  put,
  del,
  BlobPreconditionFailedError,
  type GetCommandOptions,
  type PutCommandOptions,
  type DeleteCommandOptions,
} from '@vercel/blob';
import { createHmac, randomUUID } from 'node:crypto';
import type { Enquiry } from './enquiry-validation';
import { sendEnquiryMail } from './enquiry-mail';
import { receiptMail } from './receipt-mail';
import { ownerMail } from './owner-mail';
import {
  readBlobEnquirySettings,
  validateBlobEnquirySettings,
  BlobEnquiryConfigurationError,
  type BlobEnquirySettings,
} from './enquiry-blob-config';
export {
  readBlobEnquirySettings,
  BlobEnquiryConfigurationError,
  type BlobEnquirySettings,
} from './enquiry-blob-config';
export type BlobEnquiryLease = { path: string; etag: string };
export type BlobEnquirySdk = {
  get: (
    path: string,
    options: GetCommandOptions,
  ) => Promise<{
    statusCode: number;
    stream: ReadableStream<Uint8Array> | null;
    blob: { etag: string };
  } | null>;
  put: (
    path: string,
    body: string | Buffer,
    options: PutCommandOptions,
  ) => Promise<{ etag: string }>;
  del: (paths: string | string[], options?: DeleteCommandOptions) => Promise<void>;
};
export type BlobEnquiryDependencies = {
  settings?: BlobEnquirySettings;
  sdk?: BlobEnquirySdk;
  mail?: typeof sendEnquiryMail;
  now?: () => number;
  /** Laat meldingen na het antwoord lopen (bv. Next `after`). Zonder defer wordt er gewacht. */
  defer?: (task: () => Promise<unknown>) => void;
};

export class BlobEnquiryQuotaError extends Error {
  constructor(readonly scope: 'day' | 'month') {
    super(`production-enquiry-${scope}-quota-reached`);
  }
}
export class BlobEnquiryConflictError extends Error {
  constructor() {
    super('production-enquiry-concurrent-update');
  }
}
export class BlobEnquiryStorageError extends Error {
  constructor() {
    super('production-enquiry-private-storage-unavailable');
  }
}

const MAX_OUTPUT_BYTES = 4 * 1024 * 1024;
const MAX_CAS_ATTEMPTS = 5;
const MAIL_STATUS_RESERVATION = 4096;
const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

type NotificationStatus = {
  accepted: boolean;
  attempts: number;
  lastAttemptAt: string | null;
  failure: string | null;
};
type MailStatus = { owner: NotificationStatus; receipt: NotificationStatus; checkedAt: string };
type Receipt = {
  schemaVersion: 4;
  eventType: 'enquiry.received';
  source: 'gevelzorg-website';
  test: false;
  id: string;
  payloadDigest: string;
  receivedAt: string;
  expiresAfterDays: number;
  data: Enquiry;
  photos: string[];
  documents: { key: string; review: 'pending' }[];
  followup: 'pending';
  appSync: 'pending';
};

/** No process-local counters or fallback storage. The SDK remains injectable for isolated tests. */
export function createBlobEnquiryStore(dependencies: BlobEnquiryDependencies = {}) {
  const settings = validateBlobEnquirySettings(dependencies.settings || readBlobEnquirySettings());
  const sdk: BlobEnquirySdk = dependencies.sdk || { get, put, del };
  const mail = dependencies.mail || sendEnquiryMail;
  const now = dependencies.now || Date.now;
  const digest = (value: string) =>
    createHmac('sha256', settings.signingSecret).update(value).digest('hex');
  const writeOptions = (ttlDays: number): PutCommandOptions => ({
    access: 'private',
    storeId: settings.storeId,
    addRandomSuffix: false,
    ttlDays,
    cacheControlMaxAge: 60,
    abortSignal: AbortSignal.timeout(10_000),
  });

  async function readJson(path: string) {
    try {
      const result = await sdk.get(path, {
        access: 'private',
        storeId: settings.storeId,
        useCache: false,
        abortSignal: AbortSignal.timeout(8000),
      });
      if (!result) return null;
      if (result.statusCode !== 200 || !result.stream || !result.blob.etag)
        throw new BlobEnquiryStorageError();
      return {
        value: (await new Response(result.stream).json()) as unknown,
        etag: result.blob.etag,
      };
    } catch {
      throw new BlobEnquiryStorageError();
    }
  }

  async function claimPath(path: string, expiresAt: number): Promise<BlobEnquiryLease | null> {
    const previous = await readJson(path);
    if (previous) {
      if (
        !isObject(previous.value) ||
        !Number.isSafeInteger(previous.value.expiresAt) ||
        Number(previous.value.expiresAt) <= 0
      )
        throw new BlobEnquiryStorageError();
      if (Number(previous.value.expiresAt) > now()) return null;
    }
    try {
      const result = await sdk.put(path, JSON.stringify({ expiresAt }), {
        ...writeOptions(1),
        contentType: 'application/json',
        ...(previous ? { ifMatch: previous.etag } : { allowOverwrite: false }),
      });
      return { path, etag: result.etag };
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError) return null;
      // Some create-if-absent conflicts use a general SDK error. Reconcile without granting access.
      const current = await readJson(path);
      if (current && (!previous || current.etag !== previous.etag)) return null;
      throw new BlobEnquiryStorageError();
    }
  }

  async function allowRequest(address: string) {
    if (!address) throw new BlobEnquiryConfigurationError();
    const period = new Date(now()).toISOString();
    // Bound security writes across changing IPs too. Rejected attempts never receive a refund.
    await reserveCounter('day', period.slice(0, 10), settings.dailyCap * 3, 0, 'attempts');
    await reserveCounter('month', period.slice(0, 7), settings.monthlyCap * 3, 0, 'attempts');
    const window = Math.floor(now() / 900_000);
    const prefix = `production-security/rate/${digest(address)}/${window}`;
    for (let slot = 0; slot < 5; slot++)
      if (await claimPath(`${prefix}/${slot}.json`, (window + 1) * 900_000)) return true;
    return false;
  }

  const claim = (token: string) => {
    if (!token) throw new BlobEnquiryConfigurationError();
    return claimPath(`production-security/locks/${digest(token)}.json`, now() + 120_000);
  };

  async function release(lease: BlobEnquiryLease) {
    if (!/^production-security\/locks\/[a-f0-9]{64}\.json$/.test(lease.path) || !lease.etag)
      throw new BlobEnquiryConfigurationError();
    try {
      await sdk.del(lease.path, {
        storeId: settings.storeId,
        ifMatch: lease.etag,
        abortSignal: AbortSignal.timeout(8000),
      });
      return true;
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError) return false;
      throw new BlobEnquiryStorageError();
    }
  }

  async function reserveCounter(
    scope: 'day' | 'month',
    period: string,
    countCap: number,
    bytes: number,
    kind: 'quota' | 'attempts' = 'quota',
  ) {
    const path = `production-security/${kind}/${scope}/${period}.json`;
    for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt++) {
      const previous = await readJson(path);
      let count = 0,
        reservedBytes = 0;
      if (previous) {
        const value = previous.value;
        if (
          !isObject(value) ||
          !Number.isSafeInteger(value.count) ||
          !Number.isSafeInteger(value.reservedBytes) ||
          Number(value.count) < 0 ||
          Number(value.reservedBytes) < 0
        )
          throw new BlobEnquiryStorageError();
        count = Number(value.count);
        reservedBytes = Number(value.reservedBytes);
      }
      if (count >= countCap || reservedBytes + bytes > settings.monthlyReservedBytes)
        throw new BlobEnquiryQuotaError(scope);
      try {
        await sdk.put(
          path,
          JSON.stringify({ count: count + 1, reservedBytes: reservedBytes + bytes }),
          {
            ...writeOptions(scope === 'day' ? 2 : 35),
            contentType: 'application/json',
            ...(previous ? { ifMatch: previous.etag } : { allowOverwrite: false }),
          },
        );
        return;
      } catch (error) {
        if (error instanceof BlobPreconditionFailedError) continue;
        const current = await readJson(path);
        if (current && (!previous || current.etag !== previous.etag)) continue;
        throw new BlobEnquiryStorageError();
      }
    }
    throw new BlobEnquiryConflictError();
  }

  async function readReceipt(id: string, payloadDigest: string) {
    const record = await readJson(`enquiries/${id}/aanvraag.json`);
    if (!record) return null;
    const value = record.value;
    if (
      !isObject(value) ||
      value.schemaVersion !== 4 ||
      value.eventType !== 'enquiry.received' ||
      value.test !== false ||
      value.id !== id ||
      !Array.isArray(value.photos) ||
      !Array.isArray(value.documents) ||
      !isObject(value.data)
    )
      throw new BlobEnquiryStorageError();
    if (value.payloadDigest !== payloadDigest) throw new BlobEnquiryConflictError();
    return value as Receipt;
  }

  async function duplicateResult(id: string) {
    const status = await readJson(`enquiries/${id}/mailstatus.json`);
    const value = status?.value;
    const known = isObject(value) && isObject(value.owner) && isObject(value.receipt);
    return {
      id,
      duplicate: true,
      ownerNotified: Boolean(known && (value.owner as Record<string, unknown>).accepted === true),
      receiptSent: Boolean(known && (value.receipt as Record<string, unknown>).accepted === true),
      mailStatusStored: Boolean(known),
    };
  }

  /** Caller must hold claim(token) until this method completes, then release its exact lease. */
  async function receive(data: Enquiry, photos: Buffer[], documents: Buffer[], token: string) {
    if (!token) throw new BlobEnquiryConfigurationError();
    if (
      photos.length > 4 ||
      documents.length > 1 ||
      [...photos, ...documents].some((bytes) => !Buffer.isBuffer(bytes)) ||
      documents.some((bytes) => bytes.length > 1024 * 1024)
    )
      throw new BlobEnquiryConfigurationError();
    const outputBytes = [...photos, ...documents].reduce((total, bytes) => total + bytes.length, 0);
    if (outputBytes > MAX_OUTPUT_BYTES) throw new BlobEnquiryConfigurationError();
    const payload = createHmac('sha256', settings.signingSecret).update(JSON.stringify(data));
    for (const photo of photos) payload.update(`photo:${photo.length}:`).update(photo);
    for (const document of documents)
      payload.update(`document:${document.length}:`).update(document);
    const payloadDigest = payload.digest('hex');
    const id = digest(token).slice(0, 32),
      prefix = `enquiries/${id}`;
    if (await readReceipt(id, payloadDigest)) return duplicateResult(id);

    const receivedAt = new Date(now()).toISOString();
    const attemptPrefix = `${prefix}/${randomUUID()}`;
    const receipt: Receipt = {
      schemaVersion: 4,
      eventType: 'enquiry.received',
      source: 'gevelzorg-website',
      test: false,
      id,
      payloadDigest,
      receivedAt,
      expiresAfterDays: settings.retentionDays,
      data,
      photos: photos.map((_, index) => `${attemptPrefix}/foto-${index + 1}.webp`),
      documents: documents.map((_, index) => ({
        key: `${attemptPrefix}/quarantine/document-${index + 1}.bin`,
        review: 'pending',
      })),
      followup: 'pending',
      appSync: 'pending',
    };
    const receiptBody = JSON.stringify(receipt);
    const reservedBytes = outputBytes + Buffer.byteLength(receiptBody) + MAIL_STATUS_RESERVATION;
    await reserveCounter('day', receivedAt.slice(0, 10), settings.dailyCap, reservedBytes);
    // No refund after partial failure: reservations may over-restrict, never expand the hard bound.
    await reserveCounter('month', receivedAt.slice(0, 7), settings.monthlyCap, reservedBytes);

    const written: string[] = [];
    let canonicalWriteAttempted = false;
    try {
      for (const [index, bytes] of photos.entries()) {
        const path = receipt.photos[index];
        written.push(path);
        await sdk.put(path, bytes, {
          ...writeOptions(settings.retentionDays),
          allowOverwrite: false,
          contentType: 'image/webp',
        });
      }
      for (const [index, bytes] of documents.entries()) {
        const path = receipt.documents[index].key;
        written.push(path);
        await sdk.put(path, bytes, {
          ...writeOptions(settings.retentionDays),
          allowOverwrite: false,
          contentType: 'application/octet-stream',
        });
      }
      canonicalWriteAttempted = true;
      await sdk.put(`${prefix}/aanvraag.json`, receiptBody, {
        ...writeOptions(settings.retentionDays),
        allowOverwrite: false,
        contentType: 'application/json',
      });
    } catch {
      // Never delete files after an ambiguous canonical write while its outcome is unreadable.
      let committed: Receipt | null = null;
      if (canonicalWriteAttempted) {
        committed = await readReceipt(id, payloadDigest);
        const ownAttempt =
          committed &&
          JSON.stringify(committed.photos) === JSON.stringify(receipt.photos) &&
          JSON.stringify(committed.documents) === JSON.stringify(receipt.documents);
        if (ownAttempt) return duplicateResult(id);
      }
      if (written.length)
        await sdk
          .del(written, { storeId: settings.storeId, abortSignal: AbortSignal.timeout(8000) })
          .catch(() => undefined);
      if (committed) return duplicateResult(id);
      throw new BlobEnquiryStorageError();
    }

    // De aanvraag is nu duurzaam opgeslagen. De meldingen mogen na het antwoord aan de bezoeker volgen.
    const notify = async () => {
    const initial = (): NotificationStatus => ({
      accepted: false,
      attempts: 0,
      lastAttemptAt: null,
      failure: 'pending',
    });
    const status: MailStatus = { owner: initial(), receipt: initial(), checkedAt: receivedAt };
    const attemptMail = async (
      role: 'owner' | 'receipt',
      to: string,
      subject: string,
      text: string,
      html?: string,
    ) => {
      status[role].attempts = 1;
      status[role].lastAttemptAt = new Date(now()).toISOString();
      try {
        status[role].accepted = await mail(
          to,
          subject,
          text,
          `${id}-${role}`,
          role === 'owner'
            ? [
                ...photos.map((content, index) => ({
                  filename: `foto-${index + 1}.webp`,
                  content,
                  contentType: 'image/webp',
                })),
                ...documents.map((content, index) => ({
                  filename: `projectdocument-${index + 1}.pdf`,
                  content,
                  contentType: 'application/octet-stream',
                })),
              ]
            : [],
          html,
        );
        status[role].failure = status[role].accepted ? null : 'recipient-not-accepted';
      } catch {
        status[role].failure = 'transport-error';
      }
    };
    const ownerMessage = ownerMail(data, id, {
      photos: photos.length,
      documents: documents.length,
      dossier: prefix,
    });
    await attemptMail(
      'owner',
      settings.ownerEmail,
      ownerMessage.subject,
      ownerMessage.text,
      ownerMessage.html,
    );
    const receiptMessage = receiptMail(data, id);
    await attemptMail(
      'receipt',
      data.email,
      receiptMessage.subject,
      receiptMessage.text,
      receiptMessage.html,
    );
    status.checkedAt = new Date(now()).toISOString();
    let mailStatusStored = false;
    try {
      await sdk.put(`${prefix}/mailstatus.json`, JSON.stringify(status), {
        ...writeOptions(settings.retentionDays),
        contentType: 'application/json',
        allowOverwrite: false,
      });
      mailStatusStored = true;
    } catch {
      // The canonical receipt still proves intake; missing status explicitly requires follow-up.
    }
    return {
      ownerNotified: status.owner.accepted as boolean | null,
      receiptSent: status.receipt.accepted as boolean | null,
      mailStatusStored,
    };
    };
    if (dependencies.defer) {
      dependencies.defer(() => notify().catch(() => undefined));
      return { id, duplicate: false, ownerNotified: null, receiptSent: null, mailStatusStored: false };
    }
    return { id, duplicate: false, ...(await notify()) };
  }

  return { allowRequest, claim, release, receive };
}
