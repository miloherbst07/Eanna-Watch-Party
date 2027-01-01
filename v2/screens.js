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
  var D = window.WP3D;
  // layers, back to front: 3D arena video -> drifting type -> light -> content (moves with the camera) -> bokeh -> grain + vignette
  var ARENA = { soon: 'arena-soon', final: 'arena-final' }[MODE] || 'arena-break';
  var bokeh = ''; for (var b = 0; b < 16; b++) bokeh += '<i style="--x:' + (b * 137 % 100) + ';--s:' + (14 + b * 29 % 46) + 'px;--d:' + (13 + b * 7 % 11) + 's;--l:-' + (b * 3.7 % 20) + 's;--c:' + ['#D0653C', '#A367AF', '#DFDBE7', '#7656A3'][b % 4] + '"></i>';
  var bgHTML = '<div class="L" id="bg"></div><div class="L par" id="arena"><video id="arenaV" src="assets/3d/' + ARENA + '.webm" poster="assets/3d/' + ARENA + '.jpg" muted loop autoplay playsinline></video></div>' +
    '<div class="L" id="shade"></div><div class="L" id="vig"></div><div class="L"><div class="beam"></div><div class="beam b2"></div></div>';
  var fgHTML = '<div class="L" id="confetti"></div><div class="L" id="bokeh">' + bokeh + '</div><div class="L" id="grain"></div>';
  var labelHTML = '<div id="label" class="inL d1"><span class="live"><span class="dot"></span><b>ÉANNA</b></span><i></i><span id="lblMid">Watch Party</span><i></i><span>26/27</span><span class="lg">' + D.sprite('league', 3) + '</span></div>';
  var footHTML = '<div id="foot" class="in d6"><div id="tick"><div class="lab" id="tickLab">Follow us</div><div class="win"><div class="track" id="track"></div></div></div>' +
    '<div id="spons"><div class="cap">Partners</div><span class="pl">' + D.sprite('griffith', 0) + '</span><span class="pl">' + D.sprite('upmc', 0) + '</span></div></div>';
  var crestHTML = '<div class="crest3d inS d2"><div class="glow"></div><div class="ring"></div><div class="ring r2"></div><div class="shadow"></div>' + D.sprite('eanna', 0, '', true) + '</div>';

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
  var vid = $('arenaV'); D.sway(vid, 10);
  function playVid() { var p = vid.play(); if (p && p.catch) p.catch(function () {}); }
  playVid(); vid.addEventListener('canplay', playVid); document.addEventListener('visibilitychange', playVid);

  /* ---------- helpers ---------- */
  function order() { return S.eannaFirst ? ['eanna', 'opp'] : ['opp', 'eanna']; }
  function initials(t) { return (S.teams[t].short || S.teams[t].name || '?').replace(/[^A-Za-zÀ-ÿ0-9]/g, '').slice(0, 3).toUpperCase(); }
  function logoHTML(t) {
    var src = A[t === 'eanna' ? 'eannaLogo' : 'oppLogo'];
    return D.logo(S.teams[t].name, S.teams[t].short, src, t === 'eanna') || '<span class="ini">' + esc(initials(t)) + '</span>';
  }
  function period() { return S.periods[G.period] || S.periods[0]; }
  function stack(el, text) {
    if (!el || el.getAttribute('data-t') === text) return;
    el.setAttribute('data-t', text);
    D.fit(el, text, { soon: 150, final: 128 }[MODE] || 158, MODE === 'soon' ? 960 : 1500, 'w');
  }
  function scoreHTML() {
    var o = order(), t0 = E.total(G, o[0]), t1 = E.total(G, o[1]), p = period();
    function side(t, tot, other, cls) {
      return '<div class="sbt ' + cls + '"><div class="logo">' + logoHTML(t) + '</div><div class="nm">' + esc(S.teams[t].short || S.teams[t].name) +
        '</div><div class="sc" id="sc_' + t + '" data-v="' + tot + '" data-c="' + (tot > other ? 'o' : 'w') + '"></div></div>';
    }
    var mid = MODE === 'final' ? '<b>FT</b><span>Final</span>' : '<b>' + esc(p.short) + '</b><span>' + (G.mode === 'end' ? 'End' : 'Live') + '</span>';
    return side(o[0], t0, t1, 'l') + '<div class="sbmid">' + mid + '</div>' + side(o[1], t1, t0, 'r');
  }
  function quarterTable() {
    var o = order(), cols = [];
    S.periods.forEach(function (pp, i) { if (i < 4 || i <= G.period || G.scores.eanna[i] || G.scores.opp[i]) cols.push(i); });
    var tmpl = 'grid-template-columns:220px repeat(' + cols.length + ',90px) 110px';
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
  var scoreSig = '';
  function putScore() {   // logos only redraw when the teams change; numbers flip digit by digit
    var o = order(), p = period(), sig = JSON.stringify([o, S.teams, (A.oppLogo || '').length, p.short, G.mode, MODE]);
    if (sig !== scoreSig) { scoreSig = sig; $('brkScore').innerHTML = scoreHTML(); }
    fitNames();
    o.forEach(function (t, i) { var v = E.total(G, t), w = E.total(G, o[1 - i]); D.fit($('sc_' + t), String(v), 118, 215, v > w ? 'o' : 'w'); });
  }
  function fitNames() {   // long club names shrink to fit instead of being cut off
    [].forEach.call(document.querySelectorAll('.sbt .nm,#match .nm'), function (el) { el.style.fontSize = ''; var f = parseInt(getComputedStyle(el).fontSize, 10); while (el.scrollWidth > el.clientWidth + 1 && f > 20) el.style.fontSize = (--f) + 'px'; });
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
  function cd() { return window.WP2_AUTO ? WP2_AUTO.fix(G.countdown || {}) : (G.countdown || {}); }
  function cdRemaining() { var c = cd(); return c.running ? Math.max(0, (c.endsAt || 0) - Date.now()) : Math.max(0, c.remaining || 0); }
  function fmt(ms) { var s = Math.ceil(ms / 1000), m = Math.floor(s / 60); s %= 60; return m + ':' + (s < 10 ? '0' : '') + s; }
  function tick() {
    if (MODE !== 'soon') return;
    var c = cd(), rem = cdRemaining(), done = c.fired || (c.running && rem <= 0);
    if (done && window.WP2_AUTO) WP2_AUTO.done();
    var el = $('cdTime');
    if (done) D.fit(el, S.countdownDone || "We're live!", 150, 900, 'o'); else D.text(el, fmt(rem), 196, 'o', { tab: true });
    el.classList.toggle('done', !!done);
    el.classList.toggle('final', !done && c.running && rem <= 10000);
  }
  setInterval(tick, 200);

  function confetti(on) {   // only when Éanna win
    var c = $('confetti'); if (!on) { c.innerHTML = ''; return; } if (c.firstChild) return;
    var h = ''; for (var i = 0; i < 70; i++) h += '<i style="--x:' + (i * 61.8 % 100).toFixed(1) + ';--w:' + (10 + i * 7 % 14) + 'px;--d:' + (6 + i * 3 % 6) + 's;--l:-' + (i * 1.37 % 12).toFixed(2) + 's;--r:' + (i * 47 % 360) + 'deg;--c:' + ['#D0653C', '#A367AF', '#DFDBE7', '#e3875f', '#7656A3'][i % 5] + '"></i>';
    c.innerHTML = h;
  }
  function render() {
    renderTicker();
    var o = order();
    if (MODE === 'soon') {
      $('cdSub').textContent = [S.competition, S.countdownSub].filter(Boolean).join(' · ');
      stack($('cdTitleW'), S.countdownTitle || 'Starting soon');
      var ms = JSON.stringify([o, S.teams, (A.oppLogo || '').length]);
      if (ms !== scoreSig) {
        scoreSig = ms;
        $('match').innerHTML = '<div class="logo">' + logoHTML(o[0]) + '</div><div class="nm">' + esc(S.teams[o[0]].short) + '</div><div class="vs"></div>' +
          '<div class="nm">' + esc(S.teams[o[1]].short) + '</div><div class="logo">' + logoHTML(o[1]) + '</div>';
        D.text($('match').querySelector('.vs'), 'VS', 50, 'o'); fitNames();
      }
      $('lblMid').textContent = 'Watch Party';
      tick();
    } else if (MODE === 'final') {
      var tE = E.total(G, 'eanna'), tO = E.total(G, 'opp');
      $('finEyebrow').textContent = S.competition || 'Super League';
      stack($('finTitle'), (S.periods[3] && S.periods[3].end) || 'Full Time');
      putScore();
      var list = S.players.map(function (pl) { return { num: pl.num, name: pl.name, pts: G.playerPts[pl.id] || 0 }; })
        .filter(function (x) { return x.pts > 0; }).sort(function (a, b) { return b.pts - a.pts; }).slice(0, 3);
      $('finScorers').innerHTML = list.map(function (x) {
        return '<div class="ps"><div class="num">#' + esc(x.num) + '</div><div class="pn">' + esc(x.name) + '</div><div class="pt"><b data-p="' + x.pts + '"></b><small>PTS</small></div></div>';
      }).join('');
      [].forEach.call(document.querySelectorAll('#finScorers b'), function (e) { D.text(e, e.dataset.p, 42, 'o'); });
      confetti(tE > tO);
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
      // each OBS scene has its own page (window.WP2_BREAK), so it says the right thing even if the control panel was not touched
      var F = window.WP2_BREAK, P = S.periods, label = null;
      if (F === 'halftime') { title = label = (P[1] && P[1].end) || 'Halftime'; sub = S.brbSubBreak; vars.next = P[2] ? P[2].name : ''; }
      else if (F === 'quarter') { title = label = (G.period === 0 || G.period === 2) ? p.end : 'Quarter break'; sub = S.brbSubBreak; vars.next = next && G.period < 3 ? next.name : 'Next quarter'; }
      else if (F === 'timeout') { title = label = S.timeoutWord || 'Timeout'; sub = S.brbSubTimeout; }
      else if (F === 'brb') { title = S.brbTitle; sub = S.brbSub; label = 'Watch Party'; }
      stack($('brkTitle'), title || 'Be right back');
      $('brkSub').textContent = E.fill(sub, vars);
      var started = G.period > 0 || E.total(G, 'eanna') + E.total(G, 'opp') > 0;
      document.body.classList.toggle('noscore', !started);
      putScore();
      $('brkQ').innerHTML = started ? quarterTable() : '';
      $('lblMid').textContent = label ? label : G.mode === 'timeout' ? 'Timeout' : (G.mode === 'end' ? p.end : 'Watch Party');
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
  window.WP2 = { apply: apply, mins: function () { return +S.countdownMins || 2; } };
  var bus = new E.Bus({ onMessage: function (m) { if (m && (m.type === 'full' || m.type === 'state')) apply(m.data || {}); } });
  bus.onObsReady = function () { bus.send({ type: 'hello' }, { skipStorage: true }); };
  if (params.get('obs') !== '0') bus.connectObs('ws://' + (params.get('host') || '127.0.0.1') + ':' + (params.get('port') || '4455'), params.get('pw') || '');
  bus.send({ type: 'hello' }, { toParent: true });
  if (document.fonts) document.fonts.ready.then(fitNames); setTimeout(fitNames, 1200);
})();
