import type { Enquiry } from './enquiry-validation';
import type { EnquiryMailAttachment } from './enquiry-mail';

export function testMailAttachments(
  photos: Buffer[],
  documents: Buffer[],
): EnquiryMailAttachment[] {
  return [
    ...photos.map((content, index) => ({
      filename: `testfoto-${index + 1}.webp`,
      content,
      contentType: 'image/webp',
    })),
    ...documents.map((content, index) => ({
      filename: `testdocument-${index + 1}.pdf`,
      content,
      contentType: 'application/pdf',
    })),
  ];
}

export function testNotification(
  data: Enquiry,
  id: string,
  photoCount: number,
  documentCount: number,
) {
  const label = /^TEST GEVELZORG (?:0[1-9]|10)$/.test(data.name)
    ? data.name
    : 'GevelZorg functietest';
  return {
    subject: `${label}${photoCount + documentCount > 0 ? ' | Bijlagenherstel' : ''} | ${data.service} | ${id}`,
    text: [
      'Gecontroleerde websiteaanvraag met uitsluitend verzonnen projectgegevens.',
      'Geen echte klantopdracht of prijsaanvraag.',
      `Naam: ${data.name}`,
      `Dienst: ${data.service}`,
      `Aanvraagroute: ${data.mode}`,
      `Gemeente of projectadres: ${data.location}`,
      `Opdrachtgever: ${data.requester || 'Niet opgegeven'}`,
      `Gebouw: ${data.building || 'Niet opgegeven'}`,
      `Omschrijving: ${data.message}`,
      `Privé opgeslagen foto's: ${photoCount}`,
      `Privé opgeslagen PDF documenten: ${documentCount}`,
      photoCount + documentCount > 0
        ? 'De goedgekeurde testbestanden zijn als bijlagen toegevoegd en blijven ook privé opgeslagen. PDF inhoud is niet automatisch beoordeeld.'
        : 'Er zijn geen bijlagen toegevoegd.',
      `Referentie: ${id}`,
    ].join('\n'),
  };
}

export function testMailFailureCode(error: unknown) {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : '';
  return typeof code === 'string' &&
    ['EAUTH', 'ECONNECTION', 'ESOCKET', 'ETIMEDOUT', 'EENVELOPE', 'EMESSAGE', 'EDNS'].includes(code)
    ? code
    : 'transport-error';
}
