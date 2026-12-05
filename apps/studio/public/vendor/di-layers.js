/*
 * DI layers: reads a rendered design and returns exact, app-neutral layers for Figma, SVG, Photoshop and Illustrator.
 *   - every colour normalised to [r,g,b,a] (themes use oklch and color-mix, which design apps cannot read)
 *   - text split into the rows the browser actually drew, each with its baseline, so nothing re-wraps
 *   - ::before/::after content (step numbers, quote marks, eyebrow bars) turned into real layers
 *   - photos cropped like object-fit and baked into embedded images; gradients, textures and masks rasterised
 * Loaded into the preview on demand: DILayers.extract({selector}) -> Promise<{title, pages:[...]}>.
 */
(function () {
  'use strict';
  var cv = document.createElement('canvas');
  cv.width = cv.height = 1;
  var cx = cv.getContext('2d', { willReadFrequently: true });
  var colorCache = {};
  function color(s) {
    if (!s || s === 'transparent' || s === 'none') return null;
    if (colorCache[s] !== undefined) return colorCache[s];
    cx.clearRect(0, 0, 1, 1);
    cx.fillStyle = 'rgba(0,0,0,0)';
    cx.fillStyle = s;
    cx.fillRect(0, 0, 1, 1);
    var d = cx.getImageData(0, 0, 1, 1).data;
    var v = d[3] ? [d[0], d[1], d[2], Math.round((d[3] / 255) * 1000) / 1000] : null;
    colorCache[s] = v;
    return v;
  }
  function r2(v) { return Math.round(v * 100) / 100; }

  var GENERIC = { 'sans-serif': 'Arial', serif: 'Times New Roman', monospace: 'Courier New', 'system-ui': 'Inter', 'ui-sans-serif': 'Inter', 'ui-serif': 'Georgia', 'ui-monospace': 'Courier New', cursive: 'Comic Sans MS', fantasy: 'Impact', '-apple-system': 'Inter', blinkmacsystemfont: 'Inter' };
  var famCache = {};
  function family(stack) {
    if (famCache[stack]) return famCache[stack];
    var parts = stack.split(',').map(function (f) { return f.trim().replace(/^["']|["']$/g, ''); }).filter(Boolean);
    var pick = null;
    for (var i = 0; i < parts.length && !pick; i++) {
      var g = GENERIC[parts[i].toLowerCase()];
      if (g) { pick = g; break; }
      try { if (document.fonts && document.fonts.check('16px "' + parts[i] + '"')) pick = parts[i]; } catch (e) { /* bad name */ }
    }
    famCache[stack] = pick || parts[0] || 'Arial';
    return famCache[stack];
  }
  var metricCache = {};
  function ascent(cs) {
    var key = cs.fontStyle + '|' + cs.fontWeight + '|' + cs.fontSize + '|' + cs.fontFamily;
    if (metricCache[key]) return metricCache[key];
    cx.font = (cs.fontStyle === 'italic' ? 'italic ' : '') + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    var m = cx.measureText('Hg');
    var size = parseFloat(cs.fontSize);
    var a = m.fontBoundingBoxAscent || size * 0.8, d = m.fontBoundingBoxDescent || size * 0.2;
    metricCache[key] = { a: a, d: d };
    return metricCache[key];
  }

  function visible(el, cs) {
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.02) return false;
    if (cs.clip === 'rect(0px, 0px, 0px, 0px)' || /inset\(50%\)/.test(cs.clipPath)) return false;
    return true;
  }
  function radius(cs, w, h) {
    var lim = Math.min(w, h) / 2;
    return ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomRightRadius', 'borderBottomLeftRadius'].map(function (k) {
      var v = cs[k].split(' ')[0];
      var n = /%$/.test(v) ? (parseFloat(v) / 100) * w : parseFloat(v) || 0;
      return r2(Math.min(n, lim));
    });
  }
  function borders(cs) {
    var out = {}, any = false;
    ['Top', 'Right', 'Bottom', 'Left'].forEach(function (s) {
      var w = parseFloat(cs['border' + s + 'Width']) || 0;
      var c = color(cs['border' + s + 'Color']);
      if (w > 0 && c && cs['border' + s + 'Style'] !== 'none' && cs['border' + s + 'Style'] !== 'hidden') { out[s[0].toLowerCase()] = { w: r2(w), c: c }; any = true; }
    });
    return any ? out : null;
  }
  function splitTop(s) {
    var out = [], depth = 0, cur = '';
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (ch === ',' && !depth) { out.push(cur.trim()); cur = ''; } else cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }
  function shadows(cs) {
    if (!cs.boxShadow || cs.boxShadow === 'none') return [];
    return splitTop(cs.boxShadow).map(function (s) {
      var inset = /\binset\b/.test(s);
      s = s.replace(/\binset\b/, '');
      var cm = s.match(/(?:[a-z-]+\([^)]*\)|#[0-9a-f]{3,8})/i);
      var c = color(cm ? cm[0] : 'rgba(0,0,0,.2)');
      var nums = (cm ? s.replace(cm[0], '') : s).match(/-?[\d.]+px/g) || [];
      var n = nums.map(parseFloat);
      return { x: n[0] || 0, y: n[1] || 0, blur: n[2] || 0, spread: n[3] || 0, c: c, inset: inset };
    }).filter(function (s) { return s.c && s.c[3] > 0.01; });
  }
  function textColor(cs) {
    var fill = cs.webkitTextFillColor;
    var c = color(fill && fill !== cs.color ? fill : cs.color);
    if ((!c || c[3] < 0.05) && /text/.test(cs.webkitBackgroundClip || cs.backgroundClip || '')) {
      var m = cs.backgroundImage.match(/(?:rgba?|oklch|oklab|lab|lch|hsla?|color)\([^)]*\)|#[0-9a-f]{3,8}/i);
      c = color(m ? m[0] : '#000');
    }
    return c;
  }
  function transformText(t, tr) {
    if (tr === 'uppercase') return t.toUpperCase();
    if (tr === 'lowercase') return t.toLowerCase();
    if (tr === 'capitalize') return t.replace(/(^|\s)(\S)/g, function (m, a, b) { return a + b.toUpperCase(); });
    return t;
  }

  // ::before/::after content becomes a real span with the pseudo's computed style, for the duration of the read.
  var ROMAN = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']];
  function counterText(n, style) {
    style = (style || 'decimal').trim();
    if (style === 'decimal-leading-zero') return (n < 10 ? '0' : '') + n;
    if (/roman/.test(style)) { var s = '', v = n; ROMAN.forEach(function (p) { while (v >= p[0]) { s += p[1]; v -= p[0]; } }); return style === 'upper-roman' ? s.toUpperCase() : s; }
    if (/alpha|latin/.test(style)) { var ch = String.fromCharCode(96 + ((n - 1) % 26) + 1); return /upper/.test(style) ? ch.toUpperCase() : ch; }
    if (style === 'none') return '';
    return String(n);
  }
  function contentText(content, el) {
    if (!content || content === 'none' || content === 'normal') return null;
    var out = '', re = /"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|counters?\(([^)]*)\)|attr\(([^)]*)\)|url\([^)]*\)/g, m, any = false;
    while ((m = re.exec(content))) {
      any = true;
      if (m[1] !== undefined || m[2] !== undefined) out += (m[1] !== undefined ? m[1] : m[2]).replace(/\\(.)/g, '$1');
      else if (m[3] !== undefined) {
        var args = m[3].split(','), name = args[0].trim(), style = args[args.length > 2 ? 2 : 1];
        var idx = 1, sib = el.previousElementSibling;
        while (sib) { if (sib.tagName === el.tagName) idx++; sib = sib.previousElementSibling; }
        void name;
        out += counterText(idx, args.length > 1 ? style : 'decimal');
      } else if (m[4] !== undefined) out += el.getAttribute(m[4].trim()) || '';
    }
    return any ? out : null;
  }
  function materialize(root) {
    var made = [];
    var all = [root].concat([].slice.call(root.querySelectorAll('*')));
    all.forEach(function (el) {
      if (el.namespaceURI !== 'http://www.w3.org/1999/xhtml' || /^(SCRIPT|STYLE|IMG|INPUT|TEXTAREA|SELECT|BR|HR|VIDEO|CANVAS|IFRAME)$/.test(el.tagName)) return;
      ['::before', '::after'].forEach(function (p) {
        var cs = getComputedStyle(el, p);
        var t = contentText(cs.content, el);
        if (t === null || cs.display === 'none') return;
        var span = document.createElement('span');
        span.setAttribute('data-di-pseudo', p);
        for (var i = 0; i < cs.length; i++) span.style.setProperty(cs[i], cs.getPropertyValue(cs[i]));
        span.style.setProperty('content', 'normal');
        span.textContent = t;
        if (p === '::before') el.insertBefore(span, el.firstChild); else el.appendChild(span);
        el.setAttribute('data-di-np', '');
        made.push(span);
      });
    });
    return function undo() {
      made.forEach(function (s) { var p = s.parentNode; if (p) { p.removeChild(s); p.removeAttribute('data-di-np'); } });
    };
  }

  function loadScript(src) {
    return new Promise(function (ok) {
      if (window.htmlToImage) return ok();
      var s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = ok;
      document.head.appendChild(s);
    });
  }

  // Rasterise one element's own paint (background images, gradients, masks, its border), without its children.
  // Corners of a rounding parent that clips it are baked in; opaque results ship as JPEG to keep exports small.
  function paint(el, w, h, rad, alpha) {
    var H = window.htmlToImage;
    if (!H || w < 1 || h < 1) return Promise.resolve(null);
    var scale = Math.min(1, 2000 / Math.max(w, h));
    return H.toCanvas(el, {
      pixelRatio: scale, skipFonts: true, cacheBust: false, width: Math.ceil(w), height: Math.ceil(h),
      filter: function () { return false; },
      style: { opacity: '1', transform: 'none', margin: '0', boxShadow: 'none', animation: 'none', transition: 'none', position: 'static', inset: 'auto', translate: 'none', rotate: 'none', scale: 'none' },
    }).then(function (src) {
      var rounded = rad && (rad[0] || rad[1] || rad[2] || rad[3]);
      if (!rounded) return alpha ? src.toDataURL('image/png') : src.toDataURL('image/jpeg', 0.9);
      var c = document.createElement('canvas');
      c.width = src.width; c.height = src.height;
      var g = c.getContext('2d');
      g.scale(src.width / w, src.height / h);
      if (g.roundRect) { g.beginPath(); g.roundRect(0, 0, w, h, rad); g.clip(); }
      g.drawImage(src, 0, 0, w, h);
      return c.toDataURL('image/png');
    }).catch(function () { return null; });
  }

  // A photo cropped the way object-fit drew it, clipped to what is visible, corners baked in.
  function bakeImage(img, box, vis, rad) {
    try {
      var nw = img.naturalWidth, nh = img.naturalHeight;
      if (!nw || !nh || vis.w < 1 || vis.h < 1) return null;
      var cs = getComputedStyle(img);
      var fit = cs.objectFit || 'fill';
      var pos = (cs.objectPosition || '50% 50%').split(' ').map(function (v) { return /%$/.test(v) ? parseFloat(v) / 100 : 0.5; });
      var dw = box.w, dh = box.h;
      if (fit === 'cover' || fit === 'contain') {
        var k = fit === 'cover' ? Math.max(box.w / nw, box.h / nh) : Math.min(box.w / nw, box.h / nh);
        dw = nw * k; dh = nh * k;
      } else if (fit === 'none') { dw = nw; dh = nh; }
      var dx = box.x + (box.w - dw) * pos[0], dy = box.y + (box.h - dh) * (pos.length > 1 ? pos[1] : 0.5);
      var scale = Math.min(2, Math.max(1, nw / dw), 4096 / Math.max(vis.w, vis.h));
      var c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(vis.w * scale)); c.height = Math.max(1, Math.round(vis.h * scale));
      var g = c.getContext('2d');
      g.scale(scale, scale);
      var rounded = rad && (rad[0] || rad[1] || rad[2] || rad[3]);
      if (rounded && g.roundRect) { g.beginPath(); g.roundRect(0, 0, vis.w, vis.h, rad); g.clip(); }
      g.drawImage(img, dx - vis.x, dy - vis.y, dw, dh);
      return rounded ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.88);
    } catch (e) { return null; }
  }

  function inter(a, b) {
    var x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
    var w = Math.min(a.x + a.w, b.x + b.w) - x, h = Math.min(a.y + a.h, b.y + b.h) - y;
    return { x: x, y: y, w: Math.max(0, w), h: Math.max(0, h) };
  }

  var SVGNS = 'http://www.w3.org/2000/svg';
  var SVG_PROPS = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'opacity', 'fill-opacity', 'stroke-opacity', 'fill-rule', 'font-family', 'font-size', 'font-weight', 'text-anchor'];
  function hex(c) { return '#' + [c[0], c[1], c[2]].map(function (v) { return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  function svgMarkup(el, w, h) {
    var clone = el.cloneNode(true);
    var src = [el].concat([].slice.call(el.querySelectorAll('*'))), dst = [clone].concat([].slice.call(clone.querySelectorAll('*')));
    src.forEach(function (s, i) {
      var d = dst[i], cs = getComputedStyle(s);
      SVG_PROPS.forEach(function (p) {
        var v = cs.getPropertyValue(p);
        if (!v) return;
        if (p === 'fill' || p === 'stroke') {
          if (v === 'none' || /^url/.test(v)) { if (v === 'none') d.setAttribute(p, 'none'); return; }
          var c = color(v);
          if (!c) { d.setAttribute(p, 'none'); return; }
          d.setAttribute(p, hex(c));
          if (c[3] < 1) d.setAttribute(p + '-opacity', String(c[3] * (parseFloat(cs.getPropertyValue(p + '-opacity')) || 1)));
          return;
        }
        if (p === 'font-family') { if (s.tagName === 'text' || s.tagName === 'tspan') d.setAttribute(p, family(v)); return; }
        if ((p === 'font-size' || p === 'font-weight' || p === 'text-anchor') && !(s.tagName === 'text' || s.tagName === 'tspan')) return;
        if (/-opacity$/.test(p) && d.hasAttribute(p)) return;
        d.setAttribute(p, v);
      });
      d.removeAttribute('class');
      d.removeAttribute('style');
    });
    [].forEach.call(clone.querySelectorAll('use'), function (u) {
      var id = (u.getAttribute('href') || u.getAttribute('xlink:href') || '').replace(/^#/, '');
      var ref = id && document.getElementById(id);
      if (!ref) return;
      var g = document.createElementNS(SVGNS, 'g');
      [].forEach.call(ref.childNodes, function (n) { g.appendChild(n.cloneNode(true)); });
      u.parentNode.replaceChild(g, u);
    });
    clone.setAttribute('xmlns', SVGNS);
    clone.setAttribute('width', String(r2(w)));
    clone.setAttribute('height', String(r2(h)));
    if (!clone.getAttribute('viewBox')) clone.setAttribute('viewBox', '0 0 ' + r2(w) + ' ' + r2(h));
    clone.removeAttribute('aria-hidden');
    return new XMLSerializer().serializeToString(clone);
  }

  function nameOf(el) {
    var s = el.getAttribute('data-di-section') || el.getAttribute('aria-label');
    if (s) return s.slice(0, 60);
    var t = el.tagName.toLowerCase();
    var cls = typeof el.className === 'string' && el.className.trim() ? el.className.trim().split(/\s+/)[0] : '';
    var nice = { h1: 'Heading 1', h2: 'Heading 2', h3: 'Heading 3', h4: 'Heading 4', p: 'Paragraph', a: 'Link', button: 'Button', li: 'List item', ul: 'List', ol: 'List', nav: 'Navigation', header: 'Header', footer: 'Footer', section: 'Section', figure: 'Figure', blockquote: 'Quote', img: 'Image', span: 'Text' }[t] || t;
    return (cls && !/^(cell|fit|wrap|in)$/.test(cls) ? cls.replace(/[-_]/g, ' ') : nice).slice(0, 60);
  }

  function readPage(root) {
    var jobs = [];
    var o = root.getBoundingClientRect();
    var k = root.offsetWidth ? o.width / root.offsetWidth : 1;
    if (!isFinite(k) || k <= 0) k = 1;
    var isDoc = root === document.documentElement;
    function box(r) { return { x: r2((r.left - o.left) / k), y: r2((r.top - o.top) / k), w: r2(r.width / k), h: r2(r.height / k) }; }
    var page = { w: isDoc ? document.documentElement.scrollWidth : r2(o.width / k), h: isDoc ? document.documentElement.scrollHeight : r2(o.height / k) };
    var pageBox = { x: 0, y: 0, w: page.w, h: page.h };

    function text(n, el, cs, clipBox) {
      var raw = n.textContent;
      if (!raw || !raw.trim()) return null;
      var pre = /^(pre|pre-wrap|break-spaces)$/.test(cs.whiteSpace);
      var range = document.createRange();
      var re = pre ? /[^\n]+/g : /\S+/g, m, words = [];
      while ((m = re.exec(raw))) {
        range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
        var rs = range.getClientRects();
        if (!rs.length) continue;
        var a = rs[0], z = rs[rs.length - 1];
        if (!a.width && !a.height) continue;
        words.push({ t: m[0], top: a.top, bottom: a.bottom, left: a.left, right: rs.length > 1 && z.top === a.top ? z.right : a.right, h: a.height });
      }
      if (!words.length) return null;
      var size = parseFloat(cs.fontSize);
      var rows = [], cur = null;
      words.forEach(function (w) {
        if (cur && Math.abs(w.top - cur.top) < Math.max(2, size * 0.45)) { cur.t += ' ' + w.t; cur.right = Math.max(cur.right, w.right); cur.left = Math.min(cur.left, w.left); cur.h = Math.max(cur.h, w.h); }
        else { cur = { t: w.t, top: w.top, left: w.left, right: w.right, h: w.h }; rows.push(cur); }
      });
      var lh = cs.lineHeight === 'normal' ? size * 1.2 : parseFloat(cs.lineHeight);
      var met = ascent(cs);
      var out = rows.map(function (r) {
        var b = box({ left: r.left, top: r.top, width: r.right - r.left, height: r.h });
        var base = b.y + met.a * (b.h / (met.a + met.d || 1));
        return { t: transformText(r.t, cs.textTransform), x: b.x, y: r2(b.y - (lh - b.h) / 2), w: b.w, b: r2(base) };
      });
      var c = textColor(cs);
      if (!c) return null;
      var x0 = Math.min.apply(null, out.map(function (r) { return r.x; }));
      var x1 = Math.max.apply(null, out.map(function (r) { return r.x + r.w; }));
      var y0 = out[0].y, y1 = out[out.length - 1].y + lh;
      if (clipBox && !inter({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, clipBox).w) return null;
      var align = cs.textAlign === 'start' ? (cs.direction === 'rtl' ? 'right' : 'left') : cs.textAlign === 'end' ? (cs.direction === 'rtl' ? 'left' : 'right') : cs.textAlign;
      return {
        type: 'text', name: out[0].t.slice(0, 40), text: out.map(function (r) { return r.t; }).join(' '), rows: out,
        x: r2(x0), y: r2(y0), w: r2(x1 - x0), h: r2(y1 - y0),
        font: family(cs.fontFamily), stack: cs.fontFamily, size: r2(size), weight: Number(cs.fontWeight) || 400, italic: cs.fontStyle === 'italic',
        lh: r2(lh), ls: cs.letterSpacing === 'normal' ? 0 : r2(parseFloat(cs.letterSpacing) || 0), color: c,
        align: align === 'justify' ? 'left' : align, deco: /underline/.test(cs.textDecorationLine) ? 'underline' : /line-through/.test(cs.textDecorationLine) ? 'strike' : null, dir: cs.direction,
      };
    }

    function walk(el, depth, clipBox, clipRad, section) {
      if (depth > 60 || el.hasAttribute('data-di-ui') || el.hasAttribute('data-di-bridge')) return null;
      var tag = el.tagName.toLowerCase();
      if (/^(script|style|template|noscript|link|meta|head|title)$/.test(tag)) return null;
      var cs = getComputedStyle(el);
      if (!visible(el, cs)) return null;
      var r = el.getBoundingClientRect();
      var b = box(r);
      if ((b.w <= 1 && b.h <= 1) || (el.classList && el.classList.contains('skip'))) return null;
      var visBox = clipBox ? inter(b, clipBox) : b;
      if (cs.position !== 'fixed' && (!visBox.w || !visBox.h) && cs.overflow !== 'visible') return null;
      var sec = el.getAttribute('data-di-section');
      var node = {
        type: 'frame', name: nameOf(el), tag: tag, x: b.x, y: b.y, w: b.w, h: b.h,
        fill: color(cs.backgroundColor), radius: radius(cs, b.w, b.h), border: borders(cs),
        opacity: r2(Number(cs.opacity)), shadows: shadows(cs), clip: !/visible/.test(cs.overflow) && el !== root && el !== document.body,
        section: sec || null, children: [],
      };
      if (tag === 'svg') {
        node.type = 'svg';
        try { node.svg = svgMarkup(el, b.w, b.h); } catch (e) { return null; }
        return node;
      }
      if (tag === 'img') {
        node.type = 'image';
        var ib = { x: b.x + (parseFloat(cs.paddingLeft) || 0), y: b.y + (parseFloat(cs.paddingTop) || 0), w: b.w, h: b.h };
        var vis = clipBox ? inter(ib, clipBox) : ib;
        if (!vis.w || !vis.h) return null;
        var full = clipBox && Math.abs(vis.w - clipBox.w) < 2 && Math.abs(vis.h - clipBox.h) < 2;
        var rad = node.radius.some(Boolean) ? node.radius : full && clipRad ? clipRad : null;
        var baked = el.complete ? bakeImage(el, ib, vis, rad) : null;
        node.x = vis.x; node.y = vis.y; node.w = vis.w; node.h = vis.h;
        node.radius = rad || [0, 0, 0, 0];
        node.src = baked || el.currentSrc || el.src;
        node.baked = !!baked;
        node.alt = el.getAttribute('alt') || '';
        return node;
      }
      var bg = cs.backgroundImage !== 'none' || (cs.maskImage && cs.maskImage !== 'none') || (cs.webkitMaskImage && cs.webkitMaskImage !== 'none');
      if (bg && !/text/.test(cs.webkitBackgroundClip || cs.backgroundClip || '')) {
        var own = node.radius.some(Boolean) ? node.radius : null;
        var fills = clipBox && Math.abs(visBox.w - clipBox.w) < 2 && Math.abs(visBox.h - clipBox.h) < 2;
        var prad = own || (fills ? clipRad : null);
        var alpha = !!prad || (cs.maskImage && cs.maskImage !== 'none') || (cs.webkitMaskImage && cs.webkitMaskImage !== 'none') || !(node.fill && node.fill[3] === 1) && /transparent|\/\s*0?\.\d|rgba\([^)]*,\s*0?\.?\d*\)|\b0\)/.test(cs.backgroundImage);
        jobs.push(paint(el, r.width / k, r.height / k, prad, alpha).then(function (url) { if (url) { node.paint = url; if (prad) node.radius = prad; } }));
      }
      var myClip = clipBox;
      var myRad = clipRad;
      if (node.clip) { myClip = clipBox ? inter(b, clipBox) : b; myRad = node.radius.some(Boolean) ? node.radius : null; }
      var closed = (tag === 'details' && !el.open) || cs.contentVisibility === 'hidden';
      [].forEach.call(el.childNodes, function (c) {
        if (closed && !(c.nodeType === 1 && c.tagName === 'SUMMARY')) return;
        if (c.nodeType === 3) { var t = text(c, el, cs, myClip); if (t) node.children.push(t); }
        else if (c.nodeType === 1) { var kid = walk(c, depth + 1, myClip, myRad, sec || section); if (kid) node.children.push(kid); }
      });
      if (tag === 'input' || tag === 'textarea') {
        var v = el.value || el.getAttribute('placeholder') || '';
        if (v) node.children.push({ type: 'text', name: v.slice(0, 40), text: v, rows: [{ t: v, x: r2(b.x + (parseFloat(cs.paddingLeft) || 0)), y: b.y, w: b.w, b: r2(b.y + b.h / 2 + parseFloat(cs.fontSize) * 0.35) }], x: b.x, y: b.y, w: b.w, h: b.h, font: family(cs.fontFamily), stack: cs.fontFamily, size: parseFloat(cs.fontSize), weight: Number(cs.fontWeight) || 400, italic: false, lh: b.h, ls: 0, color: color(el.value ? cs.color : '#888') || [136, 136, 136, 1], align: 'left' });
      }
      return node;
    }

    var tree = walk(root, 0, isDoc ? null : pageBox, null, null);
    if (!tree) tree = { type: 'frame', name: 'Page', x: 0, y: 0, w: page.w, h: page.h, children: [] };
    var fill = isDoc ? color(getComputedStyle(document.body).backgroundColor) || color(getComputedStyle(document.documentElement).backgroundColor) || [255, 255, 255, 1] : tree.fill || [255, 255, 255, 1];
    tree.x = 0; tree.y = 0; tree.w = page.w; tree.h = page.h; tree.clip = true;
    return Promise.all(jobs).then(function () { return { name: '', width: Math.ceil(page.w), height: Math.ceil(page.h), fill: fill, root: tree }; });
  }

  function extract(opts) {
    opts = opts || {};
    var roots = opts.selector ? [].slice.call(document.querySelectorAll(opts.selector)) : [document.documentElement];
    if (opts.index !== undefined && opts.selector) roots = roots.slice(opts.index, opts.index + 1);
    if (!roots.length) return Promise.reject(new Error('Nothing to export'));
    var freeze = document.createElement('style');
    freeze.setAttribute('data-di-ui', '');
    freeze.textContent = '*,*::before,*::after{transition:none!important;animation-timeline:auto!important;animation-duration:0s!important;animation-delay:0s!important;animation-iteration-count:1!important;caret-color:transparent!important}[data-di-np]::before,[data-di-np]::after{content:none!important}';
    var sx = window.scrollX, sy = window.scrollY;
    window.scrollTo(0, 0);
    document.head.appendChild(freeze);
    document.documentElement.classList.add('di-still');
    var undo = materialize(opts.selector ? roots[0].parentElement || document.body : document.body);
    var ready = opts.origin ? loadScript(opts.origin + '/vendor/html-to-image.js') : Promise.resolve();
    var finish = function () { undo(); freeze.remove(); document.documentElement.classList.remove('di-still'); window.scrollTo(sx, sy); };
    return ready.then(function () {
      var pages = [];
      return roots.reduce(function (p, el, i) {
        return p.then(function () { return readPage(el).then(function (pg) { pg.name = roots.length > 1 ? 'Slide ' + (i + 1) : document.title || 'Design'; pages.push(pg); }); });
      }, Promise.resolve()).then(function () { finish(); return { title: document.title, pages: pages }; });
    }, function (e) { finish(); throw e; }).catch(function (e) { finish(); throw e; });
  }

  window.DILayers = { extract: extract, color: color };
})();
