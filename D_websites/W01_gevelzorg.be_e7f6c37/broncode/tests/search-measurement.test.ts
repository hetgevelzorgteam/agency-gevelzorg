import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchesService } from '../src/lib/service-search';
import { safeMeasurement, measurementPath } from '../src/lib/measurement';
import { isEnquiryTest, enquiriesReady } from '../src/lib/config';
test('zoektermen wijzen naar de juiste specialisatie', () => {
  for (const [query, slug] of [
    ['voegen vernieuwen', 'uitslijpen-hervoegen'],
    ['betonrot', 'betonherstel'],
    ['gevel verven', 'gevelcoatings'],
    ['woning laten kaleien', 'kalei'],
  ])
    assert.equal(matchesService({ slug, title: '', intro: '' }, query), true);
  assert.equal(
    matchesService({ slug: 'betonherstel', title: 'Betonherstel', intro: '' }, 'gevel verven'),
    false,
  );
});
test('metingen sluiten vrije invoer en gevoelige URL gegevens uit', () => {
  assert.equal(measurementPath('/diensten/kalei?email=test@example.invalid'), '/diensten/kalei');
  assert.equal(measurementPath('/klant/private-naam'), '/overige-pagina');
  const event = safeMeasurement(
    'generate_lead',
    'test@example.invalid',
    '/offerte?name=Test',
    '/diensten/kalei?phone=123',
  );
  assert.equal(JSON.stringify(event).includes('@'), false);
  assert.equal(event.service, 'nog-te-bepalen');
});
test('testontvangst kan nooit via de productieschakelaar actief worden', () => {
  const original = { ...process.env };
  try {
    process.env.ENQUIRY_MODE = 'test';
    process.env.VERCEL_ENV = 'production';
    process.env.TEST_ACCESS_PROTECTED = 'true';
    process.env.ENQUIRIES_ENABLED = 'true';
    assert.equal(isEnquiryTest(), false);
    assert.equal(enquiriesReady(), false);
  } finally {
    process.env = original;
  }
});
