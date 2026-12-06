import path from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // This app lives inside the Design Intelligence repo; it is its own workspace root.
  turbopack: { root: path.resolve(__dirname) },
  poweredByHeader: false,
  // The repo keeps its own AGENTS.md; don't let `next dev` write another one here.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // The card renderer reads DI's brand font from disk; ship it with that function.
  outputFileTracingIncludes: { '/api/card': ['./lib/fonts/**'] },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
