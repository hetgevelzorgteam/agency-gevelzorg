import assert from 'node:assert/strict';
import { afterEach, test, mock } from 'node:test';
import nodemailer from 'nodemailer';
import { sendEnquiryMail, smtpOptions, type EnquiryMailAttachment } from '../src/lib/enquiry-mail';
import { testMailAttachments } from '../src/lib/enquiry-test-notification';

const originalEnv = { ...process.env };
type TestMailMessage = {
  attachments?: (EnquiryMailAttachment & {
    contentDisposition: string;
    path?: string;
    href?: string;
  })[];
};
afterEach(() => {
  process.env = { ...originalEnv };
  mock.restoreAll();
});

test('SMTP ontvangt de echte foto en PDF bytes als bijlagen met behouden TLS bescherming', async () => {
  process.env.MAIL_TRANSPORT = 'smtp';
  process.env.SMTP_PORT = '587';
  process.env.MAIL_FROM = 'test@example.invalid';
  const photo = Buffer.from('normalized-webp-test');
  const pdf = Buffer.from('%PDF-1.7\nsynthetic document\n%%EOF');
  const attachments = testMailAttachments([photo], [pdf]);
  // Ook onverwachte extra opties mogen nooit naar Nodemailer worden doorgestuurd.
  Object.assign(attachments[0], {
    path: '/never-open',
    href: 'https://example.invalid/never-fetch',
  });
  let sent = false;
  let closed = false;
  mock.method(nodemailer, 'createTransport', (options: ReturnType<typeof smtpOptions>) => {
    assert.equal(options.requireTLS, true);
    assert.equal(options.tls.rejectUnauthorized, true);
    assert.equal(options.tls.minVersion, 'TLSv1.2');
    assert.equal(options.disableFileAccess, true);
    assert.equal(options.disableUrlAccess, true);
    return {
      sendMail: async (message: TestMailMessage) => {
        sent = true;
        assert.ok(message.attachments);
        assert.equal(message.attachments.length, 2);
        assert.equal(message.attachments[0].filename, 'testfoto-1.webp');
        assert.equal(message.attachments[0].contentType, 'image/webp');
        assert.equal(message.attachments[0].content, photo);
        assert.equal(message.attachments[1].filename, 'testdocument-1.pdf');
        assert.equal(message.attachments[1].contentType, 'application/pdf');
        assert.equal(message.attachments[1].content, pdf);
        for (const attachment of message.attachments) {
          assert.equal(attachment.contentDisposition, 'attachment');
          assert.equal(attachment.path, undefined);
          assert.equal(attachment.href, undefined);
        }
        return { accepted: ['test@example.invalid'], rejected: [] };
      },
      close: () => {
        closed = true;
      },
    };
  });
  assert.equal(
    await sendEnquiryMail(
      'test@example.invalid',
      'Bijlagenherstel',
      'Test',
      'attachments-test',
      attachments,
    ),
    true,
  );
  assert.equal(sent, true);
  assert.equal(closed, true);
});

test('Resend krijgt dezelfde bijlagen als Base64 zonder bestands- of URL verwijzingen', async () => {
  process.env.MAIL_TRANSPORT = 'resend';
  const photo = Buffer.from('normalized-webp-test');
  const pdf = Buffer.from('%PDF-1.7\nsynthetic document\n%%EOF');
  mock.method(globalThis, 'fetch', async (url: RequestInfo | URL, options?: RequestInit) => {
    assert.equal(url, 'https://api.resend.com/emails');
    const body = JSON.parse(String(options?.body));
    assert.deepEqual(body.attachments, [
      { filename: 'testfoto-1.webp', content: photo.toString('base64') },
      { filename: 'testdocument-1.pdf', content: pdf.toString('base64') },
    ]);
    return Response.json({ id: 'mock-only' });
  });
  assert.equal(
    await sendEnquiryMail(
      'test@example.invalid',
      'Bijlagenherstel',
      'Test',
      'attachments-test',
      testMailAttachments([photo], [pdf]),
    ),
    true,
  );
});

test('ongeldige bijlagepaden en tekstinhoud worden geweigerd vóór transport', async () => {
  process.env.MAIL_TRANSPORT = 'smtp';
  mock.method(nodemailer, 'createTransport', () => {
    throw new Error('transport-must-not-start');
  });
  for (const attachment of [
    { filename: '../plan.pdf', content: Buffer.from('test'), contentType: 'application/pdf' },
    { filename: 'plan.pdf', content: '/private/file', contentType: 'application/pdf' },
    {
      filename: 'plan.pdf',
      content: Buffer.from('test'),
      contentType: 'application/pdf\r\nX-Header: injected',
    },
  ]) {
    await assert.rejects(
      () =>
        sendEnquiryMail('test@example.invalid', 'Test', 'Test', 'invalid', [
          attachment as EnquiryMailAttachment,
        ]),
      /invalid-mail-attachment/,
    );
  }
});

test('bestaande meldingen zonder bijlagen blijven zonder attachmentveld', async () => {
  process.env.MAIL_TRANSPORT = 'smtp';
  mock.method(nodemailer, 'createTransport', () => ({
    sendMail: async (message: TestMailMessage) => {
      assert.equal('attachments' in message, false);
      return { accepted: ['test@example.invalid'], rejected: [] };
    },
    close: () => {},
  }));
  assert.equal(await sendEnquiryMail('test@example.invalid', 'Test', 'Test', 'unchanged'), true);
});
