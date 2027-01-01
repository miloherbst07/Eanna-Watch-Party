/* Éanna Watch Party 3D kit: real 3D logos (Blender renders, there and back), 3D letters for any text, shared camera sway.
   window.WP3D.logo(name, short, uploadedSrc, isEanna) -> html    WP3D.text(el, 'ANY TEXT', px, 'w'|'o', opts) */
(function () {
  'use strict';
  var me = document.currentScript && document.currentScript.src || '', BASE = me.replace(/wp3d\.js.*$/, '') + 'assets/3d/';
  var MAP = [['sligo', /sligo/], ['celtics', /limerick celtics|\bceltics\b/], ['eagles', /eagles/], ['belfast', /belfast|^star$/], ['ballincollig', /ballincol/], ['boyne', /boyne|drogheda/],
    ['brunell', /brunell/], ['glanmire', /glanmire/], ['killester', /killester/], ['neptune', /neptune/], ['vincents', /vincent/], ['tralee', /tralee/], ['tullamore', /tullamore/],
    ['ucc', /\bucc\b|demons/], ['ucd', /\bucd\b|\bmarian\b/], ['templeogue', /templeogue/]];
  function keyFor(name, short) {
    var a = [name, short].map(function (s) { return String(s || '').toLowerCase().trim(); });
    for (var j = 0; j < 2; j++) for (var i = 0; i < MAP.length; i++) if (a[j] && MAP[i][1].test(a[j])) return MAP[i][0];
    return '';
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  /* smooth turn: 91 pictures = half the 6 s turn, one per video frame (ball: 60 = one spin in 2 s). Keys not in SMOOTH still use the old 24-picture sheets. */
  var SMOOTH = /*SMOOTH*/{ ball: 1, ballincollig: 1, eanna: 1, griffith: 1, league: 1, upmc: 1 }/*END*/, tick = 0, t0 = 0;
  var WIDE = { griffith: 1, upmc: 1, league: 1 };   // wide logos turn less so the words stay readable
  function pos(ph, k) {
    var t = tick / 30 + ph, n = tick + Math.round(ph * 30), f;
    if (SMOOTH[k]) { if (k === 'ball') f = n % 60; else { f = n % 180; if (f > 90) f = 180 - f; } return (f % 10) * 100 / 9 + '% ' + Math.floor(f / 10) * 100 / (k === 'ball' ? 5 : 9) + '%'; }
    f = k === 'ball' ? Math.floor(t * 12) % 24 : Math.round(11.5 - (WIDE[k] ? 5.5 : 11.5) * Math.cos(t * Math.PI * 2 / 6)); return (f % 6) * 20 + '% ' + Math.floor(f / 6) * 33.3333 + '%';
  }
  function sprite(key, ph, cls, big) {
    var f = (key === 'ball' ? '' : 'logo-') + key + (SMOOTH[key] ? (big ? '-b' : '-s') : '');
    return '<i class="l3d ' + (cls || '') + '" data-ph="' + ph + '" data-k="' + key + '" style="background-image:url(\'' + BASE + f + '.webp\');' + (SMOOTH[key] ? 'background-size:1000% ' + (key === 'ball' ? 600 : 1000) + '%;' : '') + 'background-position:' + pos(ph, key) + '"></i>';
  }
  function logo(name, short, src, isEanna) {
    if (isEanna) return sprite('eanna', 0, 'ea');
    var k = keyFor(name, short); if (k) return sprite(k, 1.5);
    if (!src) return '';
    var s = '<span class="u3d">'; for (var i = 7; i >= 0; i--) s += '<img src="' + esc(src) + '" alt="" style="--i:' + i + '"' + (i ? ' class="bk"' : '') + '>';
    return s + '</span>';   // a logo with no 3D model: stacked copies turned in 3D space
  }
  /* one step per video frame: small timing wobbles never skip or repeat a picture; after a real pause it catches up */
  (function f(now) {
    requestAnimationFrame(f); if (!now) return; if (!t0) t0 = now;
    var want = (now - t0) * 30 / 1000, was = tick; if (want - tick > 2.5) tick = Math.round(want); else if (want - tick >= .4) tick++;
    if (tick !== was) [].forEach.call(document.querySelectorAll('.l3d'), function (e) { var p = pos(+e.dataset.ph, e.dataset.k); if (e._p !== p) { e._p = p; e.style.backgroundPosition = p; } });
  })();

  /* ---- letters: px = height of a capital letter ---- */
  var CAP = .52;
  function text(el, str, px, col, o) {
    var M = window.WP_GLYPHS; o = o || {}; if (!el) return 0; str = String(str == null ? '' : str).toUpperCase();
    var old = el._t || '', same = el._s === px + col && old.length === str.length; if (same && old === str) return el._w;
    if (!M || [].some.call(str, function (c) { return c !== ' ' && !M.g[c]; })) { el.textContent = str; el.style.font = '400 ' + Math.round(px * 1.36) + 'px/1.05 Anton,Impact,sans-serif'; el._t = str; el._s = px + col; return 0; }
    var cap = px; px = px / CAP; var k = px / M.p, H = M.h * k, x = 0, html = '';
    el.style.font = '';
    [].forEach.call(str, function (c, i) {
      if (c === ' ') { x += px * .24; return; }
      var g = M.g[c], digit = o.tab && /\d/.test(c), a = (digit ? .325 : g[3]) * px, dx = digit ? (.325 - g[3]) / 2 * px : 0, ch = same && old[i] === c;
      html += '<i class="g3' + (o.still || ch ? '' : (same ? ' flip' : ' rise')) + '" style="left:' + (x + dx + g[4] * px).toFixed(1) + 'px;width:' + (g[2] * k).toFixed(1) + 'px;height:' + H.toFixed(1) + 'px;--n:' + i +
        ';background:url(\'' + BASE + 'font-' + col + '.webp\') ' + (-g[0] * k).toFixed(2) + 'px ' + (-g[1] * k).toFixed(2) + 'px/' + (M.W * k).toFixed(2) + 'px ' + (M.H * k).toFixed(2) + 'px"></i>';
      x += a;
    });
    el.innerHTML = '<span class="t3" style="width:' + x.toFixed(1) + 'px;height:' + (cap * 1.08).toFixed(1) + 'px"><span class="t3i" style="top:' + (-(M.top - CAP) * px).toFixed(1) + 'px">' + html + '</span></span>';
    el._t = str; el._s = cap + col; el._w = x; return x;
  }
  function fitText(el, str, max, box, col, o) { var w = width(str, max); text(el, str, w > box ? Math.floor(max * box / w) : max, col, o); }
  function width(str, px) { var M = window.WP_GLYPHS, x = 0; if (!M) return 0; [].forEach.call(String(str).toUpperCase(), function (c) { x += c === ' ' ? .24 : (M.g[c] || [0, 0, 0, .3])[3]; }); return x * px / CAP; }

  /* ---- camera sway: --u runs -1..1 in step with the arena video ---- */
  function sway(video, secs) {
    (function f() { var t = video && video.readyState > 1 ? video.currentTime : performance.now() / 1000; document.body.style.setProperty('--u', (-Math.cos(Math.PI * 2 * t / (video && video.duration > 1 ? video.duration : secs))).toFixed(4)); requestAnimationFrame(f); })();
  }
  window.WP3D = { logo: logo, sprite: sprite, text: text, fit: fitText, width: width, sway: sway, keyFor: keyFor, base: BASE };
})();
