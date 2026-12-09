import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { enquiriesReady } from '../src/lib/config';

const original = { ...process.env };
afterEach(() => {
  process.env = { ...original };
});
function readyFixture() {
  Object.assign(process.env, {
    VERCEL: '1',
    VERCEL_ENV: 'production',
    ENQUIRY_MODE: 'production',
    ENQUIRY_STORAGE: 'blob',
    ENQUIRIES_ENABLED: 'true',
    ENQUIRY_FOLLOWUP_READY: 'true',
    PRIVACY_APPROVED: 'true',
    FORM_SIGNING_SECRET: 'unit-signing-value-that-is-long-enough-for-validation',
    BLOB_STORE_ID: 'store_unit',
    ENQUIRY_RETENTION_DAYS: '90',
    ENQUIRY_DAILY_CAP: '50',
    ENQUIRY_MONTHLY_CAP: '500',
    ENQUIRY_MONTHLY_RESERVED_BYTES: '536870912',
    MAIL_TRANSPORT: 'smtp',
    SMTP_HOST: 'smtp.example.invalid',
    SMTP_PORT: '587',
    SMTP_USER: 'test@example.invalid',
    SMTP_PASSWORD: 'unit-password',
    MAIL_FROM: 'test@example.invalid',
    ENQUIRY_TO: 'test@example.invalid',
    LEGAL_NAME: 'Testexploitant',
    LEGAL_ENTERPRISE_NUMBER: 'unit-record',
    LEGAL_ADDRESS: 'Fictief testadres',
    PRIVACY_CONTACT_EMAIL: 'test@example.invalid',
    BOT_PROTECTION: 'botid-basic',
    NEXT_PUBLIC_BOT_PROTECTION: 'botid-basic',
  });
}

test('productie Blob gebruikt eigen vereisten en behoeft geen ongebruikte AWS of Redis sleutels', () => {
  readyFixture();
  for (const key of [
    'AWS_REGION',
    'AWS_ACCESS_KEY_ID',
    'AWS_SECRET_ACCESS_KEY',
    'ENQUIRY_BUCKET',
    'UPSTASH_REDIS_REST_URL',
    'UPSTASH_REDIS_REST_TOKEN',
    'NEXT_PUBLIC_TURNSTILE_SITE_KEY',
    'TURNSTILE_SECRET_KEY',
    'TURNSTILE_HOSTNAME',
  ])
    delete process.env[key];
  assert.equal(enquiriesReady(), true);
});

test('productie blijft dicht bij ontbrekende ontvangst, privacy, opvolging of veiligheidskeuze', () => {
  for (const [key, value] of [
    ['PRIVACY_APPROVED', 'false'],
    ['ENQUIRY_FOLLOWUP_READY', 'false'],
    ['BLOB_STORE_ID', ''],
    ['ENQUIRY_DAILY_CAP', '0'],
    ['SMTP_PASSWORD', ''],
    ['NEXT_PUBLIC_BOT_PROTECTION', 'turnstile'],
    ['LEGAL_NAME', ''],
  ]) {
    readyFixture();
    process.env[key] = value;
    assert.equal(enquiriesReady(), false, key);
  }
});

test('productieadapter kan niet via Preview als productie worden geactiveerd', () => {
  readyFixture();
  process.env.VERCEL_ENV = 'preview';
  assert.equal(enquiriesReady(), false);
});

test('niet gepubliceerd adres vraagt expliciete eigenaarskeuze en vervangt geen privacy of beveiliging', () => {
  readyFixture();
  delete process.env.LEGAL_ADDRESS;
  delete process.env.LEGAL_ADDRESS_POLICY;
  assert.equal(enquiriesReady(), false);
  process.env.LEGAL_ADDRESS_POLICY = 'withheld-by-owner';
  assert.equal(enquiriesReady(), true);
  process.env.PRIVACY_APPROVED = 'false';
  assert.equal(enquiriesReady(), false);
});
