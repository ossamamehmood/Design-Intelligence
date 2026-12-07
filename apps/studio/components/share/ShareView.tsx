'use client';
/**
 * A shared design, opened from its link. The key comes from the #fragment, the design is decrypted here and drawn in a
 * sandboxed frame (its own opaque origin, so it can never read DI's storage). In review mode people can leave
 * comments, pinned to a spot on fixed-size designs.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { keyFromHash, loadComments, loadShared, postComment, type SharedComment, type SharedDesign } from '@/lib/client/share';

type Loaded = { design: SharedDesign; width: number; height: number | null; comments: boolean };
type Comment = SharedComment & { id: string; at: number };

const when = (t: number) => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function ShareView({ id, mode }: { id: string; mode: 'review' | 'live' }) {
  const [state, setState] = useState<Loaded | { error: string } | null>(null);
  const [key, setKey] = useState<string | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [pin, setPin] = useState<{ x: number; y: number } | null>(null);
  const [pinning, setPinning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [box, setBox] = useState(0);
  const [room, setRoom] = useState(0);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const k = keyFromHash(location.hash);
    setKey(k);
    if (!k) return setState({ error: 'This link is missing its key (the part after #). Ask for the full link again.' });
    void loadShared(id, k).then(setState);
    setName(localStorage.getItem('di-comment-name') ?? '');
  }, [id]);

  const refresh = useCallback(() => {
    if (key && mode === 'review') void loadComments(id, key).then(setComments);
  }, [id, key, mode]);
  useEffect(refresh, [refresh]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      setBox(el.clientWidth);
      setRoom(window.innerHeight - el.getBoundingClientRect().top - 24);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    addEventListener('resize', measure);
    return () => (ro.disconnect(), removeEventListener('resize', measure));
  }, [state]);

  // Photos: the design asks its parent first (as inside the Studio), so it gets DI's full photo allowance.
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      const d = e.data as { __di?: number; type?: string; url?: string } | null;
      if (!d?.__di || d.type !== 'img' || typeof d.url !== 'string' || !/^https:\/\/image\.pollinations\.ai\//.test(d.url)) return;
      const src = e.source as Window | null;
      src?.postMessage({ __di: 1, type: 'img-ack' }, '*');
      const url = d.url;
      void fetch(`/api/photo?u=${encodeURIComponent(url)}`)
        .then((r) => (r.ok && (r.headers.get('content-type') ?? '').startsWith('image/') ? r.blob() : fetch(url).then((x) => (x.ok ? x.blob() : null))))
        .then((blob) => blob && src?.postMessage({ __di: 1, type: 'img', url, blob }, '*'))
        .catch(() => undefined);
    };
    addEventListener('message', onMsg);
    return () => removeEventListener('message', onMsg);
  }, []);

  useEffect(() => {
    if (state && 'design' in state) document.title = `${state.design.title || 'Shared design'} · DI`;
  }, [state]);

  if (!state) return <main className="sh-msg">Opening the design…</main>;
  if ('error' in state) return <main className="sh-msg">{state.error}</main>;

  const { design, width, height } = state;
  const fixed = height != null;
  const vh = fixed ? height : mode === 'live' ? 0 : 900;
  // Fixed-size designs fit whole on screen, so every spot can be seen and pinned.
  const k = fixed && box ? Math.min(1, box / width, room > 200 ? room / vh : 1) : 1;

  if (mode === 'live' && !fixed) {
    return <iframe className="sh-live" title={design.title || 'Design'} sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms" srcDoc={design.html} />;
  }

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!key || !text.trim()) return;
    setBusy(true);
    localStorage.setItem('di-comment-name', name.trim());
    const r = await postComment(id, key, { name, text, ...(pin ?? {}) });
    setBusy(false);
    if ('error' in r) return setNote(r.error);
    setText('');
    setPin(null);
    setNote('');
    refresh();
  };

  const stage = (
    <div ref={stageRef} className={`sh-stage${fixed ? ' fixed' : ''}`} style={fixed ? { height: Math.round(vh * k), maxWidth: Math.round(width * k) } : undefined}>
      <iframe
        title={design.title || 'Design'}
        sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms"
        srcDoc={design.html}
        style={fixed ? { width, height: vh, transform: `scale(${k})` } : undefined}
      />
      {mode === 'review' && fixed && (
        <>
          {comments.map((c, i) => (c.x != null && c.y != null ? <span key={c.id} className="sh-pin" style={{ left: `${c.x}%`, top: `${c.y}%` }} title={c.text}>{i + 1}</span> : null))}
          {pin && <span className="sh-pin new" style={{ left: `${pin.x}%`, top: `${pin.y}%` }}>+</span>}
          {pinning && (
            <button
              type="button"
              className="sh-catch"
              aria-label="Click the spot to comment on"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setPin({ x: Math.round(((e.clientX - r.left) / r.width) * 1000) / 10, y: Math.round(((e.clientY - r.top) / r.height) * 1000) / 10 });
                setPinning(false);
              }}
            />
          )}
        </>
      )}
    </div>
  );

  if (mode === 'live') return <main className="sh-live-fixed">{stage}</main>;

  return (
    <div className="sh">
      <header className="sh-top">
        <a className="sh-brand" href="/" aria-label="Design Intelligence">DI</a>
        <div className="sh-title">
          <strong>{design.title || 'Shared design'}</strong>
          <span>{design.kind}{fixed ? ` · ${width}×${height}` : ' · responsive'}</span>
        </div>
        <a className="sh-btn" href={`/p/${id}${location.hash}`} target="_blank" rel="noopener">Open full page</a>
        <button className="sh-btn" type="button" onClick={() => void navigator.clipboard.writeText(location.href).then(() => setNote('Link copied.'))}>Copy link</button>
      </header>
      <div className="sh-body">
        <section className="sh-main">{stage}</section>
        <aside className="sh-side" aria-label="Comments">
          <h2>Comments {comments.length ? <span>{comments.length}</span> : null}</h2>
          {!comments.length && <p className="sh-empty">No comments yet. Say what works and what to change{fixed ? ', or pin a note to a spot' : ''}.</p>}
          <ol className="sh-list">
            {comments.map((c, i) => (
              <li key={c.id}>
                <div className="sh-c-head">
                  {c.x != null && <span className="sh-num">{i + 1}</span>}
                  <strong>{c.name}</strong>
                  <time dateTime={new Date(c.at).toISOString()}>{when(c.at)}</time>
                </div>
                <p>{c.text}</p>
              </li>
            ))}
          </ol>
          {state.comments ? (
            <form className="sh-form" onSubmit={send}>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" maxLength={60} aria-label="Your name" />
              <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Leave a comment" rows={3} maxLength={2000} aria-label="Comment" />
              <div className="sh-row">
                {fixed && (
                  <button type="button" className={`sh-btn ${pinning || pin ? 'on' : ''}`} onClick={() => (pin ? setPin(null) : setPinning((v) => !v))}>
                    {pin ? 'Unpin' : pinning ? 'Click the design…' : 'Pin to a spot'}
                  </button>
                )}
                <button type="submit" className="sh-btn main" disabled={busy || !text.trim()}>{busy ? 'Posting…' : 'Post'}</button>
              </div>
            </form>
          ) : (
            <p className="sh-empty">Comments are off for this link.</p>
          )}
          {note && <p className="sh-note" role="status">{note}</p>}
          <p className="sh-fine">Encrypted in your browser. Only people with this link can read the design and its comments.</p>
        </aside>
      </div>
    </div>
  );
}
