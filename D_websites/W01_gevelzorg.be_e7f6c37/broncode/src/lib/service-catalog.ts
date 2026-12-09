export const serviceGroups = [
  {
    slug: 'renovatie-restauratie',
    title: 'Gevelrenovatie en restauratie',
    short: 'Renovatie en restauratie',
    image: '/images/rubrieken/renovatie-resultaat.webp',
    alt: 'Verzorgde klassieke woning met lichte gevel en balkondetails',
    imageCaption: 'Architecturaal referentiebeeld',
    intro:
      'Herstel van voegen, beton en geveldetails, met aandacht voor het karakter van uw gebouw.',
    services: [
      'elastisch-voegwerk',
      'uitslijpen-hervoegen',
      'betonherstel',
      'erker-renovatie-restauratie',
      'decaperen',
      'gevelconstructies-verwijderen',
    ],
  },
  {
    slug: 'reiniging-behandeling',
    title: 'Gevelreiniging en oppervlaktebehandeling',
    short: 'Reiniging en behandeling',
    image: '/images/rubrieken/reiniging.webp',
    alt: 'Lichte bakstenen woning uit de GevelZorg gevelreinigingscollectie',
    imageCaption: 'Eigen gevelreinigingsbeeld van GevelZorg',
    intro:
      'Vervuiling gericht aanpakken en de ondergrond beoordelen voor een geschikte nabehandeling.',
    services: [
      'gevelreiniging-impregnatie',
      'impregneren-hydrofoberen',
      'minerale-wassing',
      'zandstralen-luchtgommen',
      'stoomreiniging',
      'chemische-gevelreiniging',
    ],
  },
  {
    slug: 'afwerking-isolatie',
    title: 'Gevelafwerking en isolatie',
    short: 'Afwerking en isolatie',
    image: '/images/rubrieken/afwerking-resultaat.webp',
    alt: 'Frisse lichte gevels met een verzorgde tuin in Brugge',
    imageCaption: 'Architectuurbeeld uit Brugge',
    intro:
      'Van de textuur van minerale kalei tot een nieuwe baksteenuitstraling met gevelisolatie.',
    services: ['kalei', 'gevelcoatings', 'betoncoatings', 'steenstrips-gevelisolatie'],
  },
  {
    slug: 'reiniging-onderhoud',
    title: 'Reiniging en onderhoud',
    short: 'Reiniging en onderhoud',
    image: '/images/rubrieken/onderhoud-resultaat.webp',
    alt: 'Verzorgde bestrating bij een woning als voorbeeld van een buitenruimte',
    imageCaption: 'Architecturaal referentiebeeld van een buitenruimte',
    intro:
      'Een passende reiniging voor dak, verharding, bedrijfsgebouw en geschikte industriële oppervlakken.',
    services: ['dak-oprit-terrasreiniging', 'industriele-reiniging'],
  },
] as const;
export const serviceSlugs: string[] = serviceGroups.flatMap((group) => [...group.services]);
export function groupForService(slug: string) {
  return serviceGroups.find((group) => (group.services as readonly string[]).includes(slug));
}
export const serviceNames: Record<string, string> = {
  'elastisch-voegwerk': 'Elastisch voegwerk vervangen',
  'uitslijpen-hervoegen': 'Uitslijpen en hervoegen',
  betonherstel: 'Betonherstel en betonrot',
  'erker-renovatie-restauratie': 'Erkers renoveren en restaureren',
  decaperen: 'Gevelverf en coatings verwijderen',
  'gevelconstructies-verwijderen': 'Gevelconstructies verwijderen',
  'gevelreiniging-impregnatie': 'Professionele gevelreiniging',
  'impregneren-hydrofoberen': 'Impregnatie en hydrofobering',
  'minerale-wassing': 'Minerale wassing',
  'zandstralen-luchtgommen': 'Zandstralen en luchtgommen',
  stoomreiniging: 'Stoomreiniging',
  'chemische-gevelreiniging': 'Chemische gevelreiniging',
  kalei: 'Traditionele minerale kalei',
  gevelcoatings: 'Gevelcoatings en schilderwerken',
  betoncoatings: 'Beschermende betoncoatings',
  'steenstrips-gevelisolatie': 'Steenstrips met Vandersanden E Board',
  'dak-oprit-terrasreiniging': 'Dak, oprit en terras reinigen',
  'industriele-reiniging': 'Industriële reiniging',
};
