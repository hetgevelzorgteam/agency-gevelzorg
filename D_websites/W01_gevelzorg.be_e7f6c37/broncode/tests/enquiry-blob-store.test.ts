import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BlobPreconditionFailedError,
  type PutCommandOptions,
  type GetCommandOptions,
  type DeleteCommandOptions,
} from '@vercel/blob';
import {
  createBlobEnquiryStore,
  readBlobEnquirySettings,
  BlobEnquiryConfigurationError,
  BlobEnquiryQuotaError,
  BlobEnquiryConflictError,
  BlobEnquiryStorageError,
  type BlobEnquirySdk,
  type BlobEnquirySettings,
} from '../src/lib/enquiry-blob-store';
import type { sendEnquiryMail } from '../src/lib/enquiry-mail';
import { validateEnquiry } from '../src/lib/enquiry-validation';
import { blobSettingsReady } from '../src/lib/enquiry-blob-config';

type Stored = { body: Buffer; etag: string; options: PutCommandOptions };
class MemoryBlob implements BlobEnquirySdk {
  objects = new Map<string, Stored>();
  events: string[] = [];
  serial = 0;
  beforePut?: (path: string, body: Buffer, options: PutCommandOptions) => void | Promise<void>;
  afterPut?: (path: string, body: Buffer) => void;
  readFailure?: (path: string) => boolean;
  async get(path: string, options: GetCommandOptions) {
    assert.equal(options.access, 'private');
    assert.equal(options.useCache, false);
    assert.equal(options.storeId, 'store_unit');
    this.events.push('get:' + path);
    if (this.readFailure?.(path)) throw new Error('synthetic-read-failure');
    const value = this.objects.get(path);
    if (!value) return null;
    return {
      statusCode: 200,
      stream: new Response(value.body.toString()).body!,
      blob: { etag: value.etag },
    };
  }
  async put(path: string, body: string | Buffer, options: PutCommandOptions) {
    assert.equal(options.access, 'private');
    assert.equal(options.storeId, 'store_unit');
    assert.equal(options.addRandomSuffix, false);
    assert.ok(options.ttlDays && options.ttlDays > 0);
    const bytes = Buffer.from(body);
    await this.beforePut?.(path, bytes, options);
    // The comparison and write are atomic, as they are at the real conditional-write boundary.
    const previous = this.objects.get(path);
    if (
      (options.ifMatch && previous?.etag !== options.ifMatch) ||
      (options.allowOverwrite === false && previous)
    )
      throw new BlobPreconditionFailedError();
    const etag = String(++this.serial);
    this.objects.set(path, { body: bytes, etag, options });
    this.events.push('put:' + path);
    this.afterPut?.(path, bytes);
    return { etag };
  }
  async del(paths: string | string[], options?: DeleteCommandOptions) {
    assert.equal(options?.storeId, 'store_unit');
    for (const path of typeof paths === 'string' ? [paths] : paths) {
      if (options?.ifMatch && this.objects.get(path)?.etag !== options.ifMatch)
        throw new BlobPreconditionFailedError();
      this.objects.delete(path);
      this.events.push('del:' + path);
    }
  }
  json(path: string) {
    return JSON.parse(this.objects.get(path)!.body.toString());
  }
}

const settings: BlobEnquirySettings = {
  storeId: 'store_unit',
  signingSecret: 'unit-only-signing-secret-that-is-long-enough',
  ownerEmail: 'owner@example.invalid',
  retentionDays: 30,
  dailyCap: 10,
  monthlyCap: 100,
  monthlyReservedBytes: 1024 * 1024,
};
function data() {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    mode: 'simple',
    name: 'Voorbeeld klant',
    email: 'requester@example.invalid',
    location: '9000',
    service: 'kalei',
    message: 'Uitsluitend verzonnen gegevens voor een geïsoleerde test.',
    privacy: 'on',
  }))
    form.set(key, value);
  const result = validateEnquiry(form);
  assert.deepEqual(result.errors, {});
  return result.data;
}
function fixture(overrides: Partial<BlobEnquirySettings> = {}) {
  const sdk = new MemoryBlob();
  const clock = { value: Date.parse('2026-11-15T12:00:00Z') };
  const calls: Parameters<typeof sendEnquiryMail>[] = [];
  const mail: typeof sendEnquiryMail = async (...args) => {
    calls.push(args);
    sdk.events.push('mail');
    return true;
  };
  const options = { settings: { ...settings, ...overrides }, sdk, mail, now: () => clock.value };
  return { sdk, clock, calls, options, store: createBlobEnquiryStore(options) };
}
const receiptPaths = (sdk: MemoryBlob) =>
  [...sdk.objects.keys()].filter((path) => path.endsWith('/aanvraag.json'));
const payloadPaths = (sdk: MemoryBlob) =>
  [...sdk.objects.keys()].filter((path) => /^enquiries\//.test(path));

test('Blob productieconfiguratie is expliciet, begrensd en keurt privacy niet automatisch goed', () => {
  const env: Record<string, string | undefined> = {
    VERCEL: '1',
    VERCEL_ENV: 'production',
    ENQUIRY_MODE: 'production',
    ENQUIRY_STORAGE: 'blob',
    BLOB_STORE_ID: settings.storeId,
    FORM_SIGNING_SECRET: settings.signingSecret,
    ENQUIRY_TO: settings.ownerEmail,
    ENQUIRY_RETENTION_DAYS: '30',
    ENQUIRY_DAILY_CAP: '10',
    ENQUIRY_MONTHLY_CAP: '100',
    ENQUIRY_MONTHLY_RESERVED_BYTES: '1048576',
  };
  const original = { ...env };
  assert.deepEqual(readBlobEnquirySettings(env), settings);
  assert.equal(blobSettingsReady(env), true);
  assert.equal(blobSettingsReady({ ...env, ENQUIRY_RETENTION_DAYS: '' }), false);
  assert.deepEqual(env, original);
  for (const replacement of [
    { VERCEL_ENV: 'preview' },
    { ENQUIRY_MODE: 'test' },
    { VERCEL: '' },
    { ENQUIRY_STORAGE: 's3' },
    { ENQUIRY_RETENTION_DAYS: '' },
    { ENQUIRY_RETENTION_DAYS: '0' },
    { ENQUIRY_RETENTION_DAYS: '366' },
    { ENQUIRY_DAILY_CAP: '1.5' },
    { ENQUIRY_MONTHLY_CAP: '0' },
    { ENQUIRY_MONTHLY_RESERVED_BYTES: 'Infinity' },
  ])
    assert.throws(
      () => readBlobEnquirySettings({ ...env, ...replacement }),
      BlobEnquiryConfigurationError,
    );
  assert.equal(env.PRIVACY_APPROVED, undefined);
});

test('gedeelde limiter laat onder gelijktijdigheid vijf IP pogingen per kwartier door', async () => {
  const f = fixture();
  const secondInstance = createBlobEnquiryStore(f.options);
  const decisions = await Promise.allSettled(
    Array.from({ length: 12 }, (_, index) =>
      (index % 2 ? f.store : secondInstance).allowRequest('198.51.100.24'),
    ),
  );
  assert.equal(
    decisions.filter((result) => result.status === 'fulfilled' && result.value).length,
    5,
  );
  for (const result of decisions)
    if (result.status === 'rejected') assert.ok(result.reason instanceof BlobEnquiryConflictError);
  assert.equal(await f.store.allowRequest('198.51.100.24'), false);
  assert.ok([...f.sdk.objects.keys()].every((path) => !path.includes('198.51.100.24')));
  f.clock.value += 900_000;
  assert.equal(await secondInstance.allowRequest('198.51.100.24'), true);
});

test('wereldwijde pogingquota begrenzen ook beveiligingswrites vanuit wisselende IP adressen', async () => {
  const f = fixture({ dailyCap: 1, monthlyCap: 1 });
  for (let index = 0; index < 3; index++)
    assert.equal(await f.store.allowRequest('198.51.100.' + index), true);
  await assert.rejects(
    () => f.store.allowRequest('198.51.100.99'),
    (error) => error instanceof BlobEnquiryQuotaError && error.scope === 'day',
  );
  assert.equal([...f.sdk.objects.keys()].filter((path) => path.includes('/rate/')).length, 3);
  f.clock.value += 86_400_000;
  await assert.rejects(
    () => f.store.allowRequest('198.51.100.100'),
    (error) => error instanceof BlobEnquiryQuotaError && error.scope === 'month',
  );
  assert.equal([...f.sdk.objects.keys()].filter((path) => path.includes('/rate/')).length, 3);
});

test('CAS lease is exclusief en een verlopen houder kan zijn opvolger niet verwijderen', async () => {
  const f = fixture();
  const leases = await Promise.all([f.store.claim('same-session'), f.store.claim('same-session')]);
  const first = leases.find((lease) => lease !== null)!;
  assert.equal(leases.filter(Boolean).length, 1);
  f.clock.value += 120_001;
  const next = await f.store.claim('same-session');
  assert.ok(next);
  assert.notEqual(next.etag, first.etag);
  assert.equal(await f.store.release(first), false);
  assert.equal(f.sdk.objects.get(next.path)?.etag, next.etag);
  assert.equal(await f.store.release(next), true);
  assert.equal(f.sdk.objects.has(next.path), false);
});

test('private opslag gaat vóór mail en alleen de eigenaar ontvangt foto’s en de PDF met waarschuwing', async () => {
  const f = fixture();
  const photo = Buffer.from('normalized-test-photo');
  const pdf = Buffer.from('%PDF-1.7\nsynthetic document\n%%EOF');
  const result = await f.store.receive(data(), [photo], [pdf], 'receipt-with-files');
  assert.equal(result.duplicate, false);
  assert.equal(result.ownerNotified, true);
  assert.equal(result.receiptSent, true);
  assert.equal(result.mailStatusStored, true);
  const path = `enquiries/${result.id}/aanvraag.json`;
  assert.ok(f.sdk.events.indexOf('put:' + path) < f.sdk.events.indexOf('mail'));
  const receipt = f.sdk.json(path);
  assert.equal(receipt.test, false);
  assert.equal(receipt.schemaVersion, 4);
  assert.equal(receipt.expiresAfterDays, 30);
  assert.equal(receipt.documents[0].review, 'pending');
  assert.equal(
    f.sdk.objects.get(receipt.documents[0].key)!.options.contentType,
    'application/octet-stream',
  );
  assert.match(receipt.documents[0].key, /\/quarantine\/document-1\.bin$/);
  assert.equal(f.calls.length, 2);
  assert.equal(f.calls[0][0], settings.ownerEmail);
  assert.equal(f.calls[0][4]!.length, 2);
  assert.equal(f.calls[0][4]![0].content, photo);
  assert.equal(f.calls[0][4]![0].contentType, 'image/webp');
  assert.equal(f.calls[0][4]![1].filename, 'projectdocument-1.pdf');
  assert.equal(f.calls[0][4]![1].content, pdf);
  assert.equal(f.calls[0][4]![1].contentType, 'application/octet-stream');
  assert.match(f.calls[0][2], /PDF bestanden blijven privé in quarantaine/);
  assert.match(f.calls[0][2], /niet automatisch op veiligheid gecontroleerd/);
  assert.match(f.calls[0][2], /Beoordeel PDF bijlagen voorzichtig/);
  assert.deepEqual(f.calls[1][4], []);
  for (const key of payloadPaths(f.sdk)) {
    assert.equal(f.sdk.objects.get(key)!.options.ttlDays, 30);
    assert.doesNotMatch(key, /Voorbeeld|requester|owner|9000/);
  }
});

test('herhaalde ontvangen sessie maakt geen extra dossier, quotumreservering of mail', async () => {
  const f = fixture();
  const first = await f.store.receive(data(), [], [], 'duplicate-session');
  const eventsAfterFirst = f.sdk.events.filter((event) => event.startsWith('put:')).length;
  const duplicate = await f.store.receive(data(), [], [], 'duplicate-session');
  assert.equal(duplicate.id, first.id);
  assert.equal(duplicate.duplicate, true);
  assert.equal(duplicate.ownerNotified, true);
  assert.equal(receiptPaths(f.sdk).length, 1);
  assert.equal(f.calls.length, 2);
  assert.equal(f.sdk.events.filter((event) => event.startsWith('put:')).length, eventsAfterFirst);
  const changed = {
    ...data(),
    message: 'Een inhoudelijk gewijzigde aanvraag met hetzelfde token.',
  };
  await assert.rejects(
    () => f.store.receive(changed, [], [], 'duplicate-session'),
    BlobEnquiryConflictError,
  );
});

test('geweigerde bijlagewrite ruimt uitsluitend de eigen poging op en verstuurt geen mail', async () => {
  const f = fixture();
  f.sdk.beforePut = (path) => {
    if (path.endsWith('/foto-2.webp')) throw new Error('synthetic-storage-failure');
  };
  await assert.rejects(
    () => f.store.receive(data(), [Buffer.from('one'), Buffer.from('two')], [], 'partial-failure'),
    BlobEnquiryStorageError,
  );
  assert.deepEqual(payloadPaths(f.sdk), []);
  assert.equal(f.calls.length, 0);
  assert.ok(
    f.sdk.events.some((event) => event.startsWith('del:') && event.endsWith('/foto-1.webp')),
  );
});

test('mislukte canonieke write zonder opgeslagen record geeft geen vals succes', async () => {
  const f = fixture();
  f.sdk.beforePut = (path) => {
    if (path.endsWith('/aanvraag.json')) throw new Error('synthetic-canonical-failure');
  };
  await assert.rejects(
    () => f.store.receive(data(), [Buffer.from('one')], [], 'canonical-failure'),
    BlobEnquiryStorageError,
  );
  assert.deepEqual(payloadPaths(f.sdk), []);
  assert.equal(f.calls.length, 0);
});

test('ambigue geslaagde canonical write bewaart gekoppelde bestanden en claimt geen mailacceptatie', async () => {
  const f = fixture();
  f.sdk.afterPut = (path) => {
    if (path.endsWith('/aanvraag.json')) throw new Error('synthetic-lost-response');
  };
  const result = await f.store.receive(
    data(),
    [Buffer.from('one')],
    [Buffer.from('%PDF-1.7\n%%EOF')],
    'ambiguous-write',
  );
  const receipt = f.sdk.json(`enquiries/${result.id}/aanvraag.json`);
  assert.equal(result.duplicate, true);
  assert.equal(result.mailStatusStored, false);
  assert.equal(result.ownerNotified, false);
  assert.ok(f.sdk.objects.has(receipt.photos[0]));
  assert.ok(f.sdk.objects.has(receipt.documents[0].key));
  assert.equal(f.calls.length, 0);
});

test('onleesbare uitkomst na canonical write verwijdert nooit mogelijk gekoppelde bestanden', async () => {
  const f = fixture();
  f.sdk.afterPut = (path) => {
    if (path.endsWith('/aanvraag.json')) {
      f.sdk.readFailure = (candidate) => candidate === path;
      throw new Error('synthetic-lost-response');
    }
  };
  await assert.rejects(
    () => f.store.receive(data(), [Buffer.from('one')], [], 'unreadable-outcome'),
    BlobEnquiryStorageError,
  );
  const paths = receiptPaths(f.sdk);
  assert.equal(paths.length, 1);
  const receipt = f.sdk.json(paths[0]);
  assert.ok(f.sdk.objects.has(receipt.photos[0]));
  assert.equal(f.calls.length, 0);
  assert.equal(f.sdk.events.filter((event) => event.startsWith('del:')).length, 0);
});

test('winnende canonical en bestanden blijven behouden bij gelijktijdige dubbele ontvangst', async () => {
  const f = fixture();
  const photo = Buffer.from('identical-normalized-photo');
  const pdf = Buffer.from('%PDF-1.7\n%%EOF');
  const results = await Promise.all([
    f.store.receive(data(), [photo], [pdf], 'racing-session'),
    f.store.receive(data(), [photo], [pdf], 'racing-session'),
  ]);
  assert.equal(results[0].id, results[1].id);
  assert.equal(results.filter((result) => !result.duplicate).length, 1);
  assert.equal(receiptPaths(f.sdk).length, 1);
  const receipt = f.sdk.json(receiptPaths(f.sdk)[0]);
  assert.ok(f.sdk.objects.has(receipt.photos[0]));
  assert.ok(f.sdk.objects.has(receipt.documents[0].key));
  assert.equal(payloadPaths(f.sdk).filter((path) => path.endsWith('.webp')).length, 1);
  assert.equal(payloadPaths(f.sdk).filter((path) => path.endsWith('.bin')).length, 1);
  assert.equal(f.calls.length, 2);
});

test('mailuitval behoudt ontvangst en de twee meldingen hebben onafhankelijke vervolgstatussen', async () => {
  const f = fixture();
  const store = createBlobEnquiryStore({
    ...f.options,
    mail: async (to) => {
      if (to === settings.ownerEmail)
        throw new Error('synthetic-transport-secret-must-not-be-stored');
      return true;
    },
  });
  const result = await store.receive(data(), [], [], 'mail-failure');
  assert.equal(result.ownerNotified, false);
  assert.equal(result.receiptSent, true);
  assert.equal(result.mailStatusStored, true);
  const status = f.sdk.json(`enquiries/${result.id}/mailstatus.json`);
  assert.equal(status.owner.accepted, false);
  assert.equal(status.owner.attempts, 1);
  assert.equal(status.owner.failure, 'transport-error');
  assert.equal(status.receipt.accepted, true);
  assert.doesNotMatch(JSON.stringify(status), /synthetic-transport-secret/);
  assert.ok(f.sdk.objects.has(`enquiries/${result.id}/aanvraag.json`));
});

test('ontbrekende mailstatus blijft expliciet onbevestigd bij werkelijk opgeslagen ontvangst', async () => {
  const f = fixture();
  f.sdk.beforePut = (path) => {
    if (path.endsWith('/mailstatus.json')) throw new Error('synthetic-status-failure');
  };
  const result = await f.store.receive(data(), [], [], 'missing-mail-status');
  assert.equal(result.mailStatusStored, false);
  assert.equal(receiptPaths(f.sdk).length, 1);
  const duplicate = await f.store.receive(data(), [], [], 'missing-mail-status');
  assert.equal(duplicate.ownerNotified, false);
  assert.equal(duplicate.receiptSent, false);
  assert.equal(duplicate.mailStatusStored, false);
  assert.equal(f.calls.length, 2);
});

test('dag- en maandquota worden ook over verschillende UTC dagen afgedwongen', async () => {
  const daily = fixture({ dailyCap: 1 });
  await daily.store.receive(data(), [], [], 'day-one');
  await assert.rejects(
    () => daily.store.receive(data(), [], [], 'day-two'),
    (error) => error instanceof BlobEnquiryQuotaError && error.scope === 'day',
  );
  assert.equal(receiptPaths(daily.sdk).length, 1);
  const monthly = fixture({ monthlyCap: 1 });
  await monthly.store.receive(data(), [], [], 'month-one');
  monthly.clock.value += 86_400_000;
  await assert.rejects(
    () => monthly.store.receive(data(), [], [], 'month-two'),
    (error) => error instanceof BlobEnquiryQuotaError && error.scope === 'month',
  );
  assert.equal(receiptPaths(monthly.sdk).length, 1);
  monthly.clock.value = Date.parse('2026-12-01T00:00:01Z');
  await monthly.store.receive(data(), [], [], 'new-month');
  assert.equal(receiptPaths(monthly.sdk).length, 2);
});

test('gereserveerde bytes zijn een gedeelde monotone grens, ook na mislukte opslag', async () => {
  const f = fixture({ monthlyReservedBytes: 6000 });
  f.sdk.beforePut = (path) => {
    if (path.endsWith('/aanvraag.json')) throw new Error('synthetic-storage-failure');
  };
  await assert.rejects(
    () => f.store.receive(data(), [], [], 'reserved-failure'),
    BlobEnquiryStorageError,
  );
  f.sdk.beforePut = undefined;
  f.clock.value += 86_400_000;
  await assert.rejects(
    () => f.store.receive(data(), [], [], 'second-reservation'),
    (error) => error instanceof BlobEnquiryQuotaError && error.scope === 'month',
  );
  const counter = f.sdk.json('production-security/quota/month/2026-11.json');
  assert.equal(counter.count, 1);
  assert.ok(counter.reservedBytes <= 6000);
  assert.equal(receiptPaths(f.sdk).length, 0);
});

test('gelijktijdige wereldwijde reserveringen overschrijden geen teller- of byteplafond', async () => {
  const f = fixture({ dailyCap: 3, monthlyCap: 3 });
  const results = await Promise.allSettled(
    Array.from({ length: 15 }, (_, index) => f.store.receive(data(), [], [], 'parallel-' + index)),
  );
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 3);
  for (const path of [
    'production-security/quota/day/2026-11-15.json',
    'production-security/quota/month/2026-11.json',
  ]) {
    const counter = f.sdk.json(path);
    assert.equal(counter.count, 3);
    assert.ok(counter.reservedBytes <= settings.monthlyReservedBytes);
  }
  assert.equal(receiptPaths(f.sdk).length, 3);
});

test('opslaguitval en beschadigde counters geven geen fallback of nieuwe ontvangst', async () => {
  const f = fixture();
  f.sdk.readFailure = () => true;
  await assert.rejects(() => f.store.allowRequest('198.51.100.24'), BlobEnquiryStorageError);
  assert.equal(f.sdk.objects.size, 0);
  f.sdk.readFailure = undefined;
  f.sdk.objects.set('production-security/quota/day/2026-11-15.json', {
    body: Buffer.from('{"count":-1,"reservedBytes":0}'),
    etag: 'seed',
    options: { access: 'private' },
  });
  await assert.rejects(
    () => f.store.receive(data(), [], [], 'corrupt-counter'),
    BlobEnquiryStorageError,
  );
  assert.equal(receiptPaths(f.sdk).length, 0);
  assert.equal(f.calls.length, 0);
});
