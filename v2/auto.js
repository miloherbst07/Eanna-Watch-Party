/* Runs only inside OBS, on the Starting Soon screen. No control panel needed:
   Start Streaming (while on Starting Soon) starts the countdown -> 0:00 plays Intro -> Live when the video ends.
   A countdown started from the control panel always wins. */
(function () {
  var O = window.obsstudio, SOON = 'Starting Soon', INTRO = 'Intro', LIVE = 'Live', INTRO_MS = 43100;
  var scene = '', localEnd = 0, armed = false, t = 0;
  if (!O || !O.setCurrentScene) return;
  function go(n) { O.setCurrentScene(n); }
  function onScene(n) {
    scene = n; clearTimeout(t);
    if (n === INTRO) t = setTimeout(function () { if (scene === INTRO) go(LIVE); }, INTRO_MS - 700);
  }
  function start(mins) { localEnd = Date.now() + Math.max(.1, mins) * 60000; armed = true; }
  window.WP2_AUTO = {
    /* screens.js asks this for the countdown to show */
    fix: function (c) {
      if (c && c.running && c.endsAt > Date.now()) { localEnd = 0; armed = true; return c; }
      return localEnd ? { running: true, endsAt: localEnd, remaining: 0, fired: false } : c;
    },
    done: function () { if (!armed) return; armed = false; if (scene === SOON) go(INTRO); },
    start: start
  };
  O.getCurrentScene(function (s) { onScene(s && s.name); });
  window.addEventListener('obsSceneChanged', function (e) { onScene(e.detail && e.detail.name); });
  window.addEventListener('obsStreamingStarted', function () { if (scene === SOON && !armed) start(window.WP2.mins()); });
  window.addEventListener('wpTestCountdown', function (e) { start((e.detail && e.detail.mins) || .15); });   // for testing without streaming
  window.addEventListener('obsStreamingStopped', function () { localEnd = 0; armed = false; });
})();
