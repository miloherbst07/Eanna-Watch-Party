/* Runs only inside OBS. Looks after the "Ad Breaks" scene (Studio Mode on):
   - eye on = that video is lined up, and any other lined-up one is switched off. Transition = it plays.
   - once it is playing, its eye goes off and the PREVIEW shows where OBS goes when it ends:
     the screen you came from (Live, Halftime...). Click another screen, or another video, to change that.
   - when it ends OBS goes to WHATEVER IS IN THE PREVIEW at that moment (Milo, 1 Jan), with the stinger. The video gets "✓ PLAYED - " and turns red.
   - Transition pressed with no video picked: goes to the real Be Right Back screen (same picture, with music) instead of sitting silent
   - switching on "↺ CLEAR ALL TICKS" puts every name back */
(function () {
  if (!window.obsstudio) return;
  var SC = 'Ad Breaks', MARK = '✓ PLAYED - ', CLEAR = '↺ CLEAR ALL TICKS', ws, n = 0, P = {}, busy = 0, prog = '', prev = '', home = 'Live', studio = true, playing = '', prime = '', moved = 0, BRB = 'Be Right Back', stood = false, from = false, fixing = 0;
  function rq(t, d) { return new Promise(function (ok, no) { var id = 'a' + n++; P[id] = [ok, no]; ws.send(JSON.stringify({ op: 6, d: { requestType: t, requestId: id, requestData: d || {} } })); setTimeout(function () { if (P[id]) { delete P[id]; no(new Error(t + ' timeout')); } }, 4000); }); }
  async function videos() {   // every video, inside folders or not
    var o = [], top = (await rq('GetSceneItemList', { sceneName: SC })).sceneItems;
    for (var i of top) {
      if (i.isGroup) (await rq('GetGroupSceneItemList', { sceneName: i.sourceName })).sceneItems.forEach(function (q) { if (q.inputKind === 'ffmpeg_source') o.push({ box: i.sourceName, id: q.sceneItemId, name: q.sourceName, on: q.sceneItemEnabled, folder: i }); });
      else if (i.inputKind === 'ffmpeg_source') o.push({ box: SC, id: i.sceneItemId, name: i.sourceName, on: i.sceneItemEnabled });
    }
    return o;
  }
  function colour(v, on) { return rq('SetSceneItemPrivateSettings', { sceneName: v.box, sceneItemId: v.id, sceneItemSettings: on ? { 'color-preset': 1, color: '#99c0392b' } : { 'color-preset': 0, color: '' } }).catch(function () {}); }
  function off(v) { return rq('SetSceneItemEnabled', { sceneName: v.box, sceneItemId: v.id, sceneItemEnabled: false }); }
  function onProgram(name) {
    if (name === SC && prog && prog !== SC && prog !== 'Intro' && prog !== 'Starting Soon' && !(stood && prog === BRB)) home = prog;
    if (name === SC && stood) from = true; if (name !== BRB) stood = false;
    if (name !== SC) playing = '';   // left early by hand: nothing more to do for that video
    prog = name;
  }
  async function empty() {         // Ad Breaks is on air: is anything playing?
    if (from && playing) {         // the video picked from that stand-in screen: go back to where you really were, not to it
      from = false; if ((await rq('GetCurrentPreviewScene')).currentPreviewSceneName === BRB) await rq('SetCurrentPreviewScene', { sceneName: home }); return;
    }
    if (prog !== SC || playing || !studio || fixing) return;
    for (var v of await videos()) if ((await rq('GetMediaInputStatus', { inputName: v.name })).mediaState === 'OBS_MEDIA_STATE_PLAYING') return;
    if (prog !== SC || playing || fixing) return; fixing = 1;
    var was = (await rq('GetCurrentSceneTransition')).transitionName, back = home;
    try { await rq('SetCurrentSceneTransition', { transitionName: 'Cut' }); await rq('SetCurrentProgramScene', { sceneName: BRB }); stood = true; home = back; await new Promise(function (ok) { setTimeout(ok, 350); }); }
    finally { await rq('SetCurrentSceneTransition', { transitionName: was }); fixing = 0; }
    await rq('SetCurrentPreviewScene', { sceneName: SC });   // ready to pick the video
  }
  async function started(name) {
    if (name === playing || name === prime) return;
    var all = await videos(), v = all.find(function (x) { return x.name === name; }); if (!v) return;
    var now = (await rq('GetCurrentProgramScene')).currentProgramSceneName; if (now !== SC) return;
    playing = name; if (!studio) return;
    await off(v);                    // the copy on air keeps playing; the list is free to line up the next one
    prev = (await rq('GetCurrentPreviewScene')).currentPreviewSceneName;
    if (prev === SC && !(await videos()).some(function (x) { return x.on; })) await rq('SetCurrentPreviewScene', { sceneName: home });
  }
  async function ended(name) {
    if (!name || name !== playing || prog !== SC) return;
    playing = '';
    var v = (await videos()).find(function (x) { return x.name === name; });
    if (studio) {
      await rq('TriggerStudioModeTransition');
    } else await rq('SetCurrentProgramScene', { sceneName: home });
    if (!v) return;
    if (!studio) await off(v);
    await colour(v, true);
    if (name.indexOf(MARK) !== 0) await rq('SetInputName', { inputName: name, newInputName: MARK + name });
  }
  /* put the video's first frame in the preview (nothing is heard: it isn't on air) */
  async function poster(name) {
    var act = function (a) { return rq('TriggerMediaInputAction', { inputName: name, mediaAction: 'OBS_WEBSOCKET_MEDIA_INPUT_ACTION_' + a }); }, t0 = Date.now();
    prime = name;
    try { await act('RESTART'); await new Promise(function (r) { setTimeout(r, 150); }); if (moved < t0) await act('PAUSE'); } finally { prime = ''; }
    if (moved >= t0) await started(name);   // Transition was pressed in that split second: let it play
  }
  async function toggled(d) {
    if (!d.sceneItemEnabled || busy) return;
    var top = (await rq('GetSceneItemList', { sceneName: SC })).sceneItems, c = top.find(function (i) { return i.sourceName === CLEAR; });
    if (c && d.sceneName === SC && c.sceneItemId === d.sceneItemId) {
      busy = 1; try { for (var v of await videos()) if (v.name.indexOf(MARK) === 0) { await colour(v, false); await rq('SetInputName', { inputName: v.name, newInputName: v.name.slice(MARK.length) }); } await off({ box: SC, id: c.sceneItemId }); } finally { busy = 0; } return;
    }
    var all = await videos(), me = all.find(function (x) { return x.box === d.sceneName && x.id === d.sceneItemId; }); if (!me) return;
    for (var o of all) if (o !== me && o.on) await off(o);
    if (studio && me.name !== playing) await poster(me.name);
  }
  function go() {
    ws = new WebSocket('ws://127.0.0.1:4455');
    ws.onmessage = function (m) {
      var x = JSON.parse(m.data);
      if (x.op === 0) ws.send(JSON.stringify({ op: 1, d: { rpcVersion: 1, eventSubscriptions: 4 | 16 | 128 | 256 | 1024 } }));
      if (x.op === 2) (async function () { studio = (await rq('GetStudioModeEnabled')).studioModeEnabled; prog = (await rq('GetCurrentProgramScene')).currentProgramSceneName; })().catch(function () {});
      if (x.op === 7) { var p = P[x.d.requestId]; delete P[x.d.requestId]; if (p) x.d.requestStatus.result ? p[0](x.d.responseData) : p[1](new Error(x.d.requestStatus.comment)); }
      if (x.op === 5) { var e = x.d.eventType, d = x.d.eventData; if (e === 'CurrentProgramSceneChanged') onProgram(d.sceneName); if (e === 'SceneTransitionStarted') moved = Date.now(); if (e === 'SceneTransitionEnded') setTimeout(function () { empty().catch(function () {}); }, 400); if (e === 'StudioModeStateChanged') studio = d.studioModeEnabled; if (e === 'MediaInputPlaybackStarted') started(d.inputName).catch(function () {}); if (e === 'MediaInputPlaybackEnded') ended(d.inputName).catch(function () {}); if (e === 'SceneItemEnableStateChanged') toggled(d).catch(function () {}); }
    };
    ws.onclose = function () { setTimeout(go, 4000); };
  }
  go();
})();
