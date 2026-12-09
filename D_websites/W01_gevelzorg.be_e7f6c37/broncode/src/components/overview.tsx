import Link from 'next/link';
import { Arrow, Breadcrumbs, CTA, Eyebrow } from './ui';
import type { Entry, Group } from '@/lib/content';
import { routeFor } from '@/lib/content';
export function Overview({
  title,
  eyebrow,
  intro,
  entries,
  group,
}: {
  title: string;
  eyebrow: string;
  intro: string;
  entries: Entry[];
  group: Group;
}) {
  return (
    <>
      <Breadcrumbs items={[{ label: title }]} />
      <section className="page-hero wrap">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1>{title}</h1>
        <p className="lead">{intro}</p>
      </section>
      <section className="listing wrap" aria-label={title}>
        {entries.map((e, i) => (
          <Link href={routeFor(group, e.slug)} key={e.slug} className="listing-row">
            <span className="service-number">{String(i + 1).padStart(2, '0')}</span>
            <h2>{e.title}</h2>
            <p>{e.intro}</p>
            <Arrow diagonal />
          </Link>
        ))}
      </section>
      <CTA />
    </>
  );
}
