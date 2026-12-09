export type BlobEnquirySettings = {
  storeId: string;
  signingSecret: string;
  ownerEmail: string;
  retentionDays: number;
  dailyCap: number;
  monthlyCap: number;
  monthlyReservedBytes: number;
};

export class BlobEnquiryConfigurationError extends Error {
  constructor() {
    super('production-enquiry-configuration-invalid');
  }
}

const positiveInteger = (value: number, maximum: number) =>
  Number.isSafeInteger(value) && value > 0 && value <= maximum;

/** Pure validation: safe to import without loading storage, crypto or mail modules. */
export function validateBlobEnquirySettings(settings: BlobEnquirySettings): BlobEnquirySettings {
  if (
    !/^store_[A-Za-z0-9]+$/.test(settings.storeId) ||
    settings.signingSecret.length < 32 ||
    !/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(settings.ownerEmail) ||
    !positiveInteger(settings.retentionDays, 365) ||
    !positiveInteger(settings.dailyCap, 1000) ||
    !positiveInteger(settings.monthlyCap, 10_000) ||
    !positiveInteger(settings.monthlyReservedBytes, 1024 * 1024 * 1024)
  )
    throw new BlobEnquiryConfigurationError();
  return Object.freeze({ ...settings });
}

/** Parse only; the caller separately checks legal, mail and operational approval. */
export function readBlobEnquirySettings(env: Record<string, string | undefined> = process.env) {
  if (
    env.VERCEL !== '1' ||
    env.VERCEL_ENV !== 'production' ||
    env.ENQUIRY_MODE !== 'production' ||
    env.ENQUIRY_STORAGE !== 'blob'
  )
    throw new BlobEnquiryConfigurationError();
  const integer = (key: string) => (/^[1-9]\d*$/.test(env[key] || '') ? Number(env[key]) : NaN);
  return validateBlobEnquirySettings({
    storeId: env.BLOB_STORE_ID || '',
    signingSecret: env.FORM_SIGNING_SECRET || '',
    ownerEmail: env.ENQUIRY_TO || '',
    retentionDays: integer('ENQUIRY_RETENTION_DAYS'),
    dailyCap: integer('ENQUIRY_DAILY_CAP'),
    monthlyCap: integer('ENQUIRY_MONTHLY_CAP'),
    monthlyReservedBytes: integer('ENQUIRY_MONTHLY_RESERVED_BYTES'),
  });
}

export function blobSettingsReady(env: Record<string, string | undefined> = process.env) {
  try {
    readBlobEnquirySettings(env);
    return true;
  } catch {
    return false;
  }
}
