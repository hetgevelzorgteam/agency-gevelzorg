import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateEnquiry } from '../src/lib/enquiry-validation';
import { ownerMail } from '../src/lib/owner-mail';

function form(extra: Record<string, string> = {}) {
  const f = new FormData();
  const base: Record<string, string> = {
    mode: 'simple',
    name: 'Test Klant',
    email: 'klant@example.com',
    phone: '0470 00 00 00',
    location: 'Kerkstraat 1, 9000 Gent',
    service: 'nog-te-bepalen',
    message: 'Aanvraag gratis plaatsbezoek. Werk: Reinigen. Gebouw: Rijwoning. Start: niet opgegeven.',
    privacy: 'on',
    ...extra,
  };
  for (const [k, v] of Object.entries(base)) f.set(k, v);
  return f;
}

test('herkomst komt mee in de meldingsmail', () => {
  const { data, errors } = validateEnquiry(
    form({ herkomst: 'Klant: Google Maps | Google Ads-klik | source=google <b>' }),
  );
  assert.deepEqual(errors, {});
  assert.equal(data.herkomst, 'Klant: Google Maps | Google Ads-klik | source=google b');
  const mail = ownerMail(data, 'REF1', { photos: 0, documents: 0, dossier: 'd1' });
  assert.match(mail.text, /Hoe gevonden: Klant: Google Maps \| Google Ads-klik/);
});

test('zonder herkomst toont de mail "Niet bekend"', () => {
  const { data } = validateEnquiry(form());
  const mail = ownerMail(data, 'REF2', { photos: 0, documents: 0, dossier: 'd2' });
  assert.match(mail.text, /Hoe gevonden: Niet bekend/);
});
