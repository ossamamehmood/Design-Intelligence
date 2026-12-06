/**
 * DI motion: reads a design's own animations (CSS animations, transitions and Web Animations), holds them still at
 * any moment, and checks the motion the way a motion designer would.
 *
 *   DIMotion.scan()        → { span, count, loops, reduced, issues, score }  (the motion critic)
 *   DIMotion.seek(t)       → every animation paused at t seconds from the start
 *   DIMotion.release()     → animations play on from where they are
 *   DIMotion.canvas(t, o)  → a canvas of the design at t (needs html-to-image on the page)
 *
 * Animations that follow scrolling, and anything a script draws frame by frame, are left alone: they have no fixed
 * clock to seek.
 */
(function () {
  var list = null;
  var MAX_SPAN = 12;

  function grab() {
    if (list) return list;
    var all = document.getAnimations ? document.getAnimations() : [];
    var t0 = Infinity;
    list = [];
    all.forEach(function (a) {
      if (a.timeline && a.timeline !== document.timeline) return; // scroll-driven
      var s = a.startTime;
      if (s != null && s < t0) t0 = s;
      list.push({ a: a, s: s });
    });
    if (!isFinite(t0)) t0 = 0;
    list.forEach(function (x) {
      x.s = x.s == null ? 0 : (x.s - t0) / 1000;
      var tm = x.a.effect ? x.a.effect.getComputedTiming() : {};
      x.loop = tm.iterations === Infinity;
      x.amb = x.loop || Number(tm.iterations) > 1; // a repeating drift or pulse, not an entrance
      x.iter = (Number(tm.duration) || 0) / 1000;
      x.end = x.s + (x.loop ? (Number(tm.delay) || 0) / 1000 + x.iter : (Number(tm.endTime) || 0) / 1000);
      x.a.pause();
    });
    return list;
  }

  /** How long the motion runs: the last finite animation's end, or one cycle of the longest loop. */
  function span() {
    var l = grab();
    var s = 0;
    l.forEach(function (x) { if (x.end > s) s = x.end; });
    return Math.min(MAX_SPAN, s);
  }

  function seek(t) {
    grab().forEach(function (x) {
      try { x.a.currentTime = Math.max(0, (t - x.s) * 1000); } catch (e) { /* a finished transition can refuse */ }
    });
  }

  function release() {
    if (!list) return;
    list.forEach(function (x) { try { x.a.play(); } catch (e) {} });
    list = null;
  }

  function visible(el) {
    var cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') return false;
    for (var n = el; n && n.nodeType === 1; n = n.parentElement) if (Number(getComputedStyle(n).opacity) < 0.2) return false;
    var r = el.getBoundingClientRect();
    return r.width > 2 && r.height > 2;
  }

  function texts() {
    return [].slice.call(document.body.querySelectorAll('h1,h2,h3,h4,h5,h6,p,a,button,li,span,label,small,strong,em,figcaption,blockquote,dt,dd,div')).filter(function (el) {
      if (el.closest('[data-di-ui],[aria-hidden="true"],svg,script,style')) return false;
      return [].some.call(el.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim().length > 1; });
    });
  }

  function quote(el) {
    var t = (el.textContent || '').trim().replace(/\s+/g, ' ');
    return '"' + (t.length > 36 ? t.slice(0, 34) + '…' : t) + '"';
  }

  /** The frame a video shows: a fixed-size design is its own frame, a scrolling page is its first screen. */
  function frame() {
    if (window.__diFrame) return window.__diFrame; // the Studio knows the format's size
    var w = document.documentElement.scrollWidth, h = document.documentElement.scrollHeight;
    return { w: w, h: Math.min(h, Math.max(innerHeight, Math.round(w * 9 / 16))) };
  }

  /** Text inside the frame that sticks out of it or out of a box that clips it. */
  function cutoffs(f) {
    var out = [];
    // A page that scrolls goes on below the first screen, so its bottom edge is a fold, not a cut.
    var scrolls = document.documentElement.scrollHeight > f.h + 40;
    // Text riding a loop (a logo ticker, a marquee) slides behind its clip on purpose.
    var loops = grab().filter(function (x) { return x.loop && x.a.effect && x.a.effect.target && x.a.effect.target.nodeType === 1; }).map(function (x) { return x.a.effect.target; });
    texts().forEach(function (el) {
      if (!visible(el)) return;
      if (loops.some(function (t) { return t.contains(el); })) return;
      var r = el.getBoundingClientRect();
      var top = r.top + scrollY, left = r.left + scrollX;
      if (top > f.h || top + r.height < 0) return; // below the frame: not in the video
      if (left < -2 || left + r.width > f.w + 2 || (top < -2) || (!scrolls && top + r.height > f.h + 2 && top < f.h - 4 && r.height < f.h * 0.6)) { out.push({ el: el, why: 'frame' }); return; }
      for (var n = el.parentElement; n && n !== document.body; n = n.parentElement) {
        var cs = getComputedStyle(n);
        if (cs.overflow === 'visible' && cs.clipPath === 'none') continue;
        var b = n.getBoundingClientRect();
        if (r.left < b.left - 2 || r.right > b.right + 2 || r.top < b.top - 2 || r.bottom > b.bottom + 2) { out.push({ el: el, why: 'box' }); return; }
      }
    });
    return out;
  }

  /** Pairs of different text blocks whose lines overlap. */
  function collisions(f) {
    var boxes = [];
    texts().forEach(function (el) {
      if (!visible(el)) return;
      var r = el.getBoundingClientRect();
      if (r.top + scrollY > f.h) return;
      boxes.push({ el: el, r: r });
    });
    var hits = [];
    for (var i = 0; i < boxes.length; i++) for (var j = i + 1; j < boxes.length; j++) {
      var a = boxes[i], b = boxes[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      var w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      var h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w <= 0 || h <= 0) continue;
      var small = Math.min(a.r.width * a.r.height, b.r.width * b.r.height);
      if (w * h > small * 0.25) hits.push([a.el, b.el]);
    }
    return hits;
  }

  function hasReducedMotion() {
    var found = false;
    [].forEach.call(document.styleSheets, function (s) {
      try { [].forEach.call(s.cssRules || [], function (r) { if (r.media && /prefers-reduced-motion/.test(r.media.mediaText)) found = true; }); } catch (e) { /* cross-origin sheet */ }
    });
    if (!found) [].forEach.call(document.scripts, function (s) { var t = s.textContent || ''; if (/prefers-reduced-motion/.test(t) && !/DIMotion|data-di-/.test(t)) found = true; });
    return found;
  }

  function hasPause() {
    return [].some.call(document.querySelectorAll('button,[role=button]'), function (b) {
      return /pause|stop motion|stop animation/i.test((b.getAttribute('aria-label') || '') + ' ' + (b.textContent || ''));
    });
  }

  var LAYOUT = /^(width|height|top|left|right|bottom|margin.*|padding.*|font-size)$/;

  function scan() {
    var l = grab();
    var S = span();
    var f = frame();
    var issues = [];
    var add = function (sev, rule, msg) { issues.push({ sev: sev, rule: rule, msg: msg }); };
    if (!l.length) {
      release();
      return { span: 0, count: 0, loops: 0, reduced: hasReducedMotion(), issues: [], score: 100, frame: f };
    }
    // The settled state: what a viewer reads once the motion is done.
    seek(S);
    var endCut = cutoffs(f);
    endCut.slice(0, 3).forEach(function (c) {
      add('serious', 'motion-cutoff', 'When the motion settles, ' + quote(c.el) + (c.why === 'frame' ? ' runs past the edge of the frame.' : ' is cut off by the box around it.') + ' Move it inside or let the box grow.');
    });
    // Text that animates but never becomes visible.
    var hidden = 0, firstHidden = null;
    l.forEach(function (x) {
      var el = x.a.effect && x.a.effect.target;
      if (!el || el.nodeType !== 1 || el.closest('[aria-hidden="true"],[data-di-ui]')) return;
      if (!(el.textContent || '').trim()) return;
      var r = el.getBoundingClientRect();
      if (r.top + scrollY > f.h) return;
      if (Number(getComputedStyle(el).opacity) < 0.2 && !x.loop) { hidden++; firstHidden = firstHidden || el; }
    });
    if (hidden) add('serious', 'motion-hidden', hidden + ' animated text element' + (hidden > 1 ? 's end' : ' ends') + ' invisible (' + quote(firstHidden) + '). An entrance must finish fully visible.');
    // Mid-motion: collisions that are not there at the end and last more than one sample.
    var endPairs = collisions(f).length;
    var busiest = 0, streak = 0, worst = 0, shown = null;
    var samples = [0.1, 0.25, 0.4, 0.55, 0.7, 0.85];
    samples.forEach(function (p) {
      var t = S * p;
      seek(t);
      var moving = l.filter(function (x) { return t >= x.s && t <= x.end && !x.amb; }).length;
      if (moving > busiest) busiest = moving;
      var c = collisions(f);
      if (c.length > endPairs) { streak++; if (streak > worst) { worst = streak; shown = c[0]; } } else streak = 0;
    });
    if (worst >= 2 && shown) add('moderate', 'motion-collide', quote(shown[0]) + ' and ' + quote(shown[1]) + ' pass over each other for part of the animation. Stagger them or move along different paths.');
    if (busiest > 12) add('minor', 'motion-busy', busiest + ' things move at the same moment. Pick one signature move and keep the rest still or quieter.');
    if (!hasReducedMotion()) add('moderate', 'motion-reduced', 'No reduced-motion version. Add @media (prefers-reduced-motion: reduce) that shows the final frame with no movement.');
    var loops = l.filter(function (x) { return x.loop && x.iter >= 5; }).length;
    if (loops && !hasPause()) add('minor', 'motion-pause', 'A loop runs longer than 5 seconds with no pause button. Add one.');
    var firstScreen = l.filter(function (x) {
      var el = x.a.effect && x.a.effect.target;
      return el && el.nodeType === 1 && !x.amb && el.getBoundingClientRect().top + scrollY < f.h;
    });
    var lastIn = 0;
    firstScreen.forEach(function (x) { if (x.end > lastIn) lastIn = x.end; });
    if (lastIn > 3.5) add('minor', 'motion-slow', 'The first screen takes ' + lastIn.toFixed(1) + ' s to finish arriving. Keep entrances under about 2.5 s so nobody waits to read.');
    var layout = 0;
    l.forEach(function (x) {
      try {
        var kf = x.a.effect && x.a.effect.getKeyframes ? x.a.effect.getKeyframes() : [];
        if (kf.some(function (k) { return Object.keys(k).some(function (p) { return LAYOUT.test(p); }); })) layout++;
      } catch (e) {}
    });
    if (layout) add('minor', 'motion-layout', layout + ' animation' + (layout > 1 ? 's move' : ' moves') + ' layout (width, height, top, margin...). Animate transform and opacity instead so it stays smooth.');
    seek(S);
    release();
    var score = 100;
    issues.forEach(function (i) { score -= i.sev === 'serious' ? 25 : i.sev === 'moderate' ? 10 : 4; });
    return { span: S, count: l.length, loops: l.filter(function (x) { return x.loop; }).length, reduced: hasReducedMotion(), issues: issues, score: Math.max(0, score), frame: f };
  }

  /** The design at t seconds, drawn on a canvas of `o.width` x `o.height` (html-to-image does the drawing). */
  function canvas(t, o) {
    seek(t);
    var H = window.htmlToImage;
    var f = frame();
    return H.toCanvas(document.body, {
      width: f.w,
      height: f.h,
      canvasWidth: o.width,
      canvasHeight: o.height,
      pixelRatio: 1,
      cacheBust: false,
      fontEmbedCSS: o.fontCss,
      backgroundColor: getComputedStyle(document.body).backgroundColor,
      imagePlaceholder: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
      filter: function (n) { return !(n.tagName === 'SCRIPT' || (n.hasAttribute && n.hasAttribute('data-di-ui'))); },
    });
  }

  window.DIMotion = { scan: scan, seek: seek, release: release, canvas: canvas, span: span, frame: frame, grab: grab };
})();
