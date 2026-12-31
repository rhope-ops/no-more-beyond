"""The difficulty test (previews/westerlund/ladder.html) in a real browser. TEMPORARY, not a check: only a manual run, and it stops the job on purpose so that the log can be read. It takes the page as page.cjs builds it, jumps to some of its battles, runs each on to the moments that matter, answers the questions, and reads the results of a run with made up numbers."""
import functools
import http.server
import json
import os
import re
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
sys.path.insert(0, str(ROOT / "tests"))
from aa_lock_visual_e2e import BLACK, CLOCK, Quiet, heard, show  # noqa: E402
from browser import launch  # noqa: E402

REAL = "window.__real = performance.now.bind(performance);"  # the clock of the machine: CLOCK takes the other one
STORE = "window.claude = { use: async (n) => (n === 'db' ? { doc: (p) => ({ set: async (d) => { (window.__docs ??= {})[p] = JSON.parse(JSON.stringify(d)); } }) } : null) };"


def rules():
    """The version of the fight, from the page itself: it offers no run that was stored under other rules."""
    return re.search(r"RULES = '([^']+)'", (ROOT / "previews" / "westerlund" / "ladder-page.js").read_text(encoding="utf-8")).group(1)


# a chase (lock-wings.js): on until the moment what. far: a ship that runs is out of range, and the prompt. burn, catch: W held for one second and for four. behind: a ship on his tail at the start. dodge: they get out of the way of his shots. edge: ships out of the picture. shake: one on his tail, and the prompt. brake, past: S held, and the ship from behind is before him. damaged, destroyed: his engines break once and once more. salvo, aimed: missiles or a great gun while ships are out of the picture
CHASE = """([what]) => { const S = window.lock, f = S.f, st = S.stage, draw = st.C.render, W = f.wings, Z = (window.__chase = window.__chase || {}); st.C.render = () => {}; let i = 0, held = 0, keys = null; const away = () => S.hud.awayAt || [], calm = () => !f.painting && !st.take && f.rate > .5, trapped = () => { const s = W.trap; return s && s.post.pilot <= 5 && W.sees(s, f.me).l < 1500 ? s : null; }, along = (s) => { const n = s.past ? s.past.n : f.me.helm.n; return s.way.p.reduce((a, x, j) => a + (x - f.me.p[j]) * n[j], 0); };
  if (what === 'damaged' || what === 'destroyed') f.wreck(f.me, 'engines');
  if (what === 'burn') { Z.at = null; f.steers(null); f.me.heat = 0; } 
  const good = () => { const t = f.hand; if (!calm()) return false; switch (what) { case 'far': return f.tip && f.tip.id === 'chase' && held > .5; case 'behind': return f.t > 1.2 && f.foes.some((s) => W.behind(s, f.me) > .3); case 'begins': return f.t > 1; case 'burn': return Z.at != null && t - Z.at > 1; case 'catch': return Z.at != null && t - Z.at > 4; case 'dodge': return f.foes.some((s) => f.t - (s.evaded ?? -9) > .8 && f.t - s.evaded < 1.3 && s.k === f.cur); case 'edge': return f.t > 6 && (away().length >= 2 || away().some((a) => a.locks || a.cur || a.back)); case 'shake': return f.tip && f.tip.id === 'shake' && held > .35; case 'brake': return Z.s && t - Z.b > .9; case 'past': return Z.s && along(Z.s) > 350 && t - Z.b > 1.5; case 'damaged': case 'destroyed': return i > 40; case 'salvo': return !!f.mix.wants && away().length > 0 && f.mix.air.hit - f.t < 3; case 'aimed': return !!f.mix.aimed && away().length > 0 && f.mix.siege.hit - f.t < 1; } return true; };
  while (i++ < 12000 && !S.over && !f.over && !good()) { f.me.hull = f.me.full; if (what !== 'damaged' && what !== 'destroyed') f.me.hurt.length = f.me.dead.length = 0; if (what !== 'burn' && what !== 'catch') f.me.heat = Math.min(f.me.heat, 50); for (const s of f.foes) { s.hull = s.full; s.hurt.length = 0; } if (what === 'burn' && Z.at == null && calm() && W.sees(f.me, f.s[f.cur]).on > .9 && W.sees(f.me, f.s[f.cur]).l > 2200) { f.steers('push'); Z.at = f.hand; Z.d0 = W.sees(f.me, f.s[f.cur]).l; } if (what === 'brake' && !Z.s && calm() && !f.mix?.air) { const s = trapped(); if (s) { f.steers('away'); Z.s = s; Z.b = f.hand; if (!s.past) { f.steers(null); Z.s = null; } } } if (what === 'dodge' && calm() && f.line.length && !(f.band && f.band.in) && f.into == null && Math.abs(f.pass.mid - f.u) < f.half * .8) S.press('fire'); const h = f.threat; if (h && h.flare.hit - f.t < .02) S.press('dodge'); if (f.mix) { if (f.mix.wants && f.mix.air.hit - f.t < 1.6) f.mix.drops(); if (f.mix.aimed && f.mix.siege.hit - f.t < .2 && what !== 'aimed') f.burn(); } const id = f.tip && f.tip.id; held = id && id === keys ? held + .016 : 0; keys = id; const c = st.see(f.mark(f.cur)); S.cur = { x: c.x, y: c.y }; window.__go(16); }
  const ok = !!good(); st.C.render = draw; window.__go(1); if (what === 'past') { f.steers(null); Z.s = null; } if (what === 'catch') f.steers(null); return { what, ok, t: +f.t.toFixed(2), tip: f.tip && [f.tip.key, f.tip.why], away: away().map((a) => [f.s[a.k].name, a.x | 0, a.y | 0, a.cur ? 'target' : '', a.locks ? 'lock' : '', a.back ? 'behind' : '']), km: +f.s[f.cur].far.toFixed(2), closing: Math.round(W.closing), won: Z.d0 ? Math.round(Z.d0 - W.sees(f.me, f.s[f.cur]).l) : undefined, fire: +W.fire.toFixed(2), fov: +st.api.cam.fov.toFixed(1), me: Math.round(st.px(f.me.len, f.at(0))), words: S.hud.words.map((w) => w.text), drawn: st.reel.ships.filter((A) => A.g.visible).length - 1, ships: f.foes.length, over: !!S.over }; }"""
# on until the moment of one strong missile stands under the ring: its word, live. first, the target gets what the moment needs, and every ship stays whole. spinal: the Pulse that stops a spinal gun
MOMENT = """([id, word]) => { const S = window.lock, f = S.f, st = S.stage, draw = st.C.render; st.C.render = () => {}; const sh = (s, x) => { s.sh = s.top * x; if (s.walls) for (const q of Object.keys(s.walls)) s.walls[q] = s.top * x; }, now = () => S.hud.alerts?.now, good = () => { const n = now(); if (f.painting || st.take || f.rate < .5 || !n || !n.live || !n.own || n.word !== word || n.on < .9) return false; const m = st.see(f.mark(f.cur)); return m.front && m.x > innerWidth * .2 && m.x < innerWidth * .8 && m.y > innerHeight * .2 && m.y < innerHeight * .72 && (id !== 'spinal' || f.few.tip?.great); };
  let i = 0; while (i++ < 14000 && !S.over && !f.over && !good()) { f.me.hull = f.me.full; f.me.hurt.length = f.me.dead.length = 0; f.me.heat = Math.min(f.me.heat, 50); if (id === 'spinal' && f.mix?.siege && !f.painting) f.cur = f.mix.siege.k; if (id === 'breaker' && !f.painting) f.cur = f.foes.reduce((a, b) => (b.top > a.top ? b : a)).k; for (const s of f.foes) { s.hull = s.full; if (s.gone) continue; const t = s.k === f.cur; s.hurt = id === 'torpedo' && t && f.t > 2 ? ['engines'] : []; if (id === 'disruptor' && t && f.t > 2) sh(s, 0); else if (id !== 'spinal' || !t) sh(s, 1); if (id === 'pulse' && f.t > 2) { s.T = .75; s.flare = null; } } if (f.me.walls) for (const q of Object.keys(f.me.walls)) f.me.walls[q] = f.me.top; f.me.sh = f.me.top; if (i % 400 === 399) { f.few.stood = {}; f.few.last = null; } /* the word may come again: this picture needs it while his target is in the middle */ const h = f.threat; if (h && h.flare.hit - f.t < .02) S.press('dodge'); if (f.mix?.wants && f.mix.air.hit - f.t < 1.6) f.mix.drops(); if (f.mix?.aimed && f.mix.siege.hit - f.t < .2) f.burn(); const c = st.see(f.mark(f.cur)); S.cur = { x: c.x, y: c.y }; window.__go(16); }
  const ok = !!good(); st.C.render = draw; window.__go(1); const s = f.s[f.cur], n = now(); window.__at = s.k; return { id, ok, t: +f.t.toFixed(1), word: n?.word, key: n?.key, left: { ...f.tubes.left }, ship: s.name, shield: +(s.sh / s.top).toFixed(2), T: +(s.T || 0).toFixed(2), phase: s.phase, foes: f.foes.length, over: !!S.over }; }"""
# his key was pressed: on until the missile is there, and a little more. What became of the ship
STRUCK = """([more]) => { const S = window.lock, f = S.f, st = S.stage, draw = st.C.render, s = f.s[window.__at]; st.C.render = () => {}; const sent = f.few.air.length; for (let i = 0; i < 1500 && f.few.air.length && !S.over; i++) { f.me.hull = f.me.full; window.__go(16); } for (let i = 0; i < more; i++) window.__go(16); st.C.render = draw; window.__go(1); return { sent, left: { ...f.tubes.left }, gone: !!s.gone, shield: +(s.sh / s.top).toFixed(2), dark: s.dark > f.t, all: f.foes.every((e) => e.dark > f.t), engines: s.hurt.includes('engines'), hull: +(s.hull / s.full).toFixed(2), stun: s.stun > f.t, siege: !!f.mix?.siege, words: S.hud.words.map((w) => w.text), alert: S.hud.alerts?.now?.word }; }"""
HAND = """() => { const S = window.lock, c = S.stage.see(S.f.mark(S.f.cur)); return { cur: [S.cur.x, S.cur.y], ship: [c.x, c.y], locks: window.__locks || 0, cursor: getComputedStyle(document.getElementById('marks')).cursor.slice(-20), hot: S.menu ? S.menu.hot : undefined, ghost: S.hand.ghost, kind: S.f.kind.id, rate: +S.f.rate.toFixed(3), paused: S.paused }; }"""
# what the marks cost on this machine, in the same moment, on a canvas of their own: nothing drawn, the marks as they stood before, the marks now. ms for one picture
COST = """() => { const S = window.lock, H = S.hud, draw = H.draw; let a = null; H.draw = function (...x) { a = x; return draw.apply(this, x); }; window.__go(1); H.draw = draw; const m = document.getElementById('marks'), c = document.createElement('canvas'); c.width = m.width; c.height = m.height; const g = c.getContext('2d', { willReadFrequently: true }), n = H.notes, out = {}, one = (yes) => { const t = window.__real(); for (let i = 0; i < 12; i++) { g.clearRect(0, 0, c.width, c.height); if (yes) draw.call(H, g, a[1], { ...a[2], dt: .001 }); g.getImageData(0, 0, 1, 1); } return (window.__real() - t) / 12; }; for (let k = 0; k < 3; k++) for (const [name, notes, yes] of [['none', n, 0], ['before', false, 1], ['now', n, 1]]) { H.notes = notes; (out[name] ??= []).push(+one(yes).toFixed(2)); } H.notes = n; window.__go(1); for (const k in out) out[k] = out[k].sort((x, y) => x - y)[1]; return out; }"""
# straight on to one battle: he reads what is new in it, as before every battle
JUMP = """async (id) => { const { ORDER, battle } = await import('./ladder-run.js'), S = window.lock, T = window.ladder; if (S.f) S.over = true; window.__chase = {}; T.run.now = { i: ORDER.indexOf(id), ...battle(id) }; T.read = null; T.next(); }"""
# the battle is over in this moment, and the page asks
ENDS = """([won]) => { const S = window.lock, f = S.f; if (f.painting) f.resume(); f.over = { won, t: f.t - 20, at: f.t, why: 'struck' }; for (let i = 0; i < 600 && !S.over; i++) window.__go(16); }"""
# what stands round the ring of his target, in one moment: quiet. weak: one weak ship among healthy ones. kill: both windows are open, and the line is in the first. space: the railgun fires at a press. busy: the most of all. away: no target in sight. The target stays near the middle of the picture, or the marks would be at the edge
RING = """([what]) => { const S = window.lock, f = S.f, st = S.stage, draw = st.C.render, d = window.__ring ??= { best: 0 }; st.C.render = () => {}; const at = () => st.see(f.mark(f.cur)), seen = () => { const m = at(); return m && m.front && m.x > innerWidth * .24 && m.x < innerWidth * .76 && m.y > innerHeight * .27 && m.y < innerHeight * .68; }, calm = () => !f.painting && !st.take && f.rate > .5 && !f.choosing;
  const score = () => f.incoming.filter((q) => q.way > .3 && q.way < .9).length * 3 + (f.duo ? 4 : 0) + (S.hud.notes?.l.length || 0) * 2 + (S.hud.alerts?.now ? 2 : 0) + (f.mix?.comes ? 2 : 0); if (what === 'space' && f.spine) { const Q = f.spine; Q.n = f.needs; Q.k = f.cur; Q.g.ready = 0; f.faces?.('bow'); }
  const good = () => { const s = f.s[f.cur], m = at(); if (!calm()) return false; switch (what) { case 'quiet': return f.t > 3 && seen() && !f.incoming.length && !S.hud.alerts?.now; case 'weak': return seen() && f.foes.filter((q) => { const v = st.see(f.mark(q.k)); return v.front && v.x > 60 && v.x < innerWidth - 60 && v.y > 60 && v.y < innerHeight - 60; }).length >= 3; case 'kill': return m && m.front && m.x > innerWidth * .14 && m.x < innerWidth * .86 && m.y > innerHeight * .12 && m.y < innerHeight * .8 && f.into === 'kill'; case 'space': return seen() && f.rail === 'space'; case 'busy': return seen() && score() >= (d.want ?? 12); case 'away': return !m.front || m.x < -40 || m.x > innerWidth + 40 || m.y < -40 || m.y > innerHeight + 40; } };
  let i = 0; while (i++ < 9000 && !S.over && !f.over && !good()) { if (what === 'busy') { d.want = i < 3000 ? 12 : i < 6000 ? 9 : 6; if (i % 240 === 0) f.me.sh = 0, f.me.walls && Object.keys(f.me.walls).forEach((q) => { f.me.walls[q] = 0; }); } f.me.hull = f.me.full * (what === 'quiet' ? 1 : .62); f.me.hurt.length = f.me.dead.length = 0; if (what === 'busy') { f.me.hurt.push('engines', 'guns'); f.me.dead.push('engines'); } f.me.heat = Math.min(f.me.heat, 50); f.foes.forEach((s, n) => { const low = what === 'kill' || what === 'busy' ? s.k === f.cur : what === 'weak' && n === 1; s.hull = low ? s.full * .3 : s.full; if (low) s.sh = 0; if (what === 'quiet' || what === 'kill' || what === 'space') { s.flare = null; s.T = Math.min(s.T, .5); } }); if (f.threat && f.threat.flare.hit - f.t < .03) S.press('dodge', performance.now()); const m = at(); if (m?.front && what !== 'away') { S.hand.at.x = m.x; S.hand.at.y = m.y; } else if (what === 'away' && i === 1) { S.hand.at.x = innerWidth * .52; S.hand.at.y = innerHeight * .7; f.fix?.(f.foes.map((s) => [s.k, st.see(f.mark(s.k))]).sort((a, b) => (a[1].front ? Math.hypot(a[1].x - innerWidth / 2, a[1].y - innerHeight / 2) : 1e6) - (b[1].front ? Math.hypot(b[1].x - innerWidth / 2, b[1].y - innerHeight / 2) : 1e6)).at(-1)[0]); } window.__go(what === 'kill' ? 8 : 16); }
  const ok = !!good(); if (what === 'away') for (let n = 40; n--;) window.__go(1); /* pictures that nobody waits for pile up without a graphics chip, and the screenshot stands behind all of them */ st.C.render = draw; window.__go(1); return { what, ok, t: +f.t.toFixed(2), score: score(), into: f.into, rail: f.rail, cur: S.hand.at, notes: S.hud.notes?.l.map((n) => n.id), weak: f.foes.filter((s) => f.weak(s.k)).length }; }"""
# the same moment with the marks as they stood before: his numbers at his own ship, and no notes
OLD = "([old]) => { const H = window.lock.hud; if (old) { window.__notes = H.notes; H.notes = false; } else H.notes = window.__notes; window.__go(1); window.__go(1); }"
# the same moment with the names of the gun and the missiles at the ring
FULL = "async ([full]) => { (await import('./lock-alerts.js')).GAUGE.lean = !full; window.__go(1); window.__go(1); }"
CHAIN = "() => { const f = window.lock.f; return { into: f.into, chain: !!f.painting?.chain, painting: !!f.painting, u: f.u, kill: f.duo?.kill, words: window.lock.hud.words.map((w) => w.text) }; }"
# a run of all battles with numbers that this test makes up
MADE = """async () => { const { Run, LENGTH } = await import('./ladder-run.js'), c = new Run(), one = { kit: ['breaker', 'torpedo', 'pulse', 'disruptor'], strong: [['disruptor', 1, 12], ['torpedo', 1, 15], ['pulse', 0, 20]], theirs: .1, shooters: 4, volleys: { n: 8, shots: 20, hits: 9, slipped: 2 }, harm: [{ name: 'Lictor', ship: 'escort', hits: 2, hull: .1, shield: .5 }], off: [12, -20, 31, 8], best: 6, gun: 0, mostLocks: 2, told: { shake: [3, 2], chase: [1, 1] }, unused: ['burn'], kills: [['Ultimatum', 31]], end: null, view: { fps: 118 } };
  for (let n = 0; n < LENGTH; n++) { const i = n % 5, q = c.done({ ...one, salvos: n === 2 || n === 8 ? [[4, .5], [3, .9]] : [], sent: 2, spinal: n === 3 || n === 8 ? [['evaded', .7], ['hit', null]] : [], warned: 2, won: i !== 3, hull: [.9, .7, .5, 0, .3][i], left: [.9, .7, .5, 0, .3][i], secs: [31, 42, 57, 63, 48][i], perMin: [12, 18, 24, 30, 26][i], took: { full: [1, 2, 3, 6, 4][i], grazes: 1 }, dodges: { perfect: [4, 6, 8, 7, 9][i], close: 1, early: 0, missed: 1 }, shots: { all: [7, 9, 11, 8, 10][i], perfect: 4 }, flight: { behind: .3, breaks: i + 2, jinks: 3, driven: 1, repairs: [0, 1, 0], spoiled: 1, torn: 2, burn: 6, brakes: 1, past: 1, saw: 0, evades: 2, clean: 1, chase: { held: 11, closes: 172, without: 40, far: 14 }, tails: [[6.2, 'A'], [3.1, 'S'], [2, 'escort'], [4, 'none']] }, windows: { shown: 2, clicked: 1, kill: 1, spare: 0, beside: 0, passed: 1, ended: {} } }); q.word = 'yes'; q.fair = 'partly'; if (q.id === 'elite') c.picks('Gunboat'); if (q.id === 'captain') c.picks('Not sure'); }
  localStorage.setItem('nmb-battles', JSON.stringify({ v: 1, rules: '@RULES@', kind: 'battles', id: 'battles-e2e', when: new Date().toISOString(), level: 'normal', seed: 1, done: true, stopped: false, fps: 118, fights: c.fights })); }"""
FITS = """() => { const l = []; for (const e of document.querySelectorAll('#start h1,#start p,#start button,#start span,#end p,#end button,#end dt,#end dd')) { if (!e.textContent || !e.checkVisibility()) continue; const q = e.getBoundingClientRect(); if (q.left < -1 || q.right > innerWidth + 1 || e.closest('#start') && (q.top < -1 || q.bottom > innerHeight + 1)) l.push(e.textContent.slice(0, 40)); } return l; }"""


# what whole pictures cost on this machine, in twenty moments of a battle, two seconds apart: ms until the card has drawn each one, triangles, draws
WEIGHT = """() => { const S = window.lock, st = S.stage, draw = st.C.render, gl = st.R.getContext(), px = new Uint8Array(4), m = document.getElementById('marks'), ms = [], tris = [], draws = []; st.pace.hold = true; st.pace.step = 0; st.apply(); st.R.info.autoReset = false;
  for (let n = 0; n < 20 && !S.f.over; n++) { st.C.render = () => {}; for (let i = 0; i < 120 && !S.f.over; i++) { const f = S.f; f.me.hull = f.me.full; f.me.hurt.length = 0; for (const s of f.foes) s.hull = s.full; if (f.painting) f.resume?.(); window.__go(16); } st.C.render = draw; window.__go(16); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); for (let i = 0; i < 2; i++) { st.R.info.reset(); const t = window.__real(); window.__go(16); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); m.getContext('2d').getImageData(0, 0, 1, 1); ms.push(window.__real() - t); tris.push(st.R.info.render.triangles); draws.push(st.R.info.render.calls); } }
  st.R.info.autoReset = true; const mid = (l) => l.sort((a, b) => a - b)[l.length >> 1]; return { n: ms.length, ms: Math.round(mid(ms)), kilotris: Math.round(mid(tris) / 1e3), draws: mid(draws) }; }"""
BEFORE = "782c20a7a26d65df3d1793ab52d701f66beb60b2"  # the page of the first run of twelve battles


# the comparison of the explosions (lock-compare.js): on to second x of turn i. Only the last pictures before it are drawn: a fire makes its picture anew a quarter at a time
COMPARE = """([i, x]) => { const S = window.lock, st = S.stage, draw = st.C.render; st.C.render = () => {}; let n = 0; const b = S.bench, to = (y) => { while (n++ < 9000 && S.bench && (b.i < i || b.i === i && b.t < y)) window.__go(16); }; to(x - .2); st.C.render = draw; to(x); return { turn: b.now, t: +b.t.toFixed(2), part: b.part, left: b.left, beat: b.beat, stands: b.seen.at(-1)?.[2], gone: S.f?.s.filter((s) => s.gone).map((s) => s.k), fires: [...new Set((st.api.fx.vfx?.blasts?.nova?.tiles?.turns?.l || []).map((e) => e.key.slice(0, 3)))].sort(), words: document.getElementById('where').textContent, n }; }"""
COMPARED = """() => { const S = window.lock, st = S.stage; st.C.render = () => {}; let n = 0; while (n++ < 9000 && S.bench) window.__go(16); return { n, hidden: document.getElementById('end').hidden, f: !!S.f, run: window.ladder.run?.fights.length ?? null }; }"""

ONLY = os.environ.get("LADDER_RUNS", "").split()  # a short part: start (only the start and the table), battles (the briefs, the moments and the questions), hand (the choice of four missiles and their moments, the ring, the menu on E with the real mouse, chaff on C, a pause), cost (whole pictures in the two heaviest battles, this page against the page of the first run). compare (the comparison of the explosions, and a battle after it). Empty: all of it


GONE = set()


def missing(e, wrong):
    """A file that the page asks for and does not get: its address once. The sounds are not in the repository, only on the served page."""
    name = e.url.split("?")[0]
    if e.status < 400 or name in GONE:
        return
    GONE.add(name)
    if "/sounds/" in name or name.endswith("/favicon.ico"):
        return
    print("ladder MISSING", e.status, name, flush=True)
    wrong.append(f"missing {name}")


def play(b, home, size, wrong):
    tag, t0 = f"ladder-{size[0]}", time.time()
    p = b.new_page(viewport={"width": size[0], "height": size[1]})
    p.set_default_timeout(150_000)
    p.add_init_script(REAL)
    p.add_init_script(CLOCK)
    p.add_init_script(STORE)
    p.add_init_script("Element.prototype.requestPointerLock = function () { window.__locks = (window.__locks || 0) + 1; return Promise.resolve(); }")
    p.on("pageerror", lambda e: wrong.append(f"{tag} page error {str(e)[:600]}"))
    p.on("console", lambda e: None if "404" in e.text else heard(e, "ladder", wrong))  # that line names no file: missing() does
    p.on("response", lambda e: missing(e, wrong))
    p.goto(home)
    p.wait_for_selector("#start h1")
    p.wait_for_timeout(700)

    def look(name):
        show(p, f"{tag}-{name}")
        bad = p.evaluate(FITS)
        if bad:
            wrong.append(f"{name} {size[0]} does not fit: {bad}")
        print(f"ladder {tag} {name}, real {time.time() - t0:.0f} s", flush=True)

    def begin(name):
        p.evaluate(JUMP, name)
        p.wait_for_selector("#end .ships")
        p.wait_for_timeout(200)
        if name != "elite":
            look(f"brief-{name}")
        p.click("text=Start the battle")
        p.wait_for_function("() => window.lock?.f?.wings && window.lock.stage && !window.lock.over && !window.lock.busy", polling=300)
        p.evaluate("() => { const st = window.lock.stage; if (!st.pace) st.tune(16); st.pace.hold = true; st.pace.step = 0; st.apply(); }")

    look("start")
    if "compare" in ONLY:
        p.click("text=Compare the explosions")
        p.wait_for_function("() => window.lock?.bench && !window.lock.busy", polling=300)
        for turn, x in ((0, 2.8), (1, 2.8), (1, 6.8), (1, 10.8), (2, 2.8), (2, 6.8), (2, 10.8), (3, 10.8), (5, 2.8), (5, 4.6), (6, 2.8), (6, 4.6)):
            q = p.evaluate(COMPARE, [turn, x])
            print("ladder compare", json.dumps(q), flush=True)
            if q["turn"] != ["load", *["old", "new", "new", "old"] * 2][turn] or abs(q["t"] - x) > .1:
                wrong.append(f"the comparison stands at {q['turn']} {q['t']}, not at {turn} {x}")
            if x == 2.8 and turn and q["fires"] != {1: [], 2: ["gfd"], 5: [], 6: ["spc"]}[turn]:
                wrong.append(f"the fires of turn {turn} are {q['fires']}")
            show(p, f"{tag}-compare-{turn}-{x:g}")
        print("ladder compare over", json.dumps(p.evaluate(COMPARED)), flush=True)
        p.wait_for_timeout(300)
        look("compared")
        docs = p.evaluate("() => window.__docs || {}")
        print("ladder compare saved", json.dumps(docs)[:3000], flush=True)
        if [d.get("kind") for d in docs.values()] != ["blasts"] or "Saved." not in p.inner_text("#end"):
            wrong.append(f"the comparison is not saved as it should be: {list(docs)}")
        p.click("text=Back to the start")
        p.wait_for_selector("#start h1")
        p.click("text=Compare the explosions")  # and once more, stopped in the middle
        p.wait_for_function("() => window.lock?.bench && !window.lock.busy", polling=300)
        p.evaluate(COMPARE, [0, 1])
        p.keyboard.press("Escape")
        if not p.is_visible("#start h1") or p.evaluate("async () => !!window.lock.bench || (await import('./lock-ends.js')).LOOK.old"):
            wrong.append("Esc does not stop the comparison")
        p.click("#start button.main")
        p.wait_for_selector("#end .ships")
        begin("six")
        q = p.evaluate("() => { for (let i = 0; i < 60; i++) window.__go(16); const S = window.lock; return [S.f.t, S.over, !!S.bench]; }")
        print("ladder compare then a battle", q, flush=True)
        if not q[0] > .3 or q[1] or q[2]:
            wrong.append(f"no battle runs after the comparison: {q}")
        p.evaluate(ENDS, [True])  # and from there back to the comparison: the battle must not be drawn while the screen is measured
        p.evaluate("() => { document.getElementById('end').hidden = true; window.LADDER.setup(); }")
        p.click("text=Compare the explosions")
        if p.evaluate("() => !!window.lock.f"):
            wrong.append("the battle before the comparison is still drawn")
        p.wait_for_function("() => window.lock?.bench && !window.lock.busy", polling=300)
        p.close()
        return
    if "hand" not in ONLY:  # the table first: it costs nothing, and a runner that dies later does not take it along
        p.evaluate(MADE.replace("@RULES@", rules()))
        p.goto(home)
        p.wait_for_selector("#start h1")
        p.click("text=Show your last results")
        p.wait_for_timeout(400)
        look("table")
        if p.locator("#end .battles tbody tr").count() != 12:
            wrong.append(f"the table has {p.locator('#end .battles tbody tr').count()} rows")
        if "You fired 36, and 24 at the right moment." not in p.inner_text("#end"):
            wrong.append("the results do not say how his missiles did")
        p.evaluate("() => localStorage.removeItem('nmb-battles')")
        p.goto(home)
        p.wait_for_selector("#start h1")
        p.wait_for_timeout(700)
    battles = not ONLY or "battles" in ONLY
    if battles or "hand" in ONLY:
        p.click("#start button.main")
        p.wait_for_selector("#end .ships")
    if battles:
        for name, moments in (("runner", ("far", "burn", "catch")), ("tail", ("behind", "brake", "past")), ("pack", ("damaged", "destroyed")), ("elite", ("dodge",)), ("all", ("salvo", "aimed")), ("six", ("edge",))):
            begin(name)
            for what in moments:
                s = p.evaluate(CHASE, [what])
                print("ladder battle", name, json.dumps(s), flush=True)
                look(f"{name}-{what}")
                if not s["ok"] or s["drawn"] < s["ships"]:
                    wrong.append(f"{name} {what}: {s}")
                if what == "salvo":  # one press, and the missile is gone
                    was = p.evaluate("() => window.lock.f.mix.chaff.left")
                    p.keyboard.press("c")
                    p.evaluate("() => { const st = window.lock.stage, draw = st.C.render; st.C.render = () => {}; for (let i = 0; i < 29; i++) window.__go(16); st.C.render = draw; window.__go(16); }")  # only the last picture is drawn: 30 of them stood before the screenshot, and at 2560 that took longer than its time limit
                    c = p.evaluate("([was]) => { const M = window.lock.f.mix; return { was, left: M.chaff.left, gone: M.air ? M.air.pulled : 1, alert: window.lock.hud.alerts?.now?.word }; }", [was])
                    print("ladder chaff", json.dumps(c), flush=True)
                    look("all-chaff")
                    if c["left"] != was - 1 or c["gone"] < 1:
                        wrong.append(f"chaff: {c}")
            if name != "elite":
                continue
            p.evaluate(ENDS, [True])  # the questions and the comment on one screen, and here the one for the best pilot too, with the shape of each ship
            p.evaluate("() => window.__go(600)")
            p.wait_for_timeout(500)
            look("asks")
            if p.locator("#end .words button.craft svg").count() != 2:
                wrong.append("the question does not show the two ships")
            p.keyboard.press("1")
            p.keyboard.press("2")
            p.click("#comment")
            p.keyboard.type("Wave 3 of 4")  # the numbers belong to the comment now
            answers = p.locator("#end .questions button[aria-pressed=true]").count()
            if answers != 2 or p.input_value("#comment") != "Wave 3 of 4" or p.locator("#end .questions button.main").is_enabled():
                wrong.append(f"a key in the comment changed the answers: {answers}")
            p.click("#end h1, #end .big")
            p.keyboard.press("3")
            p.keyboard.press("1")
            p.wait_for_timeout(200)
            look("asks-done")
            if not p.locator("#end .questions button.main").is_enabled():
                wrong.append("Next stays shut after all answers")
            kept = p.evaluate("() => (JSON.parse(localStorage.getItem('nmb-battles'))?.fights || []).map((q) => [q.word, q.hard, q.fair, q.note])")
            print("ladder answers", json.dumps(kept), flush=True)
            p.click("#end .questions button.main")
    if "hand" in ONLY or not ONLY:  # the choice of four missiles, by key and by mouse, and the moment of each one
        if battles:  # the battles before have left the first page of this run
            p.evaluate(JUMP, "runner")
            p.wait_for_selector("#end .kit .kinds button")
            p.wait_for_timeout(200)
        look("choice")
        kit = lambda: p.evaluate("() => window.ladder.kit.join(' ')")  # noqa: E731
        if p.locator("#end .kit .kinds button").count() != 4 or kit() != "breaker torpedo pulse disruptor":
            wrong.append(f"the choice begins with {kit()}")
        for key in "221":
            p.keyboard.press(key)
        if kit() != "disruptor torpedo torpedo breaker":
            wrong.append(f"after the keys 2, 2 and 1 he has {kit()}")
        look("choice-changed")
        low = p.evaluate("() => { const b = document.querySelector('#end button.main').getBoundingClientRect(); return [b.bottom | 0, innerHeight]; }")
        print("ladder choice: the button to start ends at", json.dumps(low), flush=True)
        for i in range(4):
            p.locator("#end .kit .kinds button").nth(i).click()
        if kit() != "breaker torpedo pulse disruptor":
            wrong.append(f"after four clicks he has {kit()}")
        for name, moments in (("screen", (("breaker", "BREAKER", "1"),)), ("pack", (("disruptor", "DISRUPTOR", "4"), ("pulse", "PULSE", "3"), ("torpedo", "TORPEDO", "2"))), ("spinal", (("spinal", "PULSE", "3"),))):
            begin(name)
            for what, word, key in moments:
                s = p.evaluate(MOMENT, [what, word])
                print("ladder moment", json.dumps(s), flush=True)
                look(f"moment-{what}")
                if not s["ok"] or s["key"] != key:
                    wrong.append(f"moment {what}: {s}")
                    continue
                p.keyboard.press(key)
                q = p.evaluate(STRUCK, [14])
                print("ladder struck", what, json.dumps(q), flush=True)
                look(f"moment-{what}-hits")
                right = {"breaker": q["shield"] <= 0.01 and q["engines"], "disruptor": q["stun"] and q["shield"] <= 0.01, "pulse": q["dark"] and q["all"], "torpedo": q["gone"], "spinal": q["dark"] and not q["siege"] and q["hull"] < 0.75}[what]
                if q["sent"] != 1 or not right:
                    wrong.append(f"the missile {what} did not do its work: {q}")
    if "hand" in ONLY or not ONLY:  # what stands round the ring of his target, before and after, and one real click in the kill window
        begin("pack")
        for what in ("quiet", "busy", "weak", "kill", "space", "away"):
            s = p.evaluate(RING, [what])
            print("ladder ring", json.dumps(s), flush=True)
            if not s["ok"]:
                wrong.append(f"ring {what}: {s}")
            look(f"ring-{what}")
            if what in ("quiet", "busy", "kill"):
                print("ladder marks cost", what, json.dumps(p.evaluate(COST)), flush=True)
            if what in ("quiet", "busy"):
                p.evaluate(OLD, [True])
                look(f"ring-{what}-before")
                p.evaluate(OLD, [False])
                p.evaluate(FULL, [True])
                look(f"ring-{what}-names")
                p.evaluate(FULL, [False])
            if what == "kill" and s["ok"]:
                p.mouse.move(s["cur"]["x"], s["cur"]["y"])
                was = p.evaluate(CHAIN)
                p.mouse.click(s["cur"]["x"], s["cur"]["y"])
                p.evaluate("() => window.__go(16)")
                now = p.evaluate(CHAIN)
                print("ladder ring click", json.dumps([was, now]), flush=True)
                if not now["chain"]:
                    wrong.append(f"a click of the browser in the kill window opens no chain: {was} {now}")
                look("ring-chain")
                p.evaluate("() => { const f = window.lock.f, C = window.lock.stage.C, draw = C.render; C.render = () => {}; for (let i = 0; i < 900 && f.painting; i++) { if (i === 60) f.resume?.(); window.__go(16); } C.render = draw; }")
        begin("tail")
        if size[0] > 1366:
            p.close()
            return
        p.evaluate(CHASE, ["begins"])
        # his own mouse: the browser draws the cross, nobody holds it, and the place that counts is its place
        p.evaluate("() => { const S = window.lock; S.right = S.weave = false; window.__go(16); }")

        def hand(x, y, n=1):
            p.mouse.move(x, y, steps=n)
            p.evaluate("() => window.__go(16)")
            q = p.evaluate(HAND)
            if q["hot"] is None and max(abs(q["cur"][0] - x), abs(q["cur"][1] - y)) > 1.5:
                wrong.append(f"the mouse is at {x}, {y} and the page counts {q['cur']}")
            return q

        for x, y in ((200, 150), (1300, 700), (40, 740), (700, 380)):
            h = hand(x, y, 6)
        p.mouse.down()
        p.mouse.up()
        h = hand(640, 300)
        print("ladder hand", json.dumps(h), flush=True)
        if "crosshair" not in h["cursor"]:
            wrong.append(f"the cursor of the browser: {h['cursor']}")
        h = hand(*h["ship"])
        at = h["ship"]
        p.keyboard.down("e")
        kinds = p.evaluate("() => window.lock.f.rack.map((m) => m.id)")
        for i, (dx, dy) in ((0, (0, -90)), (1, (90, 0)), (2, (0, 90)), (3, (-90, 0))):
            c = p.evaluate("() => window.lock.menu.at")
            p.mouse.move(c["x"] + dx, c["y"] + dy, steps=4)
            p.evaluate("() => window.__go(16)")
            h = p.evaluate(HAND)
            print("ladder hand in the menu", kinds[i], json.dumps(h), flush=True)
            if h["hot"] != kinds[i]:
                wrong.append(f"the menu shows {h['hot']}, not {kinds[i]}")
            if i in (1, 2):
                look(f"menu-{kinds[i]}")
        p.keyboard.up("e")
        p.evaluate("() => window.__go(16)")
        h = p.evaluate(HAND)
        print("ladder hand after", json.dumps(h), "it began at", json.dumps(at), flush=True)
        look("menu-after")
        if h["kind"] != kinds[3] or not h["ghost"]:
            wrong.append(f"after the menu: {h}")
        hand(500, 420)
        p.keyboard.press("Escape")
        p.wait_for_selector("#wait button", state="visible")
        p.click("#wait button >> nth=0")
        p.wait_for_function("() => !window.lock.paused", timeout=20000)
        h = hand(610, 410)
        print("ladder hand after a pause", json.dumps(h), flush=True)
        # the picture gets cheaper in the middle of a battle: the card must build no program for that
        n = p.evaluate("() => { const st = window.lock.stage, R = st.R, n = () => R.info.programs.reduce((a, x) => Math.max(a, x.id), 0); window.__go(16); const was = n(), out = []; for (const step of [0, 1, 2, 3, 4, 5, 0]) { st.pace.step = step; st.apply(); window.__go(16); out.push(n() - was); } return out; }")
        print("ladder programs built by a cheaper picture", json.dumps(n), flush=True)
        if any(n):
            wrong.append(f"a cheaper picture builds programs: {n}")
    if (n := p.evaluate("() => window.__locks || 0")):
        wrong.append(f"the page asked {n} times to hold the mouse")
    p.close()


def weigh(b, homes, wrong):
    """The same two battles on both pages, one after the other, on the same machine."""
    pages, sums = {}, {}
    for name, home in homes.items():
        p = pages[name] = b.new_page(viewport={"width": 1366, "height": 768})
        p.set_default_timeout(150_000)
        for script in (REAL, CLOCK, STORE, "Element.prototype.requestPointerLock = () => Promise.resolve();"):
            p.add_init_script(script)
        p.goto(home)
        p.wait_for_selector("#start h1")
        p.wait_for_timeout(700)
        p.click("#start button.main")
        p.wait_for_selector("#end .ships")
    for battle in ("six", "all"):  # the two with the most ships
        for name, p in pages.items():
            p.evaluate(JUMP, battle)
            p.wait_for_selector("#end .ships")
            p.wait_for_timeout(200)
            p.click("text=Start the battle")
            p.wait_for_function("() => window.lock?.f?.wings && window.lock.stage && !window.lock.over && !window.lock.busy", polling=300)
            p.evaluate("() => { const st = window.lock.stage; if (!st.pace) st.tune(16); }")
            q = p.evaluate(WEIGHT)
            sums[name] = sums.get(name, 0) + q["ms"]
            print("ladder weight", battle, name, json.dumps(q), flush=True)
    print("ladder weight of both", json.dumps(sums), flush=True)
    if sums["now"] > sums["before"] * 1.05:
        wrong.append(f"the pictures cost more than before: {sums}")


SIZES = [s for s in ((1366, 768), (2560, 1263)) if str(s[0]) in os.environ.get("LADDER_SIZES", "1366 2560").split()]


def serve(root):
    """The page as page.cjs of that tree builds it, on a server of its own. → its address. fine: the full picture without a graphics chip; without it there is no st.pace"""
    out = Path(tempfile.mkdtemp()) / "page"
    made = subprocess.run(["node", "--expose-internals", str(root / "previews" / "westerlund" / "page.cjs"), str(out), "ladder"], capture_output=True, text=True, timeout=120, check=False)
    print("ladder", (made.stdout + made.stderr).strip()[:900], flush=True)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(out)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{srv.server_address[1]}/index.html?fine"


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] the difficulty test: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    home = serve(ROOT)
    wrong = []
    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        if "cost" in ONLY:
            old = Path(tempfile.mkdtemp()) / "old"
            for args in (["fetch", "--quiet", "--depth", "1", "origin", BEFORE], ["worktree", "add", "--quiet", "--detach", str(old), BEFORE]):
                subprocess.run(["git", "-C", str(ROOT), *args], check=True, timeout=300)
            weigh(b, {"before": serve(old), "now": home}, wrong)
        for size in [] if "cost" in ONLY else [(1366, 768), (2560, 1263)] if "hand" in ONLY else SIZES:
            try:
                play(b, home, size, wrong)
            except Exception as e:  # the other size still counts
                wrong.append(f"{size[0]} {str(e)[:900]}")
        b.close()
    print("ladder sounds that only the served page has:", sum("/sounds/" in n for n in GONE), flush=True)
    print("ladder FAULTS", (wrong + [f"black: {n}" for n in BLACK]) or "none", flush=True)
    print("the job stops here on purpose")
    return 1


if __name__ == "__main__":
    sys.exit(main())
