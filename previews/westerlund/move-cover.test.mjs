// node --test previews/westerlund/move-cover.test.mjs   What height and cover are worth, over 60 fights. No drawing.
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

// the same ship, the same enemy with the same plan, the same seeds
const arena = (o, n, rocks = LONG, foe = 'jsn', mass = 1.6) => { const s = { taken: 0, dealt: 0, hits: 0, wins: 0, high: 0 }; for (let i = 0; i < n; i++) { const b = new FieldBattle([arm('exu'), arm(foe, mass)], { sims: false, seed: 500 + i * 7, skill: [.7, .6], at: [[0, 60], [12600, 130]], yaw: quiet.yaw, roll: [.12, -.1], rocks }); for (let k = 0; k < 20 && !b.over; k++) b.turn([captain(b, 0, { style: 'full', ...o }).orders, captain(b, 1, { style: HABITS[foe].plan }).orders]); s.taken += lost(b.sides[0]) / n; s.dealt += lost(b.sides[1]) / n; s.hits += hits(b, 0) / n; s.wins += b.over?.winner === 0; s.high += uses(b, 0); } return s; };
test('a ship that uses height and cover is hit less, does as much harm, and wins more', () => { const n = 60, space = arena({ cover: 'peek' }, n), flat = arena({ cover: 'peek', flat: true }, n), open = arena({ cover: 'peek' }, n, []), idle = arena({}, n); console.log('# height', JSON.stringify(space), '\n# flat', JSON.stringify(flat), '\n# no rocks', JSON.stringify(open), '\n# rocks, but no cover order', JSON.stringify(idle)); for (const q of [flat, open, idle]) { assert.ok(space.hits < q.hits * .7, 'hits'); assert.ok(space.taken < q.taken * .85, 'damage'); assert.ok(space.dealt >= q.dealt, 'its own fire'); assert.ok(space.wins > q.wins + n * .25, 'wins'); } assert.ok(space.high > n * .8); });
