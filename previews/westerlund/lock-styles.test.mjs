// node --test previews/westerlund/lock-styles.test.mjs   (the ways in which they attack, and ships that fall back. The real fight, played by nobody or by a simple hand)
import test from 'node:test'; import assert from 'node:assert/strict';
import { Fight } from './lock.js'; import { lineup } from './lock-lineup.mjs'; import { STYLES } from './lock-styles.js'; import { FALL } from './lock-falls.js';
const H = 1 / 120, begin = (style, n = 6, seed = 5, how = {}) => new Fight({ fight: 2, ship: 'own', seed, list: lineup(n), how: { each: true, cross: true, holds: 'normal', style, ...how } });
// he lives, shoots at nobody, and answers each shot in its instant or not at all
function watch(style, { secs = 40, n = 6, seed = 5, dodges = true, each = () => {} } = {}) { const f = begin(style, n, seed), l = []; for (let i = 0; i < secs / H; i++) { f.step(H, { on: null }); f.me.hull = f.me.full; f.me.sh = f.me.top; f.me.heat = 10; if (f.painting) f.resume(); if (dodges && f.threat && Math.abs(f.threat.flare.hit - f.t) < .02) f.dodge(); for (const e of f.log.splice(0)) if (e.kind === 'flare') l.push({ t: f.t, k: e.k }); each(f); } return { f, l }; }

test('free is the fight as it was: the same shots at the same time', () => { const a = watch('free', { secs: 20 }).l, b = watch(undefined, { secs: 20 }).l; assert.ok(a.length > 5); assert.deepEqual(a, b); });

test('in turns: never two shots in the air, and never the same ship twice while another can', () => { let most = 0; const { l } = watch('turns', { each: (f) => { most = Math.max(most, f.foes.filter((s) => s.flare).length); } }); assert.ok(l.length > 12, `${l.length}`); assert.equal(most, 1); assert.ok(l.filter((q, i) => i && q.k === l[i - 1].k).length < l.length * .1); assert.ok(new Set(l.map((q) => q.k)).size > 4); });

test('in groups: the shots of three come within a moment, and then there is a gap', () => { const { l } = watch('groups', { secs: 60 }), runs = []; for (const q of l) { const r = runs.at(-1); if (r && q.t - r.at(-1).t < 1) r.push(q); else runs.push([q]); } assert.ok(runs.length > 6); const three = runs.filter((r) => r.length === 3).length; assert.ok(three > runs.length * .6, runs.map((r) => r.length).join()); for (const r of runs) assert.equal(new Set(r.map((q) => q.k)).size, r.length); });

test('under pressure: the same two attack, the others stand back and know little', () => { const { f, l } = watch('pressure'); assert.equal(new Set(l.map((q) => q.k)).size, 2); for (const s of f.foes) if (!f.style.has(s)) { assert.ok(s.T <= STYLES.pressure.most + .01); assert.ok(s.stand > 1.4); } else assert.ok(s.stand < .9); });

test('under pressure: a hurt ship is relieved', () => { const f = begin('pressure'); for (let i = 0; i < 5 / H; i++) { f.step(H, {}); f.me.hull = f.me.full; } const k = f.style.l[0].k, s = f.s[k]; s.sh = 0; s.hull = s.full * .5; s.flare = null; for (let i = 0; i < 3; i++) f.step(H, {}); assert.ok(!f.style.has(s)); assert.equal(f.style.l.length, 2); });

test('in every style the attacks go on to the last ship', () => { for (const style of Object.keys(STYLES)) { const f = begin(style, 3); let last = 0; for (let i = 0; i < 60 / H; i++) { f.step(H, {}); f.me.hull = f.me.full; f.me.sh = f.me.top; if (f.painting) f.resume(); if (i === Math.round(15 / H)) f.hurt(f.foes[0].k, 1e4, 'slug'); if (i === Math.round(30 / H)) f.hurt(f.foes[0].k, 1e4, 'slug'); if (f.log.splice(0).some((e) => e.kind === 'flare')) last = f.t; } assert.equal(f.foes.length, 1, style); assert.ok(f.t - last < 9, `${style}: silent for ${f.t - last} s`); } });

const bare = (f, s) => { s.sh = .01; f.hurt(s.k, 2, 'slug'); };
test('a ship without its shield falls back, mends, and comes again. A hit stops the mending', () => {
  const f = begin('free', 6, 5, { falls: true }); for (let i = 0; i < 3 / H; i++) f.step(H, {}); const s = f.foes[0]; bare(f, s); assert.ok(s.fall && s.T === 0); let shots = 0, far = 0; const live = (secs) => { for (let i = 0; i < secs / H; i++) { for (const q of f.foes) if (q !== s) q.T = 0; /* the others are quiet: this is about one ship */ f.step(H, {}); f.me.hull = f.me.full; if (f.painting) f.resume(); shots += +!!(s.fall && s.flare); far = Math.max(far, s.stand || 0); } };
  live(4); assert.ok(s.sh > 0 && s.fall); const sh = s.sh; f.hurt(s.k, sh + 1, 'slug'); assert.equal(s.sh, 0); live(1); assert.equal(s.sh, 0); live(16); /* seconds of the player: the fight runs slower at the moments that count */ assert.ok(!s.fall && s.sh >= s.top * FALL.back); assert.equal(shots, 0); assert.ok(far > 1.6); s.rest = 99; live(6); assert.ok(s.stand < 1.1, `${s.stand}`);
});
test('never more than a third away, twice for each, never the last one, never without engines', () => {
  const f = begin('free', 6, 5, { falls: true }); f.step(H, {}); f.foes.forEach((s) => bare(f, s)); assert.equal(f.foes.filter((s) => s.fall).length, 2); const g = begin('free', 2, 5, { falls: true }); g.step(H, {}); bare(g, g.foes[0]); assert.ok(!g.foes[0].fall);
  const h = begin('free', 6, 5, { falls: true }), s = h.foes[0]; h.step(H, {}); s.falls = FALL.most; bare(h, s); assert.ok(!s.fall); const e = h.foes[1]; e.hurt = ['engines']; bare(h, e); assert.ok(!e.fall); const off = begin('free'); off.step(H, {}); bare(off, off.foes[0]); assert.ok(!off.foes[0].fall);
});
