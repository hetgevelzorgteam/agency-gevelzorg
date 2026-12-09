import { serviceSlugs } from './service-catalog';
export type MetricEvent =
  | 'service_view'
  | 'phone_click'
  | 'whatsapp_click'
  | 'email_click'
  | 'form_start'
  | 'generate_lead'
  | 'test_enquiry_received';
export function measurementPath(path: string) {
  const plain = path.split(/[?#]/)[0];
  if (
    [
      '/',
      '/diensten',
      '/offerte',
      '/offerte/uitgebreid',
      '/contact',
      '/projecten',
      '/syndici',
      '/particulieren',
      '/bedrijven',
    ].includes(plain)
  )
    return plain;
  if (serviceSlugs.some((slug) => plain === '/diensten/' + slug)) return plain;
  // Lokale pagina's (dienst x gemeente) en regio's: vaste, openbare routes zonder persoonsgegevens.
  if (/^\/(?:regios|gevelreiniging|gevelrenovatie|isolerende-gevelrenovatie|karaktervolle-gevelrenovatie|kalei|gevel-schilderen|gevelcoating|steenstrips|dakreiniging|woningtypes|kennisbank)(?:\/[a-z0-9-]+)?$/.test(plain))
    return plain;
  return '/overige-pagina';
}
export function safeMeasurement(
  event: MetricEvent,
  service: string,
  path: string,
  landing: string,
) {
  return {
    event,
    service: serviceSlugs.includes(service) ? service : 'nog-te-bepalen',
    page_path: measurementPath(path),
    landing_page: measurementPath(landing),
  };
}
