"""The difficulty test (previews/westerlund/ladder.html) in a real browser. TEMPORARY, not a check: only a manual run, and it stops the job on purpose so that the log can be read. It takes the page as page.cjs builds it, goes on with a kept run so that eight ships come at once, lets them lock on to the player, loses, answers, and reads the results."""
import base64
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
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
sys.path.insert(0, str(ROOT / "tests"))
from aa_lock_visual_e2e import BLACK, CLOCK, Quiet, heard, show  # noqa: E402
from browser import launch  # noqa: E402

STORE = "window.claude = { use: async (n) => (n === 'db' ? { doc: (p) => ({ set: async (d) => { (window.__docs ??= {})[p] = JSON.parse(JSON.stringify(d)); } }) } : null) };"


def rules():
    """The version of the fight, from the page itself: it offers no run that was stored under other rules."""
    return re.search(r"RULES = '([^']+)'", (ROOT / "previews" / "westerlund" / "ladder-page.js").read_text(encoding="utf-8")).group(1)


KEPT = """async () => { const { Climb } = await import('./ladder.js'), c = new Climb({ seed: 7 }), one = { won: true, secs: 12, hull: .95, left: .95, harm: [{ name: 'Amendment', ship: 'escort', hits: 1, hull: .05, shield: .5 }], took: { full: 1, grazes: 0 }, dodges: { perfect: 4, close: 0, early: 0, missed: 1 }, off: [12, -20, 31, 8], shots: { all: 5, perfect: 3, wide: 0 }, best: 6, gun: 0, mostLocks: 1, perMin: 22, told: { missiles: [3, 1], mend: [2, 2], back: [1, 0] }, fixed: 1, unused: ['burn'], kills: [] };
  for (let i = 0; i < 3; i++) c.done({ ...one, word: 'right' }); localStorage.setItem('nmb-ladder', JSON.stringify({ v: 1, rules: '@RULES@', id: 'run-e2e', when: new Date().toISOString(), level: 'normal', seed: 7, done: false, stopped: false, limit: { n: 9, low: 6, high: 14 }, fights: c.fights })); }"""
# three of the four styles are done, with numbers that this test makes up, another set for each: the fourth fight ends the comparison and is counted by the page
STYLED = """async () => { const { Compare } = await import('./ladder-styles.js'), c = new Compare({ seed: 7 }), one = { secs: 48, harm: [{ name: 'Amendment', ship: 'escort', hits: 2, hull: .1, shield: .5 }], took: { full: 2, grazes: 1 }, dodges: { perfect: 6, close: 1, early: 0, missed: 1 }, off: [12, -20, 31, 8], shots: { all: 9, perfect: 4, wide: 1 }, best: 6, gun: 0, mostLocks: 2, perMin: 38, told: { mend: [2, 2] }, fixed: 1, unused: ['burn'], kills: [] };
  for (let i = 0; i < 3; i++) { const q = c.done({ ...one, won: i !== 1, hull: [.6, 0, .35][i], left: [.6, 0, .4][i], secs: [48, 31, 62][i], perMin: [38, 45, 29][i], took: { full: [2, 5, 3][i], grazes: 1 }, dodges: { perfect: [6, 3, 9][i], close: 1, early: 0, missed: 1 }, shots: { all: [9, 4, 12][i], perfect: 4, wide: 1 }, end: null }); q.word = ['yes', 'partly', 'no'][i]; q.fair = ['partly', 'no', 'yes'][i]; } localStorage.setItem('nmb-styles', JSON.stringify({ v: 1, rules: '@RULES@', kind: 'styles', id: 'styles-e2e', when: new Date().toISOString(), level: 'normal', seed: 7, done: false, stopped: false, fights: c.fights })); }"""
# steps of the fight with nothing drawn between them. The ship can't die yet, and nobody dodges
RUN = """([secs, dies]) => { const S = window.lock, f = S.f, st = S.stage, draw = st.C.render; st.C.render = () => {}; let n = 0, most = 0; const end = f.t + secs; while (n++ < 4000 && !S.over && f.t < end) { window.__full ??= f.me.full; if (!dies) f.me.hull = f.me.full = 1e6; else { f.me.full = window.__full; f.me.hull = Math.min(f.me.hull, f.me.full * .2); } const m = st.see(f.mark(f.cur)); S.cur = { x: m.x, y: m.y }; window.__go(16); most = Math.max(most, f.foes.filter((s) => s.grasp).length); } st.C.render = draw; window.__go(16); return { t: f.t, over: !!S.over, most, ships: f.foes.length, drawn: st.reel.ships.filter((A) => A.g.visible).length - 1, runs: f.foes.map((s) => (s.grasp ? s.run : -1)) }; }"""
# on until the marks are drawn again (a hard hit takes them away for its slow scene) and two ships or more have him, at most 40 s
HELD = """() => { const S = window.lock, f = S.f, st = S.stage, draw = st.C.render; st.C.render = () => {}; let n = 0; const good = () => !f.painting && !st.paint && !st.take && f.rate > .5 && f.foes.filter((s) => s.grasp).length > 1 && (S.hud?.boxes || []).length > 3; while (n++ < 2500 && !S.over && !f.over && !good()) { f.me.hull = f.me.full = 1e6; const m = st.see(f.mark(f.cur)); S.cur = { x: m.x, y: m.y }; window.__go(16); } st.C.render = draw; window.__go(16); return { good: good(), t: +f.t.toFixed(1), held: f.foes.filter((s) => s.grasp).map((s) => [s.k, s.run]), boxes: (S.hud?.boxes || []).length, over: f.over, wrecks: { ...st.wrecks }, adrift: { ...st.adrift }, seen: st.reel.ships.map((A) => A.g.visible), at: f.s.map((s) => { if (s.gone) return null; const m = st.see(f.mark(s.k || 1)); return [s.k, Math.round(m.x), Math.round(m.y), +(s.far || 0).toFixed(1)]; }) }; }"""
# his picks of 2026-12-29: a small mark over the ship that Tab holds (the word LOCKED is gone since 27q), the red line of each ship that has a lock on him. n ships, all alive. On until a red moon is half way in from this side of the ring. From the left hardly one ever comes, so there the angle is made
PICKS = """([n, side, weak]) => { const S = window.lock, f = S.f, st = S.stage, h = S.hud, draw = st.C.render, turn = (x) => Math.abs(Math.atan2(Math.sin(x), Math.cos(x))), to = { right: 0, above: -Math.PI / 2, left: Math.PI }[side], U = innerHeight / 810; f.foes.slice(n).forEach((s) => { s.absent = s.gone = true; s.flare = null; s.grasp = false; st.reel.ships[s.k].g.scale.setScalar(1e-6); }); if (side === 'left') h.way = () => Math.PI; st.C.render = () => {}; let i = 0; const good = () => i > 30 && !f.painting && !st.paint && !st.take && f.rate > .5 && f.fixed === f.cur && (!weak || f.duo && f.band.on) && f.foes.some((s) => s.grasp && s.run > 1) && h.shots.some((q) => q.lock && turn(q.a - to) < .6 && q.out > 14 * U && q.out < 40 * U);
  while (i++ < 9000 && !S.over && !f.over && !good()) { f.me.hull = f.me.full = 1e6; for (const s of f.foes) { const w = weak && f.fixed === s.k; s.hull = s.full * (w ? .3 : 1); if (w) { s.sh = 0; s.down = f.t + 9; s.L = 1; } } if (f.t > 2 && !f.fixed && !f.painting && !f.s[f.cur].gone) f.fix(f.cur); const m = st.see(f.mark(f.fixed || f.cur)); S.cur = { x: m.x, y: m.y }; window.__go(16); } const ok = good(); st.C.render = draw; window.__go(1); const b = h.boxes.filter((q) => q.name === 'over'), m = h.spots[f.cur].m, R = h.size[f.cur] + 46 * U, on = h.shots.filter((q) => q.lock).map((q) => { let hit = 0; for (let z = -.3; z <= .3; z += .03) { const x = m.x + Math.cos(q.a + z) * (R + q.out), y = m.y + Math.sin(q.a + z) * (R + q.out); if (b.some((o) => x > o.x0 && x < o.x1 && y > o.y0 && y < o.y1)) hit++; } return [+q.a.toFixed(2), Math.round(q.out), hit]; }); return { ok, duo: h.at.kill && h.at.spare ? f.into || 'between' : null, ships: f.foes.length, t: +f.t.toFixed(1), locks: f.foes.filter((s) => s.grasp).map((s) => s.run), word: h.boxes.some((q) => q.text === 'LOCKED'), mark: b.length ? +h.overOn.toFixed(2) : 0, 'lines [ship, hits, brightness, width, pulse, way to its next shot]': h.held.map((q) => [q.k, q.run, +q.bright.toFixed(2), +q.wide.toFixed(1), +q.on.toFixed(2), +q.soon.toFixed(2)]), 'red moons [angle, px, points under a mark]': on }; }"""
# everything the marks of this moment are drawn from, as one text: the fight, the marks, the eye. With it and the clean picture below, other marks can be drawn over the same moment without a browser. An object that comes twice stands there once: ["@", number]
DUMP = """() => { const S = window.lock, st = S.stage, c = st.cam, ids = new Map(), out = [], put = (v) => { if (typeof v === 'number') return Number.isFinite(v) ? +v.toPrecision(9) : ['#', String(v)]; if (v === null || typeof v === 'string' || typeof v === 'boolean') return v; if (typeof v !== 'object') return ['?']; if (ids.has(v)) return ['@', ids.get(v)]; const i = out.length; ids.set(v, i); out.push(0); const kind = v.constructor?.name || 'Object'; if (v instanceof Map || v instanceof Set) out[i] = [kind, [...v].map(put)]; else if (Array.isArray(v) || ArrayBuffer.isView(v)) out[i] = ['Array', [...v].map(put)]; else { const o = {}; for (const k of Object.keys(v)) { const d = Object.getOwnPropertyDescriptor(v, k); if ('value' in d && typeof d.value !== 'function') o[k] = put(d.value); } out[i] = [kind, o]; } return ['@', i]; }; const root = put({ f: S.f, hud: S.hud, cur: S.cur, hull: st.outline(), eye: { view: c.matrixWorldInverse.elements, lens: c.projectionMatrix.elements, at: [c.position.x, c.position.y, c.position.z], fov: c.fov, W: st.W, H: st.H, zoom: st.zoom }, page: [...document.querySelectorAll('#where,#keys')].filter((e) => e.checkVisibility()).map((e) => { const q = e.getBoundingClientRect(); return { id: e.id, text: e.innerText, html: e.innerHTML, x: q.x, y: q.y, w: q.width, h: q.height }; }) }); return JSON.stringify([root, out]); }"""
# the line stands in one of the two windows of the ship that he holds; near: and a dodge mark comes right beside the teal one
INTO = """([what, near]) => { const S = window.lock, f = S.f, st = S.stage, h = S.hud, draw = st.C.render; delete h.way; if (near) h.way = () => (h.at.spare ? Math.atan2(h.at.spare.dy, h.at.spare.dx) + .3 : 0); st.C.render = () => {}; let i = 0; const good = () => i > 20 && !f.painting && !st.paint && !st.take && f.duo && f.band.on /* not the speed: it drops while the line is in a window, and so the teal one was never found */ && (near ? h.at.spare && h.shots.some((q) => q.lock && q.out < 30) : f.into === what); while (i++ < 9000 && !S.over && !f.over && !good()) { f.me.hull = f.me.full = 1e6; const s = f.s[f.fixed || f.cur]; s.hull = s.full * .3; s.sh = 0; s.down = f.t + 9; s.L = 1; const m = st.see(f.mark(s.k)); S.cur = { x: m.x, y: m.y }; window.__go(16); } const ok = good(); st.C.render = draw; window.__go(1); const keys = document.getElementById('keys'); return { ok, into: f.into, t: +f.t.toFixed(1), keys: !keys.hidden }; }"""
# a calm moment: two ships, no shot on its way, nobody weakened, his line on its way to the lock
CALM = """() => { const S = window.lock, f = S.f, st = S.stage, draw = st.C.render; delete S.hud.way; f.foes.slice(2).forEach((s) => { s.absent = s.gone = true; s.flare = null; s.grasp = false; st.reel.ships[s.k].g.scale.setScalar(1e-6); }); st.C.render = () => {}; let i = 0; const good = () => i > 240 && !f.painting && !st.paint && !st.take && f.rate > .5 && !f.incoming.length && !f.duo && f.band.on && !S.hud.words.length && !f.s[f.cur].gone; while (i++ < 9000 && !S.over && !f.over && !good()) { f.me.hull = f.me.full = 1e6; for (const s of f.foes) { s.hull = s.full; s.hurt.length = 0; s.grasp = false; s.run = 0; if (s.flare) { s.flare = null; s.T = 0; } if (s.k === f.cur) s.L = Math.max(s.L, .97); } if (f.s[f.cur].gone) { f.cur = f.foes[0].k; } const m = st.see(f.mark(f.cur)); S.cur = { x: m.x, y: m.y }; window.__go(16); } const ok = good(); st.C.render = draw; window.__go(1); return { ok, t: +f.t.toFixed(1), ships: f.foes.length }; }"""
# six ships, each with a full lock on him (run: hits under this lock), and the pulse in their red lines. The first call goes there, each one after it a tenth of a second on, so that the pictures side by side show it move
STORM = """([n, i, run]) => { const S = window.lock, f = S.f, st = S.stage, h = S.hud, draw = st.C.render, tie = () => { f.me.hull = f.me.full = 1e6; for (const s of f.foes) { s.hull = s.full; s.hurt.length = 0; if (s.phase === 'off') { s.phase = 'line'; s.until = 0; } if (!s.grasp) { s.grasp = true; s.had = f.t; s.T = .6 + .06 * s.k; } s.run = run; s.grip = 1; } const m = st.see(f.mark(f.cur)); S.cur = { x: m.x, y: m.y }; }; st.C.render = () => {};
  if (!i) { delete h.way; f.foes.slice(n).forEach((s) => { s.absent = s.gone = true; s.flare = null; s.grasp = false; st.reel.ships[s.k].g.scale.setScalar(1e-6); }); let j = 0; while (j++ < 400 && !S.over && (j < 60 || f.painting || st.paint || st.take || f.rate < .9 || f.incoming.length)) { tie(); if (f.fixed) f.fix(0); window.__go(16); } } else for (let j = 0; j < 6; j++) { tie(); window.__go(j === 5 ? 20 : 16); }
  st.C.render = draw; window.__go(1); return { t: +f.t.toFixed(2), 'lines [ship, hits, brightness, width, pulse, way to its next shot]': h.held.map((q) => [q.k, q.run, +q.bright.toFixed(2), +q.wide.toFixed(1), +q.on.toFixed(2), +q.soon.toFixed(2)]), shots: f.incoming.length, painting: !!f.painting }; }"""
# battles of several types: on until this moment. The hand dodges on time, holds the button late, so that the missiles come near, and evades the spinal shot after .7 s
MIXED = """([what]) => { const S = window.lock, f = S.f, st = S.stage, draw = st.C.render; st.C.render = () => {}; let i = 0; const m = f.mix, W = (window.__mix ??= {}); if (W.f !== f) Object.assign(W, { f, aim: null, pass: null, weave: false }); const good = () => { const A = m.air, Q = m.siege; if (f.painting || st.take) return false; switch (what) { case 'launch': return !!A && A.hit - f.t < 5.3; case 'way': return !!A && A.hit - f.t < 3; case 'both': return !!A && A.hit - f.t < 4.4 && f.incoming.some((q) => q.way > .2 && q.way < .7) && f.foes.some((s) => s.grasp); case 'decoys': return !!A && A.lost.length === 2 && f.t - A.lost[1] > .2; case 'charge': return !!Q && Q.hit == null && f.s[Q.k].T > .75; case 'aimed': return m.aimed && W.aim != null && f.hand - W.aim > .4; case 'waits': return m.waits != null && m.waits < .03; case 'pass': return !!m.pass && f.hand - W.pass > .35; case 'past': return !!m.pass && f.hand - W.pass > .95; case 'all': return f.t > 9 && f.rate > .5 && !!(A || Q); } return true; };
  while (i++ < 9000 && !S.over && !f.over && !good()) { f.me.hull = f.me.full; f.me.heat = Math.min(f.me.heat, 50); for (const s of f.foes) { s.hull = s.full; s.hurt.length = 0; } const h = f.threat; if (h && h.flare.hit - f.t < .02) S.press('dodge'); S.weave = !!m.holds && !h && m.air.hit - f.t < 2.6; W.aim = m.aimed ? W.aim ?? f.hand : null; if (m.aimed && f.hand - W.aim > .7 && what !== 'waits') f.burn(); W.pass = m.pass ? W.pass ?? f.hand : null; const c = st.see(f.mark(f.cur)); S.cur = { x: c.x, y: c.y }; window.__go(16); }
  const ok = good(); st.C.render = draw; window.__go(1); const k = m.siege?.k ?? m.air?.k, a = k && st.see(st.reel.ships[k].g.position.toArray()); return { what, ok, t: +f.t.toFixed(2), tip: f.tip && [f.tip.key, f.tip.why], from: a && [a.x | 0, a.y | 0, a.front], left: m.air && 4 - m.air.lost.length, drawn: st.reel.ships.filter((A) => A.g.visible).length - 1, ships: f.foes.length, over: !!S.over }; }"""
# his ship dies while missiles are on their way, and the fight runs on until so many seconds after that
STRAYS = """([secs]) => { const S = window.lock, f = S.f, st = S.stage, draw = st.C.render, had = !!f.mix.air, seen = (window.__strays ??= []); st.C.render = () => {}; if (!f.over) { const take = f.take.bind(f); f.take = () => { const l = take(); for (const e of l) if (e.kind === 'stray') seen.push([+(f.t - f.over.t).toFixed(2), e.j, e.hit ? 'wreck' : 'past']); return l; }; f.me.hull = 0; f.dead('struck'); } let i = 0; while (i++ < 3000 && !S.over && f.t - f.over.t < secs) window.__go(16); const ok = f.t - f.over.t >= secs; st.C.render = draw; window.__go(1); return { ok, had, t: +(f.t - f.over.t).toFixed(2), seen, flying: !!f.mix.air, over: !!S.over }; }"""
# a run of four battles with numbers that this test makes up, for the table at the end
MIXRUN = """async () => { const { Mixed } = await import('./ladder-mixed.js'), c = new Mixed({ seed: 7 }), one = { harm: [{ name: 'Magistrate', ship: 'escort', hits: 2, hull: .1, shield: .5 }], off: [12, -20, 31, 8], best: 6, gun: 0, mostLocks: 2, told: { spine: [2, 1], decoys: [2, 2] }, fixed: 1, unused: ['burn'], kills: [], end: null };
  for (let i = 0; i < 4; i++) { const q = c.done({ ...one, won: i !== 3, hull: [.8, .6, .3, 0][i], left: [.8, .6, .3, 0][i], secs: [41, 52, 77, 63][i], perMin: [18, 22, 27, 32][i], took: { full: [1, 2, 4, 6][i], grazes: 1 }, dodges: { perfect: [6, 8, 9, 7][i], close: 1, early: 0, missed: 1 }, shots: { all: [9, 11, 15, 12][i], perfect: 4, wide: 1 }, salvos: [[[3, .9], [4, .6]], [], [[4, .5]], [[1, 1.4], [2, null]]][i], spinal: [[], [['evaded', .7]], [['hit', null], ['evaded', .8]], [['stopped', null]]][i] }); q.word = ['yes', 'yes', 'partly', 'no'][i]; q.fair = ['yes', 'partly', 'yes', 'no'][i]; }
  localStorage.setItem('nmb-mixed', JSON.stringify({ v: 1, rules: '@RULES@', kind: 'mixed', id: 'mixed-e2e', when: new Date().toISOString(), level: 'normal', seed: 7, done: true, stopped: false, fights: c.fights })); }"""
# ships that fly (lock-wings.js): on until one of them sits behind his ship and looks at it, or until a break of theirs. He dodges, nobody dies
FLOWN = """([what]) => { const S = window.lock, f = S.f, st = S.stage, draw = st.C.render, W = f.wings; st.C.render = () => {}; let i = 0, broke = 0, shot = 0, sits = 0; const T0 = () => f.s[f.cur], back = () => { const s = f.s[W.seen?.k]; return W.seen?.k && s && !s.gone ? s : null; } /* the one that the eye looks after */, good = () => !f.painting && !st.take && f.rate > .5 && (what === 'behind' ? sits > 1.5 && f.t > 4 /* the eye had its time */ : what === 'all' ? f.t > 7 : what === 'lit' ? shot && T0().hit > shot && f.t - T0().hit > .05 : what === 'jink' ? f.t - broke < .6 && f.t - broke > .3 && broke : f.t > 3); while (i++ < 9000 && !S.over && !f.over && !good()) { f.me.hull = f.me.full; for (const s of f.foes) { s.hull = s.full; s.hurt.length = 0; if (s.broke > broke) broke = s.broke; if (what === 'jink') s.L = Math.max(s.L, .9); } if (what === 'lit' && !f.painting && f.t > 3) { const s = T0(); s.sh = s.top; s.down = 0; s.L = Math.max(s.L, .97); const x = f.pass.mid - f.u; if (!shot && f.line.length && x > 0 && x < f.half * .8 && !(f.band && f.band.in)) { shot = f.t; S.press('fire'); } if (shot && f.t - shot > 3 && !(s.hit > shot)) shot = 0; } const h = f.threat; if (h && h.flare.hit - f.t < .02) S.press('dodge'); const c = st.see(f.mark(f.cur)); S.cur = { x: c.x, y: c.y }; { const t0 = f.t; window.__go(16); sits = back() && f.cur !== W.seen.k ? sits + f.t - t0 : 0; } }
  const ok = !!good(), b = back(); st.C.render = draw; window.__go(1); const at = (k) => { const q = st.see(st.reel.ships[k].g.position.toArray()); return [q.x | 0, q.y | 0, q.front]; }, keys = document.getElementById('keys').getBoundingClientRect(), low = keys.height ? keys.top : innerHeight, whole = (k) => { const p = st.reel.ships[k].g.position.toArray(), q = st.see(p), r = st.px(f.s[k].len * .45, p); return q.front && q.x > r && q.x < innerWidth - r && q.y > r && q.y < low - r; }; return { what, ok, t: +f.t.toFixed(2), behind: b && [b.name, ...at(b.k)], me: at(0), target: at(f.cur), all: what !== 'behind' || !b ? undefined : { behind: whole(b.k), me: whole(0), target: whole(f.cur) }, long: Math.round(st.px(f.me.len, f.at(0))), eye: +(st.eye1?.back ?? 0).toFixed(2), drawn: st.reel.ships.filter((A) => A.g.visible).length - 1, ships: f.foes.length, over: !!S.over }; }"""
# a chase (lock-wings.js, version 36): on until the moment what. cruise: no key. burn, catch: W held for one second and for four. dodge: they get out of the way of his shots. edge: ships out of the picture. shake: one on his tail, and the prompt. brake, past: S held, and the ship from behind is before him. repair: his engines broke. salvo, aimed: missiles or a great gun while ships are out of the picture
CHASE = """([what]) => { const S = window.lock, f = S.f, st = S.stage, draw = st.C.render, W = f.wings, Z = (window.__chase = window.__chase || {}); st.C.render = () => {}; let i = 0, held = 0, keys = null; const away = () => S.hud.awayAt || [], calm = () => !f.painting && !st.take && f.rate > .5, trapped = () => { const s = W.trap; return s && s.post.pilot <= 5 && W.sees(s, f.me).l < 1500 ? s : null; }, along = (s) => { const n = s.past ? s.past.n : f.me.helm.n; return s.way.p.reduce((a, x, j) => a + (x - f.me.p[j]) * n[j], 0); };
  if (what === 'burn') { Z.at = null; f.steers(null); f.me.heat = 0; } if (what === 'repair') { f.me.hurt.length = 0; f.crew.now = null; f.wreck(f.me, 'engines'); }
  const good = () => { const t = f.hand; if (!calm()) return false; switch (what) { case 'cruise': return f.t > 5 && W.sees(f.me, f.s[f.cur]).on > .9; case 'burn': return Z.at != null && t - Z.at > 1; case 'catch': return Z.at != null && t - Z.at > 4; case 'dodge': return f.foes.some((s) => f.t - (s.evaded ?? -9) > .8 && f.t - s.evaded < 1.3 && s.k === f.cur); case 'edge': return f.t > 6 && (away().length >= 2 || away().some((a) => a.locks || a.cur || a.back)); case 'shake': return f.tip && f.tip.id === 'shake' && held > .35; case 'brake': return Z.s && t - Z.b > .9; case 'past': return Z.s && along(Z.s) > 350 && t - Z.b > 1.5; case 'repair': return f.tip && f.tip.id === 'repair' && held > .3; case 'salvo': return !!f.mix.holds && away().length > 0 && f.mix.air.hit - f.t < 3; case 'aimed': return !!f.mix.aimed && away().length > 0 && f.mix.siege.hit - f.t < 1; } return true; };
  while (i++ < 12000 && !S.over && !f.over && !good()) { f.me.hull = f.me.full; if (what !== 'repair') f.me.hurt.length = 0; if (what !== 'burn' && what !== 'catch') f.me.heat = Math.min(f.me.heat, 50); for (const s of f.foes) { s.hull = s.full; s.hurt.length = 0; } if (what === 'burn' && Z.at == null && calm() && W.sees(f.me, f.s[f.cur]).on > .9 && W.sees(f.me, f.s[f.cur]).l > 2200) { f.steers('push'); Z.at = f.hand; Z.d0 = W.sees(f.me, f.s[f.cur]).l; } if (what === 'brake' && !Z.s && calm() && !f.mix?.air) { const s = trapped(); if (s) { f.steers('away'); Z.s = s; Z.b = f.hand; if (!s.past) { f.steers(null); Z.s = null; } } } if (what === 'dodge' && calm() && f.line.length && !(f.band && f.band.in) && f.into == null && Math.abs(f.pass.mid - f.u) < f.half * .8) S.press('fire'); const h = f.threat; if (h && h.flare.hit - f.t < .02) S.press('dodge'); if (f.mix) { S.weave = !!f.mix.holds && !h && f.mix.air.hit - f.t < 1.6; if (f.mix.aimed && f.mix.siege.hit - f.t < .2 && what !== 'aimed') f.burn(); } const id = f.tip && f.tip.id; held = id && id === keys ? held + .016 : 0; keys = id; const c = st.see(f.mark(f.cur)); S.cur = { x: c.x, y: c.y }; window.__go(16); }
  const ok = !!good(); st.C.render = draw; window.__go(1); if (what === 'past') { f.steers(null); Z.s = null; } if (what === 'catch') f.steers(null); return { what, ok, t: +f.t.toFixed(2), tip: f.tip && [f.tip.key, f.tip.why], away: away().map((a) => [f.s[a.k].name, a.x | 0, a.y | 0, a.cur ? 'target' : '', a.locks ? 'lock' : '', a.back ? 'behind' : '']), km: +f.s[f.cur].far.toFixed(2), closing: Math.round(W.closing), won: Z.d0 ? Math.round(Z.d0 - W.sees(f.me, f.s[f.cur]).l) : undefined, fire: +W.fire.toFixed(2), fov: +st.api.cam.fov.toFixed(1), me: Math.round(st.px(f.me.len, f.at(0))), words: S.hud.words.map((w) => w.text), drawn: st.reel.ships.filter((A) => A.g.visible).length - 1, ships: f.foes.length, over: !!S.over }; }"""
HAND = """() => { const S = window.lock, c = S.stage.see(S.f.mark(S.f.cur)); return { cur: [S.cur.x, S.cur.y], ship: [c.x, c.y], held: S.hand.held, lock: !!document.pointerLockElement, hot: S.menu ? S.menu.hot : undefined, kind: S.f.kind.id, now: S.f.crew.now && S.f.crew.now.id, rate: +S.f.rate.toFixed(3), paused: S.paused }; }"""
# a run of the nine flying fights with numbers that this test makes up
FLYRUN = """async () => { const { Flight } = await import('./ladder-flight.js'), c = new Flight({ seed: 7 }), one = { harm: [{ name: 'Lictor', ship: 'escort', hits: 2, hull: .1, shield: .5 }], off: [12, -20, 31, 8], best: 6, gun: 0, mostLocks: 2, told: {}, fixed: 1, unused: ['burn'], kills: [], end: null };
  for (let n = 0; n < 9; n++) { const i = n % 5, q = c.done({ ...one, ...(n === 5 && { salvos: [[4, .5], [3, .9]] }), ...(n === 6 && { spinal: [['evaded', .7]] }), ...(n === 8 && { salvos: [[2, .5]], spinal: [['evaded', .6], ['hit', null]] }), won: i !== 3, hull: [.9, .7, .5, 0, .3][i], left: [.9, .7, .5, 0, .3][i], secs: [31, 42, 57, 63, 48][i], perMin: [12, 18, 24, 30, 26][i], took: { full: [1, 2, 3, 6, 4][i], grazes: 1 }, dodges: { perfect: [4, 6, 8, 7, 9][i], close: 1, early: 0, missed: 1 }, shots: { all: [7, 9, 11, 8, 10][i], perfect: 4, wide: 1 }, flight: { behind: [0, .27, .31, .24, .22][i], breaks: i + 2, jinks: 3, driven: 1, repairs: [0, 1, 0, 1, 1], spoiled: 1, torn: 1, burn: 6, brakes: 1, past: 1, saw: 0, evades: 2, clean: 1 }, windows: { shown: 1, clicked: 1, kill: 1, spare: 0, beside: 0, passed: 0, ended: {} } }); q.word = 'yes'; q.fair = 'partly'; if (n && n !== 7) q.best4 = ['', 'gunboat', 'cruiser', 'gunboat', 'flagship', 'gunboat', 'siege ship', '', 'not sure'][n]; }
  localStorage.setItem('nmb-flight', JSON.stringify({ v: 1, rules: '@RULES@', kind: 'flight', id: 'flight-e2e', when: new Date().toISOString(), level: 'normal', seed: 7, done: true, stopped: false, fights: c.fights })); }"""
FITS = """() => { const l = []; for (const e of document.querySelectorAll('#start h1,#start p,#start button,#start span,#end p,#end button,#end dt,#end dd')) { if (!e.textContent || !e.checkVisibility()) continue; const q = e.getBoundingClientRect(); if (q.left < -1 || q.right > innerWidth + 1 || e.closest('#start') && (q.top < -1 || q.bottom > innerHeight + 1)) l.push(e.textContent.slice(0, 40)); } return l; }"""


ONLY = os.environ.get("LADDER_RUNS", "").split()  # a short part: storm (six locks at once), windows (six ships, the two windows of a weakened one), picks, small, big, styles (the comparison: the fourth fight, his two words, the name, the table), mixed (battles of several types: what he reads before, missiles, a spinal gun, all six ships, the table), warn (the same battles, only the warnings: missiles, with ordinary shots too, a gun that charges and aims, and missiles after the end of his ship), flight (ships that fly: one behind him, a break, the menu on E with the real mouse, a repair, the table), chase (the same fights, version 36: W, S, a dodge, the shapes at the edge, the prompts, the question with the shapes, the table), hand (of these only the start of the cursor, the menu and the repair), mend (the same way, with pictures of the repair alone), start (only the start screen). Empty: all of it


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


def play(b, home, size, wrong, picks=0, storm=False, styles=False, mixed=False, flight=False):
    tag, t0 = f"ladder-{size[0]}", time.time()
    p = b.new_page(viewport={"width": size[0], "height": size[1]})
    p.set_default_timeout(300_000)
    p.add_init_script(CLOCK)
    p.add_init_script(STORE)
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

    def bare(name):
        """The same moment without any mark, and what the marks were drawn from."""
        data = p.evaluate(DUMP)
        print(f"@@{name}-{tag}.json")
        packed = base64.b64encode(zlib.compress(data.encode(), 9)).decode()
        for j in range(0, len(packed), 3000):
            print(packed[j:j + 3000])
        print("@@END", flush=True)
        p.add_style_tag(content="body.bare > *:not(#gl) { visibility: hidden !important; }")
        p.evaluate("() => document.body.classList.add('bare')")
        look(name)
        p.evaluate("() => document.body.classList.remove('bare')")

    look("start")
    if picks is None:
        p.close()
        return
    if mixed:
        warn = "warn" in ONLY
        for name, moments in ((None, ("way", "decoys", "both", .9, 1.9, 2.55, 2.85, 3.6)), ("spinal", ("charge", "aimed", "waits")), ("six", ("both",))) if warn else ((None, ("launch", "way", "decoys")), ("spinal", ("charge", "aimed", "waits", "pass", "past")), ("six", ("all",))):
            if name is None:
                p.click("text=Start the mixed battles")
            else:  # straight on to this battle: he reads what is in it, as before every fight
                p.evaluate("(id) => { const S = window.lock, T = window.ladder; S.over = true; T.climb.left = [id]; T.climb.plan(); T.read = null; }", name)
                p.evaluate("async () => { const T = window.ladder; T.next(); }")
            p.wait_for_selector("#end .types")
            p.wait_for_timeout(300)
            if not warn or name == "spinal":
                look(f"mixed-brief-{name or 'missiles'}")
            p.click("text=Start the fight")
            p.wait_for_function("() => window.lock?.f?.mix && window.lock.stage && !window.lock.over", polling=300)
            p.evaluate("() => { const st = window.lock.stage; if (!st.pace) st.tune(16); st.pace.hold = true; st.pace.step = 0; st.apply(); }")
            for what in moments:
                if not isinstance(what, str):  # so many seconds after the end of his ship
                    s = p.evaluate(STRAYS, [what])
                    print("ladder strays", json.dumps(s), flush=True)
                    look(f"strays-{what}")
                    if not s["ok"] or s["flying"] or (what > 3.5 and [q[2] for q in sorted(s["seen"], key=lambda q: q[1])] != ["wreck", "past", "wreck", "past"]):
                        wrong.append(f"strays {what}: {s}")
                    continue
                s = p.evaluate(MIXED, [what])
                print("ladder mixed", name, json.dumps(s), flush=True)
                look(f"mixed-{what}{'-six' if warn and name == 'six' else ''}")
                if what in ("launch", "charge", "aimed", "waits") and s["from"] and not (0 < s["from"][0] < size[0] and 0 < s["from"][1] < size[1]):
                    wrong.append(f"mixed {name} {what}: the ship that attacks stands outside the picture: {s['from']}")
                if not s["ok"] or s["drawn"] != s["ships"]:
                    wrong.append(f"mixed {name} {what}: {s}")
        if warn:
            p.close()
            return
        p.evaluate(MIXRUN.replace("@RULES@", rules()))
        p.goto(home)
        p.wait_for_selector("#start h1")
        p.click("text=Show your last results")
        p.wait_for_timeout(400)
        look("mixed-table")
        if p.locator("#end .sides tbody tr").count() != 15:
            wrong.append(f"the table of the battles has {p.locator('#end .sides tbody tr').count()} rows")
        p.close()
        return
    if flight:
        p.evaluate("() => { const h = window.lock.hand, go = h.move.bind(h); window.__moves = []; h.move = (e, W, H) => { const was = { ...h.at }; go(e, W, H); if (window.__moves.length < 40) window.__moves.push([e.isTrusted ? 'browser' : 'test', h.held ? 'held' : 'free', e.clientX | 0, e.clientY | 0, e.movementX | 0, e.movementY | 0, was.x | 0, was.y | 0, h.at.x | 0, h.at.y | 0]); }; }")
        short = "hand" in ONLY or "mend" in ONLY  # only the cursor, the menu and the repair
        chase = "chase" in ONLY
        glance = (lambda name: None) if "mend" in ONLY else look  # what an earlier run has shown already
        for name, moments in ((None, ("cruise", "burn", "catch", "dodge")), ("screen", ("edge", "shake", "repair", "brake", "past")), ("all", ("salvo", "aimed"))) if chase else ((None, ()), ("tail", ("begins",))) if short else ((None, ("begins", "lit", "jink")), ("tail", ("behind",)), ("elite", ("behind",)), ("captain", ("all", "behind"))):
            if name is None:
                p.click("text=Start the flying fights")
            else:
                p.evaluate("(id) => { const S = window.lock, T = window.ladder; S.over = true; document.exitPointerLock(); /* the page lets go of the mouse at the end of a fight, and this jumps over that end */ T.climb.left = [id]; T.climb.plan(); T.read = null; }", name)
                p.evaluate("async () => { const T = window.ladder; T.next(); }")
            p.wait_for_selector("#end .types")
            p.wait_for_timeout(300)
            glance(f"flight-brief-{name or 'runner'}")
            p.click("text=Start the fight")
            p.wait_for_function("() => window.lock?.f?.wings && window.lock.stage && !window.lock.over", polling=300)
            p.evaluate("() => { const st = window.lock.stage; if (!st.pace) st.tune(16); st.pace.hold = true; st.pace.step = 0; st.apply(); }")
            p.wait_for_timeout(500)
            h = p.evaluate(HAND)
            print("ladder hand at the start", name, json.dumps(h), "moved by [who, mouse, client x, y, movement x, y, cursor before, after]", json.dumps(p.evaluate("() => window.__moves.splice(0)")), flush=True)
            if abs(h["cur"][0] - size[0] / 2) > 40 or abs(h["cur"][1] - size[1] / 2) > 40:
                wrong.append(f"{name}: the cursor starts at {h['cur']}, not in the middle")
            for what in moments:
                s = p.evaluate(CHASE if chase else FLOWN, [what])
                print("ladder flight", name, json.dumps(s), flush=True)
                glance(f"flight-{name or 'runner'}-{what}")
                if not s["ok"] or s["drawn"] < s["ships"]:
                    wrong.append(f"flight {name} {what}: {s}")
                if s.get("all") and not all(s["all"].values()):
                    wrong.append(f"flight {name}: not whole in the picture, or under the keys: {s['all']}")
            if chase and name == "all":  # the question after a fight, with the shape of each ship
                p.evaluate("() => { const S = window.lock, f = S.f; if (f.painting) f.resume(); f.over = { won: true, t: f.t - 20, at: f.t }; for (let i = 0; i < 600 && !S.over; i++) window.__go(16); }")
                for key in ("1", "2"):
                    p.evaluate("() => window.__go(600)")
                    p.keyboard.press(key)
                p.wait_for_timeout(200)
                look("flight-question")
                if p.locator("#end .words button.craft svg").count() != 4:
                    wrong.append("the question does not show the four ships")
            if name != "tail":
                continue
            # the menu with the real mouse: does the browser hold it, and does the cursor come back to its place?
            p.evaluate("() => { const S = window.lock; S.right = S.weave = false; S.f.crew.rests = 0; }")  # FLOWN presses the dodge and never lets it go. She wove on, the crew waited (run 1140: 5 of 5 s left after a second), and the ring was drawn in its faint state
            h = p.evaluate(HAND)
            print("ladder hand before", json.dumps(h), flush=True)
            print("ladder hand moved by [who, mouse, client x, y, movement x, y, cursor before, after]", json.dumps(p.evaluate("() => window.__moves")), flush=True)
            x, y = h["cur"]

            def hand(dx, dy):  # a held mouse gives the page only its way (movementX), and a mouse move of Playwright has none while it is held: seen in run 1138, 20 moves and the cross stood still
                nonlocal x, y
                x, y = x + dx, y + dy
                p.evaluate("([x, y, dx, dy]) => { document.getElementById('marks').dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: x, clientY: y, movementX: dx, movementY: dy })); window.__go(16); }", [x, y, dx, dy])

            hand(h["ship"][0] - x, h["ship"][1] - y)
            p.keyboard.down("e")
            for want, dx, dy in (("pulse", 5, -14), (None, -5, 14), ("shield", 15, 8)):
                for _ in range(5):
                    hand(dx, dy)
                h = p.evaluate(HAND)
                print("ladder hand in the menu", want, json.dumps(h), flush=True)
                if h["hot"] != want:
                    wrong.append(f"the menu shows {h['hot']}, not {want}")
                if want:
                    glance(f"flight-menu-{want}")
            p.evaluate("() => { const f = window.lock.f; f.me.sh = 0; if (f.me.walls) for (const q in f.me.walls) f.me.walls[q] = 0; window.__go(16); }")
            p.keyboard.up("e")
            p.evaluate("() => window.__go(16)")
            h = p.evaluate(HAND)
            print("ladder hand after", json.dumps(h), flush=True)
            look("flight-repair-begins")
            if h["now"] != "shield" or max(abs(h["cur"][i] - h["ship"][i]) for i in (0, 1)) > 60:
                wrong.append(f"after the menu: {h}")
            for _ in range(4):
                hand(-6, -3)
            print("ladder hand moves on", json.dumps(p.evaluate(HAND)), flush=True)
            p.evaluate("() => { const f = window.lock.f; f.strikes = () => {}; /* nothing hits him for this second, or the work is lost */ const C = window.lock.stage.C, draw = C.render; C.render = () => {}; for (let i = 0; i < 60; i++) { if (i === 59) C.render = draw;  for (const s of f.foes) { s.flare = null; s.T = Math.min(s.T, .5); } window.__go(16); } delete f.strikes; }")
            print("ladder hand repair", json.dumps(p.evaluate("() => { const c = window.lock.f.crew; return { now: c.now, waits: c.waits, did: c.did }; }")), flush=True)
            look("flight-repair")
            if not p.evaluate("() => { const N = window.lock.f.crew.now; return !!N && N.left < N.secs - .3 && !window.lock.f.crew.waits; }"):
                wrong.append("the work does not go on")
            print("ladder hand lost", json.dumps(p.evaluate("() => { const S = window.lock, f = S.f; f.strikes(f.foes[0], 1); const C = S.stage.C, draw = C.render; C.render = () => {}; for (let i = 0; i < 24; i++) { if (i === 23) C.render = draw;  for (const s of f.foes) { s.flare = null; s.T = Math.min(s.T, .5); } window.__go(16); } return { now: f.crew.now, did: f.crew.did, words: S.hud.words.map((w) => w.text) }; }")), flush=True)
            look("flight-repair-lost")
            # a pause gives the mouse back, and he takes it again: the cursor belongs where it was, not in the corner
            was = p.evaluate(HAND)["cur"]
            p.evaluate("() => { window.__moves.length = 0; }")
            p.keyboard.press("Escape")
            p.wait_for_selector("#wait button", state="visible")
            p.click("#wait button >> nth=0")
            p.wait_for_function("() => !window.lock.paused && document.pointerLockElement", timeout=20000)
            p.wait_for_timeout(500)
            h = p.evaluate(HAND)
            print("ladder hand after a pause: before", json.dumps(was), "after", json.dumps(h), "moved by", json.dumps(p.evaluate("() => window.__moves.splice(0)")), flush=True)
            if h["cur"][0] < 5 and h["cur"][1] < 5:
                wrong.append(f"after a pause the cursor stands at {h['cur']}, before it at {was}")
        if short:
            p.close()
            return
        p.evaluate(FLYRUN.replace("@RULES@", rules()))
        p.goto(home)
        p.wait_for_selector("#start h1")
        p.click("text=Show your last results")
        p.wait_for_timeout(400)
        look("flight-table")
        if p.locator("#end .sides tbody tr").count() != 34:  # the first five fights, and the new ones with two rows more for missiles and spinal shots
            wrong.append(f"the table of the flying fights has {p.locator('#end .sides tbody tr').count()} rows")
        p.close()
        return
    p.evaluate((STYLED if styles else KEPT).replace("@RULES@", rules()))
    p.goto(home)
    p.click("text=Continue, ")
    p.wait_for_function("() => window.lock?.f && window.lock.stage && !window.lock.over", polling=300)
    p.evaluate("() => { const st = window.lock.stage; if (!st.pace) st.tune(16); st.pace.hold = true; st.pace.step = 0; st.apply(); }")
    if picks and storm:
        for run in (0, 1):  # a lock that has just closed, and one with a hit: does the line stand out, does its pulse show?
            for i in range(4 if size[0] < 2000 else 1):
                print("ladder storm", run, i, json.dumps(p.evaluate(STORM, [6, i, run])), flush=True)
                look(f"storm{run}-{i}")
        # a shot on its way and beams in the sky: does the line stand out between them, and does the eye still find the red moon and the mint place first?
        s = p.evaluate(PICKS, [picks, "right"])
        print("ladder shot 0", json.dumps(s), flush=True)
        look("shot-0")
        if not s["ok"]:
            wrong.append(f"no shot on its way: {s}")
        for i, run in enumerate((1, 1, 0, 0), 1):
            print("ladder shot", i, json.dumps(p.evaluate(STORM, [6, i, run])), flush=True)
            look(f"shot-{i}")
        p.close()
        return
    if picks:
        for side in ("right", "above", "left"):
            s = p.evaluate(PICKS, [picks, side]) if "windows" not in ONLY else None
            if s:
                print("ladder picks", picks, side, json.dumps(s), flush=True)
                look(f"picks{picks}-{side}")
                if not s["ok"] or s["ships"] != picks:
                    wrong.append(f"picks {picks} {side}: {s}")
            if picks != 6:
                continue
            s = p.evaluate(PICKS, [picks, side, True])
            print("ladder windows", picks, side, json.dumps(s), flush=True)
            look(f"windows{picks}-{side}")
            bare(f"bare{picks}-{side}")
            if not s["ok"] or not s["duo"]:
                wrong.append(f"windows {picks} {side}: {s}")
        if picks == 6:
            for name, near in (("kill", False), ("spare", False), ("dodge", True)):
                s = p.evaluate(INTO, [name, near])
                print("ladder into", name, json.dumps(s), flush=True)
                look(f"into-{name}")
                if not s["ok"] or (s["keys"] and s["t"] > 10):
                    wrong.append(f"window {name}: {s}")
            for run in (0, 1, 2):  # the steps of the line, and at the full lock its pulse in eight pictures
                for i in range(8 if run == 2 and size[0] < 2000 else 2 if run == 2 else 1):
                    s = p.evaluate(STORM, [6, i, run])
                    print("ladder storm", run, i, json.dumps(s), flush=True)
                    look(f"storm{run}-{i}")
            s = p.evaluate(CALM)
            print("ladder calm", json.dumps(s), flush=True)
            look("calm")
            bare("calm-bare")
            if not s["ok"]:
                wrong.append(f"no calm moment: {s}")
        p.close()
        return
    if styles:
        s = p.evaluate(RUN, [20, False])
        print("ladder styles", s, flush=True)
        look("styles-fight")
        if s["ships"] != 6:
            wrong.append(f"six ships in the comparison: {s}")
        p.evaluate("() => { for (const s of window.lock.f.foes) { s.rest = 0; s.harm = 200; } }")
    elif size[0] < 2000:
        print("ladder", p.evaluate(RUN, [1.4, False]), flush=True)
        look("begins")
        s = p.evaluate(RUN, [9, False])
        print("ladder", s, flush=True)
        look("hit")
        print("ladder held", p.evaluate(HELD), flush=True)
        look("locks")
        if not p.evaluate("() => document.getElementById('start').hidden"):
            wrong.append("the start lies over the fight")
        if s["ships"] != 8 or s["drawn"] != 8 or s["most"] < 2:
            wrong.append(f"eight ships: {s}")
        p.evaluate("() => { const f = window.lock.f; for (const s of f.foes.slice(2)) { f.s[s.k].hull = 0; f.ends(s, 'hull'); } for (const s of f.foes) { s.sh = 0; s.down = f.t + 99; s.hull = s.full * .3; s.flare = null; s.T = 0; s.rest = 3; } }")
        p.evaluate(RUN, [1.2, False])
        look("beaten")
        print("ladder why", p.evaluate("() => { const S = window.lock, f = S.f; return { over: f.over, painting: !!f.painting, me: f.me.hull / f.me.full, here: f.here.length, foes: f.foes.map((s) => [s.k, +(s.hull / s.full).toFixed(2), +s.sh.toFixed(1)]), all: f.s.map((s) => [s.k, !!s.absent, !!s.gone]), seen: S.stage.reel.ships.map((A) => A.g.visible), start: document.getElementById('start').hidden }; }"), flush=True)
        if not p.evaluate("() => !document.getElementById('early').hidden"):
            wrong.append("the word for the next fight did not come")
        p.evaluate("() => { for (const s of window.lock.f.foes) { s.rest = 0; s.harm = 200; } }")
    s = p.evaluate(RUN, [60, True])
    print("ladder", s, flush=True)
    for _ in range(400):
        if p.evaluate("() => { window.__go(33); return window.lock.over; }"):
            break
    p.wait_for_timeout(300)
    look("after")
    p.evaluate("() => window.__go(600)")
    p.keyboard.press("3")
    p.evaluate("() => window.__go(600)")
    look("fair")
    p.keyboard.press("2")
    if styles:
        p.wait_for_timeout(300)
        look("styles-named")
        p.click("text=Compare the styles")
        p.wait_for_timeout(400)
        look("styles-table")
        d = p.evaluate("() => Object.values(window.__docs || {})[0]")
        q = ((d or {}).get("fights") or [{}])[-1]
        print("ladder styles saved", d and d.get("kind"), len((d or {}).get("fights", [])), q.get("style"), q.get("word"), q.get("fair"), flush=True)
        if not d or d.get("kind") != "styles" or len(d["fights"]) != 4 or q.get("word") != "no" or q.get("fair") != "partly" or p.locator("#end .sides tbody tr").count() != 10:
            wrong.append("the comparison is not stored or shown as answered")
        p.close()
        return
    p.wait_for_function("() => !window.lock.over", polling=300)
    p.evaluate("() => { window.__go(33); document.dispatchEvent(new Event('x')); dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); window.__go(33); }")
    p.click("#wait [data-act=setup]")
    p.wait_for_timeout(400)
    look("results")
    d = p.evaluate("() => Object.values(window.__docs || {})[0]")
    print("ladder saved", json.dumps({k: v for k, v in (d or {}).items() if k != "fights"}), len((d or {}).get("fights", [])), "fights", flush=True)
    if not d or len(d["fights"]) != 4 or d["fights"][3].get("word") != "too hard" or d["fights"][3].get("fair") != "unfair":
        wrong.append("not stored as answered")
    p.close()


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] the difficulty test: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    out = Path(tempfile.mkdtemp()) / "page"
    made = subprocess.run(["node", "--expose-internals", str(ROOT / "previews" / "westerlund" / "page.cjs"), str(out), "ladder"], capture_output=True, text=True, timeout=120, check=False)
    print("ladder", (made.stdout + made.stderr).strip()[:900], flush=True)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(out)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    wrong = []
    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        for name, size, picks in (("storm", (1366, 768), 6), ("storm", (2560, 1263), 6), ("windows", (1366, 768), 6), ("windows", (2560, 1263), 6), ("picks", (2560, 1263), 8), ("small", (1366, 768), 0), ("big", (2560, 1440), 0), ("mixed", (1366, 768), 0), ("mixed", (2560, 1263), 0), ("flight", (1366, 768), 0), ("flight", (2560, 1263), 0), ("styles", (1366, 768), 0), ("styles", (2560, 1263), 0), ("start", (1366, 768), None), ("start", (2560, 1440), None)):
            if ONLY and name not in ONLY and not (name == "flight" and ("hand" in ONLY or "mend" in ONLY or "chase" in ONLY)) and not (name == "mixed" and "warn" in ONLY):
                continue
            try:
                play(b, f"http://127.0.0.1:{srv.server_address[1]}/index.html?fine{'' if name == 'flight' else '&free'}", size, wrong, picks, name == "storm", name == "styles", name == "mixed", name == "flight")  # fine: the full picture without a graphics chip; without it there is no st.pace
            except Exception as e:  # the other size still counts
                wrong.append(f"{size[0]} {picks} {str(e)[:900]}")
        b.close()
    srv.shutdown()
    print("ladder sounds that only the served page has:", sum("/sounds/" in n for n in GONE), flush=True)
    print("ladder FAULTS", (wrong + [f"black: {n}" for n in BLACK]) or "none", flush=True)
    print("the job stops here on purpose")
    return 1


if __name__ == "__main__":
    sys.exit(main())
