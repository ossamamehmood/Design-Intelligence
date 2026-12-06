/**
 * HyperFrames project export: the design as an HTML video project that renders to MP4 with `npx hyperframes render`
 * and opens in the HyperFrames preview for editing.
 *
 * The design keeps its own CSS animations. A paused GSAP timeline (what HyperFrames seeks frame by frame) holds
 * every animation at the moment it asks for, so each render is identical. Fonts and photos are packed into assets/,
 * so the render needs no network.
 */

export interface HyperframesInput {
  html: string;
  title: string;
  width: number;
  height: number;
  seconds: number;
  /** Photos the design shows, already fetched: original URL → bytes and type. */
  images?: Map<string, { bytes: Uint8Array; type: string }>;
}

/** The HyperFrames version the project was checked against. */
export const HF = '0.10.15';

const GSAP = 'https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js';

/** Holds the design's animations at timeline time; picks up animations that start later (reveals) as they appear. */
export const DRIVER = (seconds: number) => `<script data-di-hf>
(function () {
  var D = ${seconds};
  var seen = [], t0 = null;
  function collect() {
    (document.getAnimations ? document.getAnimations() : []).forEach(function (a) {
      if ((a.timeline && a.timeline !== document.timeline) || seen.some(function (x) { return x.a === a; })) return;
      var st = a.startTime;
      if (t0 === null) t0 = st == null ? 0 : st;
      seen.push({ a: a, s: st == null ? 0 : Math.max(0, (st - t0) / 1000) });
      a.pause();
    });
  }
  function at(t) {
    collect();
    seen.forEach(function (x) { try { x.a.currentTime = Math.max(0, (t - x.s) * 1000); } catch (e) {} });
  }
  window.__timelines = window.__timelines || {};
  var tl = gsap.timeline({ paused: true });
  var clock = { t: 0 };
  tl.to(clock, { t: D, duration: D, ease: 'none', onUpdate: function () { at(clock.t); } }, 0);
  window.__timelines['main'] = tl;
  window.addEventListener('hf-seek', function (e) { at(e.detail.time); });
  at(0);
})();
</script>`;

const ext = (type: string) => (/png/.test(type) ? 'png' : /webp/.test(type) ? 'webp' : /svg/.test(type) ? 'svg' : /gif/.test(type) ? 'gif' : 'jpg');

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** The project's files: path → text or bytes. */
export function hyperframesProject(inp: HyperframesInput): Record<string, string | Uint8Array> {
  const files: Record<string, string | Uint8Array> = {};
  const W = Math.round(inp.width);
  const H = Math.round(inp.height);
  const S = Math.max(1, Math.round(inp.seconds * 10) / 10);
  let html = inp.html
    .replace(/<script[^>]*data-di-(bridge|safe)[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+data-di-ui[^>]*>[\s\S]*?<\/[a-z]+>/gi, '');

  // Fonts embedded as data URLs become files in assets/fonts.
  let f = 0;
  html = html.replace(/url\(data:font\/(woff2|woff|ttf|otf);base64,([A-Za-z0-9+/=]+)\)/g, (_m, kind: string, b64: string) => {
    const path = `assets/fonts/font-${++f}.${kind}`;
    files[path] = b64ToBytes(b64);
    return `url('${path}')`;
  });

  // Photos become files in assets/images.
  let n = 0;
  for (const [url, img] of inp.images ?? []) {
    const path = `assets/images/photo-${++n}.${ext(img.type)}`;
    files[path] = img.bytes;
    html = html.split(url).join(path).split(url.replace(/&/g, '&amp;')).join(path);
  }

  // Selectors on body children now point at the root that wraps them.
  html = html.replace(/<style([^>]*)>([\s\S]*?)<\/style>/gi, (_m, attrs: string, css: string) => `<style${attrs}>${css.replace(/\bbody\s*>/g, '#root >')}</style>`);

  const head = `<meta name="viewport" content="width=${W}, height=${H}"><script src="${GSAP}"></script><style data-di-hf>html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden}#root{position:relative;width:${W}px;height:${H}px;overflow:hidden}</style>`;
  html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + head) : `<head>${head}</head>${html}`;
  html = html.replace(/<meta name="viewport"(?![^>]*height=)[^>]*>/gi, '');
  const open = `<div id="root" data-composition-id="main" data-start="0" data-duration="${S}" data-width="${W}" data-height="${H}">`;
  html = /<body[^>]*>/i.test(html) ? html.replace(/<body[^>]*>/i, (m) => m + open) : open + html;
  html = /<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, `</div>${DRIVER(S)}</body>`) : `${html}</div>${DRIVER(S)}`;
  files['index.html'] = html;

  const id = inp.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'design';
  files['hyperframes.json'] = JSON.stringify({ $schema: 'https://hyperframes.heygen.com/schema/hyperframes.json', paths: { blocks: 'compositions', components: 'compositions/components', assets: 'assets' }, media: { autoProxy: true } }, null, 2) + '\n';
  files['meta.json'] = JSON.stringify({ id, name: inp.title }, null, 2) + '\n';
  files['package.json'] = JSON.stringify({ name: id, private: true, type: 'module', scripts: { dev: `npx --yes hyperframes@${HF} preview`, check: `npx --yes hyperframes@${HF} check`, render: `npx --yes hyperframes@${HF} render` } }, null, 2) + '\n';
  files['README.md'] = `# ${inp.title}

A ${W}x${H}, ${S}-second animation made with DI Studio, as a HyperFrames project.

    npm run dev       # open the preview and edit
    npm run render    # write an MP4

The design's own CSS animations play on a paused timeline in index.html, so every render is the same.
Fonts and photos are in assets/.
`;
  return files;
}
