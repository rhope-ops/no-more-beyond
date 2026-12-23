// The quests joined to the one world (contract: docs/tasks/westerlund-world.md). No drawing. Tests: join.test.mjs
// The rules of a quest are in quests.js. Here: the things come from the world, and the player does one step at a time where the role is.
import { QUESTS, make, random } from './quests.js';

const EVERY = 7, OFFERS = 6, KG = 1000; // days between new offers; offers at one time; kg in one container (sample)
const GOODS = { raremetal: 'rare' }; // ids that the economy writes in another way (eco-data.js)
const good = (g) => GOODS[g] || g;
const factionOf = (t) => t.faction || t.tags.find((x) => x.startsWith('faction:'))?.slice(8) || null;
// the world as quests.js reads it
function scene(w, x) {
  const things = x.things(), fs = [...new Set(things.map(factionOf).filter(Boolean))].sort(), standing = {};
  for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) { const r = x.rel(fs[i], fs[j]); standing[`${fs[i]}|${fs[j]}`] = r === 'ally' ? 'trade' : r === 'cold' ? 'none' : r; }
  return { seed: w.seed, things, standing };
}
function offer(w, my, x) {
  const world = scene(w, x), r = random(`${w.seed}/${w.day}/offers`), out = [];
  for (const q of [...QUESTS].map((q) => [r(), q]).sort((a, b) => a[0] - b[0]).map((p) => p[1])) {
    if (out.length >= OFFERS) break; if (my.run.some((m) => m.id === q.id) || (q.by === 'hand' && my.done[q.id])) continue;
    const m = make(q, world, w.day); if (!m.ok) continue;
    const cast = Object.fromEntries(Object.entries(m.cast).map(([k, t]) => [k, { id: t.id, name: t.name, at: t.tags.includes('kind:place') ? t.id : t.place, faction: factionOf(t) }]));
    if (Object.values(cast).some((c) => my.bonds.includes(c.id))) continue;
    out.push({ key: `${q.id}@${w.day}`, id: m.id, title: m.title, pay: m.pay, cast, steps: m.steps, lost: m.lost });
  }
  my.offers = out;
}
const patron = (m) => Object.values(m.cast).find((c) => c.faction)?.faction;
const end = (w, my, x, m, how) => { my.run = my.run.filter((q) => q !== m); if (how === 'done') { my.done[m.id] = w.day; const p = patron(m); if (p && m.pay) x.pay(p, 'me', m.pay, 'quest'); } x.say('quest.done', { quest: m.id, how }); };
// a role that is gone: the quest fails, skips its steps or goes to another step
function goneRole(w, my, x, id) {
  for (const m of [...my.run]) for (const [role, c] of Object.entries(m.cast)) {
    if (c.id !== id || m.gone.includes(role) || !m.lost[role]) continue; const { then, text } = m.lost[role]; m.gone.push(role); m.said = text;
    if (then === 'fail') end(w, my, x, m, 'failed'); else if (then !== 'skip') m.i = then - 1;
  }
}
function next(w, my, x, m) { m.i++; while (m.i < m.steps.length && (m.gone.includes(m.steps[m.i].role) || m.gone.includes(m.steps[m.i].to))) m.i++; if (m.i >= m.steps.length) end(w, my, x, m, 'done'); }
// takes the price of a choice through the tools; false when the player cannot pay it
function price(w, my, x, m, cost) {
  const ship = w.me.ship, p = patron(m);
  if (cost.money && !x.pay('me', p || 'spc', cost.money, 'quest choice')) return false;
  if (cost.hull) x.harm(ship, cost.hull / 100);
  if (cost.crew) x.set(ship, { crew: Math.max(0, w.ships[ship].crew - cost.crew) });
  if (cost.load) { let n = cost.load * KG; for (const [g, kg] of Object.entries(w.ships[ship].hold || {})) { const take = Math.min(n, kg); if (take > 0 && x.use(ship, g, take, 'quest')) n -= take; } }
  if (cost.standing) for (const [f, n] of Object.entries(cost.standing)) x.stand(f, 'me', n * 10, 'quest');
  if (cost.bond) { const c = Object.values(m.cast).find((c) => c.name === cost.bond); if (c) my.bonds.push(c.id); }
  return true;
}
const target = (w, c) => w.ships[c.id];

export default {
  id: 'quests', v: 1, up: {}, after: ['war', 'run'], every: 1,
  start: () => ({ offers: [], run: [], done: {}, bonds: [], later: [] }),
  step(w, my, x) {
    if (!my.offers.length || w.day % EVERY === 0) offer(w, my, x);
    for (const l of my.later.filter((l) => w.day >= l.due)) { price(w, my, x, { cast: l.cast }, l.cost); x.say('quest.later', { text: l.text }); }
    my.later = my.later.filter((l) => w.day < l.due);
  },
  on: {
    'ship.lost'(w, my, x, e) { goneRole(w, my, x, e.ship); },
    'person.gone'(w, my, x, e) { goneRole(w, my, x, e.person); },
    'place.lost'(w, my, x, e) { goneRole(w, my, x, e.place); },
  },
  acts: {
    take(w, my, x, q) { const m = my.offers.find((o) => o.key === q.key); if (!m) return { ok: false, why: 'This offer is closed.' }; my.offers = my.offers.filter((o) => o !== m); my.run.push({ ...m, i: 0, gone: [], loaded: 0, said: '' }); return { ok: true }; },
    drop(w, my, x, q) { const m = my.run.find((o) => o.key === q.key); if (!m) return { ok: false, why: 'You do not have this quest.' }; end(w, my, x, m, 'dropped'); return { ok: true }; },
    // the current step, done where its role is. option: the number of a choice
    do(w, my, x, q) {
      const m = my.run.find((o) => o.key === q.key); if (!m) return { ok: false, why: 'You do not have this quest.' };
      const s = m.steps[m.i], c = m.cast[s.role], to = s.to && m.cast[s.to], kg = (s.count || 0) * KG, ship = w.me.ship;
      if (s.do === 'carry' && to && !m.loaded) { if (w.me.at !== c.at) return { ok: false, why: `Load it first, from ${c.name}.` }; if (!x.move(c.at, ship, good(s.goods), kg)) return { ok: false, why: 'This load is not for sale here, or your hold is full.' }; m.loaded = 1; return { ok: true }; }
      const where = s.do === 'carry' && to ? to : c;
      if (w.me.at !== where.at) return { ok: false, why: `You are not where ${where.name} is.` };
      if (s.do === 'destroy' || s.do === 'disable') { const t = target(w, c); if (t && t.state !== 'wreck' && !(s.do === 'disable' && t.state === 'disabled')) return { ok: false, why: `Defeat ${c.name} first.` }; }
      if (s.do === 'carry') { if (!x.move(ship, where.at, good(s.goods), kg)) return { ok: false, why: 'You do not have this load.' }; m.loaded = 0; }
      if ((s.do === 'mine' || s.do === 'salvage') && s.goods && !x.make(ship, good(s.goods), kg, s.do)) return { ok: false, why: 'Your hold is full.' };
      let days = s.days;
      if (s.do === 'choose') {
        const o = s.options[q.option]; if (!o) return { ok: false, why: 'Choose one of the options.' };
        if (!price(w, my, x, m, o.cost)) return { ok: false, why: 'You cannot pay this.' };
        if (o.gain?.money && patron(m)) x.pay(patron(m), 'me', o.gain.money, 'quest choice');
        if (o.later) my.later.push({ due: w.day + o.later.days, text: o.later.text, cost: o.later.cost, cast: m.cast });
        days = o.cost.days;
      }
      next(w, my, x, m); return { ok: true, ...(days && { days }) };
    },
  },
  asks: { running: (w, my) => my.run.map((m) => m.id) },
  fight() {},
  view: (w, my) => ({ offers: my.offers.map((m) => ({ key: m.key, title: m.title, pay: m.pay, first: m.steps[0].text })), running: my.run.map((m) => { const s = m.steps[m.i]; return { key: m.key, title: m.title, pay: m.pay, step: s.text, verb: s.do, at: (s.do === 'carry' && s.to && m.loaded ? m.cast[s.to] : m.cast[s.role]).at, options: s.options?.map((o) => o.text), said: m.said }; }) }),
};
