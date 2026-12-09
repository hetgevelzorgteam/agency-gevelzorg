import nodemailer from 'nodemailer';

export type EnquiryMailAttachment = {
  filename: string;
  content: Buffer;
  contentType: string;
};

export function smtpOptions() {
  const port = Number(process.env.SMTP_PORT || 587);
  if (![465, 587].includes(port)) throw new Error('unsupported-smtp-port');
  return {
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: true,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
    tls: { minVersion: 'TLSv1.2' as const, rejectUnauthorized: true },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 12000,
    disableFileAccess: true,
    disableUrlAccess: true,
    logger: false,
    debug: false,
  };
}

export async function sendEnquiryMail(
  to: string,
  subject: string,
  text: string,
  idempotency: string,
  attachments: readonly EnquiryMailAttachment[] = [],
  html?: string,
) {
  // Alleen meegegeven bytes; nooit paden, URL's of andere transportopties overnemen.
  const files = attachments.map(({ filename, content, contentType }) => {
    if (
      !Buffer.isBuffer(content) ||
      !filename ||
      /[\\/\x00-\x1f]/.test(filename) ||
      !/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(contentType)
    )
      throw new Error('invalid-mail-attachment');
    return { filename, content, contentType, contentDisposition: 'attachment' as const };
  });
  if (process.env.MAIL_TRANSPORT === 'smtp') {
    const transport = nodemailer.createTransport(smtpOptions());
    try {
      const domain = process.env.MAIL_FROM?.split('@').pop() || 'gevelzorg.be';
      const result = await transport.sendMail({
        from: process.env.MAIL_FROM,
        to,
        subject,
        text,
        ...(html ? { html } : {}),
        messageId: `<${idempotency}@${domain}>`,
        ...(files.length ? { attachments: files } : {}),
      });
      return result.accepted.length === 1 && result.rejected.length === 0;
    } finally {
      transport.close();
    }
  }
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotency,
    },
    body: JSON.stringify({
      from: process.env.MAIL_FROM,
      to: [to],
      subject,
      text,
      ...(html ? { html } : {}),
      ...(files.length
        ? {
            attachments: files.map(({ filename, content }) => ({
              filename,
              content: content.toString('base64'),
            })),
          }
        : {}),
    }),
    signal: AbortSignal.timeout(12000),
  });
  return r.ok;
}
