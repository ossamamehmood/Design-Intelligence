'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Logo } from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';
import KeysDialog from './KeysDialog';
import ThemePanel, { type FontChoice, type ThemeState } from './ThemePanel';
import Preview, { type AuditResult, type MotionFrame, type MotionScan, type Picked, type PreviewHandle } from './Preview';
import LivePreview, { livePieces } from './LivePreview';
import BuildStage, { BuildPill } from './BuildStage';
import { playFail, playReady, unlockSound } from '@/lib/client/sound';
import type { KeyConfig } from '@/lib/providers';
import { generate } from '@/lib/client/stream';
import { regenerate, replaceImage } from '@/lib/client/region';
import { placeInScene } from '@/lib/client/scene';
import { keyFromHash, loadShared, shareDesign, unshare, type ShareLinks } from '@/lib/client/share';
import { wireframe } from '@/lib/wireframe';
import GitHubDialog from './GitHubDialog';
import VoiceButton from '@/components/VoiceButton';
import { restoreAssets, stashAssets } from '@/lib/assets';
import { removeBackground } from '@/lib/client/cutout';
import { loadImage } from '@/lib/client/images';
import { coolDown, loadCooldown, loadKeys, loadProjects, loadSettings, saveKeys, saveProject, saveSettings, uid, type PlanInfo, type Project, type Version } from '@/lib/client/store';
import { dataUrlToBlob, designMd, download, htmlToReact, slug, tokenCssOf, tokensFrom } from '@/lib/client/export';
import { layersToFigmaJson, layersToSvg } from '@/lib/client/layers';
import { layersToIllustrator, layersToPhotoshop } from '@/lib/client/adobe';
import { layersToPptx } from '@/lib/client/pptx';
import { TAGS } from '@/lib/client/feedback';
import { modelIdOf, track, askTags } from '@/lib/client/learn';
import type { Critique } from '@/lib/critic';
import { findTells, nextRedlinePass } from '@/lib/tells';
import { AD_SET, CARD_SIZES, cardFromDesign } from '@/lib/card';
import { LANGS } from '@/lib/lang';
import { STYLE_CHOICES } from '@/lib/styles';
import { ANIMATE, MOTION_FIX } from '@/lib/motionPrompt';

/** "DI free · kilo · model-id" or "openai · gpt-5" → "kilo:model-id" (the id DI learns under). */

interface KindInfo { id: string; label: string; width: number; height: number | null; responsive: boolean }
interface ProviderInfo { id: string; name: string; free: string | null; keyUrl: string; wire: string }

type Status = 'idle' | 'streaming' | 'done' | 'error';
interface Variant { concept: number; status: Status; html: string; code: string; plan?: PlanInfo; model?: string; error?: string; draft?: string; content?: unknown; did?: string }

const DEVICES = [
  { id: 'desktop', label: 'Desktop', w: 1440 },
  { id: 'tablet', label: 'Tablet', w: 820 },
  { id: 'mobile', label: 'Phone', w: 390 },
] as const;

const QUICK = ['Make it bolder and more editorial', 'More whitespace, calmer', 'Switch to dark mode', 'Add a signature scroll animation', 'Tighten the copy, more specific', 'Add social proof and pricing'];

const EXAMPLES: Record<string, string> = {
  landing: 'Landing page for Tidewell, a sleep coach app for night-shift nurses. Calm, editorial, deep blue. Headline: Sleep on your schedule, not the sun’s.',
  app: 'Project workspace screen for Atlas, a construction site management app. Task board with crews, weather risk and permits.',
  dashboard: 'Analytics dashboard for Cargo North, a freight company. On-time rate, cost per mile, delayed shipments table. Teal accent.',
  mobile: 'Onboarding flow for Sprout, a plant care app that diagnoses leaves from photos. Friendly, fresh green.',
  poster: 'Poster for FOLD 26, an indie paper and print festival in Lahore, 14 to 16 March at Alhamra. Loud, playful, vermilion.',
  social: 'Instagram post announcing Ledgerly’s new auto-matching feature: 94% of transactions reconciled automatically.',
  carousel: '5 tips carousel from Brewlab coffee roasters: how to dial in espresso at home. Warm, crafted, earthy.',
  story: 'Instagram story for Pulse Run Club’s sunrise 10K on Saturday 6:00 at Lake View Park.',
  deck: 'Seed pitch deck for Ledgerly, bookkeeping that closes your books by Friday for one-person studios. $1.5M raise.',
  brand: 'Brand identity for Kiln & Co, a ceramics studio and café in Karachi. Earthy, crafted, warm terracotta.',
  logo: 'Logo concepts for Northwind, a freight analytics company. Precise, trustworthy, modern.',
  email: 'Launch email for Tidewell’s new Shift Planner feature. Calm, clear, one CTA.',
  system: 'Design system for Atlas, a construction management SaaS. Practical, high-contrast, safety orange accent.',
  motion: 'Motion piece revealing the Ledgerly logo and the line “Your books, closed by Friday.” Crisp, confident.',
};

const designOf = (p?: PlanInfo | null) => (p ? { archetype: p.concept.archetypeId, fontPairing: p.concept.fontPairingId, hue: p.concept.accentHue, skills: p.skills, arm: p.arm ?? undefined } : {});

/** Automatic critic passes per design: each applies the critic's fix (as small edits on a full page, so a pass takes seconds), and DI keeps whichever version rates higher. */
const CRITIC_ROUNDS = 3;

export default function Studio({ kinds, providers, fonts }: { kinds: KindInfo[]; providers: ProviderInfo[]; fonts: FontChoice[] }) {
  const params = useSearchParams();
  const [keys, setKeys] = useState<KeyConfig[]>([]);
  const [keysOpen, setKeysOpen] = useState(false);
  const [brief, setBrief] = useState(() => (params.get('brief') ?? '').slice(0, 2000));
  const [kind, setKind] = useState(params.get('kind') ?? 'landing');
  const [theme, setTheme] = useState<'auto' | 'light' | 'dark'>('auto');
  const [useColor, setUseColor] = useState(false);
  const [color, setColor] = useState('#5a5cff');
  const [explore, setExplore] = useState(false);
  const [fill, setFill] = useState<'auto' | 'solid' | 'gradient'>('auto');
  // A style from DI's hierarchy: pick a family first, then a style in it. 'auto' lets the brief decide.
  const [look, setLook] = useState<string>('auto');
  const [lang, setLang] = useState<string>('auto');
  const lookFamily = STYLE_CHOICES.find((f) => f.styles.some((st) => st.id === look)) ?? null;
  const [themeBusy, setThemeBusy] = useState(false);
  const [resolved, setResolved] = useState<{ fill: 'solid' | 'gradient'; accent2?: string }>({ fill: 'solid' });
  const themeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const themeCtrl = useRef<AbortController | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [vIndex, setVIndex] = useState(-1);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const [code, setCode] = useState('');
  const [draft, setDraft] = useState('');
  const [plan, setPlan] = useState<PlanInfo | null>(null);
  const [modelLine, setModelLine] = useState('');
  const [reference, setReference] = useState<{ kind: 'url' | 'md' | 'image'; value: string; name?: string } | null>(null);
  // A reference file: a DESIGN.md is read as text; an image is scaled to fit the vision model (JPEG, at most 1400 px).
  // Brand kits: read from a site or the brand's own file, kept in this browser, applied as reference + colour.
  type Kit = { id: string; name: string; primary: string; md: string; source: string };
  const [kits, setKits] = useState<Kit[]>([]);
  const [kitInput, setKitInput] = useState('');
  const [kitBusy, setKitBusy] = useState(false);
  useEffect(() => {
    try { setKits(JSON.parse(localStorage.getItem('di-kits') ?? '[]') as Kit[]); } catch { /* none yet */ }
  }, []);
  const applyKit = (k: Kit) => {
    setColor(k.primary);
    setUseColor(true);
    setReference({ kind: 'md', name: `${k.name} brand kit`, value: k.md });
  };
  const importKit = async (payload: { url: string } | { file: { name: string; text: string } }) => {
    setKitBusy(true);
    try {
      const r = await fetch('/api/brand-kit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
      const d = (await r.json()) as { kit?: { name: string; primary: string; source: string }; md?: string; error?: string };
      if (!r.ok || !d.kit || !d.md) return say(d.error ?? 'Could not read a brand from that');
      const k: Kit = { id: uid(), name: d.kit.name, primary: d.kit.primary, md: d.md, source: d.kit.source };
      const next = [k, ...kits.filter((x) => x.source !== k.source)].slice(0, 12);
      setKits(next);
      localStorage.setItem('di-kits', JSON.stringify(next));
      setKitInput('');
      applyKit(k);
      say(`Saved the ${k.name} brand kit`);
    } catch {
      say('Could not read a brand from that');
    } finally {
      setKitBusy(false);
    }
  };

  const attachReference = async (f: File) => {
    if (f.type.startsWith('image/')) {
      const url = URL.createObjectURL(f);
      try {
        const img = new Image();
        await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
        const k = Math.min(1, 1400 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        setReference({ kind: 'image', value: c.toDataURL('image/jpeg', 0.82), name: f.name });
      } catch {
        say('That image could not be read.');
      } finally {
        URL.revokeObjectURL(url);
      }
    } else if (f.size < 200_000) setReference({ kind: 'md', value: await f.text(), name: f.name });
    else say('That file is too large for a reference (200 KB at most).');
  };
  const [log, setLog] = useState<string[]>([]);
  const [view, setView] = useState<'preview' | 'code'>('preview');
  const [startedAt, setStartedAt] = useState(0);
  const [gotModel, setGotModel] = useState(false);
  const [sound, setSound] = useState(true);
  const [device, setDevice] = useState<(typeof DEVICES)[number]['id']>('desktop');
  const [audit, setAudit] = useState<AuditResult | null>(null);
  const [motion, setMotion] = useState<MotionScan | null>(null);
  const frameRef = useRef<MotionFrame>({ w: 1440, h: 900 });
  // DI's visual critic, once per design version: a verdict, 'busy' while it looks, or 'off' when unavailable.
  const [autoCritic, setAutoCritic] = useState(true);
  const [critiques, setCritiques] = useState<Record<string, Critique | 'busy' | 'off'>>({});
  const [editing, setEditing] = useState(false);
  // Select and regenerate: pick one element in the preview, say what should change, only that part is redone.
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [regionAsk, setRegionAsk] = useState('');
  const [regionBusy, setRegionBusy] = useState<'' | 'edit' | 'cutout' | 'scene'>('');
  const pickingRef = useRef(false);
  pickingRef.current = picking;
  const [instruction, setInstruction] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [wire, setWire] = useState(false);
  const [ghOpen, setGhOpen] = useState(false);
  const [shared, setShared] = useState<(ShareLinks & { vid?: string }) | null>(null);
  const [busyExport, setBusyExport] = useState('');
  const [toast, setToast] = useState('');
  const [rating, setRating] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [critic, setCritic] = useState(true);
  const [projects, setProjects] = useState<Project[]>([]);
  const [panel, setPanel] = useState<'brief' | 'history'>('brief');
  const abort = useRef<AbortController | null>(null);
  const pv = useRef<PreviewHandle>(null);
  // The agent loop: after a design renders, DI audits it and sends the model back once to fix what broke.
  // critic: versions made from the critic's fix → the version and critic score they replaced. criticRuns: how many
  // automatic critic passes each project has had (up to CRITIC_ROUNDS).
  const fixes = useRef<{ pending: Map<string, string[]>; done: Map<string, number>; before: Map<string, { id: string; score: number }>; critic: Map<string, { id: string; overall: number }>; criticRuns: Map<string, number> }>({ pending: new Map(), done: new Map(), before: new Map(), critic: new Map(), criticRuns: new Map() });
  // Best mode: another model's finished design (the runner-up), compared by the critic against the first one.
  const alt = useRef<{ projectId: string; firstId?: string; html: string; model: string; content?: unknown } | null>(null);
  const criticOf = useRef(new Map<string, number>());
  // Critic fixes whose layout score dipped a little: kept only if the critic rates them strictly higher.
  const dipped = useRef(new Set<string>());
  const projRef = useRef<Project | null>(null);
  const tryAlternate = useRef<() => void>(() => {});
  const refineRef = useRef<(text: string, issues?: string[], note?: string, before?: { id: string; score: number; critic?: number }) => void>(() => {});
  const backTo = useRef<(id: string) => void>(() => {});
  const codeRef = useRef<HTMLPreElement>(null);

  useEffect(() => {
    const k = loadKeys();
    setKeys(k);
    // Keys saved before keys were sealed: swap each plain key for its sealed form and forget the plain one.
    const plain = k.filter((x) => x.key && !x.sealed);
    if (plain.length) {
      fetch('/api/keys/seal', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ keys: plain.map((x) => ({ id: x.id, key: x.key })) }) })
        .then((r) => r.json())
        .then((r: { keys?: Array<{ id: string; sealed: string; tail: string }> }) => {
          const by = new Map((r.keys ?? []).map((x) => [x.id, x]));
          if (!by.size) return;
          const next = k.map((x) => (by.has(x.id) ? { ...x, key: '', sealed: by.get(x.id)!.sealed, tail: by.get(x.id)!.tail } : x));
          setKeys(next);
          saveKeys(next);
        })
        .catch(() => {});
    }
    const all = loadProjects();
    setProjects(all);
    const asked = params.get('project');
    const p = asked ? all.find((x) => x.id === asked) : undefined;
    if (p) {
      setProject(p);
      setVIndex(p.versions.length - 1);
      setPlan(p.plan ?? null);
      setKind(p.kind);
      setBrief(p.brief);
      setStatus('done');
    }
    // A design made through a connector (ChatGPT, Claude...): its edit link opens it here as a project.
    const shareId = params.get('open');
    const key = keyFromHash(window.location.hash);
    if (shareId && /^[A-Za-z0-9]{12}$/.test(shareId) && key) {
      void loadShared(shareId, key).then((got) => {
        if ('error' in got) return say(got.error);
        openDesign({ id: `open-${shareId}`, title: got.design.title, kind: got.design.kind, html: got.design.html, note: 'From your AI app' });
        window.history.replaceState(null, '', '/studio');
      });
    }
    setCritic(loadSettings().critique !== false);
    setAutoCritic(loadSettings().autoCritic !== false);
    setSound(loadSettings().sound !== false);
  }, []);

  const kindInfo = kinds.find((k) => k.id === kind) ?? kinds[0];
  const version: Version | undefined = project && vIndex >= 0 ? project.versions[vIndex] : undefined;
  const html = version?.html ?? '';
  const live = useRef<{ version?: Version; kind?: string; brief?: string; plan?: PlanInfo | null; streaming: boolean; asked: Set<string>; projectId?: string }>({ streaming: false, asked: new Set() });
  projRef.current = project;
  live.current = { ...live.current, version, kind: project?.kind, brief: project?.brief, plan, streaming: status === 'streaming', projectId: project?.id };
  const critique = version ? critiques[version.id] : undefined;
  const say = useCallback((t: string) => {
    setToast(t);
    setTimeout(() => setToast((x) => (x === t ? '' : x)), 2600);
  }, []);
  const updateKeys = (k: KeyConfig[]) => {
    setKeys(k);
    saveKeys(k);
  };

  useEffect(() => {
    if (codeRef.current && status === 'streaming') codeRef.current.scrollTop = codeRef.current.scrollHeight;
  }, [code, status]);

  /** Opens a design from outside this browser (a connector link or a .di file) as a project of its own. */
  const openDesign = (d: { id: string; title: string; kind: string; html: string; note: string; brief?: string }) => {
    const k = kinds.find((x) => x.id === d.kind || x.label === d.kind)?.id ?? 'landing';
    const p: Project = { id: d.id, title: d.title.slice(0, 80) || 'Design', brief: d.brief || d.title, kind: k, concept: 0, theme: 'auto', versions: [{ id: uid(), at: Date.now(), html: d.html, note: d.note, content: { agent: true } }], updatedAt: Date.now() };
    saveProject(p);
    setProjects(loadProjects());
    setProject(p);
    setVIndex(0);
    setPlan(null);
    setKind(k);
    setBrief(p.brief);
    setVariants([]);
    setStatus('done');
    setPanel('brief');
  };

  const commitVersion = useCallback((p: Project, v: Version) => {
    const next = { ...p, versions: [...p.versions, v] };
    setProject(next);
    setVIndex(next.versions.length - 1);
    saveProject(next);
    setProjects(loadProjects());
    setAudit(null);
    setRating(0);
    setTags([]);
    return next;
  }, []);

  /** A new job starts: open audio on this click (browsers need a gesture) and start the clock. */
  const begin = (gesture = true) => {
    if (gesture && loadSettings().sound !== false) unlockSound();
    setStartedAt(Date.now());
    setGotModel(false);
  };
  /** The design is ready: a short sound, and the tab title says so if the user looked away. */
  const ready = () => {
    if (loadSettings().sound !== false) playReady();
    if (typeof document !== 'undefined' && document.hidden) {
      const was = document.title;
      document.title = '✓ Your design is ready · DI Studio';
      const back = () => {
        document.title = was;
        document.removeEventListener('visibilitychange', back);
      };
      document.addEventListener('visibilitychange', back);
    }
  };

  /** Image to design: the reference picture rebuilt as an editable design (live text, layers, its own photos). */
  const rebuildImage = async () => {
    if (reference?.kind !== 'image') return;
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    begin();
    setStatus('streaming');
    setLog(['Reading your picture: text, type, colours and layout']);
    try {
      const { rebuildFromImage } = await import('@/lib/client/fromImage');
      const r = await rebuildFromImage(reference.value, ctrl.signal);
      setKind(r.kind);
      const p: Project = { id: uid(), title: `Rebuilt: ${reference.name ?? 'your picture'}`.slice(0, 60), brief: brief.trim() || `Rebuilt from ${reference.name ?? 'a picture'}`, kind: r.kind, concept: 0, theme, versions: [], updatedAt: Date.now() };
      commitVersion(p, { id: uid(), at: Date.now(), html: r.html, note: `Rebuilt from your picture${r.photos ? `, ${r.photos} photo${r.photos > 1 ? 's' : ''} cut from it` : ''}`, model: r.model });
      setStatus('done');
      setView('preview');
      ready();
      say(`Rebuilt in ${r.seconds} s. Every word is live text and each part is its own layer: edit it, or export to Figma, Photoshop or PowerPoint.`);
    } catch (e) {
      setStatus('idle');
      if (!ctrl.signal.aborted) say(`Couldn't rebuild it: ${(e as Error).message}`);
    }
  };

  const run = async () => {
    if (!brief.trim()) return say('Describe what you want to design first.');
    if (!keys.some((k) => !k.disabled) && !loadSettings().useFree) return setKeysOpen(true);
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    const base: Project = { id: uid(), title: brief.trim().split(/[.,\n]/)[0].slice(0, 60), brief: brief.trim(), kind, concept: 0, brandColor: useColor ? color : undefined, theme, versions: [], updatedAt: Date.now() };
    setProject(base);
    setVIndex(-1);
    setAudit(null);
    setLog([]);
    setCode('');
    setPlan(null);
    setDraft('');
    setStatus('streaming');
    setView('preview');
    begin();
    alt.current = null;
    const count = explore ? 3 : 1;
    setVariants(Array.from({ length: count }, (_, i) => ({ concept: i, status: 'streaming', html: '', code: '' })));
    const plans: Array<PlanInfo | undefined> = [];
    let firstDone = false;
    await Promise.all(
      Array.from({ length: count }, (_, i) =>
        generate(
          { mode: 'generate', brief: brief.trim(), kind, concept: i, brandColor: useColor ? color : undefined, theme, keys, cooldown: loadCooldown(), offset: i, useFree: loadSettings().useFree, best: count === 1, style: fill === 'auto' ? undefined : { fill }, look: look === 'auto' ? undefined : look, lang: lang === 'auto' ? undefined : lang, reference: reference ?? undefined },
          {
            plan: (p) => {
              plans[i] = p;
              setVariants((vs) => vs.map((v) => (v.concept === i ? { ...v, plan: p } : v)));
              if (i === 0) setPlan(p);
            },
            direct: (d) => {
              const idea = d.plan.match(/(?:BIG IDEA|IDEA|SIGNATURE[^:]*):\s*(.+)/i)?.[1];
              if (i === 0) say(idea ? `Creative direction: ${idea.slice(0, 220)}` : 'Creative direction ready: planning the story, sections and signature moment.');
              setLog((l) => [...l, `Direction ${'ABC'[i]}: creative brief written`].slice(-8));
            },
            model: (m) => {
              setGotModel(true);
              if (i === 0) setModelLine(`${m.providerName} · ${m.model}`);
              setLog((l) => [...l, `Direction ${'ABC'[i]}: ${m.providerName} · ${m.model}`].slice(-8));
            },
            draft: (raw) => {
              // The draft's photos would be replaced seconds later: don't spend the free image quota on them.
              const h = raw.replace(/data-di-src=/g, 'data-di-later=');
              setVariants((vs) => vs.map((v) => (v.concept === i ? { ...v, draft: h } : v)));
              if (i === 0) setDraft(h);
            },
            delta: (t) => {
              setVariants((vs) => vs.map((v) => (v.concept === i ? { ...v, code: v.code + t } : v)));
              if (i === 0) setCode((c) => c + t);
            },
            rotate: (r) => {
              coolDown(r.keyId, r.cooldownMs);
              setLog((l) => [...l, `${r.provider} · ${r.model}: ${r.kind === 'rate' ? 'rate limited' : r.kind === 'quota' ? 'out of credit' : r.kind === 'auth' ? 'key rejected' : r.kind}, ${r.keep ? 'next model finishes it' : 'switching'}`].slice(-8));
              if (!r.keep) {
                setVariants((vs) => vs.map((v) => (v.concept === i ? { ...v, code: '' } : v)));
                if (i === 0) setCode('');
              }
            },
            done: (d) => {
              setVariants((vs) => vs.map((v) => (v.concept === i ? { ...v, status: 'done', html: d.html, model: `${d.provider} · ${d.model}`, content: d.content, did: d.did } : v)));
              if (!firstDone) {
                firstDone = true;
                const pl = plans[i];
                const vid = uid();
                fixes.current.pending.set(vid, d.fix ?? []);
                if (d.reference) setLog((l) => [...l, d.reference!.via ? `Designed in the style of your ${d.reference!.via}: ${d.reference!.name}` : `Designed from a DESIGN.md reference: ${d.reference!.name}`].slice(-8));
                if (d.reference?.read) say(`From your reference: ${d.reference.read}`);
                else if (d.reference?.via === 'website' && !/accent|fonts/.test(d.reference.read ?? '')) say(`${d.reference.name} builds its styles in scripts, so DI could not read its colours and fonts from the page. For an exact match, upload a screenshot of it as your reference.`);
                if (d.referenceNote) say(d.referenceNote);
                if (count === 1) alt.current = { ...(alt.current ?? { html: '', model: '' }), projectId: base.id, firstId: vid };
                commitVersion({ ...base, concept: i, plan: pl }, { id: vid, at: Date.now(), html: d.html, note: `Direction ${'ABC'[i]}${pl ? `: ${pl.concept.title}` : ''}`, model: `${d.provider} · ${d.model}`, content: d.content, did: d.did });
                setDraft('');
                if (pl) setPlan(pl);
                setStatus('done');
                ready();
              }
            },
            alternate: (a) => {
              if (count !== 1 || !a.html) return;
              alt.current = { ...(alt.current ?? { projectId: base.id }), projectId: base.id, html: a.html, model: `${a.provider} · ${a.model}`, content: a.content };
              tryAlternate.current();
            },
            retrying: () => {
              setVariants((vs) => vs.map((v) => (v.concept === i ? { ...v, code: '' } : v)));
              if (i === 0) setCode('');
              setLog((l) => [...l, `Direction ${'ABC'[i]}: the free models were busy, starting again on backups`].slice(-8));
            },
            error: (msg) => {
              setVariants((vs) => vs.map((v) => (v.concept === i ? { ...v, status: 'error', error: msg } : v)));
              setLog((l) => [...l, `Direction ${'ABC'[i]}: ${msg}`].slice(-8));
            },
          },
          ctrl.signal
        )
      )
    );
    if (!firstDone && !ctrl.signal.aborted) {
      setStatus('error');
      if (loadSettings().sound !== false) playFail();
    }
  };

  const pickVariant = (v: Variant) => {
    if (!project || !v.html) return;
    if (v.plan && project.concept !== v.concept)
      track({ kind: 'pick', job: project.kind, did: v.did, ...designOf(v.plan), rejected: variants.filter((x) => x.concept !== v.concept && x.plan).map((x) => ({ archetype: x.plan!.concept.archetypeId, fontPairing: x.plan!.concept.fontPairingId, arm: x.plan!.arm ?? undefined })) });
    const p2 = { ...project, concept: v.concept, plan: v.plan ?? project.plan };
    if (v.plan) setPlan(v.plan);
    const existing = p2.versions.findIndex((x) => x.html === v.html);
    if (existing >= 0) {
      setProject(p2);
      setVIndex(existing);
      saveProject(p2);
      return;
    }
    commitVersion(p2, { id: uid(), at: Date.now(), html: v.html, note: `Direction ${'ABC'[v.concept]}${v.plan ? `: ${v.plan.concept.title}` : ''}`, model: v.model, content: v.content, did: v.did });
  };

  const refine = async (text: string, issues: string[] = [], note?: string, before?: { id: string; score: number; critic?: number }) => {
    if (!project || !html) return;
    if (!keys.some((k) => !k.disabled) && !loadSettings().useFree) return setKeysOpen(true);
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setStatus('streaming');
    setCode('');
    begin(!note);
    setLog((l) => [...l, `Refining: ${text || 'fix audit issues'}`].slice(-8));
    const proj = project;
    track({ kind: 'refine', job: proj.kind, ...designOf(plan), tags: askTags(text) });
    const lean = stashAssets(html);
    await generate(
      { mode: 'refine', brief: proj.brief, kind: proj.kind, concept: proj.concept, brandColor: proj.brandColor, theme: proj.theme, keys, cooldown: loadCooldown(), html: lean.html, instruction: text, issues, arm: plan?.arm ?? undefined, useFree: loadSettings().useFree, content: version?.content },
      {
        model: (m) => setModelLine(`${m.providerName} · ${m.model}`),
        delta: (t) => setCode((c) => c + t),
        retrying: () => {
          setCode('');
          setLog((l) => [...l, 'The free models were busy, trying again on backups'].slice(-8));
        },
        rotate: (r) => {
          coolDown(r.keyId, r.cooldownMs);
          if (!r.keep) setCode('');
          setLog((l) => [...l, `${r.provider}: ${r.kind}, ${r.keep ? 'next model finishes it' : 'switching'}`].slice(-8));
        },
        done: (d) => {
          const vid = uid();
          // A fix pass gets one check of its own, never a second automatic fix.
          if (note) fixes.current.done.set(vid, 1);
          if (before) fixes.current.before.set(vid, { id: before.id, score: before.score });
          if (before?.critic != null) fixes.current.critic.set(vid, { id: before.id, overall: before.critic });
          commitVersion(proj, { id: vid, at: Date.now(), html: restoreAssets(d.html, lean.assets), note: note || text || 'Fixed audit issues', model: `${d.provider} · ${d.model}`, content: d.content, did: d.did });
          setStatus('done');
          setInstruction('');
          if (!note) ready();
        },
        error: (m) => {
          setStatus('done');
          say(m);
        },
      },
      ctrl.signal
    );
  };

  refineRef.current = refine;
  /** When both the first design's critique and the runner-up are in: show the runner-up and let the critic compare. */
  tryAlternate.current = () => {
    const a = alt.current;
    const p = projRef.current;
    if (!a?.html || !a.firstId || !p || p.id !== a.projectId || status === 'streaming') return;
    const first = criticOf.current.get(a.firstId);
    const cur = p.versions[p.versions.length - 1];
    if (first == null || !cur || cur.id !== a.firstId) return; // not judged yet, or the user already moved on
    alt.current = null;
    if (first >= 9) return;
    const vid = uid();
    fixes.current.done.set(vid, 1); // judged as it is: no automatic fix pass on the runner-up
    fixes.current.critic.set(vid, { id: a.firstId, overall: first });
    setLog((l) => [...l, `Another model also finished: the critic is comparing it with the first design (${first}/10)`].slice(-8));
    commitVersion(p, { id: vid, at: Date.now(), html: a.html, note: `Another model's design: ${a.model}`, model: a.model, content: a.content });
  };
  backTo.current = (id: string) => {
    const i = project?.versions.findIndex((v) => v.id === id) ?? -1;
    if (i >= 0) setVIndex(i);
  };

  // ------------------------------------------------------------------ theme panel: instant restyles, no model call
  const themeOf = (v?: Version): ThemeState => ((v?.content as { style?: ThemeState } | undefined)?.style ?? {});
  const applyTheme = (patch: Partial<ThemeState> | null) => {
    if (!project || !version?.content) return say('Theme changes work on designs made in this version of DI. Generate it again to restyle it.');
    const proj = project;
    const v0 = version;
    const next: Record<string, unknown> = patch ? { ...themeOf(v0), ...patch } : {};
    for (const k of Object.keys(next)) if (next[k] === undefined || next[k] === 'auto') delete next[k];
    if (themeTimer.current) clearTimeout(themeTimer.current);
    // Colour pickers fire on every drag step: wait for a short pause before rendering.
    const wait = patch && ('accent' in patch || 'accent2' in patch) ? 260 : 0;
    themeTimer.current = setTimeout(async () => {
      themeCtrl.current?.abort();
      const ctrl = new AbortController();
      themeCtrl.current = ctrl;
      setThemeBusy(true);
      try {
        const r = await fetch('/api/restyle', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: ctrl.signal, body: JSON.stringify({ brief: proj.brief, kind: proj.kind, concept: proj.concept, brandColor: proj.brandColor, theme: proj.theme, content: v0.content, html: (v0.content as { agent?: boolean } | undefined)?.agent ? v0.html : undefined, style: next }) });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error ?? `Restyle failed (${r.status})`);
        setResolved({ fill: d.fill, accent2: d.accent2 });
        const pl = proj.plan ?? plan ?? undefined;
        const p2 = pl ? { ...proj, plan: { ...pl, concept: { ...pl.concept, ...d.concept }, css: d.css } } : proj;
        if (pl) setPlan(p2.plan!);
        const label = !patch ? 'Theme reset' : `Theme: ${Object.entries(patch).map(([k, v]) => `${k === 'accent2' ? 'gradient end' : k} ${v ?? 'auto'}`).join(', ')}`;
        const item: Version = { id: uid(), at: Date.now(), html: d.html, note: label, model: 'DI theme', content: d.content };
        // A run of quick tweaks (dragging a colour) updates one history entry instead of filling History.
        const last = p2.versions[p2.versions.length - 1];
        if (last && last.id === v0.id && last.model === 'DI theme' && Date.now() - last.at < 8000) {
          const p3 = { ...p2, versions: [...p2.versions.slice(0, -1), item] };
          setProject(p3);
          setVIndex(p3.versions.length - 1);
          saveProject(p3);
          setAudit(null);
        } else commitVersion(p2, item);
        track({ kind: 'refine', job: proj.kind, ...designOf(p2.plan ?? plan) });
      } catch (e) {
        if ((e as Error).name !== 'AbortError') say((e as Error).message);
      } finally {
        if (themeCtrl.current === ctrl) setThemeBusy(false);
      }
    }, wait);
  };

  /** Accessibility, fixed in place: contrast measured in the preview, plus lang, alt text, names and focus. */
  const fixA11y = async () => {
    if (!project || !html) return;
    const measured = await pv.current?.a11yFix().catch(() => null);
    const { a11yStatic, withContrastCss } = await import('@/lib/a11yFix');
    const st = a11yStatic(html);
    const out = withContrastCss(st.html, measured?.css ?? '');
    const what = [...(measured?.count ? [`${measured.count} text colour${measured.count > 1 ? 's' : ''} raised to AA`] : []), ...st.fixed];
    if (out === html || !what.length) return say('Nothing to fix: accessibility checks pass');
    commitVersion(project, { id: uid(), at: Date.now(), html: out, note: `Accessibility: ${what.join(', ')}`, model: version?.model, content: version?.content, did: version?.did });
    say(`Fixed: ${what.join(', ')}`);
  };

  const stop = () => {
    abort.current?.abort();
    setStatus(html ? 'done' : 'idle');
  };

  const onReady = useCallback(() => {
    if (pickingRef.current) pv.current?.setPicking(true);
    setTimeout(async () => {
      let auditScore = 0;
      try {
        const a = await pv.current?.audit();
        if (a) setAudit(a);
        auditScore = a?.score ?? 0;
        // The motion critic: the animation checked at several moments, not just where it ends.
        const ms = await pv.current?.motion(frameRef.current).catch(() => null);
        setMotion(ms ?? null);
        // Agent designs: broken layout (text colliding or cut off, a crashing script, sideways scroll) or facts
        // the brief never gave go straight back to the model, once, before the user has to ask.
        const cur = live.current.version;
        const was = cur ? fixes.current.before.get(cur.id) : undefined;
        if (a && cur && was) {
          fixes.current.before.delete(cur.id);
          // A critic fix is judged by the critic, who sees what the layout check can't (an empty half, a weak
          // grid). The layout check only vetoes it when it broke more than one thing; a smaller dip means the
          // critic must rate it strictly higher to keep it.
          const criticFix = fixes.current.critic.has(cur.id);
          if (criticFix && a.score < was.score) dipped.current.add(cur.id);
          if (a.score < was.score - (criticFix ? 14 : 0)) {
            fixes.current.critic.delete(cur.id);
            setLog((l) => [...l, `The fix scored ${a.score}, below the original's ${was.score}: kept the original`].slice(-8));
            backTo.current(was.id);
            return;
          }
        }
        if (a && cur && (cur.content as { agent?: boolean } | undefined)?.agent && !live.current.streaming && !fixes.current.done.has(cur.id)) {
          fixes.current.done.set(cur.id, 1);
          const serious = [...a.issues.filter((x) => x.sev === 'serious' && /^(overlap|clipped|js-error|overflow|empty-space)$/.test(x.rule)).map((x) => x.msg), ...(ms?.issues ?? []).filter((x) => x.sev === 'serious').map((x) => x.msg)];
          // CSS-drawn text rides along with a real fix; on its own it isn't worth a model call.
          const broken = serious.length ? [...serious, ...a.issues.filter((x) => x.rule === 'css-text').map((x) => x.msg)] : [];
          const todo = [...(fixes.current.pending.get(cur.id) ?? []), ...broken];
          if (todo.length) {
            setLog((l) => [...l, `DI checked the render and is fixing ${todo.length} issue${todo.length > 1 ? 's' : ''}`].slice(-8));
            refineRef.current('', todo, `DI fixed: ${todo.map((t) => t.split(/[:.(]/)[0].toLowerCase()).join(', ')}`, { id: cur.id, score: a.score });
            // The fixed version is the one worth judging: the critic waits for it (and hands the runner-up over then).
            if (alt.current?.firstId === cur.id) alt.current = null;
            return;
          }
        }
      } catch {
        /* preview gone */
      }
      // Then the visual critic looks at the first screens of each new version (once per version).
      const { version: v, kind: k, brief, plan: pl, streaming, asked } = live.current;
      if (!v || streaming || asked.has(v.id) || !loadSettings().critique) return;
      asked.add(v.id);
      setCritiques((c) => ({ ...c, [v.id]: 'busy' }));
      try {
        // Photos arrive after the page does: give them up to 40 s, so the critic judges the real design.
        const shot = await pv.current!.capture({ format: 'jpeg', scale: 1, maxHeight: 2000, quality: 0.7, waitImages: 40_000 });
        if (live.current.version?.id !== v.id) {
          // A newer version replaced it while the photos loaded: judge that one instead, if the user comes back.
          asked.delete(v.id);
          setCritiques(({ [v.id]: _, ...rest }) => rest);
          return;
        }
        const res = await fetch('/api/critique', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ image: shot.url, kind: k, brief, pendingImages: shot.pendingImages ?? 0, model: modelIdOf(v.model), did: v.did, ...designOf(pl) }),
        });
        const c = res.ok ? ((await res.json()) as Critique) : null;
        setCritiques((all) => ({ ...all, [v.id]: c ?? 'off' }));
        if (c) criticOf.current.set(v.id, c.overall);
        // Screenshot in the loop: a weak agent design gets the critic's own fix once, automatically, and DI keeps
        // whichever of the two the critic rates higher.
        const prev = fixes.current.critic.get(v.id);
        const pid = live.current.projectId;
        const rounds = pid ? (fixes.current.criticRuns.get(pid) ?? 0) : CRITIC_ROUNDS;
        const improve = (from: number, fix: string) => {
          fixes.current.criticRuns.set(pid!, rounds + 1);
          // Redline order: while the design still shows a tell of AI-made work, fix the earliest pass that has one
          // (spacing, colour, icons, copy, type, layout, details, visuals, motion), one pass at a time. The critic
          // judges each pass like any fix, so a pass that doesn't raise the score is dropped. Then the critic's own fix.
          const red = nextRedlinePass(findTells(v.html, k));
          const text = red ? red.instruction : fix;
          setLog((l) => [...l, red ? `DI's critic gave it ${from}/10: redline pass on ${red.pass}` : `DI's critic gave it ${from}/10 and is improving it${rounds ? ' again' : ''}: ${fix}`].slice(-8));
          refineRef.current(text, [], red ? `DI redline pass: ${red.pass} (${from}/10)` : `DI applied the critic's fix (${from}/10)`, { id: v.id, score: auditScore, critic: from });
        };
        const canImprove = !!(c?.fix && c.overall <= 7 && (v.content as { agent?: boolean } | undefined)?.agent && pid && rounds < CRITIC_ROUNDS && loadSettings().autoCritic !== false);
        if (c && prev) {
          fixes.current.critic.delete(v.id);
          const wasAlt = /^Another model/.test(v.note ?? '');
          const dip = dipped.current.delete(v.id);
          if (c.overall < prev.overall || ((wasAlt || dip) && c.overall === prev.overall)) {
            setLog((l) => [...l, `The critic liked the ${wasAlt ? 'first design' : 'original'} more (${prev.overall} vs ${c.overall}/10): kept it`].slice(-8));
            backTo.current(prev.id);
          } else {
            setLog((l) => [...l, wasAlt ? `The critic preferred another model's design (${c.overall} vs ${prev.overall}/10): switched to it` : `The critic's fix took the design from ${prev.overall} to ${c.overall}/10`].slice(-8));
            // Still weak after a pass: one more round on the better version (repeated critique keeps paying off).
            if (canImprove) improve(c.overall, c.fix!);
          }
        } else if (c && alt.current?.html && alt.current.firstId === v.id && c.overall <= 8) {
          tryAlternate.current();
        } else if (c && canImprove) {
          improve(c.overall, c.fix!);
        }
      } catch (e) {
        console.warn('DI critic skipped:', (e as Error)?.message ?? e);
        setCritiques((all) => ({ ...all, [v.id]: 'off' }));
      }
    }, 400);
  }, []);


  // ------------------------------------------------------------------ select and regenerate
  const onPicked = useCallback((p: Picked) => setPicked(p), []);
  // A new version (or another design) moves elements: the old selection no longer points anywhere.
  useEffect(() => setPicked(null), [html]);
  const togglePicking = (on: boolean) => {
    setPicking(on);
    setPicked(null);
    pv.current?.setPicking(on);
    if (on && editing) {
      setEditing(false);
      pv.current?.setEditing(false);
    }
  };
  const pickedLabel = (p: Picked) => {
    const names: Record<string, string> = { h1: 'Main heading', h2: 'Heading', h3: 'Heading', h4: 'Heading', p: 'Paragraph', img: 'Photo', button: 'Button', a: 'Link', section: 'Section', header: 'Header', footer: 'Footer', nav: 'Navigation', li: 'List item', ul: 'List', ol: 'List', figure: 'Figure', blockquote: 'Quote', svg: 'Graphic', form: 'Form', table: 'Table', article: 'Card', aside: 'Panel' };
    return names[p.tag] ?? 'Block';
  };
  const applyRegion = async (text: string) => {
    const p = picked;
    if (!project || !html || !p || !text.trim()) return;
    if (!keys.some((k) => !k.disabled) && !loadSettings().useFree) return setKeysOpen(true);
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    const proj = project;
    setRegionBusy('edit');
    setLog((l) => [...l, `Changing the ${pickedLabel(p).toLowerCase()}: ${text}`].slice(-8));
    track({ kind: 'refine', job: proj.kind, ...designOf(plan), tags: askTags(text) });
    const r = await regenerate(html, p, { brief: proj.brief, kind: proj.kind, concept: proj.concept, brandColor: proj.brandColor, theme: proj.theme, keys, cooldown: loadCooldown(), useFree: loadSettings().useFree, instruction: text.trim() }, ctrl.signal);
    setRegionBusy('');
    if ('error' in r) return say(r.error);
    const vid = uid();
    fixes.current.done.set(vid, 1); // a small, asked-for change: no automatic full-page fix pass after it
    commitVersion(proj, { id: vid, at: Date.now(), html: r.html, note: `${pickedLabel(p)}: ${text.trim()}`.slice(0, 120), model: r.model, content: version?.content });
    setRegionAsk('');
  };
  const cutoutPicked = async () => {
    const p = picked;
    if (!project || !html || !p?.img) return;
    const proj = project;
    setRegionBusy('cutout');
    const blob = p.img.src ? await loadImage(p.img.src, 0) : null;
    if (!blob) {
      setRegionBusy('');
      return say('That photo has not loaded yet. Wait for it, then try again.');
    }
    const r = await removeBackground(blob);
    setRegionBusy('');
    if ('error' in r) return say(r.error);
    const next = replaceImage(html, p, r.url);
    if (!next) return say('That photo moved. Select it again.');
    const vid = uid();
    fixes.current.done.set(vid, 1);
    commitVersion(proj, { id: vid, at: Date.now(), html: next, note: 'Removed a photo background', model: 'DI free · BiRefNet', content: version?.content });
    track({ kind: 'refine', job: proj.kind, ...designOf(plan) });
  };

  const scenePicked = async () => {
    const p = picked;
    if (!project || !html || !p?.img) return;
    const proj = project;
    setRegionBusy('scene');
    const blob = p.img.src ? await loadImage(p.img.src, 0) : null;
    if (!blob) {
      setRegionBusy('');
      return say('That photo has not loaded yet. Wait for it, then try again.');
    }
    const r = await placeInScene(blob, regionAsk, p.img.w || 1024, p.img.h || 1024);
    setRegionBusy('');
    if ('error' in r) return say(r.error);
    const next = replaceImage(html, p, r.url);
    if (!next) return say('That photo moved. Select it again.');
    const vid = uid();
    fixes.current.done.set(vid, 1);
    commitVersion(proj, { id: vid, at: Date.now(), html: next, note: `Placed a product in a scene${regionAsk.trim() ? `: ${regionAsk.trim()}` : ''}`.slice(0, 120), model: r.model, content: version?.content });
    setRegionAsk('');
    track({ kind: 'refine', job: proj.kind, ...designOf(plan) });
  };

  const onEdited = useCallback(
    (h: string) => {
      setProject((p) => {
        if (!p || vIndex < 0) return p;
        const versions = p.versions.map((v, i) => (i === vIndex ? { ...v, html: h, note: v.note.endsWith('(edited)') ? v.note : `${v.note} (edited)` } : v));
        const next = { ...p, versions };
        saveProject(next);
        return next;
      });
    },
    [vIndex]
  );

  const name = slug(plan?.brandName ?? project?.title ?? 'design');
  const isSlides = /class="[^"]*\bdi-slide\b/.test(html);

  /** Share for review (comments) or publish as a live page: one encrypted link, two views. */
  const doShare = async (how: 'review' | 'live' | 'stop') => {
    if (how === 'stop') {
      if (!shared) return;
      const ok = await unshare(shared.id, shared.owner);
      if (ok) setShared(null);
      return say(ok ? 'That link is gone. Anyone who opens it now sees that it was removed.' : 'Could not remove the link. Try again in a minute.');
    }
    if (!html) return;
    const vid = version?.id;
    let s = shared && shared.vid === vid ? shared : null;
    if (!s) {
      setBusyExport('share');
      const r = await shareDesign({ title: plan?.brandName ?? project?.title ?? 'Design', kind: kindInfo.label, html }, { width: kindInfo.width, height: kindInfo.height ?? null });
      setBusyExport('');
      if ('error' in r) return say(r.error);
      s = { ...r, vid };
      setShared(s);
      try {
        const all = JSON.parse(localStorage.getItem('di-shares') ?? '[]') as unknown[];
        localStorage.setItem('di-shares', JSON.stringify([{ id: r.id, owner: r.owner, review: r.review, at: Date.now(), title: plan?.brandName ?? project?.title ?? 'Design' }, ...all].slice(0, 100)));
      } catch {
        /* storage full or off: the link still works */
      }
      track({ kind: 'export', job: project?.kind ?? kind, format: 'share', ...designOf(plan) });
    }
    const link = how === 'review' ? s.review : s.live;
    await navigator.clipboard.writeText(link).catch(() => undefined);
    say(how === 'review' ? `Review link copied. People can comment on it, pinned to a spot. ${link}` : `Live page published and copied: ${link}`);
  };

  const doExport = async (what: string) => {
    if (!html) return;
    setBusyExport(what);
    track({ kind: 'export', job: project?.kind ?? kind, format: what, ...designOf(plan), model: modelIdOf(version?.model), did: version?.did });
    try {
      if (what === 'reel' || what === 'promo') {
        const mx = await import('@/lib/client/motionExport');
        const r = await mx.reelExport(pv.current!, html, { aspect: what === 'reel' ? '9:16' : '16:9', brief: project?.brief ?? brief, brand: plan?.brandName }, (m) => setBusyExport(m));
        download(`${name}-${what === 'reel' ? 'reel-9x16' : 'promo-16x9'}.mp4`, r.video);
        if (r.soundtrack) download(`${name}-soundtrack.wav`, r.soundtrack);
        const sound = `${r.voices ? `${r.voices} voice line${r.voices > 1 ? 's' : ''} over ` : 'captions only, '}${r.music === 'model' ? 'AI music' : "DI's own score"}${r.lufs != null ? ` at ${r.lufs} LUFS` : ''}`;
        say(`${what === 'reel' ? 'Reel' : 'Promo'} saved: ${r.seconds} s, ${sound}. Pacing check ${r.before} → ${r.after}/100${r.issues.length ? `. Still to look at: ${r.issues.join(' · ')}` : ', every line on screen long enough to read'}.`);
      } else if (what === 'video' || what === 'hyperframes' || what === 'lottie' || what === 'logokit') {
        const mx = await import('@/lib/client/motionExport');
        const frame = frameRef.current;
        const title = plan?.brandName ?? project?.title ?? name;
        if (what === 'video') {
          // DI's own check measures every word at every moment; the AI then watches the finished video.
          const exact = await pv.current!.motion(frame).catch(() => null);
          if (exact) setMotion(exact);
          const serious = exact?.issues.filter((i) => i.sev === 'serious') ?? [];
          const out = await mx.videoExport(pv.current!, frame, (p) => setBusyExport(`video ${Math.round(p * 100)}%`));
          download(`${name}.mp4`, out.video);
          const size = `${out.plan.width}x${out.plan.height}, ${out.plan.seconds} s`;
          if (serious.length) {
            say(`Video saved (${size}), but DI's motion check found: ${serious.map((i) => i.msg).join(' · ')} Use Fix motion in Quality, then export again.`);
          } else {
            setBusyExport('the video check');
            const v = await mx.checkVideo(out.check, project?.kind ?? kind, out.plan.seconds);
            say(!v ? `Video saved (${size}). Nothing is cut off or hidden. The AI watcher was busy, so it wasn't watched.` : v.ok ? `Video saved (${size}). Nothing is cut off or hidden, and the AI watcher saw no broken frames, flicker or overlaps.` : `Video saved (${size}). Nothing is cut off or hidden. The AI watcher noticed: ${v.issues.map((i) => `${i.at ? `${i.at}: ` : ''}${i.problem}`).join(' · ')}`);
          }
        } else if (what === 'hyperframes') {
          const info = await pv.current!.motionInfo(frame);
          await pv.current!.motionEnd().catch(() => undefined);
          const { planVideo } = await import('@/lib/client/video');
          download(`${name}-hyperframes.zip`, await mx.hyperframesZip(html, frame, planVideo(info.frame, info.span).seconds, title));
          say('HyperFrames project saved. Unzip it, then run npm run dev to preview and edit, or npm run render for an MP4.');
        } else {
          const doc = await pv.current!.layers(isSlides ? { selector: '.di-slide', index: 0 } : {});
          if (what === 'lottie') {
            const r = await mx.lottieExport(doc, html, name);
            download(`${name}.json`, r.json, 'application/json');
            download(`${name}.lottie`, r.lottie);
            say(`Lottie saved: ${r.anim.layers.length} layers arriving in about 2 seconds. The .json plays in lottie-web and After Effects, the .lottie in dotLottie players.`);
          } else {
            download(`${name}-logo-kit.zip`, await mx.logoKit(pv.current!, doc, html, title, plan?.concept.palette.bg ?? '#ffffff'));
            say('Logo kit saved: icons from 16 to 1024 px, favicon, SVG and the animated logo.');
          }
        }
      } else if (what === 'html') download(`${name}.html`, html, 'text/html');
      else if (what === 'html-offline') {
        const { selfHostFonts } = await import('@/lib/client/selfHost');
        const r = await selfHostFonts(html);
        download(`${name}.html`, r.html, 'text/html');
        say(r.hosted.length ? `Fonts inside: ${r.hosted.join(', ')}${r.kept.length ? ` (still linked: ${r.kept.join(', ')})` : ''}` : 'Could not fetch the font files, so they stay linked');
      } else if (what === 'copy-html') {
        await navigator.clipboard.writeText(html);
        say('HTML copied');
      } else if (what === 'react') download(`${name}.tsx`, htmlToReact(html, plan?.brandName ?? 'Design'), 'text/plain');
      else if (what === 'png' || what === 'jpeg') {
        if (isSlides) {
          const n = (html.match(/class="[^"]*\bdi-slide\b/g) ?? []).length;
          for (let i = 0; i < n; i++) {
            const c = await pv.current!.capture({ format: what, scale: 2, selector: '.di-slide', index: i });
            download(`${name}-${String(i + 1).padStart(2, '0')}.${what === 'jpeg' ? 'jpg' : 'png'}`, await dataUrlToBlob(c.url));
          }
        } else {
          const c = await pv.current!.capture({ format: what, scale: 2 });
          download(`${name}.${what === 'jpeg' ? 'jpg' : 'png'}`, await dataUrlToBlob(c.url));
        }
      } else if (what === 'adset' || what === 'og') {
        // The quick sizes, drawn by DI's card renderer from this design's headline, copy and colours.
        const q = cardFromDesign(html, plan?.brandName ?? project?.title ?? '');
        for (const size of what === 'adset' ? AD_SET : (['og'] as const)) {
          q.set('size', size);
          const r = await fetch(`/api/card?${q}`);
          if (!r.ok) throw new Error(`the ${size} size failed (${r.status})`);
          const [w, h] = CARD_SIZES[size];
          download(`${name}-${what === 'og' ? 'link-preview' : size}-${w}x${h}.png`, await r.blob());
        }
        say(what === 'adset' ? 'Five ad sizes saved. For sizes designed one by one, pick the Ad set format.' : 'Link preview saved (1200x630).');
      } else if (what === 'print') {
        if (!kindInfo.height) throw new Error('print PDFs are for fixed-size designs (posters, flyers, cards, posts). Pick one of those formats');
        const { printPdf } = await import('@/lib/client/print');
        const n = isSlides ? (html.match(/class="[^"]*\bdi-slide\b/g) ?? []).length : 0;
        const r = await printPdf(pv.current!, { kind: project?.kind ?? kind, width: kindInfo.width, height: kindInfo.height, slides: n, name });
        download(`${name}-print-${r.spec.label.replace(/[^A-Za-z0-9]+/g, '-').toLowerCase()}.pdf`, r.blob);
        say(`Print PDF saved: ${r.spec.label}, ${r.pages} page${r.pages > 1 ? 's' : ''} at ${r.dpi} dpi, with 3 mm bleed and crop marks. Colours are RGB; ask your printer to convert them if they want CMYK.`);
      } else if (what === 'pdf') {
        const { jsPDF } = await import('jspdf');
        const shots: Array<{ url: string; width: number; height: number }> = [];
        if (isSlides) {
          const n = (html.match(/class="[^"]*\bdi-slide\b/g) ?? []).length;
          for (let i = 0; i < n; i++) shots.push(await pv.current!.capture({ format: 'jpeg', scale: 2, selector: '.di-slide', index: i }));
        } else shots.push(await pv.current!.capture({ format: 'jpeg', scale: 2 }));
        const first = shots[0];
        const pdf = new jsPDF({ unit: 'px', format: [first.width, first.height], orientation: first.width > first.height ? 'landscape' : 'portrait', hotfixes: ['px_scaling'], compress: true });
        shots.forEach((s, i) => {
          if (i) pdf.addPage([s.width, s.height], s.width > s.height ? 'landscape' : 'portrait');
          pdf.addImage(s.url, 'JPEG', 0, 0, s.width, s.height);
        });
        pdf.save(`${name}.pdf`);
      } else if (what === 'figma') {
        // Read the layers inside the click's clipboard window: the clipboard item resolves once the SVG is built.
        const svg = pv.current!.layers(isSlides ? { selector: '.di-slide' } : {}).then(layersToSvg);
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'text/plain': svg.then((t) => new Blob([t], { type: 'text/plain' })) })]);
        } catch {
          await navigator.clipboard.writeText(await svg).catch(() => {
            throw new Error('the browser blocked the clipboard. Use "SVG file" and drag it into Figma instead');
          });
        }
        say('Copied. In Figma, press Cmd/Ctrl+V: frames, text and images arrive as editable layers.');
      } else if (['svg', 'figma-json', 'photoshop', 'illustrator', 'copy-photoshop', 'copy-illustrator', 'pptx'].includes(what)) {
        const doc = await pv.current!.layers(isSlides ? { selector: '.di-slide' } : {});
        const title = plan?.brandName ?? project?.title ?? name;
        if (what === 'pptx') {
          download(`${name}.pptx`, await layersToPptx(doc, title));
          say(`Downloaded. Opens in PowerPoint, Keynote and Google Slides with every text box editable${isSlides ? ', one slide per page' : ''}.`);
        } else if (what === 'svg') download(`${name}.svg`, layersToSvg(doc), 'image/svg+xml');
        else if (what === 'figma-json') download(`${name}.di-figma.json`, layersToFigmaJson(doc, title), 'application/json');
        else {
          const ps = what.endsWith('photoshop');
          const script = ps ? layersToPhotoshop(doc, title) : layersToIllustrator(doc, title);
          const app = ps ? 'Photoshop' : 'Illustrator';
          if (what.startsWith('copy-')) {
            await navigator.clipboard.writeText(script);
            say(`${app} script copied. Save it as a .jsx file, then in ${app} choose File > Scripts > Browse… and pick it.`);
          } else {
            download(`${name}-${ps ? 'photoshop' : 'illustrator'}.jsx`, script, 'application/javascript');
            say(`Downloaded. In ${app}, choose File > Scripts > Browse… and pick the .jsx file. Every layer stays editable.`);
          }
        }
      } else if (what.startsWith('tokens')) {
        const css = tokenCssOf(html, plan?.css ?? '');
        const t = tokensFrom(css);
        if (what === 'tokens-md' && plan) download('DESIGN.md', designMd(plan, css), 'text/markdown');
        if (what === 'tokens-css') download(`${name}-tokens.css`, t.css, 'text/css');
        if (what === 'tokens-json') download(`${name}-tokens.json`, t.json, 'application/json');
        if (what === 'tokens-tailwind') download(`${name}-tailwind.css`, t.tailwind, 'text/css');
      }
    } catch (e) {
      say(`Export failed: ${(e as Error).message}`);
    } finally {
      setBusyExport('');
    }
  };

  const rate = (n: number) => {
    setRating(n);
  };
  const sendRating = () => {
    if (!rating || !plan || !project) return;
    track({ kind: 'rating', rating, job: project.kind, ...designOf(plan), model: modelIdOf(version?.model), qa: audit?.score, tags, did: version?.did });
    say('Thanks for rating.');
    setRating(-1);
  };

  const fixed = Boolean(kindInfo.height);
  const width = fixed ? kindInfo.width : DEVICES.find((d) => d.id === device)!.w;
  frameRef.current = { w: fixed ? kindInfo.width : width, h: kindInfo.height ?? Math.round(width * 0.625) };
  const streamingNoHtml = status === 'streaming' && !html;
  const activeKeys = keys.filter((k) => !k.disabled).length;
  const issues = useMemo(() => audit?.issues.map((i) => i.msg) ?? [], [audit]);

  return (
    <div className="studio">
      <header className="st-top">
        <Link href="/" className="st-brand" aria-label="DI Studio home">
          <Logo size={24} />
          <span>DI Studio</span>
        </Link>
        <div className="st-title">
          {project ? (
            <>
              <b>{plan?.brandName ?? project.title}</b>
              {plan && <span className="chip">{plan.concept.title}</span>}
            </>
          ) : (
            <span className="muted">New design</span>
          )}
        </div>
        <div className="st-actions">
          {modelLine && <span className="model-pill mono" title="Model that wrote the current design">{modelLine}</span>}
          <a className="btn btn-sm btn-ghost" href="/canvas" title="One brief, a matched set of designs side by side">Canvas</a>
          {html && (
            <button type="button" className={`btn btn-sm btn-ghost${wire ? ' on' : ''}`} aria-pressed={wire} onClick={() => setWire((w) => !w)} title="Structure only: no colour, photos or brand fonts">
              Wireframe
            </button>
          )}
          <ThemeToggle />
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setKeysOpen(true)}>
            <span className="led ok" aria-hidden="true" />
            {activeKeys ? `${activeKeys} key${activeKeys > 1 ? 's' : ''} + free` : 'Free models'}
          </button>
          <div className="menu-wrap">
            <button type="button" className="btn btn-sm btn-signal" disabled={!html || wire} title={wire ? 'Leave the wireframe view to export' : undefined} onClick={() => setExportOpen((o) => !o)} aria-expanded={exportOpen} aria-haspopup="menu">
              Export
            </button>
            {exportOpen && html && (
              <div className="menu" role="menu" onClick={() => setExportOpen(false)}>
                <p className="menu-h">Figma</p>
                <button role="menuitem" onClick={() => doExport('figma')}>Copy, then paste in Figma</button>
                <button role="menuitem" onClick={() => doExport('figma-json')}>File for the DI Figma plugin</button>
                <p className="menu-h">Photoshop & Illustrator</p>
                <button role="menuitem" onClick={() => doExport('photoshop')}>Photoshop script (.jsx)</button>
                <button role="menuitem" onClick={() => doExport('illustrator')}>Illustrator script (.jsx)</button>
                <button role="menuitem" onClick={() => doExport('copy-photoshop')}>Copy Photoshop script</button>
                <button role="menuitem" onClick={() => doExport('copy-illustrator')}>Copy Illustrator script</button>
                <p className="menu-h">Slides</p>
                <button role="menuitem" onClick={() => doExport('pptx')}>PowerPoint (.pptx){isSlides ? ', every slide' : ''}</button>
                <p className="menu-h">Image & print</p>
                <button role="menuitem" onClick={() => doExport('png')}>PNG {isSlides ? '(every slide)' : '@2x'}</button>
                <button role="menuitem" onClick={() => doExport('jpeg')}>JPEG</button>
                <button role="menuitem" onClick={() => doExport('pdf')}>PDF</button>
                {kindInfo.height ? <button role="menuitem" onClick={() => doExport('print')}>Print PDF (300 dpi, bleed, crop marks)</button> : null}
                <button role="menuitem" onClick={() => doExport('svg')}>SVG file (vector{isSlides ? ', every slide' : ''})</button>
                <p className="menu-h">Resize (quick)</p>
                <button role="menuitem" onClick={() => doExport('adset')}>Ad set: 5 sizes as PNG</button>
                <button role="menuitem" onClick={() => doExport('og')}>Link preview (1200x630)</button>
                <p className="menu-h">Motion</p>
                <button role="menuitem" onClick={() => doExport('video')}>Video (.mp4), checked</button>
                <button role="menuitem" onClick={() => doExport('reel')}>Reel 9:16 with music and voice (.mp4)</button>
                <button role="menuitem" onClick={() => doExport('promo')}>Promo 16:9 with music and voice (.mp4)</button>
                <button role="menuitem" onClick={() => doExport('hyperframes')}>HyperFrames project (.zip)</button>
                <button role="menuitem" onClick={() => doExport('lottie')}>Lottie animation (.json, .lottie)</button>
                {(project?.kind ?? kind) === 'logo' && <button role="menuitem" onClick={() => doExport('logokit')}>Logo and icon kit (.zip)</button>}
                <p className="menu-h">Code</p>
                <button role="menuitem" onClick={() => doExport('html')}>HTML file</button>
                <button role="menuitem" onClick={() => doExport('html-offline')}>HTML, fonts inside</button>
                <button role="menuitem" onClick={() => doExport('copy-html')}>Copy HTML</button>
                <button role="menuitem" onClick={() => doExport('react')}>React component (.tsx)</button>
                <p className="menu-h">Share</p>
                <button role="menuitem" onClick={() => void doShare('review')}>Review link with comments</button>
                <button role="menuitem" onClick={() => void doShare('live')}>Publish to a live URL</button>
                {shared && <button role="menuitem" onClick={() => void doShare('stop')}>Stop sharing the last link</button>}
                <button role="menuitem" onClick={() => setGhOpen(true)}>New GitHub repository (with Pages)</button>
                <p className="menu-h">Design tokens</p>
                <button role="menuitem" onClick={() => doExport('tokens-css')}>CSS variables</button>
                <button role="menuitem" onClick={() => doExport('tokens-json')}>JSON (DTCG)</button>
                <button role="menuitem" onClick={() => doExport('tokens-tailwind')}>Tailwind v4 theme</button>
                <button role="menuitem" onClick={() => doExport('tokens-md')}>DESIGN.md (rules for any agent)</button>
              </div>
            )}
          </div>
        </div>
      </header>

      <aside className="st-left" aria-label="Brief and refinement">
        <div className="seg" role="tablist" aria-label="Panel">
          <button role="tab" aria-selected={panel === 'brief'} className={panel === 'brief' ? 'on' : ''} onClick={() => setPanel('brief')}>Design</button>
          <button role="tab" aria-selected={panel === 'history'} className={panel === 'history' ? 'on' : ''} onClick={() => setPanel('history')}>History</button>
        </div>

        {panel === 'brief' ? (
          <>
            <form
              className="brief"
              onSubmit={(e) => {
                e.preventDefault();
                run();
              }}
            >
              <label className="fld">
                <span>What are we designing?</span>
                <textarea
                  rows={6}
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) run();
                  }}
                  placeholder="Name it, say who it's for and how it should feel. Add colours, fonts, headlines: DI keeps your words exactly."
                />
              </label>
              <div className="brief-tools">
                <button type="button" className="link-btn" onClick={() => setBrief(EXAMPLES[kind] ?? EXAMPLES.landing)}>
                  Try an example
                </button>
                <VoiceButton lang={lang ? LANGS.find((l) => l.code === lang)?.code : undefined} onText={(t) => setBrief((b) => (b.trim() ? `${b.trim()} ${t}` : t))} />
              </div>

              <div className="fld ref-fld kit-fld">
                <span>Brand kit <i className="muted">(optional)</i></span>
                {kits.length ? (
                  <div className="kit-list">
                    {kits.map((k) => (
                      <button key={k.id} type="button" className={reference?.value === k.md ? 'on' : ''} onClick={() => (reference?.value === k.md ? setReference(null) : applyKit(k))} title={`From ${k.source}`}>
                        <i style={{ background: k.primary }} />
                        {k.name}
                      </button>
                    ))}
                  </div>
                ) : null}
                <div className="ref-row">
                  <input value={kitInput} onChange={(e) => setKitInput(e.target.value)} placeholder="Your website, to read your brand" aria-label="Your website address" onKeyDown={(e) => { if (e.key === 'Enter' && kitInput.trim()) { e.preventDefault(); void importKit({ url: kitInput.trim() }); } }} />
                  <span className="kit-btns">
                    <button type="button" className="btn btn-sm btn-ghost" disabled={kitBusy || !kitInput.trim()} onClick={() => void importKit({ url: kitInput.trim() })}>{kitBusy ? 'Reading...' : 'Import'}</button>
                    <label className="btn btn-sm btn-ghost">
                      File
                      <input type="file" accept=".md,.markdown,.json,.css,.txt" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void f.text().then((text) => importKit({ file: { name: f.name, text } })); e.target.value = ''; }} />
                    </label>
                  </span>
                </div>
                <small className="muted">DI reads your colours, fonts, corners and logo, then designs in your brand. Kits stay in this browser.</small>
              </div>

              <div className="fld ref-fld">
                <span>Reference <i className="muted">(optional)</i></span>
                {reference?.kind === 'image' || reference?.kind === 'md' && reference.name ? (
                  <div className="ref-chip">
                    {reference.kind === 'image' ? <img src={reference.value} alt="" /> : <b className="mono">MD</b>}
                    <span>{reference.name}</span>
                    {reference.kind === 'image' ? (
                      <button type="button" className="btn btn-sm btn-ghost" disabled={status === 'streaming'} onClick={rebuildImage} title="Turn this picture into an editable design: live text, separate layers, its own photos">
                        Make it editable
                      </button>
                    ) : null}
                    <button type="button" aria-label="Remove the reference" onClick={() => setReference(null)}>×</button>
                  </div>
                ) : (
                  <div className="ref-row">
                    <textarea
                      rows={2}
                      value={reference?.value ?? ''}
                      onChange={(e) => {
                        const v = e.target.value;
                        setReference(v.trim() ? { kind: /^\s*(---|#|name:)|\n.*\n/.test(v) ? 'md' : 'url', value: v } : null);
                      }}
                      placeholder="A website URL, or paste a DESIGN.md"
                      aria-label="Reference: a website URL or a DESIGN.md"
                    />
                    <label className="btn btn-sm btn-ghost">
                      Upload
                      <input type="file" accept=".md,.markdown,.txt,image/png,image/jpeg,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void attachReference(f); e.target.value = ''; }} />
                    </label>
                  </div>
                )}
                <small className="muted">DI designs in that style for your brand. Images and DESIGN.md files from getdesign.md or awesome-design-md work.</small>
              </div>

              <fieldset className="kinds-pick">
                <legend>Format</legend>
                <div>
                  {kinds.map((k) => (
                    <label key={k.id} className={kind === k.id ? 'on' : ''}>
                      <input type="radio" name="kind" value={k.id} checked={kind === k.id} onChange={() => setKind(k.id)} />
                      {k.label}
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset className="kinds-pick style-pick">
                <legend>Style</legend>
                <div>
                  <label className={look === 'auto' ? 'on' : ''} title="DI picks a style from your brief">
                    <input type="radio" name="family" checked={look === 'auto'} onChange={() => setLook('auto')} />
                    Auto
                  </label>
                  {STYLE_CHOICES.map((f) => (
                    <label key={f.id} className={lookFamily?.id === f.id ? 'on' : ''} title={f.blurb}>
                      <input type="radio" name="family" checked={lookFamily?.id === f.id} onChange={() => setLook(f.styles[0].id)} />
                      {f.name}
                    </label>
                  ))}
                </div>
                {lookFamily ? (
                  <div className="style-sub">
                    {lookFamily.styles.map((st) => (
                      <label key={st.id} className={look === st.id ? 'on' : ''} title={st.look}>
                        <input type="radio" name="look" checked={look === st.id} onChange={() => setLook(st.id)} />
                        {st.name}
                      </label>
                    ))}
                  </div>
                ) : null}
                <small className="muted">{lookFamily ? lookFamily.styles.find((st) => st.id === look)?.look : 'Name a style in your brief (bento, art deco, Y2K...) or pick one here.'}</small>
              </fieldset>

              <label className="lang-pick">
                <span>Language</span>
                <select className="tp-select" value={lang} onChange={(e) => setLang(e.target.value)} aria-label="Language of the design">
                  <option value="auto">Auto (from your brief)</option>
                  {LANGS.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.name === l.native ? l.name : `${l.name} · ${l.native}`}
                    </option>
                  ))}
                </select>
              </label>

              <div className="row">
                <fieldset className="seg small">
                  <legend className="sr-only">Theme</legend>
                  {(['auto', 'light', 'dark'] as const).map((t) => (
                    <label key={t} className={theme === t ? 'on' : ''}>
                      <input type="radio" name="theme" checked={theme === t} onChange={() => setTheme(t)} />
                      {t === 'auto' ? 'Auto' : t === 'light' ? 'Light' : 'Dark'}
                    </label>
                  ))}
                </fieldset>
                <label className="swatch-pick">
                  <input type="checkbox" checked={useColor} onChange={(e) => setUseColor(e.target.checked)} />
                  <span>Brand colour</span>
                  <input type="color" value={color} onChange={(e) => { setColor(e.target.value); setUseColor(true); }} aria-label="Brand colour" />
                </label>
              </div>

              <div className="row">
                <span className="tp-label">Colour</span>
                <fieldset className="seg small">
                  <legend className="sr-only">Colour fill</legend>
                  {(['auto', 'solid', 'gradient'] as const).map((f) => (
                    <label key={f} className={fill === f ? 'on' : ''} title={f === 'auto' ? 'DI picks solid or gradient for the direction' : undefined}>
                      <input type="radio" name="fill" checked={fill === f} onChange={() => setFill(f)} />
                      {f === 'auto' ? 'Auto' : f === 'solid' ? 'Solid' : 'Gradient'}
                    </label>
                  ))}
                </fieldset>
              </div>

              <label className="toggle">
                <input type="checkbox" checked={explore} onChange={(e) => setExplore(e.target.checked)} />
                <span>
                  <b>Explore 3 directions</b>
                  <small>Off: one design, written by several models at once, and DI keeps the sharpest. On: three distinct concepts side by side.</small>
                </span>
              </label>

              {status === 'streaming' ? (
                <button type="button" className="btn btn-ghost wide" onClick={stop}>Stop</button>
              ) : (
                <button type="submit" className="btn btn-signal wide" title="Ctrl/Cmd + Enter">
                  Design it
                </button>
              )}
            </form>

            <label className="toggle small" title="A free vision model looks at each new design and names its weakest point, with a one-click fix.">
              <input
                type="checkbox"
                checked={critic}
                onChange={(e) => {
                  setCritic(e.target.checked);
                  saveSettings({ ...loadSettings(), critique: e.target.checked });
                }}
              />
              Visual critique
            </label>
            <label className="toggle small" title="A short, soft sound when your design is ready, so you can look away while DI works.">
              <input
                type="checkbox"
                checked={sound}
                onChange={(e) => {
                  setSound(e.target.checked);
                  saveSettings({ ...loadSettings(), sound: e.target.checked });
                  if (e.target.checked) {
                    unlockSound();
                    playReady();
                  }
                }}
              />
              Sound when ready
            </label>
            {critic && (
              <label className="toggle small" title="When the critic rates a design 6/10 or lower, DI applies its fix (up to two rounds) and keeps whichever version the critic rates higher.">
                <input type="checkbox" checked={autoCritic} onChange={(e) => { setAutoCritic(e.target.checked); saveSettings({ ...loadSettings(), autoCritic: e.target.checked }); }} />
                Auto-improve weak designs
              </label>
            )}

            {html && (
              <form
                className="refine"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (instruction.trim()) refine(instruction.trim());
                }}
              >
                <label className="fld">
                  <span>Refine</span>
                  <textarea rows={3} value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder="Change anything: “bigger hero type”, “add a pricing section”, “make the CTA say Book a demo”" />
                </label>
                <div className="quick">
                  {QUICK.map((q) => (
                    <button key={q} type="button" onClick={() => refine(q)} disabled={status === 'streaming'}>{q}</button>
                  ))}
                </div>
                <button type="submit" className="btn btn-ghost wide" disabled={!instruction.trim() || status === 'streaming'}>Apply change</button>
              </form>
            )}
          </>
        ) : (
          <div className="history">
            {project && project.versions.length > 0 && (
              <>
                <p className="menu-h">This design</p>
                <ol className="versions">
                  {project.versions.map((v, i) => (
                    <li key={v.id}>
                      <button type="button" className={i === vIndex ? 'on' : ''} onClick={() => setVIndex(i)}>
                        <b>v{i + 1}</b> {v.note}
                        <small className="mono">{new Date(v.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{v.model ? ` · ${v.model.split(' · ')[1] ?? v.model}` : ''}</small>
                      </button>
                    </li>
                  ))}
                </ol>
              </>
            )}
            <p className="menu-h">Recent projects</p>
            {projects.length ? (
              <ul className="versions">
                {projects.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setProject(p);
                        setVIndex(p.versions.length - 1);
                        setPlan(p.plan ?? null);
                        setKind(p.kind);
                        setBrief(p.brief);
                        setVariants([]);
                        setStatus('done');
                        setPanel('brief');
                      }}
                    >
                      <b>{p.title}</b>
                      <small className="mono">{kinds.find((k) => k.id === p.kind)?.label} · {p.versions.length} version{p.versions.length === 1 ? '' : 's'}</small>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted small">Your designs are saved in this browser.</p>
            )}
          </div>
        )}
        <p className="st-legal">
          By using DI you agree to the <a href="/terms" target="_blank" rel="noopener">Terms</a> and <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a>.
        </p>
      </aside>

      <main className="st-canvas" aria-label="Canvas">
        <div className="canvas-bar">
          <div className="seg small" role="tablist" aria-label="View">
            <button role="tab" aria-selected={view === 'preview'} className={view === 'preview' ? 'on' : ''} onClick={() => setView('preview')}>Preview</button>
            <button role="tab" aria-selected={view === 'code'} className={view === 'code' ? 'on' : ''} onClick={() => setView('code')}>Code</button>
          </div>
          {!fixed && (
            <div className="seg small" aria-label="Device width">
              {DEVICES.map((d) => (
                <button key={d.id} className={device === d.id ? 'on' : ''} onClick={() => setDevice(d.id)} aria-pressed={device === d.id}>
                  {d.label}
                </button>
              ))}
            </div>
          )}
          <span className="mono dim">{width}{kindInfo.height ? `×${kindInfo.height}` : ' px'}</span>
          {html && (
            <button
              type="button"
              className={`btn btn-sm ${editing ? 'btn-signal' : 'btn-ghost'}`}
              onClick={() => {
                const on = !editing;
                setEditing(on);
                pv.current?.setEditing(on);
                if (on && picking) togglePicking(false);
              }}
              aria-pressed={editing}
            >
              {editing ? 'Done editing' : 'Edit text'}
            </button>
          )}
          {html && (
            <button
              type="button"
              className={`btn btn-sm ${picking ? 'btn-signal' : 'btn-ghost'}`}
              onClick={() => togglePicking(!picking)}
              aria-pressed={picking}
              title="Click any part of the design, then say what should change. Only that part is redesigned."
            >
              {picking ? 'Done selecting' : 'Select & change'}
            </button>
          )}
        </div>

        {variants.length > 1 && (
          <div className="variants" aria-label="Directions">
            {variants.map((v) => (
              <button key={v.concept} type="button" className={`variant ${project?.concept === v.concept && html === v.html ? 'on' : ''} ${v.status}`} onClick={() => pickVariant(v)} disabled={!v.html}>
                <div className="variant-thumb">
                  {v.html || v.draft ? (
                    <Preview html={v.html || v.draft!} width={kindInfo.width} height={kindInfo.height ?? 900} interactive={false} title={`Direction ${'ABC'[v.concept]} thumbnail`} />
                  ) : (
                    <div className="variant-wait">
                      {v.status === 'error' ? <small>{v.error}</small> : <span className="spinner" aria-label="Designing" />}
                    </div>
                  )}
                </div>
                <span className="variant-meta">
                  <b>{'ABC'[v.concept]}</b>
                  {v.plan ? v.plan.concept.title : 'Choosing…'}
                  {v.plan && <i style={{ background: v.plan.concept.palette.accent }} aria-hidden="true" />}
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="canvas-area">
          {view === 'code' ? (
            <pre ref={codeRef} className="code mono">{status === 'streaming' ? code : html || '// The code of your design appears here.'}</pre>
          ) : status === 'streaming' && plan && livePieces(code) ? (
            <>
              <LivePreview code={code} plan={plan} width={width} height={kindInfo.height ?? null} />
              {html ? (
                <div className="refining mono"><span className="spinner" aria-hidden="true" /> Applying the change live…</div>
              ) : (
                <BuildPill kind={kind} chars={code.length} started={startedAt} accent={plan.concept.palette.accent} label={`Designing ${plan.brandName} live${modelLine ? ` · ${modelLine}` : ''}`} />
              )}
            </>
          ) : html ? (
            wire ? (
              <Preview key="wire" html={wireframe(html)} width={width} height={kindInfo.height} fit={kindInfo.height ? 'contain' : 'width'} interactive={false} title="Wireframe view" />
            ) : (
              <Preview ref={pv} html={html} width={width} height={kindInfo.height} fit={kindInfo.height ? 'contain' : 'width'} onReady={onReady} onEdited={onEdited} onPicked={onPicked} />
            )
          ) : streamingNoHtml && draft ? (
            <>
              <Preview key="draft" html={draft} width={width} height={kindInfo.height} fit={kindInfo.height ? 'contain' : 'width'} />
              <BuildPill kind={kind} chars={code.length} started={startedAt} accent={plan?.concept.palette.accent} label={`Writing the copy for ${plan?.brandName ?? 'your design'}`} />
            </>
          ) : streamingNoHtml ? (
            <div className="thinking">
              <BuildStage plan={plan} kind={kind} width={width} height={kindInfo.height ?? null} chars={code.length} model={gotModel} started={startedAt} modelLine={modelLine} />
            </div>
          ) : status === 'error' ? (
            <div className="empty">
              <b>That didn&apos;t work.</b>
              <p>{log[log.length - 1] ?? 'Every model failed.'}</p>
              <button className="btn btn-ghost" onClick={() => setKeysOpen(true)}>Check keys</button>
            </div>
          ) : (
            <div className="empty">
              <Logo size={40} />
              <b>Describe it. DI designs it.</b>
              <p>Pick a format, write a brief (or try an example) and press Design it. It works free, right now. Add your own AI key any time for priority and premium models.</p>
            </div>
          )}
          {status === 'streaming' && html && !(plan && livePieces(code)) && <div className="refining mono"><span className="spinner" aria-hidden="true" /> Updating…</div>}
          {picking && html && view === 'preview' && status !== 'streaming' && (
            <div className="pick-bar" role="region" aria-label="Change the selected part">
              {!picked ? (
                <p className="mono small">Click any part of the design: a heading, a card, a photo or a whole section.</p>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void applyRegion(regionAsk);
                  }}
                >
                  <div className="pick-head">
                    <b>{pickedLabel(picked)}</b>
                    {picked.text && <span className="dim">“{picked.text.slice(0, 60)}{picked.text.length > 60 ? '…' : ''}”</span>}
                    {picked.canWiden && (
                      <button type="button" className="btn btn-sm btn-ghost" onClick={() => pv.current?.pickUp()} disabled={!!regionBusy} title="Select the block around it">
                        Wider
                      </button>
                    )}
                  </div>
                  <div className="pick-row">
                    <input
                      value={regionAsk}
                      onChange={(e) => setRegionAsk(e.target.value)}
                      placeholder={picked.tag === 'img' ? 'e.g. a wider shot at golden hour' : 'e.g. make it bolder, two columns, sharper copy'}
                      aria-label="What should change here"
                      disabled={!!regionBusy}
                      autoFocus
                    />
                    <button type="submit" className="btn btn-sm btn-signal" disabled={!!regionBusy || !regionAsk.trim()}>
                      {regionBusy === 'edit' ? <span className="spinner" aria-label="Changing" /> : 'Change'}
                    </button>
                  </div>
                  <div className="pick-chips">
                    {(picked.img ? ['A different photo', 'Closer crop'] : ['Make it bolder', 'Sharper copy', 'New layout', 'More space']).map((q) => (
                      <button key={q} type="button" onClick={() => void applyRegion(q)} disabled={!!regionBusy}>{q}</button>
                    ))}
                    {picked.img && picked.img.src && (
                      <button type="button" onClick={() => void cutoutPicked()} disabled={!!regionBusy}>
                        {regionBusy === 'cutout' ? 'Removing background…' : 'Remove background'}
                      </button>
                    )}
                    {picked.img && picked.img.src && (
                      <button type="button" onClick={() => void scenePicked()} disabled={!!regionBusy} title="Type a setting above (or leave it empty), then place the product in it">
                        {regionBusy === 'scene' ? 'Building the scene…' : 'Place in a scene'}
                      </button>
                    )}
                  </div>
                </form>
              )}
            </div>
          )}

        </div>
      </main>

      <aside className="st-right" aria-label="Inspector">
        {plan ? (
          <section className="insp">
            <h2>Direction</h2>
            <p className="dir-title">{plan.concept.title}</p>
            <p className="muted small">{plan.concept.tagline}</p>
            <div className="palette">
              {Object.entries(plan.concept.palette).map(([k, c]) => (
                <button key={k} type="button" title={`${k} ${c}`} onClick={() => navigator.clipboard?.writeText(c).then(() => say(`${c} copied`))}>
                  <i style={{ background: c }} />
                  <small className="mono">{k}</small>
                </button>
              ))}
            </div>
            <p className="type-spec">
              <span style={{ fontFamily: `'${plan.concept.fonts.display}'` }}>{plan.concept.fonts.display}</span>
              <small className="mono">+ {plan.concept.fonts.body}</small>
            </p>
          </section>
        ) : (
          <section className="insp">
            <h2>Direction</h2>
            <p className="muted small">DI picks one of 13 design archetypes for your brief and solves its colours and type before writing a line.</p>
          </section>
        )}

        {plan && version?.content != null && (
          <ThemePanel theme={themeOf(version)} concept={plan.concept} fonts={fonts} resolved={resolved} busy={themeBusy} onChange={applyTheme} onReset={() => applyTheme(null)} />
        )}

        <section className="insp">
          <h2>
            Quality
            {audit && <span className={`score ${audit.score >= 90 ? 'ok' : audit.score >= 75 ? 'warn' : 'bad'}`}>{audit.score}</span>}
          </h2>
          {audit ? (
            audit.issues.length ? (
              <>
                <ul className="issues">
                  {audit.issues.map((i) => (
                    <li key={i.rule} className={i.sev}>{i.msg}</li>
                  ))}
                </ul>
                <button type="button" className="btn btn-sm btn-ghost wide" disabled={status === 'streaming'} onClick={() => refine('', issues)}>Fix these issues</button>
                {audit.issues.some((i) => i.rule === 'contrast') || /<html(?![^>]*\blang=)|<img\b(?![^>]*\balt=)/i.test(html) ? (
                  <button type="button" className="btn btn-sm btn-ghost wide" disabled={status === 'streaming'} onClick={() => void fixA11y()}>Fix accessibility now</button>
                ) : null}
              </>
            ) : (
              <p className="muted small">No issues found: contrast, hierarchy, copy, overflow and slop checks all pass.</p>
            )
          ) : (
            <p className="muted small">Every design is checked for contrast, hierarchy, overflow, placeholder copy and AI-slop tells.</p>
          )}
          {motion && (
            <div className="motion-check">
              <p className="small">
                <b>Motion{motion.count ? `: ${motion.score}` : ''}</b>{' '}
                <span className="muted">{motion.count ? `${motion.count} animation${motion.count > 1 ? 's' : ''}, ${motion.span.toFixed(1)} s${motion.reduced ? ', reduced-motion ready' : ''}` : 'This design is still. Add motion to export it as a video or animation.'}</span>
              </p>
              {motion.issues.length > 0 && (
                <ul className="issues">
                  {motion.issues.map((i) => (
                    <li key={i.rule} className={i.sev}>{i.msg}</li>
                  ))}
                </ul>
              )}
              <div className="row-btns">
                <button type="button" className="btn btn-sm btn-ghost" disabled={status === 'streaming'} onClick={() => refine(ANIMATE, [], motion.count ? 'Motion redone' : 'Animated')}>{motion.count ? 'Animate again' : 'Animate this'}</button>
                {motion.issues.length > 0 && <button type="button" className="btn btn-sm btn-ghost" disabled={status === 'streaming'} onClick={() => refine(MOTION_FIX(motion.issues.map((i) => i.msg)), [], 'Motion fixed')}>Fix motion</button>}
              </div>
            </div>
          )}
          {critique === 'busy' && <p className="muted small critic">DI's critic is looking at the design…</p>}
          {critique && typeof critique === 'object' && (
            <div className="critic">
              <p className="small">
                <b>Critic: {critique.overall}/10</b>{' '}
                <span className="muted">
                  type {critique.typography} · layout {critique.layout} · colour {critique.colour} · polish {critique.polish} · originality {critique.originality}
                </span>
              </p>
              {critique.worst && <p className="small">Weakest: {critique.worst}</p>}
              {!!critique.tells?.length && <p className="small muted">Looks AI-made because of: {critique.tells.join(', ')}</p>}
              {critique.fix && critique.overall < 9 && (
                <button type="button" className="btn btn-sm btn-ghost wide" disabled={status === 'streaming'} title={critique.fix} onClick={() => refine(critique.fix)}>
                  Apply the critic's fix
                </button>
              )}
            </div>
          )}
        </section>

        {plan && (
          <section className="insp">
            <h2>Skills used</h2>
            <ul className="skills">
              {plan.skills.map((s) => (
                <li key={s} className="mono">{s}</li>
              ))}
            </ul>
          </section>
        )}

        {html && rating >= 0 && (
          <section className="insp">
            <h2>Rate this design</h2>
            <div className="stars" role="radiogroup" aria-label="Rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} of 5`} className={n <= rating ? 'on' : ''} onClick={() => rate(n)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" /></svg>
                </button>
              ))}
            </div>
            {rating > 0 && (
              <>
                <div className="tags">
                  {TAGS.filter((t) => (rating >= 4 ? t.good : rating <= 2 ? !t.good : true)).map((t) => (
                    <button key={t.id} type="button" aria-pressed={tags.includes(t.id)} className={tags.includes(t.id) ? 'on' : ''} onClick={() => setTags((x) => (x.includes(t.id) ? x.filter((y) => y !== t.id) : [...x, t.id]))}>
                      {t.label}
                    </button>
                  ))}
                </div>
                <button type="button" className="btn btn-sm btn-signal wide" onClick={sendRating}>Send rating</button>
              </>
            )}
          </section>
        )}

        {log.length > 0 && (
          <section className="insp">
            <h2>Activity</h2>
            <ul className="log mono">
              {log.map((l, i) => (
                <li key={i}>{l}</li>
              ))}
            </ul>
          </section>
        )}
      </aside>

      <GitHubDialog open={ghOpen} onClose={() => setGhOpen(false)} html={html} title={plan?.brandName ?? project?.title ?? 'DI design'} kind={kindInfo.label} />
      <KeysDialog open={keysOpen} keys={keys} providers={providers} onChange={updateKeys} onClose={() => setKeysOpen(false)} cooldown={typeof window === 'undefined' ? {} : loadCooldown()} />
      {busyExport && <div className="toast mono" role="status">Exporting {busyExport}…</div>}
      {toast && !busyExport && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
