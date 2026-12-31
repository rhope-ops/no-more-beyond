"""Pictures of the firing solution test (previews/westerlund/lock.html), played by a simple hand. TEMPORARY, not a check: only a manual run draws, and then it stops the job on purpose, so that the other tests do not run for a picture."""
import base64
import functools
import http.server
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
from browser import launch  # noqa: E402

CLOCK = """(() => { let T = 1000, list = []; performance.now = () => T; window.requestAnimationFrame = (f) => list.push(f); window.cancelAnimationFrame = () => {};
  window.__go = (dt = 33) => { T += dt; const l = list; list = []; for (const f of l) f(T); }; })();"""
# each run: the address, the size, and its pictures: [name, what is set before, when to draw]. Between them nothing is drawn. OLD: the same scene with the picture as it was before lock-clear.js
HAND = """
const S = window.lock, st = S.stage, draw = st.C.render, blind = () => { st.C.render = () => {}; }, sight = () => { st.C.render = draw; };
const aim = (f, k = f.cur) => { const m = st.see(f.mark(k)); S.cur = { x: S.cur.x + (m.x - S.cur.x) * .3, y: S.cur.y + (m.y - S.cur.y) * .3 }; }, calm = (f) => { for (const x of f.foes) { x.T = Math.min(x.T, .7); x.rest = Math.max(x.rest, 1); x.jink = 9; x.flare = null; } };
const perfect = (f) => { const s = f.s[f.cur], B = f.band; s.L = 1; s.solid = 9; if (!f.painting && B?.on && Math.abs(f.u - f.pass.mid - B.c) < B.h * .5) S.press('fire'); }, pickAt = (px, py) => { const K = S.take, f = S.f; if (!K?.picks) return; const c = st.see(f.at(st.run1.k)); S.cur = { x: c.x + px, y: c.y + py }; if (K.phase === 'pick' && K.t > .5) S.tapped(); };
const chain = (f) => { const c = f.painting?.chain; if (c && c.done == null && c.clock >= c.at - .01) S.tapped(); }, wait = (secs) => { let n = 0; return () => (n += .016) > secs; }, step = (id, more = () => {}) => () => { const l = S.lesson; if (!l) return true; if (l.now.id !== id && !S.f.painting) { l.ask(); return false; } aim(S.f); return l.now.id === id && more(l, S.f); };
const foes = (hull, sh) => (f) => { f.foes.forEach((s, i) => { s.hull = s.full * hull[i % hull.length]; s.sh = s.top * sh[i % sh.length]; s.down = sh[i % sh.length] ? 0 : f.t + 99; }); f.me.hull = f.me.full * hull[0]; }, lit = (f) => { const s = f.foes[0]; if (!s.flare) s.flare = { from: f.t, hit: f.t + .85 }; f.foes.slice(1).forEach((x) => { x.T = .75; }); };
// the eye beside ship k: `far` of its length away, on the side `way` of its own axes. open1: holes at these places along the ship, on the side of the eye. to: the place along the ship that it looks at, 0 = its middle
const near = (k, far, way, fixed = false, to = 0) => { st.near0 = null; /* the place of a look from before is long left behind: that picture had only stars */ const A = st.reel.ships[k], L = Math.max(A.len, A.box.max.y - A.box.min.y), hold = st.look0 ??= st.look; st.look = function (from, at) { hold.call(this, from, at); this.api.cam.fov = 40; const v = at.clone().set(...way).normalize().applyQuaternion(this.near0?.k === k ? this.near0.q : (this.near0 = { k, q: A.g.quaternion.clone(), p: A.g.position.clone().sub(this.base(at.clone())) }).q); const c = this.near0.p.clone().add(this.base(at.clone())); const home = (fixed || this.wrecks[k] != null ? c : A.g.position.clone()).add(at.clone().set(A.box.max.x * 2 * to, 0, 0).applyQuaternion(A.g.quaternion)); from.copy(home).addScaledVector(v, L * far * 1.6); at.copy(home); const pix = 2 * Math.tan(this.api.cam.fov * Math.PI / 360) / Math.max(1, this.H || 810); for (const w of this.wear) w.eye(from, pix); }; };
const open1 = (k, l) => { const A = st.reel.ships[k], K = st.reel.kin.hull[k], V3 = A.g.position.constructor; A.g.updateMatrixWorld(true); l.forEach((x, i) => { const p = K.edge(A.box.max.x * 2 * x, A.len * .02, .3, .9); A.hits.push([new V3(p.x, p.y, p.z), A.len * (.035 + .01 * i), st.now2 - 1.5, 0]); }); };
// a hit that goes through, from the side of the eye: what: 'slug' breaks bone, 'beam' burns (lock-flesh.js)
const into = (k, x, what, lost = .12) => { const A = st.reel.ships[k], K = st.reel.kin.hull[k], V3 = A.g.position.constructor; A.g.updateMatrixWorld(true); const e = K.edge(A.box.max.x * 2 * x, A.len * .02, .3, .9), p = new V3(e.x, e.y, e.z), n = new V3(.35, .3, .9).normalize().applyQuaternion(A.g.quaternion), old = st.blow; st.blow = () => ({ dir: n.clone().negate(), what, hit: p.clone().applyMatrix4(A.g.matrixWorld) }); st.hole(A, p, st.wide(k, lost), st.now2, false, n); st.blow = old; };
const heave = (x0 = .06) => [['before', (f) => { near(0, 1.5, [.15, .25, .95], true); lit(f); }, () => { const x = S.f.threat; return x && x.flare.hit - S.f.t < x0; }], ['push', () => { S.press('dodge'); }, wait(.35)], ['passes', null, wait(.3)], ['catch', null, wait(.9)], ['after', null, wait(1.6)]];
// a battle without a hand: the player only looks, and lives. gang: so many are on ship k. settled: those have arrived. fires: a shot between two others is on its way
const battle = () => { aim(S.f); calm(S.f); S.f.me.hull = S.f.me.full; for (const s of S.f.s) if (s.k) s.hull = Math.max(s.hull, s.full * .3); }, on = (k) => S.f.s.filter((s) => s.k && !s.gone && !s.back && s.on === k && !!s.mate !== !!S.f.s[k].mate), gang = (k) => on(k).length, settled = (k) => on(k).every((s) => { const q = s.way.slots.at(-1); return S.f.t > q.t0 + q.secs + .3; }), fires = () => st.shots.some((q) => q.k && q.to && S.f.t > q.go + .04 && S.f.t < q.land + .02);
// how far the barrel of the great gun points past its mark, in degrees. It goes into the log of the run
const line = () => { const m = st.great.mouth(), F = st.reel.ships[st.run1.k], to = st.run1.spot.p.clone().applyMatrix4(F.g.matrixWorld).sub(m.muzzle).normalize(); console.error('barrel still to turn', (Math.acos(Math.min(1, to.dot(m.dir))) * 180 / Math.PI).toFixed(3), 'degrees, the ship turned', (st.great.dq ? 2 * Math.acos(Math.min(1, st.great.dq.w)) * 180 / Math.PI : 0).toFixed(1)); return true; };
const key = (type, code) => dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
// the worst that he saw: ship k flies right behind the own one. Call it once for each picture. The eye goes there against its own will
const hides = (k) => { const E = st.eye1, d = S.f.at(k).map((x, i) => x - S.f.at(0)[i]), dot = (a) => d[0] * a[0] + d[1] * a[1] + d[2] * a[2], rad = Math.PI / 180, [x, y] = [E.r, E.u].map((a) => Math.atan2(dot(a), dot(E.f)) / rad); E.az += x + Math.atan2(.42, 3.1) / rad; E.el += y + Math.atan2(.62, 3.1) / rad; E.va = E.ve = 0; };
const RUNS = {
  s: ['fight=1&seed=5&ship=own&nolesson', [['still', null, () => { aim(S.f); calm(S.f); return S.f.t > 3; }], ['move', null, wait(.09)]]],
  l: ['fight=1&seed=5&ship=own', [['solve', null, step('solve', (l) => l.t > 1.6)], ['lock', null, step('lock', (l, f) => Math.abs(f.u - f.pass.mid + .12) < .03)], ['perfect', null, step('perfect', (l, f) => f.band?.on && Math.abs(f.u - f.pass.mid + .15) < .03)], ['own', null, step('own', (l) => l.t > .6)], ['distance', null, step('distance', (l) => l.t > 1.2)], ['reach', null, step('reach', (l) => l.t > 1)], ['choose', null, step('choose', (l) => l.t > 1)], ['radial', () => key('keydown', 'KeyE'), (() => { const w = wait(.6); return () => w() && S.f.choosing; })()], ['missiles', () => key('keyup', 'KeyE'), step('missiles', (l) => l.t > 1)], ['theirs', null, step('theirs', (l, f) => f.s[1].T > .6)], ['dodge', null, step('dodge', (l, f) => { if (l.t > .5 && !l.note && f.threat) S.press('fire'); /* his guns are held, and it says so */ return f.threat && f.threat.flare.hit - f.t < .25; })], ['burn', null, step('burn', (l) => l.t > 1)], ['others', null, step('others', (l) => l.t > .5)], ['chain', null, step('chain', (l, f) => l.t > 1.5 && f.opens)], ['spine', null, step('spine', (l) => l.t > .8)], ['steps', null, step('steps', (l) => l.t > .5)]]],
  // what only a leader learns
  L: ['fight=4&seed=5&ship=own', [['own', null, step('own', (l) => l.t > .6)], ['call', null, step('call', (l, f) => l.t > 1 && f.trust >= f.need)]]],
  h: ['fight=1&seed=5&ship=own&nolesson', [['states', (f) => foes([.95, .5, .12], [1, .5, .12])(f), () => { aim(S.f); calm(S.f); foes([.95, .5, .12], [1, .5, .12])(S.f); return S.f.t > 4; }], ['bare', null, (() => { const w = wait(2.5); return () => { aim(S.f); calm(S.f); foes([.95, .5, .12], [0])(S.f); return w(); }; })()], ['charge', null, () => { aim(S.f); lit(S.f); const s = S.f.foes[0]; return S.f.t - s.flare.from > .5; }], ['own-hurt', null, (() => { const w = wait(2.5); return () => { aim(S.f); calm(S.f); foes([.15], [.3])(S.f); S.f.me.sh = S.f.me.top * .2; return w(); }; })()], ['broken', (f) => { f.strikes(f.foes[1]); f.wreck(f.me, 'guns'); f.wreck(f.me, 'engines'); f.me.heat = 80; }, wait(1)]]],
  c: ['fight=1&seed=5&ship=own&nolesson', [['ready', (f) => { const s = f.s[1]; s.hurt = ['engines']; s.hull = s.full * .39; s.sh = 0; s.down = 99; st.lose(1, 'engines'); }, () => { const f = S.f; aim(f); calm(f); f.s[f.cur].L = 1; f.s[f.cur].solid = 9; return f.opens && f.cur === 1; }], ['click', () => { S.press('fire'); }, wait(.05)], ['first', null, () => { const c = S.f.painting?.chain; return !!c && c.clock > c.at - .06; }], ['strike', null, () => { chain(S.f); const c = S.f.painting?.chain; return !!c && c.hits > 1 && c.clock - c.last > .2; }], ['rain', null, () => { chain(S.f); const c = S.f.painting?.chain; return !!c && c.hits > 4 && c.clock - c.last > .12; }], ['storm', null, () => { chain(S.f); const c = S.f.painting?.chain; return !!c && c.hits > 6 && c.clock - c.last > .11; }], ['nine', null, () => { chain(S.f); const c = S.f.painting?.chain; return !!c && c.hits > 8 && c.clock - c.last > .1; }], ['dies1', null, () => { chain(S.f); return S.f.s[1].gone && st.wrecks[1] != null && st.now2 - st.wrecks[1] > .45; }], ['dies2', null, () => st.now2 - st.wrecks[1] > 1.2], ['dies3', null, () => st.now2 - st.wrecks[1] > 2.4]]],
  // the two windows of a weakened ship among five: between them, the line in the green one, its hit, and the ship that drifts, early and late. Then one that ordinary fire left without guns and engines, and the line in the magenta one
  // the counter-shot: two perfect dodges in a row, the line swings in and their next shot stands still, the click, and then it goes on. In waits and in-window the red moon stands at the same place
  // one dodge and one turn: the sky and the rocks travel across the picture, the ring stays where it is (lock-eye.js, WEIGHT)
    // &fine: with the planet that a computer with a graphics chip draws
  Z: ['fight=2&seed=5&ship=own&nolesson&fine', (() => { const quiet = () => { const f = S.f; aim(f); f.s[f.cur].L = 1; for (const x of f.foes) { x.jink = 9; if (!x.flare) { x.T = Math.min(x.T, .5); x.rest = Math.max(x.rest, 1); } } return f.t; }, then = (secs) => { let t0 = null; return () => { const t = quiet(); t0 ??= t; return t - t0 > secs; }; }; return [['calm', null, () => quiet() > 3], ['calm-later', null, then(.5)], ['dodge-0', () => { const f = S.f, s = f.foes.find((q) => q.k !== f.cur); s.phase = 'line'; s.T = 1; s.rest = 0; s.flare = { from: f.t - .85, hit: f.t }; f.blocked = 0; S.press('dodge'); }, then(.12)], ['dodge-1', null, then(.25)], ['dodge-2', null, then(.3)], ['dodge-3', null, then(.4)], ['dodge-over', null, then(3)], ['turn-0', () => { S.f.face(S.f.me.side === 'port' ? 'star' : 'port', S.f.cur); }, then(.35)], ['turn-1', null, then(.45)], ['turn-over', null, then(1.6)], ['over-0', () => { const f = S.f, E = st.eye1, s = [...f.foes].sort((a, b) => st.see(f.mark(a.k)).x - st.see(f.mark(b.k)).x)[0]; E.az -= 17; s.phase = 'line'; s.T = 1; s.rest = 0; s.flare = { from: f.t, hit: f.t + .85 }; }, () => { quiet(); const x = S.f.threat; return !!x && x.flare.hit - S.f.t < .5; }], ['over-1', null, () => { quiet(); const x = S.f.threat; return !!x && x.flare.hit - S.f.t < .2; }]]; })()],
  Y: ['fight=2&seed=5&ship=own&nolesson', (() => { const two = () => { const f = S.f, n = f.cur; aim(f); f.s[n].L = 1; for (const x of f.foes) { x.jink = 9; if (!x.flare) { x.T = Math.min(x.T, .7); x.rest = Math.max(x.rest, 1); } } return f.t > 3; }, comes = (x) => { const s = S.f.foes.find((q) => q.k !== S.f.cur); s.phase = 'line'; s.T = 1; s.rest = 0; s.flare = { from: S.f.t - .85 + x, hit: S.f.t + x }; S.f.blocked = 0; }; return [['before', null, two], ['dodge1', () => { comes(0); S.press('dodge'); }, wait(.15)], ['dodge2', () => { S.f.landed0 = -9; comes(0); S.press('dodge'); comes(.6); }, () => { two(); return !!S.f.counter; }], ['waits', null, () => { two(); return S.f.counter && S.f.pass.mid - S.f.u < .3; }], ['window', null, () => { two(); return S.f.counter && S.f.click.perfect; }], ['click', () => { S.press('fire'); }, wait(.4)], ['goes', null, () => { two(); return !S.f.painting && !S.take && S.f.t > 4; }]]; })()],
  U: ['fight=2&seed=5&ship=own&nolesson', (() => { const weak = (f) => { const s = f.s[f.cur]; aim(f); calm(f); if (s.gone) return false; s.hull = s.full * .55 /* just below the point where both windows open */; s.sh = 0; s.down = f.t + 9; s.L = 1; s.solid = 9; return f.t > 2.5 && !f.painting; }, idle = (secs) => { const w = wait(secs); return () => { aim(S.f); calm(S.f); S.f.me.hull = S.f.me.full; return w(); }; }; return [['between', null, () => weak(S.f) && !!S.f.duo && S.f.band.on && !S.f.into && S.f.u > S.f.pass.mid + .4], ['green', null, () => weak(S.f) && S.f.saves], ['hit', (f) => { window.__k = f.cur; S.press('fire'); }, () => S.take?.phase === 'hit' && S.take.t > .08], ['flash' /* the pale green light at the engines: gone after .45 s */, null, () => (st.blows || []).some((B) => B.spares && B.k === window.__k && st.now2 - B.t < .2)], ['out', null, () => !S.take && !S.f.painting && S.f.s[window.__k].adrift], ['drifts', null, idle(3)], ['drifts-late', null, idle(8)], ['by-itself', (f) => { const s = f.foes.find((x) => x.kind === 'cruiser') || f.foes[0]; window.__k = s.k; f.wreck(s, 'guns'); f.wreck(s, 'engines'); if (!s.gone) f.ends(s, 'adrift'); }, idle(4)], ['magenta', null, () => weak(S.f) && S.f.opens], ['word-waits', (f) => { calm(f); const s = f.foes.find((x) => x.k !== f.cur); f.landed0 = -9; lit(f); f.hurt(s.k, 9999, 'slug'); f.painting = null; }, () => { aim(S.f); if (S.f.painting) S.f.painting = null; const x = S.f.threat; return !!x && x.flare.hit - S.f.t < .35; }], ['word-comes', null, idle(1)]]; })()],
  // the strip: dark, half full, bright, and full with a click that starts the chain. Then a shot on its way to both rings
  p: ['fight=1&seed=5&ship=own&nolesson', [['dark', null, () => { aim(S.f); calm(S.f); S.f.s[S.f.cur].L = .12; return S.f.t > 2.2 && Math.abs(S.f.u - S.f.pass.mid + .25) < .03; }], ['fills', null, (() => { const w = wait(1); return () => { aim(S.f); calm(S.f); S.f.s[S.f.cur].L = .7; return w() && Math.abs(S.f.u - S.f.pass.mid + .25) < .03; }; })()], ['bright', null, (() => { const w = wait(1); return () => { aim(S.f); calm(S.f); const s = S.f.s[S.f.cur]; s.L = 1; s.solid = 9; return w() && S.f.band.on && Math.abs(S.f.u - S.f.pass.mid - S.f.band.c) < .03; }; })()], ['shot', null, (() => { const w = wait(.6); return () => { aim(S.f); if (w() && !S.f.threat) lit(S.f); return S.f.threat && S.f.threat.flare.hit - S.f.t < .4; }; })()], ['shot-now', null, () => S.f.threat && Math.abs(S.f.threat.flare.hit - S.f.t) < .03]]],
  // a heavy dodge, seen from the side: before, the push, the shot that goes through the old place, the catch
  m: ['fight=1&seed=5&ship=own&nolesson', heave()],
  n: ['fight=3&seed=4&ship=capital&nolesson', heave(.03)],
  // what is inside: holes in a cruiser and in the capital ship, a ship that is cut, the moment of a death from near, a dead one that drifts
  i: ['fight=3&seed=4&ship=capital&nolesson', [['holes', (f) => { near(1, 1.0, [.35, .3, .9]); open1(1, [.3, .02, -.3]); }, wait(1.2)], ['holes-near', () => near(1, .42, [.35, .3, .9]), wait(.05)], ['own', () => { near(0, .34, [.3, .35, .9]); open1(0, [.3, .05, -.25]); }, wait(1.2)], ['blast1', (f) => { near(2, 1.1, [.5, .35, .8]); f.hurt(2, 9999, 'slug'); f.painting = null; }, () => st.wrecks[2] != null && st.now2 - st.wrecks[2] > .5], ['blast2', null, () => st.now2 - st.wrecks[2] > .9], ['blast3', null, () => st.now2 - st.wrecks[2] > 1.6], ['cut', () => near(2, .75, [.8, .3, .6]), () => st.now2 - st.wrecks[2] > 3.2], ['adrift', (f) => { near(3, 1.1, [.4, .3, .9]); f.wreck(f.s[3], 'guns'); f.wreck(f.s[3], 'engines'); f.ends(f.s[3], 'adrift'); f.painting = null; }, wait(2.5)]]],
  d: ['fight=2&seed=8&ship=own&nolesson', [['part', (f) => { f.wreck(f.s[1], 'guns'); f.wreck(f.s[2], 'engines'); }, () => { aim(S.f); calm(S.f); return S.f.t > 1.6; }], ['far1', (f) => { f.dragged = f.hand; f.hurt(3, 999, 'slug'); }, wait(1.1)], ['far2', null, wait(2.4)], ['watch1', (f) => { f.dragged = -99; f.painting = null; const s = f.foes.find((x) => !f.s[x.k].gone); f.threat || f.hurt(s.k, 999, 'slug'); if (!f.painting) { f.painting = { k: s.k, death: true, age: 0 }; f.say('dying', { k: s.k }); } }, () => S.take?.phase === 'watch' && S.take.t > .6], ['watch2', null, () => S.take?.phase === 'watch' && S.take.t > 1.9]]],
  w: ['fight=1&seed=5&ship=own&nolesson', [['bow', null, () => { aim(S.f); calm(S.f); return S.f.t > 7; }], ['turns', (f) => f.face('port', f.cur), wait(.6)], ['port', null, (() => { const w = wait(4); return () => { aim(S.f); calm(S.f); return w(); }; })()], ['swings', (f) => f.face('star', f.cur), wait(1)], ['star', null, (() => { const w = wait(4); return () => { aim(S.f); calm(S.f); return w(); }; })()]]],
  e: ['fight=0&seed=3&ship=own&nolesson', [['last', (f) => { const s = f.foes[0]; s.hull = 1; s.sh = 0; f.hurt(s.k, 999, 'slug'); }, () => S.take?.phase === 'watch' && S.take.t > 1.2], ['burns', null, wait(1.6)], ['end', null, () => S.over]]],
  // the line of the distance: at rest, on the way out, far away with one gun empty and one nearly, close with the beam at its best
  // the capital ship between her two crescents, with her escorts
  y: ['fight=3&seed=4&ship=capital&nolesson', [['line', null, () => { aim(S.f); calm(S.f); return S.f.t > 4; }], ['sides', (f) => { Object.assign(f.me.walls, { port: 0, star: f.me.top * .15, stern: f.me.top * .5 }); f.me.hits4 = { bow: 1e9, port: 1e9, star: 1e9, stern: 1e9 }; }, () => { aim(S.f); calm(S.f); return S.f.t > 6.2; }], ['turned', (f) => { f.face('star', f.cur); }, () => { aim(S.f); calm(S.f); return S.f.t > 9.5; }]]],
  // their capital ship has lost the shield at its bow and turns a fresh side
  z: ['fight=0&size=capital&seed=5&ship=own&fleet=gfd&foe=exu&nolesson', [['bow', null, () => { aim(S.f); calm(S.f); return S.f.t > 3; }], ['bare', (f) => { const s = f.s[1]; s.walls.bow = 0; s.downs.bow = 1e9; }, () => { const f = S.f; aim(f); calm(f); f.s[1].hit = f.t; return f.t > 5; }], ['fresh', null, () => { const f = S.f; aim(f); calm(f); f.s[1].hit = f.t; return f.t > 10; }]]],
  // four against four (lock-captains.js): the pairs, two own ships on a weak one, two of theirs on a weak own one, and a ship that comes to help
  J: ['fight=4&seed=5&ship=own&nolesson', [['pairs', null, () => { battle(); return S.f.t > 4 && fires(1); }], ['ours-gang', (f) => { const s = f.foes.find((x) => x.kind === 'cruiser' && x.on); s.hull = s.full * .5; window.__weak = s.k; }, () => { battle(); return gang(window.__weak) > 1 && settled(window.__weak) && fires(1); }]]],
  K: ['fight=4&seed=8&ship=capital&fleet=jsn&foe=spc&nolesson', [['pairs', null, () => { battle(); return S.f.t > 4 && fires(1); }], ['theirs-gang', (f) => { const s = f.mates[0]; s.hull = s.full * .5; window.__weak = s.k; }, () => { battle(); return gang(window.__weak) > 1 && settled(window.__weak) && fires(1); }]]],
  N: ['fight=4&seed=3&ship=own&fleet=gfd&foe=asi&nolesson', [['falls', (f) => { const o = f.s[f.mates[0].on]; window.__free = f.mates[0].k; f.from = window.__free; o.sh = 0; f.hurt(o.k, 9999, 'slug'); f.from = null; }, wait(1)], ['goes', null, wait(1.6)], ['helps', null, () => { battle(); const m = S.f.s[window.__free]; return settled(m.on) && gang(m.on) > 1 && fires(1); }]]],
  // the call of the leader: ready, on one of theirs, on one of ours
  O: ['fight=4&seed=5&ship=own&fleet=exu&foe=jsn&nolesson', [['ready', (f) => { f.trust = f.need; f.say('trust', { n: 4, full: true }); }, () => { battle(); return S.f.t > 4; }], ['theirs', (f) => { f.lead(f.foes.find((x) => x.kind === 'cruiser' && x.on).k); }, (() => { const w = wait(1); return () => { battle(); return w() && settled(S.f.call?.k ?? 1) && fires(1) || !S.f.call; }; })()], ['ours', (f) => { f.call = null; f.trust = f.need; const m = f.mates[0]; for (const e of f.foes.slice(1, 3)) { e.on = m.k; e.back = false; } f.lead(m.k); }, (() => { const w = wait(2.2); return () => { battle(); return w() && fires(1) || !S.f.call; }; })()]]],
  // 8 ships in the measuring scene (lock-bench.js), and its last picture with the three numbers
  M: ['measure', [['calm', null, () => S.bench?.part === 'calm' && S.bench.t > 2], ['fire', null, () => S.bench?.part === 'fire' && S.bench.t > 3], ['torn', null, () => S.bench?.part === 'torn' && S.bench.t > 3], ['numbers', null, () => !S.bench]]],
  // the page as it is served: each people once as the player's and once as theirs, its three sizes, out of the pack
  ...Object.fromEntries(['exu', 'cng', 'gfd', 'jsn', 'mma', 'nmb', 'spc', 'uic', 'asi'].map((k, i, l) => ['βγδζηF67θ'[i], [`fight=3&seed=4&ship=capital&fleet=${k}&foe=${l[(i + 1) % 9]}&nolesson`, [['line', null, () => { aim(S.f); calm(S.f); return S.f.t > 2.5; }]]]])),
  r: ['fight=1&seed=5&ship=own&nolesson', [['rest', null, () => { aim(S.f); calm(S.f); return S.f.t > 3; }], ['out', (f) => f.stand('far'), wait(.7)], ['far', (f) => { f.mags.lance.left = 0; f.mags.light.left = 3; }, (() => { const w = wait(5); return () => { aim(S.f); calm(S.f); return w(); }; })()], ['near', (f) => f.stand('near'), (() => { const w = wait(8); return () => { aim(S.f); calm(S.f); return w(); }; })()]]],
  // the gun along the spine: some of its data, primed, ready for this ship, the ride of its shot, the hit, what is left
  g: ['fight=1&seed=5&ship=own&nolesson', [['data', null, () => { const f = S.f; aim(f); calm(f); f.spine.n = 5; f.flow = 2; return f.t > 3; }], ['primed', (f) => { f.spine.n = f.needs - 1; f.gather(); f.face('port', f.cur); }, (() => { const w = wait(1); return () => { aim(S.f); calm(S.f); return w() && S.f.primed; }; })()], ['ready', (f) => { f.marked(f.cur); }, (() => { const w = wait(.2); return () => { const f = S.f; aim(f); calm(f); f.s[f.cur].L = 1; return w() && f.spun && f.turns(f.spine.g, f.cur); }; })()], ...[.12, .35, .6, .85].map((x, i) => [`turn-${i + 1}`, i ? null : () => S.press('great'), () => { const K = S.take; return !!K && (K.phase === 'turn' ? K.t >= K.wait * x : K.phase === 'gather') && line(); }]), ['brakes', () => near(0, .62, [-.35, .85, .5]), () => { const K = S.take; return !!K && (K.phase === 'turn' ? K.t >= K.wait * .93 : K.phase === 'gather'); }], ['gathers', () => { st.look = st.look0; st.near0 = null; }, () => S.take?.phase === 'gather' && S.take.t > .95 && line()], ['hush', null, () => S.take?.phase === 'hush' && S.take.t > .1], ['shot', null, () => S.take?.phase === 'shot' && S.take.t > .025], ['through', null, () => S.take?.phase === 'shot' && S.take.t > .16], ['cut', null, () => S.take?.phase === 'hit' && S.take.t > .05], ['apart', null, () => S.take?.phase === 'hit' && S.take.t > .8], ['falls', () => { window.__cut = st.run1.k; }, () => S.take?.phase === 'hit' && S.take.t > 2], ...[5, 12].map((x, i) => [`cut-${x}s`, () => { if (!i) near(window.__cut, 2.5, [.35, .45, .85], true); }, () => { S.f.painting = null; const l = S.f.foes.filter((s) => !s.gone); if (l.length) { aim(S.f, l[0].k); calm(S.f); } S.f.me.hull = S.f.me.full; S.f.me.sh = S.f.me.top; return st.wrecks[window.__cut] != null && st.now2 - st.wrecks[window.__cut] > x; }])]],
  // the same from the seat of a capital ship
  G: ['fight=1&seed=5&ship=capital&nolesson', [['data', null, () => { const f = S.f; aim(f); calm(f); f.spine.n = 5; f.flow = 2; return f.t > 3; }], ['primed', (f) => { f.spine.n = f.needs - 1; f.gather(); }, (() => { const w = wait(1); return () => { aim(S.f); calm(S.f); return w() && S.f.primed; }; })()], ['ready', (f) => { f.marked(f.cur); }, (() => { const w = wait(1.2); return () => { const f = S.f; aim(f); calm(f); f.s[f.cur].L = 1; return w() && f.spun && f.turns(f.spine.g, f.cur); }; })()], ...[.12, .35, .6, .85].map((x, i) => [`turn-${i + 1}`, i ? null : () => S.press('great'), () => { const K = S.take; return !!K && (K.phase === 'turn' ? K.t >= K.wait * x : K.phase === 'gather') && line(); }]), ['gathers', null, () => S.take?.phase === 'gather' && S.take.t > .95 && line()], ['hush', null, () => S.take?.phase === 'hush' && S.take.t > .1], ['shot', null, () => S.take?.phase === 'shot' && S.take.t > .025], ['through', null, () => S.take?.phase === 'shot' && S.take.t > .16], ['cut', null, () => S.take?.phase === 'hit' && S.take.t > .05], ['apart', null, () => S.take?.phase === 'hit' && S.take.t > .8], ['falls', null, () => S.take?.phase === 'hit' && S.take.t > 2]]],
  // the same of theirs: two marks at the cruiser, all three, the great warning on both rings, and the hit
  k: ['fight=1&seed=5&ship=own&nolesson', [['two', null, () => { const f = S.f; aim(f); calm(f); f.s[1].steps = 2; return f.t > 2.5; }], ['warning', (f) => { calm(f); f.s[1].steps = 3; f.s[1].flare = { from: f.t, hit: f.t + 1.19, great: true }; }, () => { aim(S.f); return S.f.s[1].flare && S.f.s[1].flare.hit - S.f.t < .5; }], ['hit', null, () => { aim(S.f); return !S.f.s[1].flare; }]]],
  // the missiles, with the real key: the choice, a volley, the disruptor as it hits and the dead ship, then a type that is used up
  t: ['fight=1&seed=5&ship=own&nolesson', [['radial', null, (() => { let n = 0; return () => { const f = S.f; n++; if (n < 20) { aim(f); calm(f); } if (n === 20) key('keydown', 'KeyE'); /* like a player: the picture stands first */ if (n === 30) { const o = S.menu.l.find((q) => q.id === 'disruptor'), a = (o.a0 + o.a1) / 2, M = S.hand.mouse; dispatchEvent(new MouseEvent('mousemove', { clientX: M.x + 60 * Math.cos(a), clientY: M.y + 60 * Math.sin(a), bubbles: true })); } return f.choosing && n > 60; }; })()], ['closed', () => { key('keyup', 'KeyE'); }, (() => { const w = wait(.5); return () => w() && S.f.kind.id === 'disruptor' && S.f.me.side === 'bow' && S.f.tubes.left.salvo === 16; })()], ['volley', () => { S.f.pick('salvo'); }, (() => { let n = 0; return () => { const f = S.f; aim(f); calm(f); f.s[f.cur].L = 1; if (f.t < 2.5) return false; n++; if ([1, 12].includes(n)) key('keydown', 'KeyR'); if ([6, 18].includes(n)) key('keyup', 'KeyR'); return f.tubes.left.salvo <= 9; }; })()],
    ['stunned', (f) => { f.pick('disruptor'); }, (() => { let at = 0; return () => { const f = S.f, s = f.s[f.cur]; aim(f); calm(f); s.L = 1; s.sh = 0; s.down = f.t + 9; if (!at && f.t > f.tubes.ready + .8) { S.press('missiles'); at = f.t; } return s.stun > f.t && f.t > s.stun - 4.2; }; })()], ['dead', null, wait(2)], ['empty', (f) => { f.tubes.left.salvo = 0; f.tubes.left.torpedo = 1; f.pick('torpedo'); f.tubes.left.torpedo = 0; }, wait(.4)]]],
  // a point of a Congress ship is shot off: the same hit in time steps
  V: ['fight=0&size=cruiser&seed=5&ship=own&fleet=exu&foe=cng&nolesson', [['whole', (f) => { near(1, 1.55, [.55, .2, .8]); f.s[1].sh = 0; f.s[1].down = 1e9; }, () => { aim(S.f); calm(S.f); return S.f.t > 3; }], ...[.1, .3, .6, .9, 1.3, 1.7, 2.2, 2.6, 3].map((x) => [`t${Math.round(x * 10)}`, null, () => { const f = S.f; f.s[1].hull = f.s[1].full; if (!st.bits[0]) { aim(f); calm(f); perfect(f); pickAt(0, -st.px(st.reel.ships[1].box.max.y * .82, f.at(1))); } const b = st.bits[0]; if (!b || st.now2 - b.t <= x) return false; const A = st.reel.ships[1], P = b.piece.G.localToWorld(b.mid.clone()).sub(A.g.position), T = b.T.v, d = P.toArray().reduce((q, y, i) => q + y * T[i], 0) / Math.hypot(...T); (window.__leaves ??= []).push([+(st.now2 - b.t).toFixed(2), Math.round(P.length()), Math.round(d)]); return true; }])]],
  // the factions: each one once from near, on one side or the other, with a shot of theirs, a painted place and what a hit leaves
  ...Object.fromEntries([['1', 'fight=1&seed=5&ship=own&fleet=gfd&foe=jsn'], ['2', 'fight=0&size=capital&seed=5&ship=own&fleet=nmb&foe=mma'], ['3', 'fight=3&seed=4&ship=capital&fleet=uic&foe=spc'], ['4', 'fight=0&size=cruiser&seed=5&ship=own&fleet=cng&foe=asi'], ['5', 'fight=0&size=capital&seed=5&ship=small&fleet=asi&foe=exu']].map(([k, q]) => [k, [`${q}&nolesson`, [
    ['line', null, () => { aim(S.f); calm(S.f); return S.f.t > 3; }], ['fires', null, (() => { let at = 0; return () => { const f = S.f, s = f.s[1]; aim(f); if (!at) { calm(f); s.flare = { from: f.t, hit: f.t + 1.1 }; at = f.t; return false; } calm({ foes: f.foes.filter((x) => x !== s) }); return !s.flare && f.t > at + 1.17; }; })()],
    ['picks', (f) => { f.cur = 1; f.only = 1; }, () => { const f = S.f; aim(f, 1); if (S.take) S.cur = { x: Math.max(0, Math.min(innerWidth, S.cur.x)), y: Math.max(0, Math.min(innerHeight, S.cur.y)) }; /* a mouse stays on the screen, also when the ship does not */ calm(f); perfect(f); return S.take?.phase === 'pick' && S.take.t > .3; }], ['hit', null, () => { pickAt(20, 6); return S.take?.phase === 'home' || S.take?.phase === 'hit' && S.take.t > .5; }]]]])),
  // the Reach bleeds: broken by a slug, burnt by a beam, both from close by, the same from where the player sits, and its death
  // what stays of a ship (lock-ruin.js): right after the break, after the second break, and ten seconds later. First from close by, then from the seat of the player. E: a cruiser of the Congress. I: one of the Navy, of plates
  ...Object.fromEntries([['E', 'cng'], ['I', 'jsn']].map(([k, q]) => [k, [`fight=2&seed=5&ship=own&fleet=exu&foe=${q}&nolesson`, (() => { const on = () => { S.f.painting = null; const l = S.f.foes.filter((s) => !s.gone); if (l.length) { aim(S.f, l[0].k); calm(S.f); for (const s of l) s.hull = s.full; } S.f.me.hull = S.f.me.full; S.f.me.sh = S.f.me.top; }, age = () => (st.wrecks[1] == null ? -1 : st.now2 - st.wrecks[1]), after = (x) => () => { on(); return age() > x; }; return [['alive', () => near(1, q === 'jsn' ? 2.6 : 1.9, [.35, .45, .85], true), () => { on(); return S.f.t > 3; }], ['breaks', (f) => { f.hurt(1, 9999, 'slug'); f.painting = null; }, after(.8)], ['again', null, after(1.7)], ['four', null, after(3)], ['cold', null, after(6)], ['ten-later', null, after(12)], ['from-the-seat', () => { st.look = st.look0; st.near0 = null; const E = st.eye1, d = st.reel.ships[1].g.position.clone().sub(st.reel.ships[0].g.position).normalize().toArray(), dot = (a) => d[0] * a[0] + d[1] * a[1] + d[2] * a[2], rad = Math.PI / 180; E.az += Math.atan2(dot(E.r), dot(E.f)) / rad * .75; E.el += Math.atan2(dot(E.u), dot(E.f)) / rad * .5; }, (() => { let n = 0; return () => { on(); return ++n > 2; }; })()]]; })()]])),
  // the own ship dies as it does in a fight: it breaks apart with blasts, and the ruins stay in the picture
  D: ['fight=2&seed=5&ship=own&fleet=exu&foe=cng&nolesson', (() => { const age = () => (st.wrecks[0] == null ? -1 : st.now2 - st.wrecks[0]); return [['alive', null, () => { aim(S.f); calm(S.f); return S.f.t > 3; }], ['hit', (f) => { f.me.sh = 0; f.me.down = f.t + 9; f.me.hull = 1; f.painting = null; const s = f.foes[0]; s.flare = { from: f.t - .84, hit: f.t + .01 }; s.T = 1; s.phase = 'line'; }, () => age() > .35], ...[1.6, 2.6, 4, 5.5, 7.5, 9.5, 14].map((x) => [`t${Math.round(x * 10)}`, null, () => age() > x])]; })()], // the words come after 8 s
  // what a picture of the fight costs with one ship and with many, and which part of it: the space, the marks on top, the same marks without a soft shadow. No graphics chip here: only the shares count
  A: ['fight=0&seed=5&ship=own&fleet=exu&foe=cng&nolesson', [['cost', null, () => { battle(); return S.f.t > 5; }]]],
  C: ['fight=2&seed=5&ship=own&fleet=exu&foe=cng&nolesson', [['cost', null, () => { battle(); return S.f.t > 5; }]]],
  B: ['fight=4&seed=5&ship=own&fleet=exu&foe=cng&nolesson', [['cost', null, () => { battle(); return S.f.t > 5; }]]],
  // Tab holds one ship among five, a click that came too early (no green place under that shot), and the key that pays now: the shield gone, whole again, theirs down, everybody has a lock on him
  H: ['fight=6&seed=5&ship=own&nolesson', [['behind', null, (() => { let n = 0; return () => { aim(S.f); calm(S.f); if (S.f.t > 2) { hides(S.f.cur); const s = S.f.s[S.f.cur]; s.L = 1; s.solid = 9; n++; } return n > 40; }; })()], ['locks', () => { key('keydown', 'Tab'); key('keyup', 'Tab'); }, wait(.05)], ['held', null, (() => { const w = wait(2.2); return () => { aim(S.f, S.f.fixed || S.f.cur); calm(S.f); return w(); }; })()], ['next', () => { window.__was = S.f.fixed; key('keydown', 'Tab'); key('keyup', 'Tab'); }, (() => { const w = wait(1.2); return () => { aim(S.f); calm(S.f); return w() && S.f.fixed !== window.__was; }; })()]]],
  T: ['fight=2&seed=5&ship=own&nolesson', [['held', null, () => { aim(S.f); calm(S.f); if (S.f.t > 2 && !S.f.fixed) S.f.fix(S.f.cur); return S.f.t > 3; }], ['lost', (f) => { const s = f.foes[0]; for (const e of f.foes) e.flare = null; f.landed0 = -9; s.flare = { from: f.t, hit: f.t + .85 }; }, () => { aim(S.f); const x = S.f.foes[0].flare; if (x && !x.lost && x.hit - S.f.t < .6) S.press('dodge'); return !x || x.lost && x.hit - S.f.t < .4; }], ['mend', null, (() => { const w = wait(.6); return () => { aim(S.f); calm(S.f); S.f.me.hull = S.f.me.full * .9; S.f.me.sh = 0; return w() && S.f.tip?.id === 'mend'; }; })()], ['back', (f) => f.face('star', f.cur), (() => { const w = wait(1.2), low = wait(.3); return () => { aim(S.f); calm(S.f); S.f.me.sh = S.f.me.top * (low() ? .9 : .2); return w() && S.f.tip?.id === 'back'; }; })()], ['missiles', (f) => { f.face('bow', f.cur); f.now.on = null; }, (() => { const w = wait(1); return () => { aim(S.f); calm(S.f); const s = S.f.s[S.f.cur]; S.f.me.sh = S.f.me.top; s.hurt = []; s.sh = 0; s.down = 1e9; s.L = .9; return w() && S.f.tip?.id === 'missiles'; }; })()], ['burn', null, (() => { const w = wait(.6); return () => { aim(S.f); const f = S.f; f.me.sh = 0; f.me.side = 'star'; f.me.hull = f.me.full * .5; f.foes.forEach((s, i) => { s.flare = null; s.T = .5; if (i < 3) { s.grasp = true; s.grip = 1; } }); return w() && f.tip?.id === 'burn'; }; })()]]],
  // four ships of the Reach that all bleed, with a sound picture before it from the same seat: does the blood make the fight slow? The log tells the seconds for each scene
  // how a ship of each maker ends (lock-ends.js), from the seat, at the distance of a fight, in time steps: is each of them plainly an explosion? (The Maintainer, 2026-12-29: a pretty form is no reason for a quiet death)
  ...Object.fromEntries([['a', 'exu'], ['b', 'cng'], ['f', 'gfd'], ['o', 'jsn'], ['v', 'nmb'], ['j', 'spc'], ['P', 'uic'], ['W', 'asi'], ['X', 'mma']].map(([k, q]) => [k, [`fight=0&size=cruiser&seed=5&ship=own&fleet=${q === 'exu' ? 'gfd' : 'exu'}&foe=${q}&nolesson`, [['alive', null, () => { aim(S.f); calm(S.f); return S.f.t > 3; }], ['t2', (f) => { f.hurt(1, 9999, 'slug'); f.painting = null; }, () => st.wrecks[1] != null && st.now2 - st.wrecks[1] > .2], ...[.5, .8, 1.2, 1.8, 3].map((x) => [`t${Math.round(x * 10)}`, null, () => { if (S.f.painting) S.f.painting = null; return st.now2 - st.wrecks[1] > x; }])]]])),
  Q: ['fight=4&seed=5&ship=own&fleet=exu&foe=mma&nolesson', [['dry', null, () => { battle(); return S.f.t > 3; }], ['bleed', () => S.f.foes.filter((s) => !s.gone && !s.absent).forEach((s) => { into(s.k, .3, 'slug', .16); into(s.k, -.05, 'slug', .12); into(s.k, -.3, 'beam'); }), (() => { const w = wait(3); return () => { battle(); return w(); }; })()], ['one-dies', (f) => { const s = f.foes.find((x) => !x.gone); f.hurt(s.k, 9999, 'slug'); f.painting = null; }, wait(2.4)]]],
  R: ['fight=0&size=cruiser&seed=5&ship=own&fleet=exu&foe=mma&nolesson', [['whole', (f) => { near(1, 1.35, [.35, .3, .9]); f.s[1].sh = 0; f.s[1].down = 1e9; }, () => { aim(S.f); calm(S.f); return S.f.t > 3; }], ['slug1', () => into(1, .32, 'slug'), wait(.35)], ['slug2', null, wait(1)], ['beam', () => into(1, -.3, 'beam'), wait(.5)], ['burnt', () => near(1, .24, [.1, .1, .95], false, -.33), wait(1.2)], ['bone-near', () => { near(1, .15, [.2, .35, .9], false, .32); into(1, .32, 'slug'); }, wait(.6)], ['later', null, wait(2.6)], ['far', () => { st.look = st.look0; into(1, .05, 'slug', .2); }, () => { aim(S.f); calm(S.f); return (window.__n = (window.__n || 0) + .016) > .6; }], ['dies1', (f) => { near(1, 1.5, [.5, .35, .8]); f.hurt(1, 9999, 'slug'); f.painting = null; }, () => st.wrecks[1] != null && st.now2 - st.wrecks[1] > .95], ['dies2', null, () => st.now2 - st.wrecks[1] > 1.7], ['dies3', null, () => st.now2 - st.wrecks[1] > 3.4]]],
  // what the own ship costs in the picture of the fight: whole, and with holes
  u: ['fight=1&seed=5&ship=own&nolesson', [['whole', null, () => { aim(S.f); calm(S.f); return S.f.t > 3; }], ['torn', () => open1(0, [.3, .05, -.25]), wait(.4)]]],
  // what the inside costs: a ship that nothing hit, the same ship with holes, and the own large ship with holes
  q: ['fight=3&seed=4&ship=capital&nolesson', [['whole', () => near(1, .42, [.35, .3, .9]), wait(1.2)], ['torn', () => open1(1, [.3, .02, -.3]), wait(.2)], ['own', () => { near(0, .34, [.3, .35, .9]); open1(0, [.3, .05, -.25]); }, wait(.4)]]],
  x: ['fight=3&seed=4&ship=capital&nolesson&sharp', [['sharp', (f) => { f.me.has.sensors = 'sharp'; }, () => { aim(S.f); calm(S.f); foes([.8, .4, .15], [1, .5, 0])(S.f); return S.f.t > 4; }]]] };
// three cruisers: Syrtis Major with her great beam (as g), her battery straight ahead, and Baikonur with four torpedoes at once
RUNS['8'] = [RUNS.g[0].replace('ship=own', 'ship=own&hull=syrtis'), RUNS.g[1]];
RUNS['9'] = ['fight=1&seed=5&ship=own&hull=syrtis&nolesson', [['flies', null, () => { aim(S.f); calm(S.f); return S.f.t > 3; }], ['ahead', (f) => { f.how.paint = 'off'; }, () => { const f = S.f; aim(f); calm(f); f.s[f.cur].L = 1; const l = f.line.find((x) => x.g.id === 'bow'); if (!window.__shot && l && Math.abs(f.u - l.c) < .03) { f.fire(); window.__shot = f.t; } return window.__shot && f.t - window.__shot > .25; }], ['hits', null, () => { aim(S.f); calm(S.f); return S.f.t - window.__shot > .9; }]]];
RUNS['0'] = ['fight=1&seed=5&ship=own&hull=baikonur&nolesson', [['flies', null, () => { aim(S.f); calm(S.f); return S.f.t > 3; }], ['four', (f) => { f.pick('torpedo'); f.s[f.cur].L = 1; f.tubes.ready = 0; f.volley('engines'); window.__shot = f.t; }, () => { const f = S.f; aim(f); calm(f); f.s[f.cur].L = 1; return !f.tubes.burst && f.t - window.__shot > 1.1; }], ['close', null, () => { aim(S.f); calm(S.f); return S.f.t - window.__shot > 2.1; }]]];
const go = (run, i) => { const [name, set, when] = RUNS[run][1][i]; if (!window.__left) { S.f.prefer = 'guns'; window.__left = 1; } blind(); set?.(S.f); let n = 0, came = false; while (n++ < 5000) { if (S.f && !S.over && when()) { came = true; break; } if (S.over && !['e', 'M', 'D'].includes(run)) break; if (S.over) { came = when(); if (came) break; } __go(16); } if (S.lesson) S.hud.at && S.f; sight(); if (run === 's') { __go(1); } else __go(8); return [name, S.f?.t || 0, n, came, JSON.stringify({ over: S.over, cur: [S.cur.x | 0, S.cur.y | 0].join(), ahead: S.f?.me.v?.reduce && +(S.f.me.v.reduce((q, x, i) => q + x * S.f.me.helm.n[i], 0) / Math.hypot(...S.f.me.v)).toFixed(2), L: S.f?.s[1]?.L, drift: window.__k && [S.f.s[window.__k].ended, S.f.s[window.__k].hull / S.f.s[window.__k].full, st.see(S.f.at(window.__k))], chain: S.f?.painting?.chain?.hits, tally: S.tally })]; };
"""
# loose points: a point of the screen that is much brighter than all eight around it, on and round the ships. The same number for the picture before and after
LOOSE = """async ([a, b, boxes]) => { const get = async (d) => { const i = new Image(); i.src = 'data:image/png;base64,' + d; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height); };
  const A = await get(a), B = await get(b), W = A.width, L = (D, x, y) => { const i = (y * W + x) * 4; return .3 * D.data[i] + .59 * D.data[i + 1] + .11 * D.data[i + 2]; }, lone = (D, x, y, t) => { const v = L(D, x, y); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if ((i || j) && v - L(D, x + i, y + j) < t) return false; return true; };
  return boxes.map(([x0, y0, w, h]) => { let n = 0, m = 0, jump = 0, all = 0; for (let y = Math.max(1, y0 | 0); y < Math.min(A.height - 1, y0 + h); y++) for (let x = Math.max(1, x0 | 0); x < Math.min(W - 1, x0 + w); x++) { if (L(A, x, y) > 12) all++; if (lone(A, x, y, 24)) n++; if (lone(B, x, y, 24)) m++; let q = 1e9; const v = L(A, x, y); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) q = Math.min(q, Math.abs(v - L(B, x + i, y + j))); if (q > 40) jump++; } return { still: n, move: m, jump, lit: all }; }); }"""


# how a point that broke off went away until version 22, for the pictures "before"
DRIFT = """  drifts(b, t, dt) { const a = t - b.t, G = b.piece.G, from = V().copy(b.c).add(this.base(Z)).addScaledVector(b.v, .7 * (1 - Math.exp(-a / .7))) /* it broke off here, and here it stays. The ship flies on */; if (a > 6) { b.piece.free(); this.bits = this.bits.filter((x) => x !== b); return; } const n = X.copy(b.n).applyQuaternion(b.q0), w = Y.copy(this.reel.kin.s[b.k].wind).normalize(), turn = quat1(b.seed, a * .55), c = Z.copy(b.at).applyQuaternion(b.q0); /* it turns round the place where it broke */ G.quaternion.copy(turn).multiply(b.q0); G.position.copy(from).add(c).sub(D.copy(b.at).applyQuaternion(G.quaternion)).addScaledVector(n, b.L * (.02 + .055 * a)).addScaledVector(w, b.L * .035 * a * a); G.updateMatrixWorld(true); if (a > 3.4) b.piece.u.uCut.value[b.i].w -= dt * b.L * .16; const p = D.copy(b.at).applyMatrix4(G.matrixWorld), f = 1 - a / 6; this.api.fx.glow(p, b.L * .035, [2.4, .8, .2], .8 * f); }"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


# the brightest point of a picture: a black one is a fault, not a picture
BRIGHT = "async (d) => { const i = new Image(); i.src = 'data:image/jpeg;base64,' + d; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); let m = 0; for (const x of [g.getImageData(0, 0, c.width, c.height).data]) for (let k = 0; k < x.length; k += 4) m = Math.max(m, x[k], x[k + 1], x[k + 2]); return m; }"
BLACK = []
# how much of the middle of a picture is not black. Only stars: the camera looks past the ship
FULL = "async (d) => { const i = new Image(); i.src = 'data:image/jpeg;base64,' + d; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const x = g.getImageData(c.width * .2, c.height * .2, c.width * .6, c.height * .6).data; let n = 0; for (let k = 0; k < x.length; k += 4) n += x[k] + x[k + 1] + x[k + 2] > 130; return 400 * n / x.length; }"


def show(p, name, cut=None, png=False):
    kind = {"type": "png"} if png else {"type": "jpeg", "quality": 86}
    data = base64.b64encode(p.screenshot(**kind, **({"clip": cut} if cut else {}))).decode()
    if p.evaluate(BRIGHT, data) < 20:
        BLACK.append(name)
        print("lock FAULT black", name, flush=True)
    if name.startswith("R-") and p.evaluate(FULL, data) < 0.6:  # % of the points
        BLACK.append(f"only stars {name}")
        print("lock FAULT only stars", name, flush=True)
    print(f"@@{name}.{'png' if png else 'jpg'}")
    for j in range(0, len(data), 3000):
        print(data[j:j + 3000])
    print("@@END", flush=True)


# the ships of the setup, one picture each (lock-dock.webp is made of them): alone, from the front quarter, with no marks and no shield
DOCK = """([k, i]) => { const S = window.lock, st = S.stage, A = st.reel.ships[i], L = Math.max(A.len, A.box.max.y - A.box.min.y, (A.box.max.z - A.box.min.z)), hold = st.look1 ??= st.look; for (const id of ['marks', 'keys', 'where', 'teach', 'acts']) document.getElementById(id).style.visibility = 'hidden';
  st.look = function (from, at) { hold.call(this, from, at); this.api.cam.fov = 30; this.reel.ships.forEach((B, j) => { B.g.visible = j === i; const v = this.reel.kin.s[j].veil; v.m.visible = false; if (v.w) v.w.visible = false; }); const mine = new Set(this.reel.kin.s[i].plumes.map((p) => p.m)), holds = (o) => { let y = o.isLight || o === A.g || mine.has(o); if (!y) o.children.forEach((c) => { y ||= holds(c); }); return y; }; this.api.scene.background = null; for (const o of this.api.scene.children) o.visible = holds(o); /* not view.scene: that is only the flat plane with the picture on it */ const v = at.clone().set(...(k === 'cng' ? [.5, .3, .85] : [.62, .34, .8])).normalize().applyQuaternion(A.g.quaternion); from.copy(A.g.position).addScaledVector(v, L * (k === 'cng' ? 2.2 : 1.62)); at.copy(A.g.position); const pix = 2 * Math.tan(this.api.cam.fov * Math.PI / 360) / Math.max(1, this.H || 810); for (const w of this.wear) w.eye(from, pix); };
  window.__go(8); return [A.len | 0, L | 0]; }"""


# ms for each part of one picture, the middle of seven
COST = """() => { const S = window.lock, st = S.stage, gl = st.R.getContext(), g = document.getElementById('marks').getContext('2d'), px = new Uint8Array(4), mid = (f) => { const l = []; for (let i = 0; i < 7; i++) { S.f.me.hull = S.f.me.full; const t = Date.now(); f(); l.push(Date.now() - t); } return l.sort((a, b) => a - b)[3]; }, all = () => { __go(7); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); g.getImageData(0, 0, 1, 1); }, render = st.C.render, H = Object.getPrototypeOf(S.hud), draw = H.draw, out = { ships: S.f.s.filter((s) => !s.gone).length, all: mid(all) };
  st.C.render = () => {}; out.marks_and_script = mid(all); const blur = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'shadowBlur'); Object.defineProperty(g, 'shadowBlur', { configurable: true, get: () => 0, set() {} }); out.without_shadows = mid(all); delete g.shadowBlur; void blur; H.draw = () => {}; out.script = mid(all); H.draw = draw; st.C.render = render; H.draw = () => {}; out.space_and_script = mid(all); H.draw = draw; return out; }"""


# every word of the picture and of the page, and those that lie on each other. A word that goes away within a second counts as well
OVER = """() => { const S = window.lock, l = (S.hud?.boxes || []).map((b) => ({ ...b })), W = innerWidth, H = innerHeight; for (const id of ['teach', 'acts', 'keys', 'where']) { const e = document.getElementById(id); if (!e || e.hidden || !e.textContent.trim()) continue; const w = document.createTreeWalker(e, 4); while (w.nextNode()) { const r = document.createRange(); r.selectNodeContents(w.currentNode); for (const q of r.getClientRects()) if (q.width > 2) l.push({ x0: q.left, x1: q.right, y0: q.top + q.height * .12, y1: q.bottom - q.height * .12, text: w.currentNode.data.trim(), name: id }); } }
  const out = S.hud?.clash?.() || []; for (let i = 0; i < l.length; i++) { const a = l[i]; if ((a.x0 < 0 || a.x1 > W || a.y0 < 0 || a.y1 > H) && !(S.stage?.look0 /* a camera of the test: the own ship and its gauges are not in the picture */)) out.push(`off the screen: ${a.name} "${a.text}"`); for (let j = i + 1; j < l.length; j++) { const b = l[j]; if (a.name === b.name && ['teach', 'acts', 'keys', 'where'].includes(a.name)) continue; if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 2 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 2) out.push(`${a.name} "${a.text}" on ${b.name} "${b.text}"`); } } return out; }"""


def broken(e, faults):
    """An error of the page itself. The page may run on without a word, so it is a fault."""
    print("lock Error page", str(e)[:900], (getattr(e, "stack", "") or "")[:900], flush=True)
    faults.append(f"page error {str(e)[:120]}")


def heard(e, who, faults):
    """What the browser writes to its console. A shader that does not compile leaves its ship undrawn and the page runs on, so it is a fault (package 32: every whole ship was invisible, and the run said none)."""
    if e.type != "error":
        return
    print(who, "console", e.text[:900], flush=True)
    if "Shader Error" in e.text or "WebGLProgram" in e.text:
        line = next((x for x in e.text.splitlines() if x.startswith("ERROR:")), e.text[:120])
        print(who, "FAULT shader", line, flush=True)
        if f"shader {line}" not in faults:
            faults.append(f"shader {line}")


# the setup on one screen: what counts ends above the lower edge, for the ordinary pick and for a faction without a cruiser
def setups(b, home, faults):
    for wide, high in [(1366, 768), (2560, 1440)]:
        p = b.new_page(viewport={"width": wide, "height": high})
        p.on("pageerror", lambda e: broken(e, faults))
        for name, picks in [("first", []), ("guild", [("foe", "spc"), ("fight", "0")]), ("nmb", [("foe", "nmb"), ("fight", "4"), ("ship", "capital")]), ("syrtis", [("ship", "own"), ("foe", "cng"), ("fight", "1"), ("hull", "syrtis")])]:
            p.goto(home)
            p.wait_for_selector(".board")
            p.wait_for_timeout(1200)
            for what, to in picks:
                p.click(f'[data-set="{what}"][data-to="{to}"]')
            low = p.evaluate("() => Math.max(...[...document.querySelectorAll('.board *')].map((e) => e.getBoundingClientRect().bottom)) - innerHeight")
            wide1 = p.evaluate("() => document.getElementById('start').scrollWidth - innerWidth")
            print(f"lock setup {name} {wide}: ends {-low:.0f} px above the edge, too wide by {wide1}", flush=True)
            if low > 0 or wide1 > 0:
                faults.append(f"setup {name} {wide}")
            show(p, f"setup-{name}-{wide}")
        p.close()


# the pause with a real keyboard and a real clock, the page in a frame as on the site that serves it
def pauses(b, home, faults):
    p = b.new_page(viewport={"width": 1366, "height": 768})
    p.set_default_timeout(240_000)
    p.on("pageerror", lambda e: broken(e, faults))
    p.goto(home.rsplit("/", 1)[0] + "/lock.css")  # a page of the same place, so that the frame is a real one
    p.evaluate("(u) => { document.documentElement.innerHTML = '<body style=margin:0><iframe allow=fullscreen style=\"border:0;width:100vw;height:100vh\" src=\"' + u + '\"></iframe></body>'; }", f"{home}?go&fight=0&seed=5&ship=small&nolesson")
    p.wait_for_selector("iframe")
    f = p.query_selector("iframe").content_frame()
    f.wait_for_function("() => window.lock?.f && window.lock.stage && !window.lock.over")
    f.evaluate("() => { const S = window.lock; S.stage.smoother?.(true); setInterval(() => { const q = S.f; if (q) { q.me.hull = q.me.full; for (const s of q.foes) s.hull = s.full; } }, 50); }")
    on = "() => { const S = window.lock, b = document.querySelector('#wait .main').getBoundingClientRect(); return { paused: !!S.paused, seen: b.height > 0 && b.top >= 0 && b.bottom <= innerHeight, focus: document.activeElement?.className || document.activeElement?.tagName }; }"

    def want(name, paused):
        try:
            f.wait_for_function(f"() => !!window.lock.paused === {'true' if paused else 'false'}", timeout=20_000)
        except Exception:
            faults.append(f"pause {name}")
            print("lock FAULT pause", name, flush=True)
        q = f.evaluate(on)
        if paused and not q["seen"]:
            faults.append(f"pause {name}: no button to see")
        print("lock pause", name, q, flush=True)

    p.mouse.click(400, 700)
    for key in ["Escape", "p"]:
        p.keyboard.press(key)
        want(f"{key} once", True)
        if key == "Escape":
            show(p, "pause")
        p.keyboard.press(key)
        want(f"{key} again", False)
    p.keyboard.press("Escape")
    want("Escape", True)
    f.click('#why [data-set="prefer"] >> nth=1')
    p.keyboard.press("Escape")
    want("Escape after a button in the pause", False)
    p.keyboard.press("Escape")
    want("Escape", True)
    f.click("#wait .sound input")
    p.keyboard.press("Escape")
    want("Escape after the volume", False)
    p.keyboard.press("Escape")
    want("Escape", True)
    p.keyboard.press("Enter")
    want("Enter", False)
    p.keyboard.press("Escape")
    want("Escape", True)
    before = f.evaluate("() => window.lock.tally.strikes")
    p.mouse.click(1200, 400)
    want("a click on the picture", False)
    if f.evaluate("() => window.lock.tally.strikes") != before:
        faults.append("the click that ends the pause fired")
    f.evaluate("() => { document.addEventListener('click', () => document.documentElement.requestFullscreen().catch((e) => { window.__no = String(e); }), { once: true, capture: true }); }")
    p.mouse.click(1200, 400)
    p.wait_for_timeout(1500)
    print("lock pause full screen", f.evaluate("() => [!!document.fullscreenElement, window.__no]"), flush=True)
    p.keyboard.press("Escape")
    p.wait_for_timeout(1500)
    print("lock pause full screen, after Escape", f.evaluate("() => [!!document.fullscreenElement, !!window.lock.paused]"), flush=True)
    if not f.evaluate("() => !!window.lock.paused"):
        p.keyboard.press("p")
    want("in full screen", True)
    p.keyboard.press("p")
    want("in full screen, on", False)
    p.close()


# the ships of the setup
READY = "() => { const st = window.lock.stage, d = st.C.render; if (!st.pace) st.tune(16); st.pace.hold = true; st.pace.step = 0; st.apply(); st.C.render = () => {}; for (let i = 0; i < 90; i++) __go(16); st.C.render = d; }"


def dock(b, home, faults):
    for k in (os.environ.get("LOCK_DOCK") or "exu cng gfd jsn mma nmb spc uic asi").split():
        p, t0 = b.new_page(viewport={"width": 1280, "height": 640}), time.time()
        p.set_default_timeout(300_000)
        p.add_init_script(CLOCK)
        p.on("pageerror", lambda e: broken(e, faults))
        if k == "hulls":  # the cruisers of the Union beside the first one: lock-hulls.webp is made of them
            for hull in ("syrtis", "baikonur"):
                try:
                    p.goto(f"{home}?go&fine&fight=0&seed=5&ship=own&hull={hull}&fleet=exu&foe=cng&nolesson")
                    p.wait_for_function("() => window.lock?.f && window.lock.stage && !window.lock.over", polling=300)
                    p.evaluate(READY)
                    print("lock dock", hull, p.evaluate(DOCK, ["exu", 0]), p.evaluate("() => window.lock.f.me.model"), flush=True)
                    show(p, f"dock-{hull}", png=True)  # whole: a picture of the page is made of it
                except Exception as e:  # the other one still counts
                    print("lock Error dock", hull, str(e)[:900], flush=True)
                    faults.append(f"dock {hull}")
            p.close()
            continue
        try:
            p.goto(f"{home}?go&fine&fight=4&seed=5&ship=capital&fleet={k}&foe={k}&nolesson")
            p.wait_for_function("() => window.lock?.f && window.lock.stage && !window.lock.over", polling=300)
            p.evaluate(READY)
            for size, find in [("capital", "() => 0"), ("cruiser", "() => window.lock.f.mates.find((s) => s.kind === 'cruiser')?.k"), ("small", "() => window.lock.f.mates.find((s) => s.kind === 'escort')?.k")]:
                i = p.evaluate(find)
                if i is None and k == "nmb":  # it sends two ships only, so its escort is flown
                    p.goto(f"{home}?go&fine&fight=0&seed=5&ship=small&fleet=nmb&foe=exu&nolesson")
                    p.wait_for_function("() => window.lock?.f && window.lock.stage && !window.lock.over", polling=300)
                    p.evaluate(READY)
                    i = 0
                if i is None:
                    print("lock dock", k, size, "none", flush=True)
                    continue
                print("lock dock", k, size, p.evaluate(DOCK, [k, i]), p.evaluate("(i) => window.lock.f.s[i].model", i), f"{time.time() - t0:.0f} s", flush=True)
                show(p, f"dock-{k}-{size}")
        except Exception as e:  # the other ships still count
            print("lock Error dock", k, str(e)[:900], flush=True)
            faults.append(f"dock {k}")
        p.close()


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] pictures of the firing solution: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    faults = []
    # the end of the fight, the deaths and the inside first; what the pictures cost comes last, because the job is cut off after 20 minutes
    want = [("g", False, (2560, 1263)), ("E", False, (2560, 1263)), ("I", False, (2560, 1263)), ("D", False, (2560, 1263)), ("A", False, (2560, 1263)), ("C", False, (2560, 1263)), ("B", False, (2560, 1263)), ("Z", False, (2560, 1263)), ("f", False, (1366, 768)), ("o", False, (1366, 768)), ("H", False, (1366, 768)), ("H", False, (2560, 1263)), ("V", False, (1366, 768)), ("V", True, (1366, 768)), ("G", False, (2560, 1263)), ("R", False, (1366, 768)), ("Q", False, (1366, 768)), ("T", False, (1366, 768)), ("T", False, (2560, 1263)), ("t", False, (1366, 768)), ("k", False, (1366, 768)), ("u", False, (1366, 768)), ("r", False, (1366, 768)), ("e", False, (1366, 768)), ("d", False, (1366, 768)), ("m", False, (1366, 768)), ("h", False, (1920, 1080)), ("c", False, (1366, 768)), ("8", False, (1366, 768)), ("9", False, (1366, 768)), ("0", False, (1366, 768)), ("Y", False, (1366, 768)), ("Y", False, (2560, 1263)), ("U", False, (1366, 768)), ("U", False, (2560, 1263)), ("p", False, (1366, 768)), ("l", False, (1366, 768)), ("L", False, (1366, 768)), ("l", False, (2560, 1440)), ("L", False, (2560, 1440)), ("y", False, (1366, 768)), ("z", False, (1366, 768)), ("J", False, (1920, 1080)), ("K", False, (1920, 1080)), ("N", False, (1366, 768)), ("O", False, (1366, 768)), ("M", False, (1366, 768)), *[(k, False, (1366, 768)) for k in "βγδζηF67θ"], ("1", False, (1366, 768)), ("2", False, (1366, 768)), ("3", False, (1366, 768)), ("4", False, (1366, 768)), ("5", False, (1366, 768)), ("s", False, (1920, 1080)), ("s", True, (1920, 1080)), ("q", False, (1366, 768)), *[(k, False, (1366, 768)) for k in "abjvPWX"]]
    only = os.environ.get("LOCK_RUNS")  # the quick part of a manual run: these scenes and no other
    lost = [c for c in only or "" if c not in "!@" and c not in {w[0] for w in want}]
    if lost:  # a scene that nobody draws must not look like a good one
        faults.append(f"LOCK_RUNS names {lost}, and there is no such scene")
    twice = sorted({w[0] for w in want if want.count(w) > 1})
    if twice:  # the later scene of a letter takes the place of the older one without a word
        faults.append(f"two scenes have the same letter: {twice}")
    want = [w for w in want if not only or w[0] in only]
    here = ROOT / "previews" / "westerlund"
    home = f"http://127.0.0.1:{srv.server_address[1]}/previews/westerlund/lock.html"
    if os.environ.get("LOCK_PAGE"):  # the folder that is served to the player, not the one of the repository: page.cjs makes it
        out = Path(tempfile.mkdtemp()) / "page"
        made = subprocess.run(["node", "--expose-internals", str(here / "page.cjs"), str(out)], capture_output=True, text=True, timeout=120, check=False)
        print("lock", (made.stdout + made.stderr).strip()[:900], flush=True)
        if made.returncode:
            print("lock FAULTS", ["the page folder"], flush=True)
            return 1
        srv2 = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(out)))
        threading.Thread(target=srv2.serve_forever, daemon=True).start()
        home = f"http://127.0.0.1:{srv2.server_address[1]}/index.html"
    hollow = {"lock-inside.js": re.sub(r"export const PAINTED = `[^`]*`", "export const PAINTED = ``", (here / "lock-inside.js").read_text(encoding="utf-8"))}  # the same ship without its inside: what it costs
    stage = (here / "lock-stage.js").read_text(encoding="utf-8")
    cut = stage.index("  drifts(b, t, dt) {")
    lazy = {"lock-stage.js": stage[:cut] + DRIFT + stage[stage.index("\n  // the hit that ship k just took"):]}
    old = {"lock-clear.js": "export const clear = (g, n) => n;", "lock-stage.js": (here / "lock-stage.js").read_text(encoding="utf-8").replace("userData.pane.both = true", "userData.pane.both = false")}
    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        if only and "!" in only:  # the setup and the pause
            for go in (setups, pauses):
                try:
                    go(b, home, faults)
                except Exception as e:  # the pictures still count
                    faults.append(go.__name__)
                    print("lock Error", go.__name__, str(e)[:900], flush=True)
        if only and "@" in only:
            dock(b, home, faults)
        for run, was, (wide, high) in want:
            p = b.new_page(viewport={"width": wide, "height": high})
            p.set_default_timeout(300_000)
            p.set_default_navigation_timeout(120_000)
            p.add_init_script(CLOCK)
            p.on("pageerror", lambda e: broken(e, faults))
            p.on("console", lambda e: heard(e, "lock", faults))
            if was:
                for name, text in (hollow if run == "q" else lazy if run == "V" else old).items():
                    p.route(re.compile(re.escape(name)), lambda r, _request, text=text: r.fulfill(body=text, content_type="text/javascript"))
            t0, tag = time.time(), f"{run}{'-old' if was else ''}{'-big' if wide > 2000 else ''}"
            try:
                p.goto(home)
                query, names = p.evaluate(f"(run) => {{ window.lock ??= {{}}; window.lock.stage ??= {{ C: {{}} }}; {HAND} return [RUNS[run][0], RUNS[run][1].map((x) => x[0])]; }}", run)
                p.goto(f"{home}?go&fine&{query}")
                p.wait_for_function("() => window.lock?.f && window.lock.stage && (window.lock.bench || !window.lock.over)", polling=300)
                p.evaluate("() => { const st = window.lock.stage; if (!st.pace) st.tune(16); st.pace.hold = true; st.pace.step = 0; st.apply(); }")
                shots = []
                for i, name in enumerate(names):
                    _, t, n, came, how = p.evaluate(f"([run, i]) => {{ {HAND} return go(run, i); }}", [run, i])
                    if run == "w":
                        print(f"lock way {tag} {name}: {how}", flush=True)  # ahead: 1 = bow first, -1 = stern first
                    if not came:  # a scene that did not come is a fault, and the pictures after it would lie
                        print(f"lock FAULT {tag} {name}: this scene did not come. {how}", flush=True)
                        faults.append(f"{tag} {name}")
                        break
                    print(f"lock run {tag} {name} at {t:.1f} s after {n} steps, real {time.time() - t0:.0f} s", flush=True)
                    if run == "U":  # drift: how the ship ended, the share of its hull that is left, where it is in the picture
                        print(f"lock hull {tag} {name}: {how}", flush=True)
                    if run == "s":
                        shots.append(base64.b64encode(p.screenshot(type="png")).decode())
                    show(p, f"{tag}-{name}")
                    for line in p.evaluate(OVER):
                        print(f"lock FAULT words {tag} {name}: {line}", flush=True)
                        faults.append(f"words {tag} {name}")
                    if run in ("q", "u") or name in ("ready", "rain", "calm", "fire", "torn"):  # deep: the search for the edge of a hole. It is off when the computer is too slow (lock-pace.js)
                        print("lock cost", tag, name, p.evaluate("() => { const st = window.lock.stage, R = st.R, gl = R.getContext(), px = new Uint8Array(4), out = {}; for (const deep of [true, false]) { for (const w of st.wear) w.deep = deep; const l = []; for (let i = 0; i < 4; i++) { const t = Date.now(); st.C.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); l.push(Date.now() - t); } out[deep ? 'deep' : 'cheap'] = l.slice(1); } for (const w of st.wear) w.deep = true; return out; }"), "ms", flush=True)
                    if name == "cost":
                        print("lock cost", tag, p.evaluate(COST), flush=True)
                    if name in ("own-hurt", "broken"):
                        at = p.evaluate("() => { const m = window.lock.stage.see(window.lock.f.at(0)), U = innerHeight / 810; return { x: Math.max(0, m.x - 400 * U), y: Math.max(0, m.y - 230 * U), width: 860 * U, height: 440 * U }; }")
                        show(p, f"{tag}-{name}-ship", at)
                if run == "V":
                    way = p.evaluate("() => window.__leaves")
                    print("lock piece", tag, "[s, m from the ship, m along the hit]", way, flush=True)
                    if not was and any(b[1] <= a[1] or b[2] <= a[2] for a, b in zip(way, way[1:])):
                        faults.append("the piece comes nearer")
                if run == "s":
                    boxes = p.evaluate("() => { const { f, stage: st } = window.lock; return f.s.map((s) => { const m = st.see(f.at(s.k)), r = Math.max(30, st.px(s.len * .6, f.at(s.k))); return [m.x - r, m.y - r, r * 2, r * 2]; }); }")
                    print("lock loose", tag, p.evaluate(LOOSE, [*shots, boxes]), flush=True)
                    print("lock cost", tag, p.evaluate("() => { const st = window.lock.stage, gl = st.R.getContext(), px = new Uint8Array(4), l = []; for (let i = 0; i < 7; i++) { const t = Date.now(); st.C.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); l.push(Date.now() - t); } return l; }"), "ms for each picture (no graphics chip here)", flush=True)
            except Exception as e:  # the other runs still count
                print("lock Error", tag, str(e)[:900], flush=True)
                faults.append(f"{tag} stopped with an error")  # it drew nothing after this point
            try:
                p.close()
            except Exception as e:  # a page that cannot close does not end the other runs
                print("lock Error close", tag, str(e)[:300], flush=True)
        b.close()
    srv.shutdown()
    print("lock FAULTS", (faults + [f"black {n}" for n in BLACK]) or "none", flush=True)
    print("the job stops here on purpose")
    return 1


if __name__ == "__main__":
    sys.exit(main())
