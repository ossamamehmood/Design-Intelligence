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
    // 2. off the page
    if (r.right > W + 2 && cs.position !== 'fixed') out.push(['off-page', name(el) + ' right=' + Math.round(r.right)]);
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
      const kids = [...el.children].filter(vis).filter((k) => ['static', 'relative'].includes(getComputedStyle(k).position) && !+getComputedStyle(k).marginTop.startsWith('-'));
      for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) {
        const a = kids[i].getBoundingClientRect(), b = kids[j].getBoundingClientRect();
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ox > 6 && oy > 6) out.push(['overlap', name(kids[i]) + ' x ' + name(kids[j])]);
      }
    }
  }
  return [...new Map(out.map((o) => [o.join('|'), o])).values()];
};
