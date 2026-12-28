const isProduction = process.env.NODE_ENV === 'production';

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProduction ? '' : " 'unsafe-eval'"} https://sdk.cashfree.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' https://*.amazonaws.com https://sdk.cashfree.com https://sandbox.cashfree.com https://api.cashfree.com${isProduction ? '' : ' ws: wss:'}`,
  "frame-src 'self' https:",
  "form-action 'self' https://accounts.google.com https://sandbox.cashfree.com https://api.cashfree.com",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  ...(isProduction ? ['upgrade-insecure-requests'] : []),
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  compress: true,
  async headers() {
    return [{
      source: '/(.*)',
      headers: [
        { key: 'Content-Security-Policy', value: contentSecurityPolicy },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(self "https://sdk.cashfree.com" "https://sandbox.cashfree.com" "https://api.cashfree.com")' },
        { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
        ...(isProduction ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }] : []),
      ],
    }, {
      // React Server Component payloads (?_rsc=… or the RSC request header) are fetched by crawlers from client
      // navigation links. They are not pages: keep them out of the index. Middleware cannot see these, Next strips them first.
      source: '/:path*',
      has: [{ type: 'query', key: '_rsc' }],
      headers: [{ key: 'X-Robots-Tag', value: 'noindex' }],
    }, {
      source: '/:path*',
      has: [{ type: 'header', key: 'rsc' }],
      headers: [{ key: 'X-Robots-Tag', value: 'noindex' }],
    }, {
      source: '/api/:path*',
      headers: [{ key: 'Cache-Control', value: 'no-store' }],
    }, {
      // Hero images carry a content hash in their names (scripts/optimize-hero-images.cjs), so they never change in place.
      source: '/images/hero/:file*',
      headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
    }];
  },
  images: {
    domains: ['localhost', 'picsum.photos'],
    unoptimized: true,
  },
};

export default nextConfig;
