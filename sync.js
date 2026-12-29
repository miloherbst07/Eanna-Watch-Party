/* Éanna Watch Party: one shared game across every device.
   Uses the Media Hub's own sign-in and database. If it can't load (no internet, opened as a file), the panel still works on its own. */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, setDoc, updateDoc, onSnapshot, increment, deleteField } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const P = window.WPPanel, Q = new URLSearchParams(location.search), room = (Q.get("room") || "main").replace(/\W/g, "");
const app = initializeApp({ apiKey: "AIzaSyAsWri-GSXMJVGg1Q3eKVsOKC6JQtCTQl4", authDomain: "eanna-media-calendar.firebaseapp.com", projectId: "eanna-media-calendar", messagingSenderId: "364025776600", appId: "1:364025776600:web:474dc0ac15931bf39dcaad" });
const auth = getAuth(app), db = getFirestore(app);
const D = { game: doc(db, "items", "wplive_" + room), live: doc(db, "items", "wplive_" + room + "_devices"), files: doc(db, "items", "wplive_" + room + "_files") };
const KEY = P.key("eanna_wp_sync");
const J = JSON.stringify, same = (a, b) => J(a) === J(b);
let mem = {}; try { mem = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) {}
const ua = navigator.userAgent, touchMac = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
const handheld = Q.has("hand") || /iPhone|iPad|Android/.test(ua) || touchMac;
mem.id = mem.id || Math.random().toString(36).slice(2, 10);
mem.name = mem.name || (/iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) || touchMac ? "iPad" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "Mac" : "Computer");
const keep = () => { try { localStorage.setItem(KEY, J(mem)); } catch (e) {} };
keep();

let waiting = false, user = null, unsubs = [], base = null, filesBase = null, ready = false, live = {}, liveSeen = false, lastCmd = null, beat = 0, problem = "", serverOk = false;

/* ---- the game as flat paths, so two people can score at the same moment and both count ---- */
function flat(st) {
  const o = {}, g = st.game, s = st.settings;
  ["eanna", "opp"].forEach(t => g.scores[t].forEach((v, i) => { o["n.s_" + t + "_" + i] = v || 0; }));
  Object.keys(g.playerPts).forEach(id => { o["n.p_" + id] = g.playerPts[id] || 0; });
  Object.keys(g).forEach(k => { if (k !== "scores" && k !== "playerPts") o["g." + k] = J(g[k] === undefined ? null : g[k]); });
  Object.keys(s).forEach(k => { o["s." + k] = J(s[k] === undefined ? null : s[k]); });
  return o;
}
function unflat(d) {
  const st = { game: { scores: { eanna: [], opp: [] }, playerPts: {} }, settings: {} };
  Object.keys(d.n || {}).forEach(k => {
    const m = /^s_(eanna|opp)_(\d+)$/.exec(k);
    if (m) st.game.scores[m[1]][+m[2]] = Math.max(0, d.n[k]); else if (k.slice(0, 2) === "p_") st.game.playerPts[k.slice(2)] = Math.max(0, d.n[k]);
  });
  ["eanna", "opp"].forEach(t => { st.game.scores[t] = Array.from(st.game.scores[t], v => v || 0); });
  [["g", st.game], ["s", st.settings]].forEach(([k, to]) => Object.keys(d[k] || {}).forEach(f => { try { to[f] = JSON.parse(d[k][f]); } catch (e) {} }));
  return st;
}
function docFlat(d) { const o = {}; ["n", "g", "s"].forEach(k => Object.keys(d[k] || {}).forEach(f => { o[k + "." + f] = d[k][f]; })); return o; }
function changes(from, to) {
  const u = {};
  Object.keys(to).forEach(k => {
    if (k[0] === "n") { const dv = to[k] - (from[k] || 0); if (dv) u[k] = increment(dv); }
    else if (to[k] !== from[k]) u[k] = to[k];
  });
  Object.keys(from).forEach(k => { if (!(k in to) && k[0] === "n" && from[k]) u[k] = increment(-from[k]); });
  return u;
}
function fail(e) { console.error(e); problem = e && e.code === "permission-denied" ? "This Google account isn't on the Media Hub list." : "Couldn't reach the shared game."; status(); }

function push() {
  if (!ready || !base) return false;
  const now = flat(P.get()), u = changes(base, now);
  if (!Object.keys(u).length) return false;
  base = Object.assign({}, now);
  u.by = mem.id; u.at = Date.now();
  updateDoc(D.game, u).catch(fail);
  return true;
}
let pt = 0;
function pushSoon(ms) { clearTimeout(pt); pt = setTimeout(push, ms); }

function files() { const st = P.get(); return { a: J(st.assets), l: J(st.library) }; }
function pushFiles() {
  if (!ready || filesBase === null) return;
  const f = files(); if (same(f, filesBase)) return;
  if (f.a.length + f.l.length > 900000) { P.toast("Logos are too big to share. Use smaller images."); return; }
  filesBase = f; setDoc(D.files, Object.assign({ kind: "wplive", at: Date.now() }, f)).catch(fail);
}
let ft = 0;
function pushFilesSoon() { clearTimeout(ft); ft = setTimeout(pushFiles, 600); }

/* a device nobody has set up yet must not become the master copy */
function blank() { const st = P.get(); return st.settings.teams.opp.name === "Opponent" && !st.settings.players.some(p => p.name && p.name !== "Player Name") && !Object.keys(st.game.playerPts).length && !st.game.scores.eanna.concat(st.game.scores.opp).some(v => v); }
function startFromHere() {
  waiting = false;
  const f = flat(P.get()), d = { kind: "wplive", at: Date.now(), by: mem.id, n: {}, g: {}, s: {} };
  Object.keys(f).forEach(k => { d[k[0]][k.slice(2)] = f[k]; });
  base = f; ready = true;
  filesBase = {}; 
  return setDoc(D.game, d).then(pushFiles).catch(fail);
}

function listen() {
  unsubs.push(onSnapshot(D.game, { includeMetadataChanges: true }, s => {
    if (s.metadata.fromCache && !serverOk && !s.metadata.hasPendingWrites) return;
    if (!s.metadata.fromCache) { serverOk = true; problem = ""; }
    if (!s.exists()) { if (!s.metadata.fromCache && !ready) { waiting = handheld || blank(); if (!waiting) startFromHere(); } return status(); }
    waiting = false;
    const df = docFlat(s.data());
    if (!ready) {
      /* joining: send anything this device scored while it was cut off, then take the shared game */
      ready = true;
      if (mem.base) { base = mem.base; if (push()) return; }
      else mem.before = P.get();
      base = df; apply(s.data());
    } else {
      if (push()) return;             // something typed here hasn't gone yet: send it first, the answer comes straight back
      if (!same(sorted(df), sorted(base))) { base = df; apply(s.data()); }
    }
    if (!s.metadata.hasPendingWrites && !s.metadata.fromCache) { mem.base = df; keep(); }
    status();
  }, fail));
  unsubs.push(onSnapshot(D.files, s => {
    if (s.metadata.fromCache && !s.exists()) return;
    if (!s.exists()) { filesBase = {}; pushFiles(); return; }
    const d = s.data(), f = { a: d.a, l: d.l };
    if (s.metadata.hasPendingWrites || same(f, filesBase)) return;
    filesBase = f; P.applyFiles(JSON.parse(d.a), JSON.parse(d.l));
  }, fail));
  unsubs.push(onSnapshot(D.live, s => {
    live = s.exists() ? s.data() : {};
    const c = live.cmd;
    if (c && c.id !== lastCmd) { const first = !liveSeen; lastCmd = c.id; if (!first && c.by !== mem.id) P.runCmd(c); }
    liveSeen = true; P.remoteScenes(scenes()); status();
  }, fail));
  hello(); clearInterval(beat); beat = setInterval(hello, 40000);
}
function sorted(o) { return Object.keys(o).sort().map(k => [k, o[k]]); }
function apply(d) { const st = unflat(d); P.apply(st.game, st.settings); }
let obsInfo = null;
function hello() {
  if (!user || !user.email) return;
  const me = { n: mem.name, at: Date.now(), obs: !!obsInfo };
  const m = { kind: "wplive", dev: { [mem.id]: me } };
  Object.keys(live.dev || {}).forEach(id => { if (id !== mem.id && Date.now() - live.dev[id].at > 864e5) m.dev[id] = deleteField(); });
  if (obsInfo) m.obs = Object.assign({ at: Date.now(), by: mem.id }, obsInfo);
  setDoc(D.live, m, { merge: true }).catch(fail);
}
function devices() { return Object.keys(live.dev || {}).map(id => Object.assign({ id, me: id === mem.id }, live.dev[id])).filter(d => d.me || Date.now() - d.at < 100000).sort((a, b) => b.me - a.me); }
function scenes() { const o = live.obs; return o && !obsInfo && Date.now() - o.at < 100000 ? o : null; }

function status() {
  const list = devices();
  P.syncStatus({ signedIn: !!user, on: !!user && ready && serverOk && !problem && navigator.onLine !== false, problem, offline: navigator.onLine === false, name: mem.name, email: user ? user.email : "", devices: list, obs: list.some(d => d.obs), before: !!mem.before, waiting });
}
window.WPSync = {
  changed: soon => { if (waiting && !handheld && !blank()) startFromHere(); else pushSoon(soon ? 250 : 0); }, filesChanged: pushFilesSoon,
  cmd: (k, name) => { if (user && ready) setDoc(D.live, { kind: "wplive", cmd: { id: Math.random().toString(36).slice(2), k, name: name || "", by: mem.id, at: Date.now() } }, { merge: true }).catch(fail); },
  obs: info => { if (same(info, obsInfo)) return; obsInfo = info; hello(); },
  signIn: () => { const g = new GoogleAuthProvider(); g.setCustomParameters({ prompt: "select_account" });
    signInWithPopup(auth, g).catch(e => { const c = e.code || ""; if (/popup-blocked|not-supported/.test(c)) signInWithRedirect(auth, g); else if (!/closed-by-user|cancelled/.test(c)) P.toast("Sign-in didn't work. Try again."); }); },
  start: startFromHere,
  rename: n => { mem.name = (n || "").trim().slice(0, 30) || mem.name; keep(); hello(); },
  useMine: () => { if (!mem.before) return; const b = mem.before; mem.before = null; keep(); P.restore(b); },
  status
};
onAuthStateChanged(auth, u => {
  unsubs.forEach(f => f()); unsubs = []; user = u; ready = false; serverOk = false; problem = ""; clearInterval(beat);
  if (u) listen(); status();
});
["online", "offline"].forEach(e => addEventListener(e, status));
document.addEventListener("visibilitychange", () => { if (!document.hidden) hello(); });
setInterval(status, 20000);
status();
