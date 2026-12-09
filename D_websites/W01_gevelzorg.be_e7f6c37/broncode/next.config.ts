import type { NextConfig } from 'next';

const preview = process.env.SITE_INDEXING !== 'true' || process.env.VERCEL_ENV !== 'production';
const measurement =
  process.env.NEXT_PUBLIC_MEASUREMENT_ENABLED === 'true' &&
  (/^G-[A-Z0-9]+$/.test(process.env.NEXT_PUBLIC_GA4_ID || '') ||
    (/^AW-\d+$/.test(process.env.NEXT_PUBLIC_GOOGLE_ADS_ID || '') &&
      /^[A-Za-z0-9_-]+$/.test(process.env.NEXT_PUBLIC_ADS_LEAD_LABEL || '')));
const googleScript = measurement
  ? ' https://www.googletagmanager.com https://www.googleadservices.com https://www.google.com'
  : '';
const googleConnect = measurement
  ? ' https://www.google-analytics.com https://region1.google-analytics.com https://www.googletagmanager.com https://www.googleadservices.com https://www.google.com https://www.google.be https://googleads.g.doubleclick.net https://pagead2.googlesyndication.com https://ad.doubleclick.net'
  : '';
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000');
const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: '/onze-renovatieprojecten', destination: '/projecten', permanent: true },
      { source: '/kalei-werken', destination: '/diensten/kalei', permanent: true },
      {
        source: '/gevel-reinigingen',
        destination: '/diensten/gevelreiniging-impregnatie',
        permanent: true,
      },
      {
        source: '/dakreiniging-ontmossen',
        destination: '/diensten/dak-oprit-terrasreiniging',
        permanent: true,
      },
      // Nieuw ontwerp (nov 2026): de groepspagina's staan als secties op /diensten.
      ...['renovatie-restauratie', 'reiniging-behandeling', 'afwerking-isolatie', 'reiniging-onderhoud'].map(
        (group) => ({ source: `/diensten/${group}`, destination: `/diensten#${group}`, permanent: true }),
      ),
      // Het uitgebreide formulier is (nog) niet in het nieuwe ontwerp opgenomen.
      { source: '/offerte/uitgebreid', destination: '/offerte', permanent: false },
    ];
  },
  env: { NEXT_PUBLIC_SITE_URL: siteUrl },
  poweredByHeader: false,
  serverExternalPackages: ['sharp'],
  outputFileTracingIncludes: { '/*': ['./content/**/*.json'] },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          ...(preview ? [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }] : []),
          {
            key: 'Content-Security-Policy',
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com" +
              googleScript +
              (process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : '') +
              "; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:" +
              googleConnect +
              "; font-src 'self'; connect-src 'self' https://api.github.com" +
              googleConnect +
              '; frame-src https://challenges.cloudflare.com' +
              (measurement ? ' https://www.googletagmanager.com' : '') +
              "; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
          },
        ],
      },
      { source: '/api/:path*', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
    ];
  },
};
export default nextConfig;
