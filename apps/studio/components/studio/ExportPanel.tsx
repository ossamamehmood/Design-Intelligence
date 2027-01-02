'use client';

/** Every way out of the Studio, on one panel: the two most used up top, then a short list per destination. */
type Item = { id: string; label: string; hint?: string; when?: 'print' | 'logo' };

export const EXPORT_GROUPS: Array<{ title: string; items: Item[] }> = [
  { title: 'Image & print', items: [{ id: 'png', label: 'PNG', hint: '2x; every slide of a deck' }, { id: 'jpeg', label: 'JPEG' }, { id: 'pdf', label: 'PDF' }, { id: 'svg', label: 'SVG file', hint: 'Vector, editable' }, { id: 'print', label: 'Print PDF', hint: '300 dpi, bleed, crop marks', when: 'print' }] },
  { title: 'Design apps', items: [{ id: 'figma-json', label: 'File for the DI Figma plugin' }, { id: 'pptx', label: 'PowerPoint (.pptx)' }, { id: 'photoshop', label: 'Photoshop script', hint: '.jsx, layered' }, { id: 'illustrator', label: 'Illustrator script', hint: '.jsx, layered' }, { id: 'copy-photoshop', label: 'Copy Photoshop script' }, { id: 'copy-illustrator', label: 'Copy Illustrator script' }] },
  { title: 'Video & motion', items: [{ id: 'video', label: 'Video (.mp4)', hint: 'Checked frame by frame' }, { id: 'reel', label: 'Reel 9:16', hint: '.mp4 with music and voice' }, { id: 'promo', label: 'Promo 16:9', hint: '.mp4 with music and voice' }, { id: 'lottie', label: 'Lottie animation', hint: '.json and .lottie' }, { id: 'hyperframes', label: 'HyperFrames project', hint: '.zip' }] },
  { title: 'Code', items: [{ id: 'html', label: 'HTML file' }, { id: 'html-offline', label: 'HTML, fonts inside' }, { id: 'copy-html', label: 'Copy HTML' }, { id: 'react', label: 'React component', hint: '.tsx' }] },
  { title: 'More sizes & kits', items: [{ id: 'adset', label: 'Ad set, 5 sizes' }, { id: 'og', label: 'Link preview', hint: '1200x630' }, { id: 'logokit', label: 'Logo and icon kit', hint: '.zip', when: 'logo' }] },
  { title: 'Design tokens', items: [{ id: 'tokens-css', label: 'CSS variables' }, { id: 'tokens-json', label: 'JSON (DTCG)' }, { id: 'tokens-tailwind', label: 'Tailwind v4 theme' }, { id: 'tokens-md', label: 'DESIGN.md', hint: 'Rules for any agent' }] },
];

export default function ExportPanel({ ready, print, logo, shared, onExport, onShare, onGitHub }: {
  ready: boolean;
  print: boolean;
  logo: boolean;
  shared: boolean;
  onExport: (id: string) => void;
  onShare: (how: 'review' | 'live' | 'stop') => void;
  onGitHub: () => void;
}) {
  if (!ready) return <section className="insp"><p className="muted small">Make or open a design, and every way to save and share it shows up here.</p></section>;
  const button = (id: string, label: string, hint?: string, run: () => void = () => onExport(id), cls = '') => (
    <button key={id} type="button" role="menuitem" className={cls} title={hint} onClick={run}>{label}</button>
  );
  return (
    <div role="menu" aria-label="Export">
      <section className="insp ex-top">
        {button('figma', 'Copy, then paste in Figma', 'Editable layers', undefined, 'btn btn-signal wide')}
        {button('di', 'Download .di file', 'Keeps history; reopen it any time with Open', undefined, 'btn btn-ghost wide')}
      </section>
      <section className="insp">
        <h2>Share</h2>
        <div className="ex-grid">
          {button('review', 'Review link', 'People can comment, pinned to a spot', () => onShare('review'))}
          {button('live', 'Publish live URL', undefined, () => onShare('live'))}
          {button('github', 'GitHub repository', 'New repository, with Pages', onGitHub)}
          {shared && button('stop', 'Stop sharing', 'Removes the last link', () => onShare('stop'))}
        </div>
      </section>
      {EXPORT_GROUPS.map((g) => (
        <section key={g.title} className="insp">
          <h2>{g.title}</h2>
          <div className="ex-grid">
            {g.items.filter((i) => (i.when === 'print' ? print : i.when === 'logo' ? logo : true)).map((i) => button(i.id, i.label, i.hint))}
          </div>
        </section>
      ))}
    </div>
  );
}
