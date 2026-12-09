export const serviceSynonyms: Record<string, string> = {
  'elastisch-voegwerk':
    'kitvoeg kitvoegen siliconen silicone voegen vernieuwen vervangen raam ramen afdichten aansluitvoegen',
  'uitslijpen-hervoegen':
    'voegen vernieuwen opnieuw voegen voegwerken voegen vervangen mortelvoegen uitkrabben',
  betonherstel: 'betonrot balkon beton balkonbeton herstellen afbrokkelen betonreparatie',
  'erker-renovatie-restauratie': 'erker herstellen restaureren renovatie',
  decaperen: 'oude gevelverf verf verwijderen afbijten coating verwijderen',
  'gevelconstructies-verwijderen': 'gevelbekleding verwijderen gevelconstructie afbreken',
  'gevelreiniging-impregnatie': 'gevel reinigen schoonmaken vuil groene gevel reinigen',
  'impregneren-hydrofoberen': 'gevel impregneren hydrofoberen slagregen beschermen',
  'minerale-wassing': 'minerale wassing nat stralen gevel reinigen',
  'zandstralen-luchtgommen': 'zandstralen luchtgommen gevel stralen',
  stoomreiniging: 'stoom gevel reinigen schoonmaken',
  'chemische-gevelreiniging': 'chemisch gevel reinigen vlekken verwijderen',
  kalei: 'kalei kaleien kalken minerale kalei andere gevelkleur',
  gevelcoatings: 'gevel verven schilderen schilderwerken andere gevelkleur structuurcoating',
  betoncoatings: 'beton verven coating balkon schilderen bescherming',
  'steenstrips-gevelisolatie': 'gevelisolatie isoleren steenstrips e board eboard baksteenstrips',
  'dak-oprit-terrasreiniging':
    'dak reinigen dakreiniging oprit terras klinkers schoonmaken mos ontmossen',
  'industriele-reiniging': 'bedrijf bedrijfsgebouw bedrijfsterrein industrie industriele reiniging',
};
const normalise = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ');
export function matchesService(
  entry: { slug: string; title: string; intro: string },
  query: string,
) {
  const words = normalise(query)
    .split(/\s+/)
    .filter(
      (word) =>
        word &&
        ![
          'ik',
          'wil',
          'mijn',
          'laten',
          'het',
          'de',
          'een',
          'met',
          'voor',
          'woning',
          'huis',
          'gebouw',
        ].includes(word),
    );
  const text = normalise(
    entry.title + ' ' + entry.intro + ' ' + (serviceSynonyms[entry.slug] || ''),
  );
  return words.every((word) => text.includes(word));
}
