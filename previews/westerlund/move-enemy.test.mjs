// node --test previews/westerlund/move-enemy.test.mjs   How the enemy and the good plan use height in the fights of the page. No drawing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FieldBattle, captain, match, outfit, where } from './field-battle.js';
import { field, rock, block, world, hide, shown, centre, cut, slit } from './field.js';
import { hullGap, route, surge, bears } from './field-move.js';
import { ridge, MOVE, PLACES } from './field-data.js';
import { sight, signs } from './sight.js'; import { trial, turns } from './play-choice.js';
import { SHIPS } from './battle-ships.js'; import { HULLS as PLAY } from './play-ships.js'; import { HULLS as REAL } from './intel-hulls.js';
import { armed } from './shipdata.js'; import { HABITS } from './doctrine.js';

const HULLS = { ...Object.fromEntries(REAL.map((h) => [h.id, h])), ...PLAY }, H = SHIPS[2], near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} is not ${b}`), arm = (f, mass) => ({ ...armed(H, mass ? { ...HABITS[f], mass } : HABITS[f]), fleet: f }), quiet = { sims: false, yaw: [1.4, Math.PI - 1.2], roll: [0, 0] };
const dice = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const LONG = [ridge(620, 60, 170, 800, 1.5, -170), ridge(11950, 130, 170, 800, 1.6, 150)], OPEN = { at: [[0, 0], [15000, 0]] }, kind = (k) => { const s = structuredClone(H); for (const c of s.crew) c.kind = k; return s; };
const lost = (S) => S.P.reduce((n, p) => n + (p.kind === 'none' ? 0 : p.hurt), 0), hits = (b, k) => b.log.filter((e) => e.kind === 'impact' && e.side === k).length, uses = (b, k) => b.log.some((e) => e.kind === 'order' && e.do === 'go' && e.side === k && (Math.abs(e.to[2] || 0) > 40 || Math.abs(e.by?.[2] || 0) > 40));

test('the enemy uses height in the fights of the page, and between the rocks it loses less with it', () => { for (const id of ['l1', 'a1', 'c2']) { const n = 12, ships = outfit(id, HULLS), run = (flat) => { let high = 0, dealt = 0, wins = 0; /* high: fights in which it orders a place more than 40 m higher or lower */ for (let i = 0; i < n; i++) { const m = match(id, ships, { seed: 88000 + i * 19, sims: false, ...(flat && { flat: 1 }) }), F = m.b.sides[1]; let up = false; for (let k = 0; k < 30 && !m.b.over; k++) { m.next(); up ||= m.enemy.some((o) => o.do === 'go' && Math.abs((o.to[2] ?? F.y) - F.y) > 40); m.b.turn([m.own, m.enemy]); } high += up; dealt += lost(m.b.sides[1]) / n; wins += m.b.over?.winner === 0; } return { high, dealt, wins }; }, a = run(false), f = run(true); console.log(`# ${id}: with height ${JSON.stringify(a)}, without ${JSON.stringify(f)}`); assert.ok(a.high >= n / 3, `${id}: ${a.high} of ${n}`); assert.equal(f.high, 0); if (id === 'l1') assert.ok(a.dealt < f.dealt, 'parts that it loses'); } });

test('the ring: a good plan wins more than auto, and the ships do not lose each other for the whole fight', () => { const n = 16, ships = outfit('c2', HULLS); let hand = 0, alone = 0, blind = 0, all = 0; for (let i = 0; i < n; i++) { const m = match('c2', ships, { seed: 88000 + i * 19, sims: false }); for (let k = 0; k < 30 && !m.b.over; k++) { m.next(); all++; blind += !m.b.sides[0].sees && !m.b.sides[1].sees; m.b.turn([m.own, m.enemy]); } hand += m.b.over?.winner === 0; alone += turns(trial('c2', ships, 'auto', { seed: 88000 + i * 19 })).good; } console.log(`# c2: by hand ${hand}, auto ${alone} of ${n}, nobody sees the other in ${blind} of ${all} turns`); assert.ok(hand >= n * .6 && hand - alone >= n * .25, `${hand}, ${alone}`); assert.ok(blind < all * .5, `${blind} of ${all}`); });
