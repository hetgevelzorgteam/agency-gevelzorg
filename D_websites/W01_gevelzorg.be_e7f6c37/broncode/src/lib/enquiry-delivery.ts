import {
  GetPublicAccessBlockCommand,
  PutObjectCommand,
  S3Client,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';
import sharp from 'sharp';
import type { Enquiry } from './enquiry-validation';
import { sign } from './enquiry-security';
import { sendEnquiryMail as mail } from './enquiry-mail';
import { receiptMail } from './receipt-mail';
import { ownerMail } from './owner-mail';

const s3 = () => new S3Client({ region: process.env.AWS_REGION, maxAttempts: 2 });
// PDF's blijven onbewerkte, private bijlagen. Nooit automatisch openen of renderen.
// De bestandssignatuur is geen malwarecontrole; opvolging vereist een veilige review.
export async function readDocument(file: File) {
  const bytes = Buffer.from(await file.arrayBuffer());
  if (
    file.type !== 'application/pdf' ||
    bytes.length > 1024 * 1024 ||
    !bytes
      .subarray(0, 8)
      .toString('ascii')
      .match(/^%PDF-1\.[0-7]|^%PDF-2\.0/) ||
    !bytes.subarray(-1024).toString('ascii').includes('%%EOF')
  )
    throw new Error('invalid-document');
  return bytes;
}
export async function normalisePhoto(file: File) {
  const bytes = Buffer.from(await file.arrayBuffer());
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const webp =
    bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  if (!jpeg && !png && !webp) throw new Error('invalid-photo');
  try {
    const image = sharp(bytes, {
      limitInputPixels: 25_000_000,
      animated: false,
      failOn: 'warning',
    });
    const meta = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(meta.format || '') || (meta.pages || 1) > 1)
      throw new Error('invalid-photo');
    return await image
      .rotate()
      .resize({ width: 2200, height: 2200, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw new Error('invalid-photo');
  }
}
export async function assertPrivateBucket(client: S3Client) {
  const { PublicAccessBlockConfiguration: c } = await client.send(
    new GetPublicAccessBlockCommand({ Bucket: process.env.ENQUIRY_BUCKET }),
  );
  if (
    !c?.BlockPublicAcls ||
    !c.IgnorePublicAcls ||
    !c.BlockPublicPolicy ||
    !c.RestrictPublicBuckets
  )
    throw new Error('private-storage-required');
}
export async function receiveEnquiry(
  data: Enquiry,
  photos: Buffer[],
  token: string,
  client: S3Client = s3(),
  documents: Buffer[] = [],
) {
  await assertPrivateBucket(client);
  const id = sign(token).slice(0, 32);
  const prefix = `enquiries/${id}`;
  const key = `${prefix}/aanvraag.json`;
  try {
    await client.send(new HeadObjectCommand({ Bucket: process.env.ENQUIRY_BUCKET, Key: key }));
    return { id, duplicate: true };
  } catch (e) {
    if ((e as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode !== 404)
      throw e;
  }
  for (const [i, photo] of photos.entries())
    await client.send(
      new PutObjectCommand({
        Bucket: process.env.ENQUIRY_BUCKET,
        Key: `${prefix}/foto-${i + 1}.webp`,
        Body: photo,
        ContentType: 'image/webp',
        ServerSideEncryption: 'AES256',
      }),
    );
  for (const [i, document] of documents.entries())
    await client.send(
      new PutObjectCommand({
        Bucket: process.env.ENQUIRY_BUCKET,
        Key: `${prefix}/quarantine/document-${i + 1}.pdf`,
        Body: document,
        ContentType: 'application/octet-stream',
        ContentDisposition: 'attachment',
        ServerSideEncryption: 'AES256',
        Metadata: { review: 'pending', automaticPreview: 'disabled' },
      }),
    );
  // Het JSON-object is het duurzame ontvangstbewijs. Geen succes vóór deze write.
  await client.send(
    new PutObjectCommand({
      Bucket: process.env.ENQUIRY_BUCKET,
      Key: key,
      Body: JSON.stringify({
        schemaVersion: 2,
        eventType: 'enquiry.received',
        source: 'gevelzorg-website',
        id,
        receivedAt: new Date().toISOString(),
        data,
        photos: photos.map((_, i) => `${prefix}/foto-${i + 1}.webp`),
        documents: documents.map((_, i) => ({
          key: `${prefix}/quarantine/document-${i + 1}.pdf`,
          review: 'pending',
        })),
        followup: 'pending',
        appSync: 'pending',
      }),
      ContentType: 'application/json',
      ServerSideEncryption: 'AES256',
      IfNoneMatch: '*',
    }),
  );
  // Bevestigde ontvangst blijft geldig als de mailprovider tijdelijk niet beschikbaar is.
  let ownerNotified = false,
    receiptSent = false;
  try {
    const owner = ownerMail(data, id, {
      photos: photos.length,
      documents: documents.length,
      dossier: prefix,
    });
    ownerNotified = await mail(
      process.env.ENQUIRY_TO!,
      owner.subject,
      owner.text,
      `${id}-owner`,
      [],
      owner.html,
    );
    const receipt = receiptMail(data, id);
    receiptSent = await mail(
      data.email,
      receipt.subject,
      receipt.text,
      `${id}-receipt`,
      [],
      receipt.html,
    );
  } catch {
    /* Geen persoonsgegevens loggen; opvolgstatus blijft duurzaam bewaard. */
  }
  try {
    await client.send(
      new PutObjectCommand({
        Bucket: process.env.ENQUIRY_BUCKET,
        Key: `${prefix}/mailstatus.json`,
        Body: JSON.stringify({ ownerNotified, receiptSent, checkedAt: new Date().toISOString() }),
        ContentType: 'application/json',
        ServerSideEncryption: 'AES256',
      }),
    );
  } catch {
    /* Ontvangstrecord blijft bron voor manuele opvolging. */
  }
  return { id, duplicate: false };
}
