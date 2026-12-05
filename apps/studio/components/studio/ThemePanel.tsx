'use client';
import type { PlanInfo } from '@/lib/client/store';

export interface ThemeState {
  mode?: 'light' | 'dark';
  accent?: string;
  accent2?: string;
  fill?: 'auto' | 'solid' | 'gradient';
  radius?: 'auto' | 'sharp' | 'soft' | 'round';
  font?: string;
}
export interface FontChoice { id: string; name: string; display: string; body: string; tags: string[] }

const FILLS = [
  { id: 'auto', label: 'Auto', hint: 'DI decides per direction' },
  { id: 'solid', label: 'Solid', hint: 'One flat accent' },
  { id: 'gradient', label: 'Gradient', hint: 'Accent into a neighbour hue' },
] as const;
const RADII = [
  { id: 'auto', label: 'Auto' },
  { id: 'sharp', label: 'Sharp' },
  { id: 'soft', label: 'Soft' },
  { id: 'round', label: 'Round' },
] as const;

/**
 * The theme panel: every control re-renders the open design in place (no model call), keeps every word, and the
 * change is saved as a version you can step back from.
 */
export default function ThemePanel({ theme, concept, fonts, resolved, busy, onChange, onReset }: {
  theme: ThemeState;
  concept: PlanInfo['concept'];
  fonts: FontChoice[];
  /** What Auto resolved to for this direction, and the gradient's second stop, from the last render. */
  resolved: { fill: 'solid' | 'gradient'; accent2?: string };
  busy: boolean;
  onChange: (patch: Partial<ThemeState>) => void;
  onReset: () => void;
}) {
  const mode = theme.mode ?? (concept.mode === 'dark' ? 'dark' : 'light');
  const fill = theme.fill ?? 'auto';
  const radius = theme.radius ?? 'auto';
  const accent = theme.accent ?? concept.palette.accent;
  const gradient = fill === 'gradient' || (fill === 'auto' && resolved.fill === 'gradient');
  const custom = Object.keys(theme).length > 0;
  return (
    <section className={`insp theme-panel ${busy ? 'busy' : ''}`} aria-busy={busy}>
      <h2>
        Theme
        {custom && <button type="button" className="link-btn tiny" onClick={onReset}>Reset</button>}
      </h2>

      <div className="tp-row">
        <span className="tp-label">Mode</span>
        <div className="seg small" role="radiogroup" aria-label="Mode">
          {(['light', 'dark'] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} className={mode === m ? 'on' : ''} onClick={() => mode !== m && onChange({ mode: m })}>
              {m === 'light' ? 'Light' : 'Dark'}
            </button>
          ))}
        </div>
      </div>

      <div className="tp-row">
        <span className="tp-label">Colour</span>
        <div className="seg small" role="radiogroup" aria-label="Colour fill">
          {FILLS.map((f) => (
            <button key={f.id} type="button" role="radio" aria-checked={fill === f.id} title={f.hint} className={fill === f.id ? 'on' : ''} onClick={() => fill !== f.id && onChange({ fill: f.id })}>
              {f.label}
            </button>
          ))}
        </div>
      </div>
      {fill === 'auto' && <p className="muted tiny tp-note">Auto picked {resolved.fill} for {concept.archetype}.</p>}

      <div className="tp-swatches">
        <label className="swatch-pick">
          <input type="color" value={accent.toLowerCase()} onChange={(e) => onChange({ accent: e.target.value })} aria-label="Accent colour" />
          <span>Accent <small className="mono">{accent.toUpperCase()}</small></span>
        </label>
        {gradient && (
          <label className="swatch-pick">
            <input type="color" value={(theme.accent2 ?? resolved.accent2 ?? accent).toLowerCase()} onChange={(e) => onChange({ accent2: e.target.value })} aria-label="Gradient end colour" />
            <span>Gradient end <small className="mono">{theme.accent2 ? theme.accent2.toUpperCase() : 'auto'}</small></span>
          </label>
        )}
      </div>
      {gradient && <i className="tp-preview" style={{ background: `linear-gradient(120deg, ${accent}, ${theme.accent2 ?? resolved.accent2 ?? accent})` }} aria-hidden="true" />}

      <label className="tp-row">
        <span className="tp-label">Type</span>
        <select className="tp-select" value={theme.font ?? ''} onChange={(e) => onChange({ font: e.target.value || undefined })} aria-label="Font pairing">
          <option value="">Direction’s pick</option>
          {fonts.map((f) => (
            <option key={f.id} value={f.id}>{f.name}: {f.display}{f.body !== f.display ? ` + ${f.body}` : ''}</option>
          ))}
        </select>
      </label>

      <div className="tp-row">
        <span className="tp-label">Corners</span>
        <div className="seg small" role="radiogroup" aria-label="Corner radius">
          {RADII.map((r) => (
            <button key={r.id} type="button" role="radio" aria-checked={radius === r.id} className={radius === r.id ? 'on' : ''} onClick={() => radius !== r.id && onChange({ radius: r.id })}>
              {r.label}
            </button>
          ))}
        </div>
      </div>
      <p className="muted tiny">Changes apply instantly and keep every word. Each one is saved in History.</p>
    </section>
  );
}
