import { promises as fs } from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createReader } from '@keystatic/core/reader';
import config from '../keystatic.config';
import { listContent, routeFor, type Group } from '../src/lib/content';
import { serviceGroups, serviceSlugs } from '../src/lib/service-catalog';
const reader = createReader(process.cwd(), config);
const routes = new Set([
  '/',
  '/diensten',
  '/regios',
  '/kennisbank',
  '/projecten',
  '/voor-wie',
  '/contact',
  '/offerte',
  '/offerte/uitgebreid',
  '/privacy',
  '/cookies',
]);
const titles = new Set<string>();
const descriptions = new Set<string>();
const entries = [];
for (const group of ['services', 'pages', 'regions', 'articles', 'projects'] as Group[]) {
  const collection = reader.collections[group];
  const read = await collection.all();
  const list = await listContent(group);
  assert.equal(read.length, list.length);
  for (const entry of list) {
    assert.ok(entry.title && entry.description && entry.intro, `Inhoud ontbreekt in ${entry.slug}`);
    assert.ok(!titles.has(entry.title), `Dubbele titel: ${entry.title}`);
    titles.add(entry.title);
    assert.ok(!descriptions.has(entry.description), `Dubbele beschrijving: ${entry.slug}`);
    descriptions.add(entry.description);
    assert.ok(entry.sections.length >= 3, `Te weinig inhoud: ${entry.slug}`);
    if (entry.image) {
      assert.ok(/^\/images\/(content|diensten)\//.test(entry.image));
      await fs.access(path.join(process.cwd(), 'public', entry.image));
      assert.ok(entry.imageAlt && entry.imageCaption);
    }
    for (const photo of entry.gallery || []) {
      assert.ok(photo.image.startsWith('/images/diensten/'));
      await fs.access(path.join(process.cwd(), 'public', photo.image));
      assert.ok(photo.alt && photo.caption);
    }
    routes.add(routeFor(group, entry.slug));
    entries.push(entry);
  }
}
await reader.singletons.home.readOrThrow();
for (const group of serviceGroups) {
  routes.add(`/diensten/${group.slug}`);
  await fs.access(path.join(process.cwd(), 'public', group.image));
}
const services = await listContent('services');
for (const slug of serviceSlugs)
  assert.ok(
    services.some((service) => service.slug === slug),
    `Dienst ontbreekt: ${slug}`,
  );
for (const service of services)
  assert.ok(serviceSlugs.includes(service.slug), `Dienst ontbreekt in navigatie: ${service.slug}`);
for (const entry of entries) {
  const copy = [
    entry.title,
    entry.eyebrow,
    entry.description,
    entry.intro,
    ...entry.sections.flatMap((s) => [s.heading, s.text]),
    ...entry.faqs.flatMap((f) => [f.question, f.answer]),
  ].join(' ');
  assert.ok(!/[-–—]/.test(copy), `Streepje in zichtbare tekst: ${entry.slug}`);
  if (entry.slug !== 'over-ons')
    assert.ok(
      !/vier eigen|zes jaar|Femke|camionettes/i.test(copy),
      `Interne bedrijfsinformatie in commerciële tekst: ${entry.slug}`,
    );
}
for (const entry of entries)
  for (const link of entry.related || [])
    assert.ok(
      routes.has(link.startsWith('/') ? link : `/diensten/${link}`),
      `Gebroken inhoudslink ${entry.slug}: ${link}`,
    );
console.log(
  `${entries.length} inhoudspagina’s gecontroleerd: CMS-schema’s, unieke metadata en interne links in orde.`,
);
