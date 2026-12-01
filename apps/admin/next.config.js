const createNextIntlPlugin = require('next-intl/plugin');
const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

/** @type {import('next').NextConfig} */
const SECURITY_HEADERS = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  // Full CSP needs per-request nonces for Next inline scripts; until then only
  // the framing directive is enforced (clickjacking), see issue "security headers".
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), payment=(), usb=(), geolocation=(self)' },
];

const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@vytanexa/agent-mcp'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },
  async headers() {
    // The consent page must never be framed (clickjacking) or cached, and must not leak the request id.
    return [
      // Everything except /oauth (which has its own stricter set below).
      { source: '/((?!oauth).*)', headers: SECURITY_HEADERS },
      {
        source: '/oauth/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Cache-Control', value: 'no-store' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
        ],
      },
    ];
  },
  // Deploy target: admin.vytanexa.app subdomain (ADMIN-PANEL-SPEC.md § A02)
  // — never the main consumer domain. Configured at the Vercel project
  // level in Phase 6, not here.
};

module.exports = withNextIntl(nextConfig);