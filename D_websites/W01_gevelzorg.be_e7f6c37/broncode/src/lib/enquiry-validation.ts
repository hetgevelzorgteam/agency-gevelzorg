import { serviceSlugs } from './service-catalog';
export const services = [...serviceSlugs, 'gevelrenovatie', 'nog-te-bepalen'];
// Bekende openbare pagina's: diensten, aanvraag, regio's en de lokale dienstpagina's.
export const landingPathPattern =
  /^\/(?:diensten\/[a-z-]+|offerte(?:\/uitgebreid)?|contact|regios(?:\/[a-z-]+)?|(?:gevelreiniging|gevelrenovatie|isolerende-gevelrenovatie|karaktervolle-gevelrenovatie|kalei|gevel-schilderen|gevelcoating|steenstrips|dakreiniging|woningtypes|kennisbank)(?:\/[a-z0-9-]+)?)?$/;
export const MAX_FILES = 4;
export const MAX_FILE_BYTES = 1024 * 1024;
export const MAX_REQUEST_BYTES = 4 * 1024 * 1024 + 128 * 1024;
export const requesterTypes = ['Particulier', 'Bedrijf', 'Syndicus / VME'];
export const buildingTypes = ['Woning', 'Appartementsgebouw', 'Bedrijfsgebouw', 'Ander gebouw'];
export const timings = [
  'Nog te bespreken',
  'Binnen 3 maanden',
  'Binnen 3 tot 6 maanden',
  'Later dan 6 maanden',
];
export type Enquiry = {
  mode: 'simple' | 'extended';
  name: string;
  email: string;
  phone: string;
  location: string;
  service: string;
  message: string;
  requester: string;
  building: string;
  extent: string;
  timing: string;
  access: string;
  landingPath?: string;
  herkomst?: string;
  source?: 'pro';
};
export type Errors = Record<string, string>;
export function validateEnquiry(
  form: FormData,
  allowedServices: string[] = services,
): { data: Enquiry; errors: Errors } {
  const errors: Errors = {};
  const read = (name: string, max: number) => {
    const raw = form.get(name);
    if (raw !== null && typeof raw !== 'string') {
      errors[name] = 'Vul een geldige tekst in.';
      return '';
    }
    const v = String(raw || '').trim();
    if (v.length > max || /[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(v))
      errors[name] = `Gebruik maximaal ${max} tekens zonder ongeldige tekens.`;
    return v;
  };
  const rawMode = read('mode', 12);
  if (!['simple', 'extended'].includes(rawMode)) errors.mode = 'Kies een geldige aanvraagroute.';
  const data: Enquiry = {
    mode: rawMode === 'extended' ? 'extended' : 'simple',
    name: read('name', 120),
    email: read('email', 254).toLowerCase(),
    phone: read('phone', 40),
    location: read('location', 300),
    service: read('service', 80),
    message: read('message', 4000),
    requester: read('requester', 50),
    building: read('building', 50),
    extent: read('extent', 100),
    timing: read('timing', 50),
    access: read('access', 1000),
    landingPath: read('landingPath', 160),
    herkomst: read('herkomst', 300).replace(/[<>]/g, ''),
  };
  if (data.name.length < 2) errors.name = 'Vul uw naam in (minimaal 2 tekens).';
  if (
    data.landingPath &&
    !landingPathPattern.test(data.landingPath)
  )
    data.landingPath = '/overige-pagina';
  if (!/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(data.email) || /[\r\n]/.test(data.email))
    errors.email = 'Vul een geldig mailadres in.';
  if (
    data.phone &&
    (!/^[+\d().\s/-]{6,40}$/.test(data.phone) || data.phone.replace(/\D/g, '').length < 6)
  )
    errors.phone = 'Vul een geldig telefoonnummer in of laat dit veld leeg.';
  if (data.location.length < 2) errors.location = 'Vul de postcode of gemeente van het project in.';
  if (!allowedServices.includes(data.service))
    errors.service = 'Kies een dienst of “Nog te bepalen”.';
  if (data.message.length < 10) errors.message = 'Beschrijf uw vraag in minimaal 10 tekens.';
  if (form.get('privacy') !== 'on')
    errors.privacy = 'Bevestig dat u de privacyverklaring hebt gelezen.';
  if (data.mode === 'extended') {
    if (!requesterTypes.includes(data.requester)) errors.requester = 'Kies het type opdrachtgever.';
    if (!buildingTypes.includes(data.building)) errors.building = 'Kies het type gebouw.';
    if (!timings.includes(data.timing)) errors.timing = 'Kies een gewenste timing.';
  }
  return { data, errors };
}
export function validateFileLimits(files: File[]) {
  if (files.length > MAX_FILES) return `Voeg maximaal ${MAX_FILES} foto’s toe.`;
  if (files.some((f) => f.size > MAX_FILE_BYTES)) return 'Elke foto mag maximaal 1 MB groot zijn.';
  if (files.some((f) => !['image/jpeg', 'image/png', 'image/webp'].includes(f.type)))
    return 'Gebruik alleen foto’s in JPG, PNG of WebP.';
  return null;
}
export function validateAttachments(photos: File[], documents: File[]) {
  const photoError = validateFileLimits(photos);
  if (photoError) return photoError;
  if (documents.length > 1) return 'Voeg maximaal één PDF document toe.';
  if (documents.some((f) => f.size > MAX_FILE_BYTES || f.type !== 'application/pdf'))
    return 'Gebruik één PDF document van maximaal 1 MB.';
  if ([...photos, ...documents].reduce((sum, file) => sum + file.size, 0) > 4 * MAX_FILE_BYTES)
    return 'Alle bijlagen samen mogen maximaal 4 MB groot zijn.';
  return null;
}
