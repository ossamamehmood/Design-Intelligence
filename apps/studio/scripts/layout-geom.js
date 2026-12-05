/* Geometry checks run inside a rendered page (see layout-audit.mjs). */
// Layout geometry checks, run inside a rendered page. Returns a list of problems.
window.__geom = function () {
  const out = [];
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05; };
  const name = (el) => (el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : '')).slice(0, 50) + ' "' + (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30) + '"';
  const W = document.documentElement.clientWidth;
  const all = [...document.body.querySelectorAll('*')].filter(vis).filter((el) => !el.closest('svg') && !el.classList.contains('skip'));
  for (const el of all) {
    const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
    const ownText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    // 1. text clipped by its own box
    if (ownText && (el.scrollWidth > el.clientWidth + 2) && cs.overflow !== 'visible') out.push(['clipped-text', name(el)]);
    // 1b. text running past its own box (a word too wide for its column), visible or not
    if (ownText && cs.display !== 'inline' && cs.overflow === 'visible') {
      const pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0;
      for (const n of el.childNodes) {
        if (n.nodeType !== 3 || !n.textContent.trim()) continue;
        const rg = document.createRange(); rg.selectNodeContents(n);
        if ([...rg.getClientRects()].some((x) => x.width > 0 && (x.right > r.right - pr + 3 || x.left < r.left + pl - 3))) { out.push(['text-overflows-box', name(el)]); break; }
      }
    }
    // 2. off the page
    // (decoration that bleeds past a clipping frame inside the page is deliberate: the frame hides it)
    const clipped = () => { for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) { const acs = getComputedStyle(a); if (acs.overflow !== 'visible' || acs.overflowX !== 'visible') return a.getBoundingClientRect().right <= W + 2; } return false; };
    if (r.right > W + 2 && cs.position !== 'fixed' && !clipped()) out.push(['off-page', name(el) + ' right=' + Math.round(r.right)]);
    // 3. text that spills out of its parent box
    if (ownText && el.parentElement) { const p = el.parentElement.getBoundingClientRect(); const pcs = getComputedStyle(el.parentElement); if (pcs.display !== 'inline' && (r.right > p.right + 4 || r.left < p.left - 4) && cs.position === 'static') out.push(['spills-parent', name(el)]); }
    // 4. a single word broken across lines (font too large for box)
    if (ownText && /^h[1-6]$|^p$|^b$|^strong$/.test(el.tagName.toLowerCase())) {
      const words = el.textContent.trim().split(/\s+/);
      const longest = words.filter((w) => !w.includes('-')).reduce((a, w) => (w.length > a.length ? w : a), '');
      if (longest.length > 3) { const rg = document.createRange(); const tn = [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent.includes(longest)); if (tn) { const i = tn.textContent.indexOf(longest); rg.setStart(tn, i); rg.setEnd(tn, i + longest.length); if (rg.getClientRects().length > 1) out.push(['word-broken', name(el) + ' at "' + longest + '"']); } }
    }
    // 5. children of a grid/flex row that should align but don't (cards with different tops in one row)
    if (el.tagName !== 'LI' && (cs.display === 'grid' || (cs.display === 'flex' && cs.flexDirection === 'row' && cs.flexWrap !== 'nowrap')) && el.children.length >= 3) {
      const kids = [...el.children].filter(vis).filter((k) => getComputedStyle(k).position === 'static' || getComputedStyle(k).position === 'relative');
      const rows = {};
      for (const k of kids) { const kr = k.getBoundingClientRect(); const key = Math.round(kr.top / 30); (rows[key] = rows[key] || []).push(kr); }
      for (const row of Object.values(rows)) if (row.length >= 2) { const hs = row.map((x) => x.height); if (Math.max(...hs) - Math.min(...hs) > 40 && cs.alignItems !== 'start' && cs.display === 'grid' && !/bento|gal/.test(el.className)) out.push(['ragged-row', name(el) + ' heights ' + hs.map(Math.round).join('/')]); }
    }
    // 6. in-flow siblings that overlap
    if (el.children.length >= 2 && cs.display !== 'inline') {
      // Words and inline highlights inside a line of text always overlap a little under tight leading; skip them.
      const inl = (k) => /^inline/.test(getComputedStyle(k).display) && !/btn|chip|tag|eb/.test(typeof k.className === 'string' ? k.className : '');
      const kids = [...el.children].filter(vis).filter((k) => ['static', 'relative'].includes(getComputedStyle(k).position) && !+getComputedStyle(k).marginTop.startsWith('-'));
      for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) {
        if (inl(kids[i]) && inl(kids[j])) continue;
        const a = kids[i].getBoundingClientRect(), b = kids[j].getBoundingClientRect();
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ox > 6 && oy > 6) out.push(['overlap', name(kids[i]) + ' x ' + name(kids[j])]);
      }
    }
  }
  // 7. buttons: one-line label, centred both ways, icon level with the text, not clipped
  const btns = [...document.querySelectorAll('a.btn, button, .btn, [role=button]')].filter(vis).filter((b) => !b.closest('svg'));
  const contentBox = (b) => {
    const rs = [];
    const walk = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3 && c.textContent.trim()) { const rg = document.createRange(); rg.selectNodeContents(c); rs.push(...rg.getClientRects()); } else if (c.nodeType === 1 && vis(c)) { if (c.tagName.toLowerCase() === 'svg' || c.tagName === 'IMG') rs.push(c.getBoundingClientRect()); else walk(c); } } };
    walk(b);
    return rs.filter((r) => r.width > 0 && r.height > 0);
  };
  for (const b of btns) {
    const cs = getComputedStyle(b); const r = b.getBoundingClientRect(); const rs = contentBox(b);
    if (!rs.length) continue;
    const textRects = []; const tw = document.createTreeWalker(b, NodeFilter.SHOW_TEXT); let tn;
    while ((tn = tw.nextNode())) if (tn.textContent.trim()) { const rg = document.createRange(); rg.selectNodeContents(tn); textRects.push(...[...rg.getClientRects()].filter((x) => x.width > 0)); }
    const lines = new Set(textRects.map((x) => Math.round(x.top / 4))).size;
    if (lines > 1) out.push(['button-wraps', name(b)]);
    const L = Math.min(...rs.map((x) => x.left)), R = Math.max(...rs.map((x) => x.right)), T = Math.min(...rs.map((x) => x.top)), B = Math.max(...rs.map((x) => x.bottom));
    if (L < r.left - 1 || R > r.right + 1) out.push(['button-clipped', name(b)]);
    const bl = parseFloat(cs.borderLeftWidth) || 0, br = parseFloat(cs.borderRightWidth) || 0, bt = parseFloat(cs.borderTopWidth) || 0, bb = parseFloat(cs.borderBottomWidth) || 0;
    const left = L - r.left - bl, right = r.right - br - R, top = T - r.top - bt, bottom = r.bottom - bb - B;
    // Only judge buttons whose content is meant to sit in the middle (not a wide block with a left label).
    if (cs.textAlign !== 'left' && cs.justifyContent !== 'space-between' && cs.justifyContent !== 'flex-start' && Math.abs(left - right) > 3 && r.width < 520) out.push(['button-off-centre-x', name(b) + ' ' + Math.round(left) + '/' + Math.round(right)]);
    if (Math.abs(top - bottom) > 3.5 && lines === 1) out.push(['button-off-centre-y', name(b) + ' ' + Math.round(top) + '/' + Math.round(bottom)]);
    const icons = [...b.querySelectorAll('svg')].filter(vis);
    if (icons.length && textRects.length) { const tc = (Math.min(...textRects.map((x) => x.top)) + Math.max(...textRects.map((x) => x.bottom))) / 2; for (const ic of icons) { const ir = ic.getBoundingClientRect(); if (Math.abs((ir.top + ir.bottom) / 2 - tc) > 2.5) out.push(['button-icon-misaligned', name(b)]); } }
  }
  // 8. buttons side by side: same height and same vertical centre
  const groups = new Map();
  for (const b of btns) { const p = b.parentElement; if (!p) continue; (groups.get(p) || groups.set(p, []).get(p)).push(b); }
  for (const [p, bs] of groups) {
    if (bs.length < 2) continue;
    // A row is a run of buttons whose vertical extents overlap (centre buckets split rows at their edges).
    const rows = [];
    for (const r of bs.map((b) => b.getBoundingClientRect()).sort((a, c) => a.top - c.top)) { const row = rows.find((x) => x.some((y) => r.top < y.bottom - 2 && r.bottom > y.top + 2)); if (row) row.push(r); else rows.push([r]); }
    for (const row of rows) if (row.length >= 2) { const hs = row.map((x) => x.height), cs2 = row.map((x) => (x.top + x.bottom) / 2); if (Math.max(...hs) - Math.min(...hs) > 2) out.push(['buttons-uneven', name(p) + ' heights ' + hs.map(Math.round).join('/')]); else if (Math.max(...cs2) - Math.min(...cs2) > 2) out.push(['buttons-misaligned', name(p)]); }
  }
  // 9. fixed canvases (posts, slides): no text past the canvas edge
  for (const cv of document.querySelectorAll('.cv, .di-slide')) {
    const cr = cv.getBoundingClientRect();
    const tw = document.createTreeWalker(cv, NodeFilter.SHOW_TEXT); let t;
    while ((t = tw.nextNode())) {
      if (!t.textContent.trim() || !t.parentElement || !vis(t.parentElement) || t.parentElement.closest('[aria-hidden=true]')) continue;
      const rg = document.createRange(); rg.selectNodeContents(t);
      for (const x of rg.getClientRects()) if (x.width > 0 && (x.left < cr.left - 1 || x.right > cr.right + 1 || x.top < cr.top - 1 || x.bottom > cr.bottom + 1)) { out.push(['off-canvas', name(t.parentElement)]); break; }
    }
  }
  return [...new Map(out.map((o) => [o.join('|'), o])).values()];
};
