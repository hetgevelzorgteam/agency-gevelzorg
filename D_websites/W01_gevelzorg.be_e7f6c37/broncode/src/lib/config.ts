import { blobSettingsReady } from './enquiry-blob-config';

export function mailConfigured() {
  if (process.env.MAIL_TRANSPORT === 'smtp')
    return Boolean(
      process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASSWORD &&
      ['465', '587'].includes(process.env.SMTP_PORT || '587'),
    );
  return Boolean(process.env.RESEND_API_KEY);
}
export const site = {
  name: 'GevelZorg',
  tradingName: process.env.TRADING_NAME || 'Gevelzorg bv',
  preview: process.env.VERCEL_ENV !== 'production',
  url: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || 'info@gevelzorg.be',
  phone: process.env.NEXT_PUBLIC_CONTACT_PHONE || '0470 98 70 76',
  phoneHref: 'tel:+32470987076',
  indexing: process.env.SITE_INDEXING === 'true' && process.env.VERCEL_ENV === 'production',
};

export function isEnquiryTest() {
  return (
    process.env.ENQUIRY_MODE === 'test' &&
    process.env.VERCEL_ENV === 'preview' &&
    process.env.TEST_ACCESS_PROTECTED === 'true'
  );
}
export function isBotIdActive() {
  return (
    process.env.VERCEL === '1' &&
    process.env.VERCEL_ENV === 'production' &&
    process.env.ENQUIRY_MODE === 'production' &&
    process.env.BOT_PROTECTION === 'botid-basic' &&
    process.env.NEXT_PUBLIC_BOT_PROTECTION === 'botid-basic'
  );
}
export function enquiriesReady() {
  if (isEnquiryTest())
    return (
      process.env.ENQUIRIES_ENABLED === 'true' &&
      Boolean(
        process.env.TEST_ENQUIRY_TO &&
        process.env.BLOB_STORE_ID &&
        process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY &&
        process.env.TURNSTILE_SECRET_KEY,
      ) &&
      (process.env.FORM_SIGNING_SECRET?.length || 0) >= 32
    );
  const required = [
    'FORM_SIGNING_SECRET',
    'MAIL_FROM',
    'ENQUIRY_TO',
    'LEGAL_NAME',
    'LEGAL_ENTERPRISE_NUMBER',
    'PRIVACY_CONTACT_EMAIL',
  ];
  const addressRecorded =
    Boolean(process.env.LEGAL_ADDRESS?.trim()) ||
    process.env.LEGAL_ADDRESS_POLICY === 'withheld-by-owner';
  const storageReady =
    process.env.ENQUIRY_STORAGE === 'blob'
      ? blobSettingsReady() && process.env.ENQUIRY_FOLLOWUP_READY === 'true'
      : [
          'AWS_REGION',
          'AWS_ACCESS_KEY_ID',
          'AWS_SECRET_ACCESS_KEY',
          'ENQUIRY_BUCKET',
          'UPSTASH_REDIS_REST_URL',
          'UPSTASH_REDIS_REST_TOKEN',
        ].every((key) => Boolean(process.env[key]?.trim()));
  const protectionReady =
    process.env.BOT_PROTECTION === 'botid-basic'
      ? isBotIdActive()
      : ['NEXT_PUBLIC_TURNSTILE_SITE_KEY', 'TURNSTILE_SECRET_KEY', 'TURNSTILE_HOSTNAME'].every(
          (key) => Boolean(process.env[key]?.trim()),
        );
  return (
    process.env.ENQUIRY_MODE !== 'test' &&
    process.env.ENQUIRIES_ENABLED === 'true' &&
    process.env.PRIVACY_APPROVED === 'true' &&
    mailConfigured() &&
    addressRecorded &&
    storageReady &&
    protectionReady &&
    (process.env.FORM_SIGNING_SECRET?.length || 0) >= 32 &&
    required.every((key) => Boolean(process.env[key]?.trim()))
  );
}
