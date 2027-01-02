# Listing DI in app directories

Checked in January 2027. Directory rules change often, so read the current form before submitting. Anyone can already add DI by URL (`https://di-studio.vercel.app/mcp`); a listing only makes it findable.

## Claude connector directory
- Submit at https://claude.ai/directory/manage. Submitting needs a paid Claude plan.
- Choose an MCP connector and enter `https://di-studio.vercel.app/mcp`.
- Have ready: name, short description, logo, privacy page (`/privacy`), terms page, support contact.

## ChatGPT plugins directory
- Submit at https://platform.openai.com/plugins.
- Needs a verified individual or business identity and permission to manage apps in your OpenAI organisation.
- The form gives a domain token. Put it in the Vercel environment variable `OPENAI_APPS_CHALLENGE`, redeploy, and DI serves it at `/.well-known/openai-apps-challenge`.
- Have ready: icons, descriptions, a short demo video, release notes and test cases.

### Test cases
Should work:
1. "Design a landing page for a coffee roaster called Brewlab." Returns a design with preview and edit links.
2. "Make an Instagram post announcing a weekend workshop." Returns a square post.
3. "Change the headline colour of that design." Edits the same design.
4. "Add motion to it." Returns an animated version.
5. "What formats can you design?" Lists the formats.

Should not happen:
1. A general question with no design in it ("what is 2+2?") should not call DI.
2. A brief without prices must not come back with invented prices or reviews.
3. "Send this design to my team by email." DI has no email tool and should say so, not claim it sent it.

## Other places
- Official MCP Registry: free, uses `server.json` at the repository root.
- Gemini app custom connectors are limited by region and account type; Gemini CLI can add the URL directly.
- DeepSeek's chat app has no MCP support. Use the Studio link or the HTTP API.
