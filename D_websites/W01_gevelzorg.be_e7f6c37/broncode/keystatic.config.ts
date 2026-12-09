import { collection, config, fields, singleton } from '@keystatic/core';
const sections = fields.array(
  fields.object({
    heading: fields.text({ label: 'Tussentitel', validation: { isRequired: true } }),
    text: fields.text({ label: 'Tekst', multiline: true, validation: { isRequired: true } }),
  }),
  { label: 'Inhoudsonderdelen', itemLabel: (p) => p.fields.heading.value },
);
const faqs = fields.array(
  fields.object({
    question: fields.text({ label: 'Vraag' }),
    answer: fields.text({ label: 'Antwoord', multiline: true }),
  }),
  { label: 'Veelgestelde vragen', itemLabel: (p) => p.fields.question.value },
);
const schema = {
  title: fields.slug({ name: { label: 'Titel', validation: { isRequired: true } } }),
  eyebrow: fields.text({ label: 'Bovenregel' }),
  description: fields.text({
    label: 'SEO-beschrijving',
    multiline: true,
    validation: { isRequired: true, length: { max: 190 } },
  }),
  intro: fields.text({ label: 'Inleiding', multiline: true, validation: { isRequired: true } }),
  sections,
  faqs,
  image: fields.image({
    label: 'Eigen of goedgekeurde foto',
    directory: 'public/images/content',
    publicPath: '/images/content/',
  }),
  imageAlt: fields.text({ label: 'Beschrijving van het beeld (toegankelijkheid)' }),
  imageCaption: fields.text({ label: 'Bijschrift en herkomst' }),
  related: fields.array(fields.text({ label: 'Link (URL-pad of dienstslug)' }), {
    label: 'Gerelateerde pagina’s',
  }),
  highlights: fields.array(fields.text({ label: 'Aandachtspunt' }), {
    label: 'Kernpunten bij deze dienst',
  }),
  contactTitle: fields.text({ label: 'Titel van het contactmoment' }),
  contactText: fields.text({ label: 'Toelichting bij contact', multiline: true }),
  contactLabel: fields.text({ label: 'Tekst van de contactknop' }),
};
const makeCollection = (label: string, path: `${string}/*`) =>
  collection({ label, slugField: 'title', path, format: { data: 'json' }, schema });
export default config({
  storage:
    process.env.NEXT_PUBLIC_CMS_MODE === 'github'
      ? { kind: 'github', repo: 'hetgevelzorgteam/gevelzorg', branchPrefix: 'codex/' }
      : { kind: 'local' },
  ui: { brand: { name: 'GevelZorg — inhoudsbeheer' } },
  singletons: {
    home: singleton({
      label: 'Homepage',
      path: 'content/home',
      format: { data: 'json' },
      schema: {
        titleLine1: fields.text({ label: 'Titel regel 1' }),
        titleLine2: fields.text({ label: 'Titel regel 2' }),
        titleAccent: fields.text({ label: 'Titel accentregel' }),
        intro: fields.text({ label: 'Inleiding', multiline: true }),
        servicesTitle: fields.text({ label: 'Titel diensten' }),
        servicesIntro: fields.text({ label: 'Inleiding diensten', multiline: true }),
        aboutTitle: fields.text({ label: 'Titel over GevelZorg' }),
        aboutIntro: fields.text({ label: 'Inleiding over GevelZorg', multiline: true }),
      },
    }),
  },
  collections: {
    services: collection({
      label: 'Diensten',
      slugField: 'title',
      path: 'content/services/*',
      format: { data: 'json' },
      schema: {
        ...schema,
        image: fields.image({
          label: 'Eigen hoofdbeeld voor deze dienst',
          directory: 'public/images/diensten',
          publicPath: '/images/diensten/',
        }),
        imagePosition: fields.text({ label: 'Uitsnede op groot scherm, bijvoorbeeld 50% 40%' }),
        imagePositionMobile: fields.text({ label: 'Uitsnede op smartphone' }),
        imageLayout: fields.select({
          label: 'Beeldcompositie',
          defaultValue: 'split',
          options: [
            { label: 'Beeld naast de introductie', value: 'split' },
            { label: 'Staand beeld', value: 'portrait' },
            { label: 'Breed architectuurbeeld', value: 'panorama' },
          ],
        }),
        imagePending: fields.text({
          label: 'Nog benodigd beeld, uitsluitend wanneer de foto ontbreekt',
        }),
        gallery: fields.array(
          fields.object({
            image: fields.image({
              label: 'Foto',
              directory: 'public/images/diensten',
              publicPath: '/images/diensten/',
            }),
            alt: fields.text({
              label: 'Beschrijving van wat werkelijk zichtbaar is',
              validation: { isRequired: true },
            }),
            caption: fields.text({
              label: 'Bijschrift en herkomst',
              validation: { isRequired: true },
            }),
            position: fields.text({ label: 'Uitsnede op groot scherm' }),
            positionMobile: fields.text({ label: 'Uitsnede op smartphone' }),
            role: fields.select({
              label: 'Soort beeld',
              defaultValue: 'detail',
              options: [
                { label: 'Resultaat', value: 'resultaat' },
                { label: 'Materiaal of detail', value: 'detail' },
                { label: 'Uitvoering', value: 'uitvoering' },
              ],
            }),
          }),
          { label: 'Aanvullende beelden', itemLabel: (p) => p.fields.alt.value },
        ),
      },
    }),
    pages: makeCollection('Bedrijf en doelgroepen', 'content/pages/*'),
    regions: makeCollection('Regio’s', 'content/regions/*'),
    articles: makeCollection('Kennisbank', 'content/articles/*'),
    projects: collection({
      label: 'Echte projecten',
      slugField: 'title',
      path: 'content/projects/*',
      format: { data: 'json' },
      schema: {
        ...schema,
        published: fields.checkbox({
          label: 'Publiceren — uitsluitend met toestemming en echte projectinformatie',
          defaultValue: false,
        }),
      },
    }),
  },
});
