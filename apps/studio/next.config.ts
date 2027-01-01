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
  async rewrites() {
    const doc = (source: string, name: string) => ({ source, destination: `/api/discovery/${name}` });
    return [
      // One short address for every AI app.
      { source: '/mcp', destination: '/api/mcp' },
      { source: '/oauth/:step', destination: '/api/oauth/:step' },
      doc('/.well-known/oauth-authorization-server', 'server'),
      doc('/.well-known/oauth-authorization-server/:path*', 'server'),
      doc('/.well-known/oauth-protected-resource', 'resource-short'),
      doc('/.well-known/oauth-protected-resource/mcp', 'resource-short'),
      doc('/.well-known/oauth-protected-resource/api/mcp', 'resource'),
      doc('/.well-known/mcp.json', 'mcp'),
      doc('/.well-known/mcp', 'mcp'),
      doc('/.well-known/openai-apps-challenge', 'openai'),
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          // Agents that only fetch a page still learn where the connector is.
          { key: 'Link', value: '</llms.txt>; rel="service-doc", </.well-known/mcp.json>; rel="service-desc"' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // Voice briefs use the microphone on DI's own pages; nothing else may.
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
        ],
      },
      // Studio pages can't be framed by other sites (clickjacking). Design previews are srcdoc iframes and inherit
      // this policy, so it holds only directives that never touch a design's own fonts, images or scripts.
      {
        source: '/((?!s/|p/).*)',
        headers: [{ key: 'Content-Security-Policy', value: "frame-ancestors 'self'; object-src 'none'" }],
      },
      // Shared and published designs are meant to be embedded anywhere.
      {
        source: '/(s|p)/:id*',
        headers: [{ key: 'Content-Security-Policy', value: "frame-ancestors *; object-src 'none'" }],
      },
    ];
  },
};

export default nextConfig;
