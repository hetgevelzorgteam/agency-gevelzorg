import Image from 'next/image';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import type { Photo } from '@/lib/content';
import registry from '../../content/photography.json';

export function Photograph({
  photo,
  priority = false,
  className = '',
  sizes = '(max-width: 700px) 100vw, 50vw',
}: {
  photo: Photo;
  priority?: boolean;
  className?: string;
  sizes?: string;
}) {
  const focus = {
    '--photo-focus': photo.position || '50% 50%',
    '--photo-focus-mobile': photo.positionMobile || photo.position || '50% 50%',
  } as CSSProperties;
  return (
    <figure className={`photograph ${className}`} style={focus}>
      <div className="photograph-image">
        <Image src={photo.image} alt={photo.alt} fill sizes={sizes} priority={priority} />
      </div>
      <figcaption className="photo-source-link">
        <Link
          href={
            '/beeldverantwoording#' + (registry.find((p) => p.src === photo.image)?.id || 'bronnen')
          }
          aria-label="Bekijk de herkomst en gebruiksrechten van de fotografie"
        >
          ©
        </Link>
      </figcaption>
    </figure>
  );
}

export function PhotoPending({ subject }: { subject: string }) {
  return (
    <div className="photo-pending">
      <span className="eyebrow">Beeld wordt aangevuld</span>
      <p>{subject}</p>
      <span>Een passende foto volgt. De beschreven mogelijkheden vindt u hieronder.</span>
    </div>
  );
}
