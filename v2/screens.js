/* Éanna Watch Party v2 — full-screen wait screens. Same data as the control panel (shared.js Bus):
   WP2_MODE = 'soon' (Starting Soon countdown) | 'break' (BRB / Timeout / quarter break / Halftime, picked from the game state) | 'final' (Full time). */
(function () {
  'use strict';
  var E = window.EWP, MODE = window.WP2_MODE || 'break';
  var params = new URLSearchParams(location.search);
  var S = E.mergeDefaults(null, E.DEFAULT_SETTINGS), A = E.clone(E.DEFAULT_ASSETS), G = E.normaliseGame(null, S);
  var CACHE = 'eanna_wp_overlay_cache';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return E.esc(s == null ? '' : String(s)); }

  /* ---------- background layers ---------- */
  function rep(word, n) { var s = ''; for (var i = 0; i < n; i++) s += '<span>' + word + '</span>'; return s + s; }
  var court = '<svg class="L" id="court" viewBox="0 0 1920 1080">' +
    '<path class="ln o" d="M60 1080 L560 330 L1360 330 L1860 1080"/>' +
    '<path class="ln p" d="M770 330 L700 700 L1220 700 L1150 330"/>' +
    '<path class="ln p" d="M700 700 A260 90 0 0 0 1220 700"/>' +
    '<path class="ln o" d="M380 330 L320 520 Q960 1080 1600 520 L1540 330"/>' +
    '<ellipse class="ln p" cx="960" cy="1080" rx="320" ry="90"/></svg>';
  var bgHTML = '<div class="L" id="bg"></div><div class="L" id="carbon"></div>' +
    '<div class="L"><div class="wall w1">' + rep('ÉANNA', 6) + '</div><div class="wall w2">' + rep('SUPER LEAGUE', 4) + '</div>' +
    '<div class="wall w3">' + rep('WATCH PARTY', 4) + '</div><div class="wall w4">' + rep('ÉANNA', 6) + '</div></div>' + court +
    '<div class="L"><div class="beam"></div><div class="beam b2"></div></div>';
  var fgHTML = '<div class="L" id="grain"></div><div class="L" id="vig"></div>';
  var labelHTML = '<div id="label" class="inL d1"><span class="live"><span class="dot"></span><b>ÉANNA</b></span><i></i><span id="lblMid">Watch Party</span><i></i><span>26/27</span></div>';
  var footHTML = '<div id="foot" class="in d6"><div id="tick"><div class="lab" id="tickLab">Follow us</div><div class="win"><div class="track" id="track"></div></div></div>' +
    '<div id="spons"><div class="cap">Partners</div><img src="assets/griffith-college-white.png" alt="Griffith College"><img src="assets/upmc-ssc-white.png" alt="UPMC Sports Surgery Clinic"></div></div>';
  var crestHTML = '<div class="crest3d inS d2"><div class="glow"></div><div class="ring"></div><div class="ring r2"></div>' +
    '<div class="spr"></div><img src="assets/crest-dark.png" alt="Éanna crest" class="fb"></div>';

  var main = '';
  if (MODE === 'soon') {
    main = '<div id="soon">' + crestHTML + '<div class="right"><div class="eyebrow in d2" id="cdSub"></div>' +
      '<div class="stack in d3" id="cdTitleW"></div><div id="cdTime" class="in d4">2:00</div><div id="match" class="in d5"></div></div></div>';
  } else if (MODE === 'final') {
    main = '<div id="fin"><div class="top"><div class="eyebrow in d2" id="finEyebrow"></div><div class="stack in d3" id="finTitle"></div></div>' +
      '<div id="brkScore" class="inS d4"></div><div id="finScorers" class="in d5"></div><div id="finThanks" class="eyebrow in d6"></div></div>';
  } else {
    main = '<div id="brk"><div class="top"><div class="stack in d2" id="brkTitle"></div><div class="eyebrow in d3" id="brkSub"></div></div>' +
      '<div id="brkScore" class="inS d4"></div><div id="brkQ" class="qt in d5"></div>' + crestHTML + '</div>';
  }
  $('stage').innerHTML = bgHTML + main + labelHTML + footHTML + fgHTML;
  // 3D crest idle loop: Blender render, 75 frames at 15 fps on a 10-column sprite sheet (exact colours, unlike VP9 alpha)
  var spr = new Image();
  spr.onload = function () {
    var els = document.querySelectorAll('.crest3d .spr'), f = 0;
    [].forEach.call(document.querySelectorAll('.crest3d .fb'), function (i) { i.style.display = 'none'; });
    setInterval(function () {
      f = (f + 1) % 75;
      [].forEach.call(els, function (el) { el.style.backgroundPosition = (f % 10) / 9 * 100 + '% ' + Math.floor(f / 10) / 7 * 100 + '%'; });
    }, 1000 / 15);
  };
  spr.src = 'assets/crest-idle.webp';

  /* ---------- helpers ---------- */
  function order() { return S.eannaFirst ? ['eanna', 'opp'] : ['opp', 'eanna']; }
  function initials(t) { return (S.teams[t].short || S.teams[t].name || '?').replace(/[^A-Za-zÀ-ÿ0-9]/g, '').slice(0, 3).toUpperCase(); }
  function logoHTML(t) {
    var src = A[t === 'eanna' ? 'eannaLogo' : 'oppLogo'];
    return src ? '<img src="' + esc(src) + '" alt="">' : '<span class="ini">' + esc(initials(t)) + '</span>';
  }
  function period() { return S.periods[G.period] || S.periods[0]; }
  function stack(el, text) {
    if (!el || el.getAttribute('data-t') === text) return;
    el.setAttribute('data-t', text);
    el.innerHTML = '<span class="e e2">' + esc(text) + '</span><span class="e e1">' + esc(text) + '</span><span class="f">' + esc(text) + '</span>';
    if (!el.dataset.max) { el.style.fontSize = ''; el.dataset.max = parseInt(getComputedStyle(el).fontSize, 10) || 200; }
    fit(el, +el.dataset.max);
    el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
  }
  function fit(el, max) {
    var box = el.parentNode.clientWidth || 1600, s = max;
    el.style.fontSize = s + 'px';
    while (el.scrollWidth > box && s > 70) { s -= 4; el.style.fontSize = s + 'px'; }
  }
  function scoreHTML() {
    var o = order(), t0 = E.total(G, o[0]), t1 = E.total(G, o[1]), p = period();
    function side(t, tot, other, cls) {
      return '<div class="sbt ' + cls + '"><div class="logo">' + logoHTML(t) + '</div><div class="nm">' + esc(S.teams[t].short || S.teams[t].name) +
        '</div><div class="sc' + (tot > other ? ' lead' : '') + '">' + tot + '</div></div>';
    }
    var mid = MODE === 'final' ? '<b>FT</b><span>Final</span>' : '<b>' + esc(p.short) + '</b><span>' + (G.mode === 'end' ? 'End' : 'Live') + '</span>';
    return side(o[0], t0, t1, 'l') + '<div class="sbmid">' + mid + '</div>' + side(o[1], t1, t0, 'r');
  }
  function quarterTable() {
    var o = order(), cols = [];
    S.periods.forEach(function (pp, i) { if (i < 4 || i <= G.period || G.scores.eanna[i] || G.scores.opp[i]) cols.push(i); });
    var tmpl = 'grid-template-columns:170px repeat(' + cols.length + ',90px) 110px';
    var q = '<div class="qr hd" style="' + tmpl + '"><div class="c tn"></div>';
    cols.forEach(function (i) { q += '<div class="c' + (i === G.period ? ' now' : '') + '">' + esc(S.periods[i].col) + '</div>'; });
    q += '<div class="c">T</div></div>';
    o.forEach(function (t) {
      q += '<div class="qr" style="' + tmpl + '"><div class="c tn">' + esc(S.teams[t].short) + '</div>';
      cols.forEach(function (i) {
        var v = G.scores[t][i], fut = i > G.period && !v;
        q += '<div class="c' + (i === G.period ? ' now' : '') + (fut ? ' dim' : '') + '">' + (fut ? '–' : v) + '</div>';
      });
      q += '<div class="c tot">' + E.total(G, t) + '</div></div>';
    });
    return q;
  }
  function scoreLine() { var o = order(); return S.teams[o[0]].short + ' ' + E.total(G, o[0]) + ' – ' + E.total(G, o[1]) + ' ' + S.teams[o[1]].short; }

  /* ---------- ticker ---------- */
  var tickSig = '';
  function renderTicker() {
    var t = S.ticker || {}, items = (t.items || []).filter(function (x) { return x && x.text && !/^\[.*\]$/.test(x.text.trim()); });
    var sig = JSON.stringify([t.label, items]);
    if (sig === tickSig) return; tickSig = sig;
    $('tickLab').textContent = t.label || 'Follow us';
    var one = items.map(function (it) {
      var ic = E.ICONS[it.platform] ? '<img src="' + E.ICONS[it.platform] + '" alt="">' : '<span class="gl">' + (E.GLYPHS[it.platform] || E.GLYPHS.other || '') + '</span>';
      return '<span class="it">' + ic + esc(it.text) + '</span><span class="sep">•</span>';
    }).join('');
    if (!one) one = '<span class="it">@eannabasketball</span><span class="sep">•</span>';
    $('track').innerHTML = one + one + one + one;
  }

  /* ---------- modes ---------- */
  function cdRemaining() { var c = G.countdown || {}; return c.running ? Math.max(0, (c.endsAt || 0) - Date.now()) : Math.max(0, c.remaining || 0); }
  function fmt(ms) { var s = Math.ceil(ms / 1000), m = Math.floor(s / 60); s %= 60; return m + ':' + (s < 10 ? '0' : '') + s; }
  function tick() {
    if (MODE !== 'soon') return;
    var c = G.countdown || {}, rem = cdRemaining(), done = c.fired || (c.running && rem <= 0);
    var el = $('cdTime');
    el.textContent = done ? (S.countdownDone || "We're live!") : fmt(rem);
    el.classList.toggle('done', !!done);
    el.classList.toggle('final', !done && c.running && rem <= 10000);
  }
  setInterval(tick, 200);

  function render() {
    renderTicker();
    var o = order();
    if (MODE === 'soon') {
      $('cdSub').textContent = [S.competition, S.countdownSub].filter(Boolean).join(' · ');
      stack($('cdTitleW'), S.countdownTitle || 'Starting soon');
      $('match').innerHTML = '<div class="logo">' + logoHTML(o[0]) + '</div><div class="nm">' + esc(S.teams[o[0]].short) + '</div><div class="vs">VS</div>' +
        '<div class="nm">' + esc(S.teams[o[1]].short) + '</div><div class="logo">' + logoHTML(o[1]) + '</div>';
      $('lblMid').textContent = 'Watch Party';
      tick();
    } else if (MODE === 'final') {
      var tE = E.total(G, 'eanna'), tO = E.total(G, 'opp');
      $('finEyebrow').textContent = S.competition || 'Super League';
      stack($('finTitle'), (S.periods[3] && S.periods[3].end) || 'Full Time');
      $('brkScore').innerHTML = scoreHTML();
      var list = S.players.map(function (pl) { return { num: pl.num, name: pl.name, pts: G.playerPts[pl.id] || 0 }; })
        .filter(function (x) { return x.pts > 0; }).sort(function (a, b) { return b.pts - a.pts; }).slice(0, 3);
      $('finScorers').innerHTML = list.map(function (x) {
        return '<div class="ps"><div class="num">#' + esc(x.num) + '</div><div class="pn">' + esc(x.name) + '</div><div class="pt">' + x.pts + '<small>PTS</small></div></div>';
      }).join('');
      $('finThanks').textContent = (tE > tO ? 'Éanna win · ' : '') + (S.brbSubFinal || 'Thanks for watching');
      $('lblMid').textContent = 'Full time';
    } else {
      var p = period(), next = S.periods[G.period + 1], title, sub;
      var vars = { score: scoreLine(), q: p.short, next: next ? next.name : '', team: '' };
      if (G.brb) { title = S.brbTitle; sub = S.brbSub; }
      else if (G.mode === 'timeout') { title = S.timeoutWord; sub = S.brbSubTimeout; vars.team = S.teams[G.timeoutTeam] ? S.teams[G.timeoutTeam].short : ''; }
      else if (G.mode === 'end' && next && G.period < 3) { title = p.end; sub = S.brbSubBreak; }
      else if (G.mode === 'end') { title = p.end; sub = S.brbSubFinal; }
      else { title = S.brbTitle; sub = S.brbSub; }
      stack($('brkTitle'), title || 'Be right back');
      $('brkSub').textContent = E.fill(sub, vars);
      var started = G.period > 0 || E.total(G, 'eanna') + E.total(G, 'opp') > 0;
      document.body.classList.toggle('noscore', !started);
      $('brkScore').innerHTML = scoreHTML();
      $('brkQ').innerHTML = started ? quarterTable() : '';
      $('lblMid').textContent = G.mode === 'timeout' ? 'Timeout' : (G.mode === 'end' ? p.end : 'Watch Party');
    }
  }

  /* ---------- data: same channels as the old overlay ---------- */
  function apply(data) {
    if (data.settings) S = E.mergeDefaults(data.settings, E.DEFAULT_SETTINGS);
    if (data.assets) A = E.mergeDefaults(data.assets, E.DEFAULT_ASSETS);
    if (data.game) G = E.normaliseGame(data.game, S);
    try { localStorage.setItem(CACHE, JSON.stringify({ settings: S, game: G, assets: A })); } catch (e) {}
    render();
  }
  try {
    var d = JSON.parse(localStorage.getItem(CACHE) || 'null') || JSON.parse(localStorage.getItem('eanna_wp_control') || 'null');
    if (d) apply(d);
  } catch (e) {}
  render();
  window.WP2 = { apply: apply };
  var bus = new E.Bus({ onMessage: function (m) { if (m && (m.type === 'full' || m.type === 'state')) apply(m.data || {}); } });
  bus.onObsReady = function () { bus.send({ type: 'hello' }, { skipStorage: true }); };
  if (params.get('obs') !== '0') bus.connectObs('ws://' + (params.get('host') || '127.0.0.1') + ':' + (params.get('port') || '4455'), params.get('pw') || '');
  bus.send({ type: 'hello' }, { toParent: true });
  function refit() { [].forEach.call(document.querySelectorAll('.stack'), function (el) { if (el.dataset.max) fit(el, +el.dataset.max); }); }
  if (document.fonts) { document.fonts.ready.then(refit); document.fonts.addEventListener('loadingdone', refit); }
  setTimeout(refit, 800); setTimeout(refit, 2500);
})();
