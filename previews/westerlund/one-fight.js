// The fight of the interface, by the real rules: two ships of the game, turns of ten seconds. Pure: node can test it (one.test.mjs). The setup is a sample: two hulls, 14 km of open space
//   const F = duel()          it opens after one turn, so something is on its way in both directions
//   F.view()                  plain data: { me, foe: { name, shield 0 to 1, on, heat 0 to 1, hot, works, of, missiles }, rows: [{ id, name, on, at, aim, leave, land, hits, end, ok }], coming: [[second, how many]], off: [[from, to]], span, warm, fill: my heat and the load of their shield for each half second (forecast() in sight.js), orders, most, turn, said, over, parts: [{ id, name, p, n, of }], here: [x, y, z] of the chosen aim }
//   F.film()                  what happened in the last ten seconds, as the player sees it
//   F.move(id, d), F.turn(id), F.aim(id, group)    a shot sooner or later, on or off, at another part. F.run(): ten seconds pass. F.again()
// What the enemy orders, and what our eyes have not seen, never leaves this file. The rules: field-battle.js, what a side sees: sight.js, the plan: play-plan.js
import { fightIn } from './field-battle.js';
import { PLACES } from './field-data.js';
import { fighter } from './play-world.js';
import { forecast } from './sight.js';
import { Eyes, strikes, keep, orders, guess, late, budget, onTarget, best } from './play-plan.js';
export const SPAN = 20, OWN = 'nmb-P-role5', FOE = 'gfd-A-ship2';
const NAMES = { rail: 'Railguns', laser: 'Laser', lance: 'Heat lance', beam: 'Particle beam', emp: 'Pulse', missiles: 'Missiles' }, clip = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sec = (t) => `${t.toFixed(1)} s`;
const GROUPS = [['guns', 'Guns', (p) => p.kind === 'gun'], ['cells', 'Missile cells', (p) => p.kind === 'missiles'], ['shield', 'Shield emitters', (p) => p.kind === 'shield'], ['flak', 'Point defence', (p) => p.kind === 'flak'], ['drive', 'Drives', (p) => p.kind === 'drive'], ['radiator', 'Radiators', (p) => p.kind === 'radiator'], ['sensor', 'Sensors', (p) => p.kind === 'sensor'], ['bridge', 'Bridge', (p) => p.kind === 'bridge'], ['reactor', 'Reactor', (p) => p.kind === 'reactor'], ['folder', 'Folder engine', (p) => p.kind === 'folder']];
const bare = (hull, own) => ({ hull, own, mods: [], wear: 0, hold: {} }), stock = (S) => S.P.reduce((n, p) => n + (p.ok ? p.stock : 0), 0);

export function duel({ seed = 7, own = OWN, foe = FOE, d = 14000, first = true } = {}) {
  let m, b, eyes, v, P, said, memo, memoOf, last;
  const S = () => b.sides[0], groups = () => GROUPS.map(([id, name, is]) => { const l = v.foe.parts.filter(is); return { id, name, l, ok: l.filter((p) => p.ok) }; }).filter((g) => g.l.length);
  const target = (s) => s.at.find((i) => v.foe.parts.find((p) => p.i === i)?.ok) ?? null, all = () => orders(S(), P, late(b)).concat().sort((x, y) => (x.t || 0) - (y.t || 0));
  // the crew plans what the player has not touched: guns and light at their guns, the missiles so that they land while the shield is off
  function plan() { m.next(); v = m.view; memo = new Map(); memoOf = null; const near = (groups().find((g) => g.id === 'guns' && g.ok.length) || groups().find((g) => g.ok.length))?.ok.map((p) => p.i) || [], was = P || []; P = keep(S(), was); for (const s of P) { const held = s.own && !s.on; /* the player holds it: it stays silent, also when its target is gone */ if (!s.own || target(s) == null) { s.at = near; s.on = !held && near.length > 0; s.t = 0; s.own = held; } } if (stock(S())) { const old = was.find((s) => s.arm === 'missiles'), held = old?.own && !old.on, mine = old?.own && target(old) != null, s = { arm: 'missiles', on: held ? false : mine || near.length > 0, t: 0, at: mine ? old.at : near, own: !!(mine || held), n: Math.ceil(stock(S()) / 2) }; P.push(s); const t = s.on ? best(fore()) : null; if (t != null) s.t = t; } }
  const fore = () => { const o = all(), k = JSON.stringify(o); if (memoOf?.k !== k) memoOf = { k, f: forecast(v, o) }; return memoOf.f; };
  const hits = (s, f) => { const k = JSON.stringify([s.arm, s.guns, target(s)]); if (!memo.has(k)) memo.set(k, guess(b, v, s, 0, f)); return memo.get(k); };
  // what a shot does, in one short sentence. The same laws as the panel of the fight (result() in show-field.js)
  function end(s, f, name) {
    const open = (t) => f.off.some(([a, z]) => t >= a && t < z), later = f.off.find(([, z]) => z > s.t), q = hits(s, f), many = q && (q.lo === q.hi ? `${q.lo}` : `${q.lo} to ${q.hi}`);
    if (s.arm === 'missiles') { const land = s.t + f.fall, n = onTarget(s.n, s.at); return { land, hits: [land], ok: open(land) && !q?.never, end: !open(land) ? (([, z] = []) => (z ? `Their shield is back at ${sec(z)}, so they land on it.` : 'They land on the shield.'))(f.off.filter(([, z]) => z <= land).at(-1)) : q?.never ? 'The plate is too thick for them.' : `${name} ${n >= q.hi ? 'breaks' : n >= q.lo ? 'can break' : 'is damaged'}. It needs ${many} hits.` }; }
    if (s.arm === 'rail') { const l = f.shots.filter(([t, i]) => s.guns.includes(i) && t <= SPAN && t >= s.t).map(([t]) => t), n = l.filter(open).length; return { land: l[0] ?? null, hits: l, ok: n > 0 && !q?.never, end: !l.length ? 'The guns still load.' : !n ? 'Each shot fills the shield.' : q?.never ? 'The plate stops these shots.' : `${n} of ${l.length} shots land without a shield. ${name} breaks after ${many}.` }; }
    const from = later && Math.max(s.t, later[0]); if (from == null || from > SPAN) return { land: s.t, hits: [], ok: false, end: s.arm === 'beam' || s.arm === 'emp' ? 'The shield stops it.' : 'It fills the shield.' };
    return { land: from, hits: [], ok: true, end: s.arm === 'beam' ? `People in ${name} fall.` : s.arm === 'emp' ? 'Machines there stop for 30 s.' : `${name} burns through in ${sec(q.sec)}.` };
  }
  const row = (id) => P.find((s) => s.arm === id);
  function view() {
    const f = fore(), A = S(), s = v.foe.shield, cap = b.cap(A), seen = v.foe.parts, soon = new Map(); for (const q of v.missiles) { if (q.eta < 0 || q.eta > SPAN) continue; const t = Math.round(q.eta); soon.set(t, (soon.get(t) || 0) + 1); }
    const rows = P.map((q) => { const i = target(q), p = seen.find((x) => x.i === i), name = p?.name || 'nothing', base = { id: q.arm, name: NAMES[q.arm], on: q.on && i != null, at: i, aim: name, group: GROUPS.find(([, , is]) => p && is(p))?.[0] || null, leave: q.t, n: q.arm === 'missiles' ? q.n : q.guns.length }; return base.on ? { ...base, ...end(q, f, name) } : { ...base, land: null, hits: [], ok: false, end: 'It holds its fire.' }; });
    return { me: { name: A.ship.name, shield: A.on ? 1 - clip(A.Q / Math.max(1, cap)) : 0, on: A.on, heat: clip((A.T - A.T0) / (A.Tmax - A.T0)), hot: A.hot, works: A.P.filter((p) => p.ok).length, of: A.P.filter((p) => p.kind !== 'none').length, missiles: stock(A), people: folk(A) },
      foe: { name: v.foe.name, shield: s.on ? 1 - clip(s.Q / Math.max(1, s.cap)) : 0, on: s.on, hot: v.foe.hot, works: seen.filter((p) => p.ok).length, of: seen.length }, km: v.d / 1000, rows, coming: [...soon].sort((x, y) => x[0] - y[0]), off: f.off.filter(([a]) => a < SPAN).map(([a, z]) => [a, Math.min(z, SPAN)]), span: SPAN, warm: f.warm.slice(0, SPAN * 2 + 1), fill: f.fill.slice(0, SPAN * 2 + 1), orders: all().length, most: budget(b), turn: b.turns + 1, said, over: b.over && { won: b.over.winner === 0, none: b.over.winner == null },
      parts: groups().map((g) => { const aim = g.ok.find((p) => P.some((q) => q.on && target(q) === p.i)) || g.ok[0] || g.l[0]; return { id: g.id, name: g.name, n: g.ok.length, of: g.l.length, p: [...b.sides[1].P[aim.i].p] }; }), where: (i) => [...b.sides[1].P[i].p] };
  }
  // what the player hears of a turn: first the own ship, then what our eyes see of the other one. Few words: names for one part, a number for more
  function hear(l, was) {
    const lost = (k) => l.filter((e) => e.kind === 'lost' && e.side === k), A = b.sides[0], many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, on = (k) => l.filter((e) => e.kind === 'shield' && e.side === k).at(-1), off = (k, w) => (on(k) ? (on(k).on ? `${w} shield is on again.` : on(k).why === 'full' ? `${w} shield can hold no more and goes off.` : '') : ''), mine = lost(0), theirs = lost(1), seen = theirs.filter((e) => eyes.sees(b, e.part)), dead = was - folk(A);
    return [off(0, 'Your'), mine.length || dead > 0 ? `You lose ${[mine.length === 1 ? A.P[mine[0].part].name : mine.length ? many(mine.length, 'part') : '', dead > 0 ? (dead === 1 ? '1 person' : `${dead} people`) : ''].filter(Boolean).join(' and ')}.` : '', l.some((e) => e.kind === 'heat' && e.hot && e.side === 0) ? 'Your guns were too hot.' : '', off(1, 'Their'), seen.length ? `They lose ${seen.length === 1 ? b.sides[1].P[seen[0].part].name : many(seen.length, 'part')}.` : '', theirs.length > seen.length ? 'Something inside it breaks.' : '', ...l.filter((e) => e.kind === 'leave').map((e) => `${e.side ? 'Their' : 'Your'} crew leaves the ship.`)].filter(Boolean);
  }
  const folk = (A) => A.crew.filter((q) => q.state !== 'dead').length; // who walks to another post (go) is alive
  function run() { if (b.over) return []; const was = folk(S()), t0 = b.t, r = b.turn([all(), m.enemy]); last = { t0, from: t0, events: r.events || [] }; said = hear(r.events || [], was); if (!said.length) said = ['No part broke.']; if (!b.over) plan(); return said; }
  function again() { eyes = new Eyes(); m = fightIn({ ...PLACES.c1, ships: ['own', foe], mass: 1, vary: 0, at: [[0, 0], [d, 0]] }, [own, foe].map((h) => fighter(bare(h, h), { soft: true })) /* both ships at level 1, so it is a fight between equals */, { seed, see: (x, q) => eyes.see(x, q) }); b = m.b; P = null; said = []; plan(); if (first) { run(); } }
  // the last ten seconds as the player sees them: [{ t: second, side: whose part or shield, kind, part, name, p, on, n }]
  const film = () => (last?.events || []).filter((e) => e.kind !== 'lost' || e.side === 0 || eyes.sees(b, e.part)).map((e) => ({ t: e.t - last.t0, side: e.side, kind: e.kind, on: e.on, why: e.why, cause: e.cause, ...(e.part != null && { part: e.part, name: b.sides[e.side].P[e.part]?.name, p: [...(b.sides[e.side].P[e.part]?.p || [0, 0, 0])] }) }));
  again();
  return { view, run, again, film, crew: () => S().crew.map((q) => q.state) /* for the test */,
    move(id, k) { const s = row(id); if (!s || b.over) return; s.t = Math.round(clip(s.t + k * .5, 0, 9.5) * 2) / 2; s.own = s.on = true; },
    turn(id) { const s = row(id); if (s) { s.on = !s.on; s.own = true; } },
    aim(id, g) { const s = row(id), l = groups().find((q) => q.id === g)?.ok.map((p) => p.i); if (s && l?.length) { s.at = l; s.on = s.own = true; } },
    step(id, k) { const l = groups().filter((g) => g.ok.length), i = l.findIndex((g) => g.ok.some((p) => p.i === target(row(id)))); this.aim(id, l[(i + k + l.length) % l.length].id); } };
}
