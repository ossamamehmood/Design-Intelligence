# Current state (2027-01-02, after 3.8.1)

Version in this branch: 3.8.1.

## Working
- Design, refine, animate and reel planning in DI Studio and over MCP (13 remote tools).
- Connector at `/mcp`: no sign-in needed; OAuth (dynamic registration + PKCE) offered for apps that insist.
- Connector designs return `design_id`, a preview link and a Studio edit link.
- `.di` files: download from Export, open again with Open (`apps/studio/lib/client/diFile.ts`).
- Learning publishes every 2 hours. Health can read `degraded`, which freezes strategy changes until quality recovers.

## Waiting on the owner
- Listing DI in the Claude and ChatGPT directories: see [../docs/STORE-LISTING.md](../docs/STORE-LISTING.md).
- ChatGPT domain check needs the `OPENAI_APPS_CHALLENGE` environment variable on Vercel.

## Known limits
- Very few human ratings so far, so learning leans on automatic scores.
- Some free models score poorly on landing pages; DI's ranking moves them down as evidence builds.
- A design takes 20 seconds to about 3 minutes; some clients may give up before a long one finishes.
- html-to-image stays on 1.x (2.x is a new, fast-moving rewrite). Revisit once it settles.
- Chrome without a GPU needs `DI_SOFTWARE_WEBGL=1` to draw shader and 3D pages.
