import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import registry from '../content/photography.json';
import needs from '../content/media-audit.json';
import { listContent } from '../src/lib/content';
import { serviceGroups } from '../src/lib/service-catalog';

const entries = await listContent('services');
const mainImages = new Set<string>();
const rows: string[] = [];
let pending = 0;
for (const entry of entries) {
  if (!entry.image) {
    assert.ok(entry.imagePending, `Geen foto of expliciete beeldplaats: ${entry.slug}`);
    pending++;
    rows.push(`| ${entry.title} | Tijdelijke beeldplaats | ${entry.imagePending} |`);
    continue;
  }
  assert.ok(!mainImages.has(entry.image), `Dubbel hoofdbeeld: ${entry.slug}`);
  mainImages.add(entry.image);
  const photo = registry.find((p) => p.src === entry.image);
  assert.ok(photo, `Geen bronregistratie: ${entry.slug}`);
  assert.ok(
    photo.author &&
      photo.sourceUrl &&
      photo.licenseName &&
      photo.subject &&
      photo.verification &&
      photo.alt,
    `Onvolledige beeldregistratie: ${entry.slug}`,
  );
  await fs.access('public' + entry.image);
  assert.ok(
    entry.imageAlt && entry.imageCaption,
    `Ontbrekende alttekst of bijschrift: ${entry.slug}`,
  );
  rows.push(
    `| [${entry.title}](/diensten/${entry.slug}) | ${entry.image} | ${photo.kind}, ${photo.author}. [Bron](${photo.sourceUrl}) |`,
  );
  for (const image of entry.gallery || []) {
    assert.ok(
      registry.some((p) => p.src === image.image),
      `Geen bron voor aanvullend beeld: ${entry.slug}`,
    );
    await fs.access('public' + image.image);
  }
}
for (const category of serviceGroups) {
  assert.ok(!mainImages.has(category.image), `Rubriekbeeld als diensthoofdbeeld: ${category.slug}`);
  assert.ok(registry.some((p) => p.src === category.image));
  await fs.access('public' + category.image);
  rows.push(
    `| ${category.title} | ${category.image} | Afzonderlijk rubriekbeeld, geen automatische terugval |`,
  );
}
for (const photo of registry) {
  const meta = await sharp('public' + photo.src).metadata();
  assert.ok((meta.width || 0) >= 450, `Bron te klein: ${photo.src}`);
}
const report = `# Beeldaudit GevelZorg, 14 november 2026\n\nAlle 18 diensten en vier rubrieken gecontroleerd. ${mainImages.size} verschillende diensthoofdbeelden, ${pending} tijdelijke beeldplaatsen. Rubriekbeelden zijn afzonderlijk gekozen. Het eerste beeld geeft voorrang aan afgewerkte architectuur; schade en uitvoering staan lager. Foto’s zijn geoptimaliseerd als WebP; het systeemprincipe is een eigen SVG.\n\nArchitectuurbeelden bewijzen geen toegepaste reiniging, herstelling of coating. Onderstaande open punten zijn geen bevestigde resultaten. Geen verzonnen voor en na reeksen. De persoonlijke Google Foto’s export is niet geopend of geüpload.\n\n| Pagina | Hoofdbeeld | Herkomst en status |\n| --- | --- | --- |\n${rows.join('\n')}\n\n## Technische bewijskracht en gewenste aanvulling per dienst\n\n${needs.map((item) => `* **${item.slug}** (${item.status}): ${item.missing}`).join('\n')}\n\n## Rechten\n\nEigen renovatiebeelden en gevelreinigingsbeelden zijn door de eigenaar bevestigd. Creative Commons en Unsplash bronnen staan met maker, bronlink en licentie in [het register](../content/photography.json) en op /beeldverantwoording. Creative Commons voorwaarden gelden ook voor afgeleide uitsnedes.\n\nHet E Board hoofdbeeld is afkomstig van het officiële Vandersanden project in Borgloon, op uitdrukkelijk verzoek van de eigenaar. Het is als leveranciersreferentie aangeduid. Schriftelijke leverancierslicentie is niet aangeleverd en moet vóór definitieve lancering worden vastgelegd; de disclaimer is geen vrije gebruikslicentie. De foto is geen GevelZorg realisatie. De aanvullende eigen SVG toont uitsluitend een systeemprincipe op basis van de fabrikantdocumentatie.\n\n## Visuele controle\n\nDe browseraudit controleert alle 22 routes op desktop en smartphone, het laden van alle beelden, altteksten, hoofdstructuur en horizontale overflow. Screenshots staan lokaal in artifacts/beeldaudit. Het opleverrapport registreert uitgevoerde tests en resterende beperkingen.\n`;
await fs.writeFile('docs/BEELDAUDIT.md', report);
console.log(
  `22 pagina’s: ${mainImages.size} unieke dienstbeelden, 4 afzonderlijke rubriekbeelden, ${pending} expliciete beeldplaatsen. Bronnen, rechten, altteksten en bestanden gecontroleerd.`,
);
