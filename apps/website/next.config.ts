import type { NextConfig } from 'next';

const dev = process.env.NODE_ENV !== 'production';
const csp = [
  "default-src 'self'", `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`, "style-src 'self' 'unsafe-inline'", "font-src 'self'", "img-src 'self' data:",
  `connect-src 'self'${dev ? ' ws:' : ''}`, "object-src 'none'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'",
].join('; ');

// Fixed at build time, so that pages built ahead and pages made on request always agree.
const fixed = ['SITE_URL', 'SITE_LIVE', 'PASSENGER_ANDROID_URL', 'PASSENGER_IOS_URL', 'DRIVER_ANDROID_URL', 'DRIVER_IOS_URL'];

const config: NextConfig = {
  env: Object.fromEntries(fixed.map((k) => [k, process.env[k] ?? ''])),
  output: 'standalone',
  poweredByHeader: false,
  devIndicators: false,
  images: { formats: ['image/avif', 'image/webp'] },
  headers: async () => [{ source: '/:path*', headers: [
    { key: 'Content-Security-Policy', value: csp }, { key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' }, { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  ] }],
};
export default config;
