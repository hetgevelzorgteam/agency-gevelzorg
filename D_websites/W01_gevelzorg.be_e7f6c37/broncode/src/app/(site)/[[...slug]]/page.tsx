import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { designPage, designRoutes } from '@/design/pages';

type Props = { params: Promise<{ slug?: string[] }> };

const routeOf = (slug?: string[]) => '/' + (slug || []).join('/');

export const dynamicParams = false;

export function generateStaticParams() {
  return designRoutes().map((route) => ({ slug: route === '/' ? [] : route.slice(1).split('/') }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const route = routeOf((await params).slug);
  const page = designPage(route);
  if (!page) return {};
  return {
    title: { absolute: page.title },
    description: page.description,
    alternates: { canonical: route },
    openGraph: { title: page.title, description: page.description, url: route },
  };
}

export default async function Page({ params }: Props) {
  const page = designPage(routeOf((await params).slug));
  if (!page) notFound();
  // Vaste, eigen HTML uit het goedgekeurde ontwerp; bevat geen invoer van bezoekers.
  return <div className="design-page" dangerouslySetInnerHTML={{ __html: page.body }} />;
}
