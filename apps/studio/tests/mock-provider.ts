/**
 * A local OpenAI-compatible provider that misbehaves on demand, so DI's routing can be tested against every
 * failure free models really show: the model name picks the behaviour.
 *   ok        streams a complete design
 *   rate      429 with "retry in 30 seconds" in the body
 *   quota     402 out of credit
 *   stall     sends one chunk, then goes silent
 *   cut       stops at the output cap (finish_reason length); finishes when asked to continue
 *   die       streams most of a design, then drops the connection
 *   think     streams hidden reasoning and never any text
 *   mustthink rejects requests that switch reasoning off (400), works otherwise
 *   junk      a tiny, empty page
 * Composer replies (content JSON instead of HTML):
 *   json        clean JSON for a social post
 *   json-messy  the same in a markdown fence, with a comment, smart quotes and trailing commas
 *   json-cut    JSON cut off mid-way (the parser has to close it)
 *   json-dark   a refine reply that switches to dark mode (and volunteers an accent nobody asked for)
 *   prose       a friendly paragraph and no JSON at all
 */
import http from 'node:http';
import type { AddressInfo } from 'node:net';

export const DESIGN = `<!DOCTYPE html>
<html lang="en"><head><!-- DI:TOKENS --><meta charset="utf-8"><title>Brewlab</title>
<style>
body{margin:0;background:var(--color-canvas);color:var(--color-text);font-family:var(--font-body);font-size:var(--text-base)}
.wrap{padding:var(--space-8);max-width:var(--container-max);margin:0 auto}
h1{font-family:var(--font-display);font-size:var(--text-6xl);line-height:var(--leading-6xl);letter-spacing:var(--tracking-6xl);color:var(--color-text)}
p{color:var(--color-text-secondary);font-size:var(--text-lg);max-width:var(--measure)}
.tag{color:var(--color-accent-text);font-family:var(--font-mono);font-size:var(--text-sm)}
.cta{background:var(--color-accent);color:var(--color-on-accent);border-radius:var(--radius-pill);padding:var(--space-3) var(--space-6);transition:background var(--duration-fast) var(--ease-standard)}
.cta:hover{background:var(--color-accent-hover)}
.cta:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}
.notes{display:grid;grid-template-columns:repeat(3,1fr);gap:var(--space-6);border-top:var(--border-width) solid var(--color-border-subtle);padding-top:var(--space-6)}
.notes h2{font-family:var(--font-display);font-size:var(--text-2xl);color:var(--color-text)}
</style></head>
<body><main class="wrap">
<section data-di-section="hero"><span class="tag">New single origin</span><h1>Yirgacheffe Konga</h1>
<p>An Ethiopian single origin, roasted light in Lahore. Floral, stone fruit and a clean honeyed finish from washed heirloom beans grown at 2,200 metres.</p>
<a class="cta" href="#order">Order a 250 g bag</a></section>
<section data-di-section="notes" class="notes"><div><h2>Jasmine</h2><p>A lifted, perfumed aroma on the first pour.</p></div>
<div><h2>Apricot</h2><p>Ripe stone fruit, soft acidity and a round body.</p></div>
<div><h2>Honey</h2><p>A clean, sweet finish that lingers after every sip.</p></div></section>
</main></body></html>`;

export const SOCIAL_JSON = {
  visual: 'type',
  handle: '@brewlab',
  eyebrow: 'New single origin',
  headline: 'Ethiopia Guji lands Friday',
  highlight: 'Guji',
  sub: 'Floral, stone fruit and a honeyed finish, roasted light in Lahore.',
  cta: 'Pre-order now',
  imagePrompt: 'a bag of coffee on a counter',
};
const MESSY = '```json\n{\n  // the post\n  "visual": "type",\n  "eyebrow": "New single origin",\n  "headline": \u201cEthiopia Guji lands Friday\u201d,\n  "sub": "Floral, stone fruit and a honeyed finish.",\n  "cta": "Pre-order now",\n}\n```';

const JUNK = `<!DOCTYPE html><html><head><title>x</title></head><body><p>hi</p>${'<div></div>'.repeat(60)}</body></html>`;

function chunked(text: string, n = 6): string[] {
  const size = Math.ceil(text.length / n);
  return Array.from({ length: n }, (_, i) => text.slice(i * size, (i + 1) * size)).filter(Boolean);
}

const frame = (delta: Record<string, unknown>, finish: string | null = null) => `data: ${JSON.stringify({ choices: [{ delta, finish_reason: finish }] })}\n\n`;

export interface MockServer {
  url: string;
  calls: Array<{ model: string; continuation: boolean; noThink: boolean }>;
  close: () => Promise<void>;
}

/** Repeats the demo design until it is at least `min` characters, keeping it one valid document. */
export function bigDesign(min: number): string {
  const block = DESIGN.slice(DESIGN.indexOf('<section data-di-section="notes"'), DESIGN.indexOf('</main>'));
  let html = DESIGN;
  // Each repeat gets its own copy, like real cards do, so the content isn't periodic.
  for (let n = 2; html.length < min; n++) html = html.replace('</main>', `${block.replace(/Jasmine|Apricot|Honey/g, (w) => `${w} lot ${n}`).replace(/first pour/, `pour number ${n}`)}</main>`);
  return html;
}

export async function startMock(): Promise<MockServer> {
  const calls: MockServer['calls'] = [];
  const sockets = new Set<import('node:net').Socket>();
  const server = http.createServer(async (req, res) => {
    let raw = '';
    for await (const c of req) raw += c;
    const body = raw ? JSON.parse(raw) : {};
    const model: string = body.model ?? '';
    const last = body.messages?.[body.messages.length - 1]?.content ?? '';
    const continuation = /output was cut off/.test(last);
    const noThink = body.reasoning?.enabled === false;
    calls.push({ model, continuation, noThink });
    const sse = () => res.writeHead(200, { 'content-type': 'text/event-stream' });
    const send = async (parts: string[], finish = 'stop') => {
      sse();
      for (const p of parts) {
        res.write(frame({ content: p }));
        await new Promise((r) => setTimeout(r, 5));
      }
      res.write(frame({}, finish));
      res.end('data: [DONE]\n\n');
    };
    const big = bigDesign(9000);
    switch (model) {
      case 'rate':
        res.writeHead(429, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ error: { message: 'Rate limit exceeded. Please retry in 30 seconds.' } }));
      case 'quota':
        res.writeHead(402, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ error: { message: 'Insufficient credit balance.' } }));
      case 'stall':
        sse();
        res.write(frame({ content: '<!DOCTYPE html><html><head>' }));
        return; // never ends
      case 'cut': {
        const half = Math.floor(big.length / 2);
        // The continuation prompt carries the tail written so far; reply with the rest.
        return continuation ? send(chunked(big.slice(half))) : send(chunked(big.slice(0, half)), 'length');
      }
      case 'die': {
        sse();
        for (const p of chunked(big.slice(0, 6000))) {
          res.write(frame({ content: p }));
          await new Promise((r) => setTimeout(r, 5));
        }
        return res.socket?.destroy();
      }
      case 'think':
        sse();
        for (let i = 0; i < 50; i++) {
          res.write(frame({ reasoning: 'Let me think about the layout carefully. '.repeat(30) }));
          await new Promise((r) => setTimeout(r, 2));
        }
        return res.end('data: [DONE]\n\n');
      case 'mustthink':
        if (noThink) {
          res.writeHead(400, { 'content-type': 'application/json' });
          return res.end(JSON.stringify({ error: { message: 'Reasoning is mandatory for this endpoint and cannot be disabled.' } }));
        }
        return send(chunked(DESIGN));
      case 'junk':
        return send([JUNK]);
      case 'edit':
        return send(chunked('<<<<<<< SEARCH\n<h1>Yirgacheffe Konga</h1>\n=======\n<h1>Konga, roasted this week</h1>\n>>>>>>> REPLACE'));
      case 'rewrite':
        return send(chunked(`<!DOCTYPE html><html><head><title>x</title></head><body><main><section><h1>Acme Cloud</h1>${'<p>Ship software faster with our modern platform for growing teams.</p>'.repeat(12)}</section></main></body></html>`));
      case 'json':
        return send(chunked(JSON.stringify(SOCIAL_JSON)));
      case 'json-messy':
        return send(chunked(MESSY));
      case 'json-cut':
        return send(chunked(JSON.stringify(SOCIAL_JSON).slice(0, 150)), 'length');
      case 'json-half':
        return send(chunked(JSON.stringify({ headline: SOCIAL_JSON.headline, sub: SOCIAL_JSON.sub })));
      case 'json-3q':
        return send(chunked(JSON.stringify({ headline: SOCIAL_JSON.headline, sub: SOCIAL_JSON.sub, cta: SOCIAL_JSON.cta })));
      case 'json-slow':
        await new Promise((r) => setTimeout(r, 600));
        return send(chunked(JSON.stringify(SOCIAL_JSON)));
      case 'json-dark':
        return send(chunked(JSON.stringify({ ...SOCIAL_JSON, headline: 'Guji, after dark', style: { mode: 'dark', accent: '#ff0000' } })));
      case 'prose':
        return send(chunked('Sure! Here is a great idea for your post: lead with the origin and the date, then invite people to pre-order.'));
      case 'relay-finisher':
        // Finishes a relayed design: only ever asked to continue.
        return continuation ? send(chunked(big.slice(6000))) : send(chunked(big));
      default:
        return send(chunked(model === 'long' ? big : DESIGN));
    }
  });
  server.on('connection', (s) => {
    sockets.add(s);
    s.on('close', () => sockets.delete(s));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}/v1`,
    calls,
    close: () =>
      new Promise<void>((r) => {
        for (const s of sockets) s.destroy();
        server.close(() => r());
      }),
  };
}
