import assert from 'node:assert/strict';
import { afterEach, test, mock } from 'node:test';
import { createFormToken, verifyFormToken } from '../src/lib/enquiry-security';
import {
  validateEnquiry,
  validateFileLimits,
  validateAttachments,
  MAX_FILE_BYTES,
} from '../src/lib/enquiry-validation';
import {
  normalisePhoto,
  readDocument,
  assertPrivateBucket,
  receiveEnquiry,
} from '../src/lib/enquiry-delivery';
import { POST } from '../src/app/api/aanvraag/route';
import { cmsEnabled } from '../src/lib/cms';
import sharp from 'sharp';
import type { S3Client } from '@aws-sdk/client-s3';
import nodemailer from 'nodemailer';
import { mailConfigured } from '../src/lib/config';
import { smtpOptions, sendEnquiryMail } from '../src/lib/enquiry-mail';

function valid() {
  const f = new FormData();
  Object.entries({
    mode: 'simple',
    name: 'Voorbeeld',
    email: 'test@example.invalid',
    location: '9000',
    service: 'elastisch-voegwerk',
    message: 'Ik wil de voegen laten beoordelen.',
    privacy: 'on',
  }).forEach(([k, v]) => f.set(k, v));
  return f;
}
const originalEnv = { ...process.env };
afterEach(() => {
  process.env = { ...originalEnv };
  mock.restoreAll();
});
test('JouwWeb SMTP vereist credentials en een versleutelde verbinding', async () => {
  process.env.MAIL_TRANSPORT = 'smtp';
  process.env.SMTP_HOST = 'mail.jouwweb.nl';
  process.env.SMTP_PORT = '587';
  process.env.SMTP_USER = 'test@example.invalid';
  delete process.env.SMTP_PASSWORD;
  assert.equal(mailConfigured(), false);
  process.env.SMTP_PASSWORD = 'test-only';
  assert.equal(mailConfigured(), true);
  assert.equal(smtpOptions().requireTLS, true);
  assert.equal(smtpOptions().tls.rejectUnauthorized, true);
  assert.equal(smtpOptions().disableUrlAccess, true);
  let closed = false;
  mock.method(nodemailer, 'createTransport', () => ({
    sendMail: async () => ({ accepted: ['test@example.invalid'], rejected: [] }),
    close: () => {
      closed = true;
    },
  }));
  assert.equal(
    await sendEnquiryMail('test@example.invalid', 'Test', 'Geen echte verzending', 'test-id'),
    true,
  );
  assert.equal(closed, true);
  process.env.SMTP_PORT = '25';
  assert.equal(mailConfigured(), false);
  assert.throws(() => smtpOptions());
});
test('telefoon is bewust optioneel; eenvoudige aanvraag valideert', () => {
  assert.deepEqual(validateEnquiry(valid()).errors, {});
});
test('eenvoudige aanvraag met foto bereikt de configuratiepoort, geen foutieve routeweigering', async () => {
  process.env.ENQUIRIES_ENABLED = 'false';
  const form = valid();
  form.append('photos', new File(['example'], 'gevel.jpg', { type: 'image/jpeg' }));
  const response = await POST(
    new Request('http://localhost:3000/api/aanvraag', {
      method: 'POST',
      headers: { origin: 'http://localhost:3000' },
      body: form,
    }),
  );
  assert.equal(response.status, 503);
  assert.equal((await response.json()).ok, false);
});
test('PDF bijlagen krijgen een type-, grootte- en gezamenlijke grenscontrole', async () => {
  const pdf = new File(['%PDF-1.7\nexample\n%%EOF'], 'plan.pdf', { type: 'application/pdf' });
  assert.equal(validateAttachments([], [pdf]), null);
  assert.ok(validateAttachments([], [pdf, pdf]));
  assert.ok(
    validateAttachments(
      Array(4).fill(new File([new Uint8Array(MAX_FILE_BYTES)], 'a.jpg', { type: 'image/jpeg' })),
      [pdf],
    ),
  );
  assert.ok((await readDocument(pdf)).length);
  await assert.rejects(() =>
    readDocument(new File(['<html>'], 'fake.pdf', { type: 'application/pdf' })),
  );
});
test('PDF wordt privé als download opgeslagen vóór het duurzame ontvangstrecord', async () => {
  const writes: Record<string, unknown>[] = [];
  const client = {
    send: async (command: { constructor: { name: string }; input: Record<string, unknown> }) => {
      if (command.constructor.name === 'GetPublicAccessBlockCommand')
        return {
          PublicAccessBlockConfiguration: {
            BlockPublicAcls: true,
            IgnorePublicAcls: true,
            BlockPublicPolicy: true,
            RestrictPublicBuckets: true,
          },
        };
      if (command.constructor.name === 'HeadObjectCommand')
        throw { $metadata: { httpStatusCode: 404 } };
      writes.push(command.input);
      return {};
    },
  } as unknown as S3Client;
  mock.method(globalThis, 'fetch', async () => {
    throw new Error('offline');
  });
  await receiveEnquiry(validateEnquiry(valid()).data, [], 'document-token', client, [
    Buffer.from('%PDF-1.7\n%%EOF'),
  ]);
  assert.match(String(writes[0].Key), /quarantine\/document-1.pdf$/);
  assert.equal(writes[0].ContentType, 'application/octet-stream');
  assert.equal(writes[0].ContentDisposition, 'attachment');
  assert.equal(writes[0].ServerSideEncryption, 'AES256');
  assert.match(String(writes[1].Key), /aanvraag.json$/);
  assert.equal(JSON.parse(String(writes[1].Body)).documents[0].review, 'pending');
});

test('nieuwe specialisaties en actuele CMS-keuzes kunnen worden aangevraagd', () => {
  for (const service of ['betonherstel', 'decaperen', 'stoomreiniging', 'betoncoatings']) {
    const form = valid();
    form.set('service', service);
    assert.deepEqual(validateEnquiry(form).errors, {});
  }
  const form = valid();
  form.set('service', 'aanvullende-cms-dienst');
  assert.ok(validateEnquiry(form).errors.service);
  assert.deepEqual(validateEnquiry(form, ['aanvullende-cms-dienst']).errors, {});
});
test('server verwerpt ontbrekende velden, te lange tekst, headerinvoer en ongeldige keuzes', () => {
  const f = valid();
  f.set('email', 'test@example.invalid\r\nBcc: other');
  f.set('message', 'a'.repeat(4001));
  f.set('service', 'onbekend');
  f.delete('privacy');
  const e = validateEnquiry(f).errors;
  for (const k of ['email', 'message', 'service', 'privacy']) assert.ok(e[k]);
});
test('uitgebreide route vereist opdrachtgever, gebouw en timing', () => {
  const f = valid();
  f.set('mode', 'extended');
  const e = validateEnquiry(f).errors;
  for (const k of ['requester', 'building', 'timing']) assert.ok(e[k]);
});
test('ondertekende formuliertokens verlopen en tolereren geen manipulatie', () => {
  const secret = 'a'.repeat(40);
  const now = Date.now();
  const token = createFormToken(now, secret);
  assert.equal(verifyFormToken(token, now + 3000, secret), true);
  assert.equal(verifyFormToken(token, now + 1000, secret), false);
  assert.equal(verifyFormToken(token, now + 7200001, secret), false);
  assert.equal(verifyFormToken(token + 'x', now + 3000, secret), false);
  assert.equal(verifyFormToken(token, now + 3000, 'b'.repeat(40)), false);
});
test('fotolimieten: aantal, grootte en MIME-type', () => {
  const jpg = new File(['x'], 'foto.jpg', { type: 'image/jpeg' });
  assert.equal(validateFileLimits([jpg]), null);
  assert.ok(validateFileLimits(Array(5).fill(jpg)));
  assert.ok(
    validateFileLimits([
      new File([new Uint8Array(MAX_FILE_BYTES + 1)], 'groot.jpg', { type: 'image/jpeg' }),
    ]),
  );
  assert.ok(validateFileLimits([new File(['<svg/>'], 'foto.svg', { type: 'image/svg+xml' })]));
});
test('server decodeert echte foto en hercodeert zonder metadata', async () => {
  const original = await sharp({
    create: { width: 40, height: 40, channels: 3, background: '#eee' },
  })
    .jpeg()
    .withMetadata({ orientation: 6 })
    .toBuffer();
  const output = await normalisePhoto(
    new File([new Uint8Array(original)], 'a.jpg', { type: 'image/jpeg' }),
  );
  const meta = await sharp(output).metadata();
  assert.equal(meta.format, 'webp');
  assert.equal(meta.exif, undefined);
  assert.equal(meta.orientation, undefined);
});
test('vermomde SVG met JPEG-type wordt geweigerd', async () => {
  await assert.rejects(() =>
    normalisePhoto(
      new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], 'fake.jpg', { type: 'image/jpeg' }),
    ),
  );
});
test('publiek toegankelijke opslag wordt geblokkeerd', async () => {
  const bad = {
    send: async () => ({
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        IgnorePublicAcls: true,
        BlockPublicPolicy: false,
        RestrictPublicBuckets: true,
      },
    }),
  } as unknown as S3Client;
  await assert.rejects(() => assertPrivateBucket(bad), /private-storage-required/);
});
test('API geeft nooit succes zonder ingerichte ontvangst', async () => {
  process.env.ENQUIRIES_ENABLED = 'false';
  const response = await POST(
    new Request('http://localhost:3000/api/aanvraag', {
      method: 'POST',
      headers: { origin: 'http://localhost:3000' },
      body: valid(),
    }),
  );
  assert.equal(response.status, 503);
  assert.equal((await response.json()).ok, false);
});
test('API valideert zelfstandig en geeft veldfouten', async () => {
  const response = await POST(
    new Request('http://localhost:3000/api/aanvraag', {
      method: 'POST',
      headers: { origin: 'http://localhost:3000' },
      body: new FormData(),
    }),
  );
  assert.equal(response.status, 422);
  assert.ok((await response.json()).errors.email);
});
test('API weigert cross-origin verzoeken', async () => {
  const response = await POST(
    new Request('http://localhost:3000/api/aanvraag', {
      method: 'POST',
      headers: { origin: 'https://example.invalid' },
      body: valid(),
    }),
  );
  assert.equal(response.status, 403);
});
test('API weigert te grote request vóór parsing', async () => {
  const response = await POST(
    new Request('http://localhost:3000/api/aanvraag', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        'content-length': '99999999',
        'content-type': 'multipart/form-data; boundary=x',
      },
      body: 'x',
    }),
  );
  assert.equal(response.status, 413);
});
test('API begrenst ook een body zonder content-length onder de hostinglimiet', async () => {
  const response = await POST(
    new Request('http://localhost:3000/api/aanvraag', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        'content-type': 'multipart/form-data; boundary=test',
      },
      body: new Uint8Array(5 * 1024 * 1024),
    }),
  );
  assert.equal(response.status, 413);
});
test('lokaal CMS kan nooit in een Vercel-omgeving starten', () => {
  process.env.NEXT_PUBLIC_CMS_MODE = 'local';
  process.env.VERCEL = '1';
  assert.equal(cmsEnabled(), false);
});
test('duurzame ontvangst gaat vóór mail; provideruitval verliest geen aanvraag', async () => {
  const events: string[] = [];
  const objects = new Map<string, string>();
  const client = {
    send: async (command: {
      constructor: { name: string };
      input: { Key?: string; Body?: string };
    }) => {
      const name = command.constructor.name;
      events.push(name);
      if (name === 'GetPublicAccessBlockCommand')
        return {
          PublicAccessBlockConfiguration: {
            BlockPublicAcls: true,
            IgnorePublicAcls: true,
            BlockPublicPolicy: true,
            RestrictPublicBuckets: true,
          },
        };
      if (name === 'HeadObjectCommand') throw { $metadata: { httpStatusCode: 404 } };
      if (name === 'PutObjectCommand') objects.set(command.input.Key!, String(command.input.Body));
      return {};
    },
  } as unknown as S3Client;
  mock.method(globalThis, 'fetch', async () => {
    events.push('mail');
    throw new Error('provider unavailable');
  });
  const result = await receiveEnquiry(validateEnquiry(valid()).data, [], 'test-token', client);
  assert.equal(result.duplicate, false);
  assert.ok(objects.has(`enquiries/${result.id}/aanvraag.json`));
  assert.ok(events.indexOf('PutObjectCommand') < events.indexOf('mail'));
  assert.equal(
    JSON.parse(objects.get(`enquiries/${result.id}/mailstatus.json`)!).receiptSent,
    false,
  );
});
test('opslagfout geeft geen bevestigde ontvangst en verstuurt geen mail', async () => {
  let mails = 0;
  const client = {
    send: async (command: { constructor: { name: string } }) => {
      if (command.constructor.name === 'GetPublicAccessBlockCommand')
        return {
          PublicAccessBlockConfiguration: {
            BlockPublicAcls: true,
            IgnorePublicAcls: true,
            BlockPublicPolicy: true,
            RestrictPublicBuckets: true,
          },
        };
      if (command.constructor.name === 'HeadObjectCommand')
        throw { $metadata: { httpStatusCode: 404 } };
      throw new Error('storage failed');
    },
  } as unknown as S3Client;
  mock.method(globalThis, 'fetch', async () => {
    mails++;
    return Response.json({ id: 'fake' });
  });
  await assert.rejects(
    () => receiveEnquiry(validateEnquiry(valid()).data, [], 'test-token', client),
    /storage failed/,
  );
  assert.equal(mails, 0);
});
test('herhaalde sessie maakt geen extra dossier of mail', async () => {
  const calls: string[] = [];
  const client = {
    send: async (command: { constructor: { name: string } }) => {
      calls.push(command.constructor.name);
      return command.constructor.name === 'GetPublicAccessBlockCommand'
        ? {
            PublicAccessBlockConfiguration: {
              BlockPublicAcls: true,
              IgnorePublicAcls: true,
              BlockPublicPolicy: true,
              RestrictPublicBuckets: true,
            },
          }
        : {};
    },
  } as unknown as S3Client;
  const result = await receiveEnquiry(validateEnquiry(valid()).data, [], 'test-token', client);
  assert.equal(result.duplicate, true);
  assert.deepEqual(calls, ['GetPublicAccessBlockCommand', 'HeadObjectCommand']);
});
