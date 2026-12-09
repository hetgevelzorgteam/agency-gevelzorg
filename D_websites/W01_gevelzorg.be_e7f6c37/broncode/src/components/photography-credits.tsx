import registry from '../../content/photography.json';
import { Breadcrumbs, Eyebrow } from './ui';
export function PhotographyCredits() {
  return (
    <>
      <Breadcrumbs items={[{ label: 'Beeldverantwoording' }]} />
      <section className="page-hero wrap">
        <Eyebrow>De beelden achter deze website</Eyebrow>
        <h1>Fotografie met een duidelijke herkomst.</h1>
        <p className="lead">
          Eigen GevelZorg beelden worden onderscheiden van gelicentieerde referentiefoto’s en
          materiaalbeelden. Een referentiebeeld is geen GevelZorg realisatie. Een materiaalbeeld
          toont de ondergrond of afwerking en bewijst geen specifieke behandeling.
        </p>
      </section>
      <section className="wrap credit-register" aria-label="Bronnen en gebruiksrechten">
        {registry.map((photo) => (
          <article id={photo.id} key={photo.id}>
            {/* Bron en werk zijn ondubbelzinnig gekoppeld, ook zonder bijschrift bij de presentatie. */}
            <a href={photo.src} className="credit-preview-link">
              Bekijk het gebruikte beeld ↗
            </a>
            <p className="eyebrow">{photo.kind}</p>
            <h2>{photo.title}</h2>
            <p>{photo.subject}</p>
            <p>
              Fotografie: {photo.author}. Locatie: {photo.location}.
            </p>
            <p>
              <a href={photo.sourceUrl}>Oorspronkelijke bron ↗</a>
              {' · '}
              {photo.licenseUrl ? (
                <a href={photo.licenseUrl}>{photo.licenseName} ↗</a>
              ) : (
                photo.licenseName
              )}
            </p>
            <p>{photo.changes}</p>
          </article>
        ))}
      </section>
      <section className="wrap legal-body">
        <h2>Architectuur en techniek</h2>
        <p>
          Verzorgde gevels laten zien welke uitstraling bij een gebouw kan passen. Een
          architectuurbeeld bewijst geen uitgevoerde behandeling. Bij specifieke technieken zijn
          onderwerp en herkomst daarom afzonderlijk vermeld. Het E Board beeld uit Borgloon is een
          leveranciersreferentie van Vandersanden en geen GevelZorg project. Het rechtenregister
          onderscheidt deze bron van vrij gelicentieerde fotografie.
        </p>
        <p>
          Gelicentieerde beelden worden met bron, maker en gebruikslicentie vermeld. Bewerking voor
          het web omvat verkleining, omzetting naar WebP en responsieve uitsnedes. Bij beelden met
          een Creative Commons licentie die gelijke verspreiding voorschrijft, blijft die licentie
          gelden voor de afgeleide afbeelding.
        </p>
      </section>
    </>
  );
}
