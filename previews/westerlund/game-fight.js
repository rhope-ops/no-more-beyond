// The fight of the world on the page: the playable fight of show-field.js between two ships of the world, and its result as plain data for fight.end. A thin stand-in: the session of the playable fight makes its own entrance, open(ctx, { own, foe, rules, field, seed, done }), and then this file gets shorter
import { trial } from './show-field.js';
import { PLACES } from './field-data.js';
import { loadKit, START } from './show-panels-build.js';
import { raise, toShip } from './yard-ship.js';
import { fleet } from './game-models.js';
import { looks } from './game-core.js';
// how much of its usual arms an enemy carries against the first ship: tuned so that a crew without its captain wins about 3 of 10 fights (24 fights for each step, 2026-12-23), in the open and between rocks. A raider that is not in the list: LEAST. Samples
const LEAST = .15, ARMS = { 'gfd-R-role3': [.466, .472], 'gfd-A-ship1': [.431, .431], 'spc-R-role1': [.29, .273], 'spc-R-role2': [.296, .284], 'exu-P-role1': [.214, .214], 'exu-P-role3': [.232, .226], 'jsn-A-ship1': [.161, .15], 'jsn-R-role1': [.144, .15], 'uic-A-ship2': [.161, .167], 'uic-R-role4': [.167, .226], 'nmb-P-role1': [.519, .519], 'nmb-P-role2': [.525, .519], 'asi-A-ship1': [.425, .46], 'asi-R-role2': [.425, .425], 'mma-P-ship1': [.191, .144], 'mma-P-role1': [.478, .425] };
const FIRST = PLACES.yard1, WHOSE = { nmb: 'Corporation', gfd: 'Federation', uic: 'Combine', asi: 'ASI', mma: 'Reach', cng: 'Congress', xft: 'Xenoform', exu: 'Union', spc: 'Spacer', jsn: 'Jovian' };
const share = (S) => { const l = S.P.filter((p) => p.kind !== 'none'); return Math.round(l.reduce((n, p) => n + (p.ok ? p.hurt * .5 : 1), 0) / Math.max(1, l.length) * 1000) / 1000; };
// b: the finished battle. 'leaves' and 'breaks off': that ship is gone, not lost
export function result(b, setup, was = [0, 0]) {
  const [me, foe] = setup.sides.map((l) => l[0].id), id = [me, foe], o = b.over || { winner: null, how: 'time' }, r = { won: o.winner ?? null, how: o.how, lost: [], fled: [], taken: [], hurt: {}, dead: {}, ships: {} };
  if (o.winner != null) { const l = id[1 - o.winner]; if (/leaves|breaks off/.test(o.how)) r.fled.push(l); else if (o.how === 'capture') r.taken.push(l); else r.lost.push(l); } id.forEach((s, k) => { const w = Math.max(0, share(b.sides[k]) - was[k]); if (w > 0 && !r.lost.includes(s)) r.hurt[s] = Math.round(Math.min(.9, w * 1.6) * 1000) / 1000; const n = b.sides[k].crew.filter((m) => m.state === 'dead').length; if (n) r.dead[s] = n; }); return r;
}
export async function fightView(ctx, setup, done, systems = []) {
  const [own, foe] = setup.sides.map((l) => l[0].ship), [f, l, k] = foe.hull.split('-'); await fleet(f, l); const K = await loadKit(), s = JSON.parse(JSON.stringify(START)), m = raise(s, K), ship = toShip(s, own.name || 'Second Shift', m.where), rules = setup.rules || {}; let over = false;
  const field = setup.field?.content.kind, rocks = ['rocks', 'ice'].includes(field) ? PLACES.l1.rocks : FIRST.rocks; PLACES.yard1 = { ...FIRST, ships: ['own', foe.hull], seed: setup.seed, rocks, mass: ARMS[foe.hull]?.[rocks.length ? 1 : 0] ?? LEAST, ...(rocks.length && { enemy: { ...FIRST.enemy, cover: 'peek' } }), ...rules, vary: 0 }; // makeField of the movement session gives the real field later
  let v; try { v = await trial(ctx, { ...m, ship, skill: .5, burn: undefined, back: () => { if (!over) return; const b = v.fight.b, r = result(b, setup, was); r.ships = looks(systems, b, setup); done(r); } }); } catch (e) { PLACES.yard1 = FIRST; throw e; }
  const F = v.fight, was = [0, 0], hurt = () => { [own, foe].forEach((q, i) => { if (!q.wear) return; for (const p of F.b.sides[i].P) if (p.kind !== 'none') p.hurt = Math.max(p.hurt, q.wear * .5); was[i] = share(F.b.sides[i]); }); }; hurt(); // an old wound counts from the first second
  const name = (t) => (typeof t === 'string' ? t.replace(/^undefined /, `${WHOSE[f] || 'Unknown'} `) : t), P = F.panel, end = P.over.bind(P); for (const q of ['brief', 'plan']) { const was_ = P[q].bind(P); P[q] = (o) => was_({ ...o, home: false, sub: name(o.sub) }); } P.over = (h, t) => { over = true; end(h, t, [['dock', 'Go on']]); }; P.pick.dataset.key = ''; F.choice();
  const step = v.step; v.step = (t, dt) => { if (over) F.idle = Math.min(F.idle, 26); if (over || t < F.last) F.last = t - dt; step(t, dt); }; // the show room starts a fight again after 45 s on its last screen. It also starts again when its clock goes back. Here the end waits for the player
  const free = v.dispose; v.dispose = () => { PLACES.yard1 = FIRST; free(); }; return v;
}
