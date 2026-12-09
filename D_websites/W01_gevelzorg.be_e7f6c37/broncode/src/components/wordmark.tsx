import Image from 'next/image';

export function Wordmark({ priority = false }: { priority?: boolean }) {
  return (
    <span className="wordmark">
      <Image
        src="/images/merk/gevelzorg-origineel.jpg"
        alt="GevelZorg. Jouw gevel, onze zorg."
        width={1024}
        height={1024}
        unoptimized
        priority={priority}
      />
    </span>
  );
}
