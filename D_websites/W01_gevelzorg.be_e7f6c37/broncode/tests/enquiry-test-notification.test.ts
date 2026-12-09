import test from 'node:test';
import assert from 'node:assert/strict';
import {
  testNotification,
  testMailFailureCode,
  testMailAttachments,
} from '../src/lib/enquiry-test-notification';
import { validateEnquiry } from '../src/lib/enquiry-validation';

test('genummerde testmeldingen behouden hun herkenbare onderwerp en bijlageaantallen', () => {
  const form = new FormData();
  const data = validateEnquiry(form).data;
  for (let number = 1; number <= 10; number++) {
    data.name = `TEST GEVELZORG ${String(number).padStart(2, '0')}`;
    data.service = 'kalei';
    const mail = testNotification(data, 'a'.repeat(32), 2, 1);
    assert.ok(mail.subject.startsWith(data.name + ' | Bijlagenherstel | kalei | '));
    assert.match(mail.text, /opgeslagen foto's: 2/);
    assert.match(mail.text, /PDF documenten: 1/);
    assert.match(mail.text, /als bijlagen toegevoegd/);
  }
});

test('testbijlagen behouden de ontvangen bytes met servernamen en expliciete MIME types', () => {
  const photos = [Buffer.from('normalized-photo-one'), Buffer.from('normalized-photo-two')];
  const documents = [Buffer.from('%PDF-1.7\nsynthetic test\n%%EOF')];
  const files = testMailAttachments(photos, documents);
  assert.deepEqual(
    files.map(({ filename, contentType }) => ({ filename, contentType })),
    [
      { filename: 'testfoto-1.webp', contentType: 'image/webp' },
      { filename: 'testfoto-2.webp', contentType: 'image/webp' },
      { filename: 'testdocument-1.pdf', contentType: 'application/pdf' },
    ],
  );
  assert.equal(files[0].content, photos[0]);
  assert.equal(files[1].content, photos[1]);
  assert.equal(files[2].content, documents[0]);
  assert.deepEqual(testMailAttachments([], []), []);
});

test('het onderwerp accepteert geen vrije headertekst en diagnostiek bevat geen foutinhoud', () => {
  const data = validateEnquiry(new FormData()).data;
  data.name = 'TEST GEVELZORG 01\r\nBcc: voorbeeld@example.invalid';
  const mail = testNotification(data, 'b'.repeat(32), 0, 0);
  assert.ok(mail.subject.startsWith('GevelZorg functietest |'));
  assert.doesNotMatch(mail.subject, /[\r\n]|Bcc/);
  assert.equal(testMailFailureCode({ code: 'EAUTH', message: 'private diagnostic' }), 'EAUTH');
  assert.equal(testMailFailureCode(new Error('private diagnostic')), 'transport-error');
});
