import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
export const alt = 'GevelZorg | Uw gevel verdient de juiste zorg.';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export default async function Image() {
  const logo = await readFile(join(process.cwd(), 'public/images/merk/gevelzorg-origineel.jpg'));
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        background: '#faf8f1',
        display: 'flex',
        flexDirection: 'column',
        padding: '78px',
        color: '#243c48',
        borderTop: '12px solid #006eb6',
      }}
    >
      <div
        style={{
          display: 'flex',
          position: 'relative',
          width: 260,
          height: 132,
          overflow: 'hidden',
          marginBottom: 48,
        }}
      >
        {/* The supplied artwork is embedded unchanged; only the empty outer margin is clipped. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          alt="GevelZorg"
          src={`data:image/jpeg;base64,${logo.toString('base64')}`}
          width={360}
          height={360}
          style={{ position: 'absolute', left: -39, top: -119 }}
        />
      </div>
      <div style={{ fontSize: 68, lineHeight: 1.15 }}>Uw gevel verdient</div>
      <div style={{ fontSize: 68, lineHeight: 1.15, color: '#006eb6' }}>de juiste zorg.</div>
      <div style={{ fontSize: 25, marginTop: 55 }}>
        Renovatie · Reiniging · Afwerking · Isolatie
      </div>
    </div>,
    size,
  );
}
