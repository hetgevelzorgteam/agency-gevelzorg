import { after } from 'next/server';
import { enquiriesReady, isEnquiryTest, isBotIdActive } from '@/lib/config';
import { verifyPublicBrowser } from '@/lib/bot-protection';
import {
  createBlobEnquiryStore,
  BlobEnquiryConflictError,
  BlobEnquiryQuotaError,
  type BlobEnquiryLease,
} from '@/lib/enquiry-blob-store';
import {
  allowTestRequest,
  claimTestLock,
  releaseTestLock,
  receiveTestEnquiry,
} from '@/lib/enquiry-test-store';
import { allowRequest, checkCaptcha, redis, sign, verifyFormToken } from '@/lib/enquiry-security';
import { normalisePhoto, readDocument, receiveEnquiry } from '@/lib/enquiry-delivery';
import { MAX_REQUEST_BYTES, validateEnquiry, validateAttachments } from '@/lib/enquiry-validation';
import { listContent } from '@/lib/content';
const fail = (status: number, message: string, errors?: Record<string, string>) =>
  Response.json({ ok: false, message, errors }, { status });
export type EnquiryChannel = { pro: boolean };
export async function handleEnquiry(request: Request, channel: EnquiryChannel = { pro: false }) {
  // Pro: de herkomst is al gecontroleerd door de pro-route (CORS-allowlist).
  if (!channel.pro && request.headers.get('origin') !== new URL(request.url).origin)
    return fail(403, 'De herkomst van de aanvraag is ongeldig. Herlaad de pagina.');
  if (!request.headers.get('content-type')?.startsWith('multipart/form-data;'))
    return fail(415, 'Gebruik het aanvraagformulier voor uw bericht.');
  if (Number(request.headers.get('content-length')) > MAX_REQUEST_BYTES)
    return fail(413, 'De aanvraag is te groot. Gebruik maximaal 4 foto’s van elk 1 MB.');
  let form: FormData;
  try {
    const reader = request.body?.getReader();
    if (!reader) return fail(400, 'De aanvraag is leeg.');
    let size = 0;
    const chunks: Uint8Array[] = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_REQUEST_BYTES) {
        await reader.cancel();
        return fail(413, 'De aanvraag is te groot.');
      }
      chunks.push(value);
    }
    const bytes = Buffer.concat(chunks);
    form = await new Request(request.url, {
      method: 'POST',
      headers: { 'content-type': request.headers.get('content-type')! },
      body: bytes,
    }).formData();
  } catch {
    return fail(400, 'De aanvraag kon niet gelezen worden. Probeer opnieuw.');
  }
  const allowedServices = [
    ...(await listContent('services')).map((service) => service.slug),
    'gevelrenovatie',
    'nog-te-bepalen',
  ];
  const { data, errors } = validateEnquiry(form, allowedServices);
  if (channel.pro) data.source = 'pro';
  const testing = isEnquiryTest();
  if (testing && data.email !== process.env.TEST_ENQUIRY_TO?.toLowerCase())
    errors.email = 'Gebruik uitsluitend het goedgekeurde testmailadres.';
  const files = form.getAll('photos').filter((f): f is File => f instanceof File && f.size > 0);
  const documents = form
    .getAll('documents')
    .filter((f): f is File => f instanceof File && f.size > 0);
  const fileError = validateAttachments(files, documents);
  if (fileError) errors.photos = fileError;
  if (data.mode === 'simple' && documents.length)
    errors.documents = 'Gebruik de uitgebreide aanvraag om een PDF document toe te voegen.';
  if (Object.keys(errors).length) return fail(422, 'Controleer de aangeduide velden.', errors);
  if (form.get('company_website')) return fail(400, 'Deze aanvraag kon niet worden verwerkt.');
  if (!enquiriesReady())
    return fail(
      503,
      'Verzending is nog niet beschikbaar. Uw gegevens en foto’s zijn niet opgeslagen.',
    );
  const token = String(form.get('form_token') || '');
  // Een token is pas na 2 s geldig (antispam). Sites die de token vlak voor het verzenden ophalen,
  // posten soms binnen die 2 s; wacht dan het restant af in plaats van een echte klant te weigeren.
  const issuedAt = Number(token.split('.')[0]);
  const age = Date.now() - issuedAt;
  if (/^\d{13}$/.test(token.split('.')[0]) && age >= 0 && age < 2100)
    await new Promise((resolve) => setTimeout(resolve, 2100 - age));
  if (!verifyFormToken(token))
    return fail(
      400,
      'De beveiligde aanvraagsessie is verlopen. Herlaad de pagina en probeer opnieuw.',
    );
  // Pro-site: geen BotID of Turnstile (ander domein). Bescherming: ondertekend token, honeypot, rate limit.
  const botid = !channel.pro && isBotIdActive();
  if (botid && !(await verifyPublicBrowser()))
    return fail(403, 'De beveiligingscontrole kon uw aanvraag niet bevestigen. Herlaad de pagina.');
  const address = process.env.VERCEL
    ? request.headers.get('x-vercel-forwarded-for') || 'unknown'
    : 'local';
  let locked = false;
  let blobStore: ReturnType<typeof createBlobEnquiryStore> | undefined;
  let blobLease: BlobEnquiryLease | null = null;
  const lock = `gz:lock:${sign(token)}`;
  try {
    if (!testing && process.env.ENQUIRY_STORAGE === 'blob') blobStore = createBlobEnquiryStore({ defer: (task) => after(task) });
    const allowed = testing
      ? await allowTestRequest(address)
      : blobStore
        ? await blobStore.allowRequest(address)
        : await allowRequest(address);
    if (!allowed) return fail(429, 'Er zijn te veel aanvragen. Probeer over 15 minuten opnieuw.');
    if (
      !channel.pro &&
      !botid &&
      !(await checkCaptcha(String(form.get('cf-turnstile-response') || '')))
    )
      return fail(422, 'Voltooi de spamcontrole opnieuw.', {
        captcha: 'Voltooi de spamcontrole opnieuw.',
      });
    if (blobStore) {
      blobLease = await blobStore.claim(token);
      locked = Boolean(blobLease);
    } else {
      locked = testing
        ? await claimTestLock(token)
        : (await redis(['SET', lock, 'processing', 'NX', 'EX', 120])) === 'OK';
    }
    if (!locked)
      return fail(409, 'Deze aanvraag wordt al verwerkt. Wacht even voordat u opnieuw probeert.');
    let photos: Buffer[];
    try {
      photos = await Promise.all(files.map(normalisePhoto));
    } catch {
      return fail(422, 'Een foto is beschadigd of heeft een onveilig formaat.', {
        photos:
          'Kies geldige foto’s in JPG, PNG of WebP. Geen animaties of bestanden groter dan 25 megapixel.',
      });
    }
    let documentBytes: Buffer[];
    try {
      documentBytes = await Promise.all(documents.map(readDocument));
    } catch {
      return fail(422, 'Het document kon niet worden aanvaard.', {
        documents: 'Kies een geldig PDF document van maximaal 1 MB.',
      });
    }
    const result = testing
      ? await receiveTestEnquiry(data, photos, documentBytes, token)
      : blobStore
        ? await blobStore.receive(data, photos, documentBytes, token)
        : await receiveEnquiry(data, photos, token, undefined, documentBytes);
    return Response.json({
      ok: true,
      id: result.id,
      test: testing,
      duplicate: 'duplicate' in result && result.duplicate === true,
      emailAccepted: 'emailAccepted' in result ? result.emailAccepted : undefined,
      ownerNotified: 'ownerNotified' in result ? result.ownerNotified : undefined,
      receiptSent: 'receiptSent' in result ? result.receiptSent : undefined,
      message: testing
        ? `Uw testaanvraag is privé opgeslagen. Referentie: ${result.id}. ${'emailAccepted' in result && result.emailAccepted ? 'De mailserver heeft de testmelding aanvaard.' : 'Mailbezorging is nog niet bevestigd.'}`
        : `Uw aanvraag is veilig ontvangen. Referentie: ${result.id}. Dit is nog geen bindende offerte.`,
    });
  } catch (error) {
    if (error instanceof BlobEnquiryConflictError)
      return fail(
        409,
        'Deze sessie hoort bij een eerdere aanvraag. Herlaad voor een nieuwe aanvraag.',
      );
    if (error instanceof BlobEnquiryQuotaError)
      return fail(
        503,
        'Online aanvragen is tijdelijk niet beschikbaar. Neem rechtstreeks contact op via de contactgegevens op deze pagina.',
      );
    return fail(
      503,
      'De ontvangst kon niet worden bevestigd. Probeer later opnieuw met dezelfde aanvraag.',
    );
  } finally {
    if (locked)
      try {
        if (blobStore && blobLease) await blobStore.release(blobLease);
        else if (testing) await releaseTestLock(token);
        else await redis(['DEL', lock]);
      } catch {
        /* De lock vervalt vanzelf. */
      }
  }
}
