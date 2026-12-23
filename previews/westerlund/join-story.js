// The campaigns and the backgrounds, joined to the one world (contract: docs/tasks/westerlund-world.md). No drawing. Tests: join-story.test.mjs
// The rules are in campaign.js. Here: money, crew, standing and the ship live in the world, so each result reads them there first and changes them only through the tools.
//   acts    begin { bg, family, save }   once, for a new game        end { ok, choice, moments, ship }   the result of the mission of now (as in finish())
//   events  story.begin { bg, faction } · story.mission { id, how } · story.war { a, b } · story.peace { a, b } · story.turn { to } · story.seat { faction, how, body } · story.work { work, faction } · story.end { end }
import { begin, current, waiting, options, finish, show, holds, fight as gets, asPlay, LINKS, mission, pair } from './campaign.js';
import { BACKGROUNDS } from './backgrounds.js';
import { searchLinks } from './campaign-search.js';
import { VOCAB } from './tags.js';

const F = VOCAB.faction, TEN = 10, key = (f) => [f, 'me'].sort().join('|'), mine = (w) => w.ships[w.me.ship];
// the state with the numbers that the world holds now
const fresh = (w, s) => ({ ...s, money: Math.max(0, Math.round(w.money.me ?? 0)), crew: mine(w)?.crew ?? 0, hull: Math.max(5, Math.round(100 * (1 - (mine(w)?.wear ?? 0)))), standing: Object.fromEntries(F.map((f) => [f, Math.max(-10, Math.min(10, Math.round((w.standing[key(f)] ?? 0) / TEN)))])) });
const links = (w, x) => ({ ...LINKS, ...(w.sys.run?.run && searchLinks(w.sys.run.run, () => w.sys.run.state)), seat: (q) => x.ask('leaders', 'seat', q) ?? { ok: true } });
const bank = (s) => s.of || 'spc'; // who pays a player and who is paid. Without a faction: the Guild, which trades with all
function newShip(w, x, s, at) { const old = w.me.ship, id = x.ship({ hull: s.ship, own: 'me', at, crew: s.crew }); if (!id) return false; x.set('me', { ship: id }); if (old && w.ships[old]?.state !== 'wreck') x.give(old, bank(s)); return true; }
// what changed in the state goes to the world. A faction that cannot pay now pays later (step)
function apply(w, my, x, a, b, ship) {
  const by = bank(b), at = w.me.at ?? mine(w)?.at; if (b.money > a.money) { if (!x.pay(bank(a), 'me', b.money - a.money, 'story')) my.owed.push([bank(a), b.money - a.money]); } else if (b.money < a.money) x.pay('me', bank(a), a.money - b.money, 'story');
  for (const f of F) if (b.standing[f] !== a.standing[f]) x.stand(f, 'me', (b.standing[f] - a.standing[f]) * TEN, 'story');
  if (ship) newShip(w, x, b, at); else { if (b.crew !== a.crew) x.set(w.me.ship, { crew: b.crew }); if (b.hull < a.hull) x.harm(w.me.ship, (a.hull - b.hull) / 100); }
  for (const [k, v] of Object.entries(b.pairs)) if (a.pairs[k] !== v) { const [p, q] = k.split('|'); x.say(`story.${v}`, { a: p, b: q }); }
  if (b.of !== a.of) { x.set('me', { faction: b.of }); x.say('story.turn', { to: b.of }); } if (b.leads && !a.leads) x.say('story.seat', { faction: b.leads, body: b.body, claim: b.claim });
  if (b.work !== a.work) x.say('story.work', { work: b.work, faction: by }); if (b.end) x.say('story.end', { end: b.end });
}
// everybody that the mission of now needs, at a place of the world. my.cast: { role: { id, name, at } }. A named person who is gone is only a voice on the line
function cast(w, my, x) {
  const s = my.state, m = current(s); my.cast = null; if (!m || waiting(s, links(w, x))) return;
  const things = x.things(), known = Object.fromEntries(Object.entries(my.people).map(([model, id]) => [id, model])), standing = {}; for (const a of F) for (const b of F) if (a < b) { const r = x.rel(a, b); standing[`${a}|${b}`] = r === 'ally' ? 'trade' : r === 'cold' ? 'none' : r; }
  const q = show(s, m, { seed: w.seed, standing, things: things.map((t) => (known[t.id] ? { ...t, model: known[t.id] } : t)) }); if (!q.ok) throw new Error(q.why);
  const have = new Set(things.map((t) => t.id)), made = {}, there = (id) => made[id] ?? id, put = (t) => { // places first, so that a ship can be at a new one
    if (have.has(t.id)) return t.id; const own = t.faction || null, tag = (g) => t.tags.find((y) => y.startsWith(`${g}:`))?.slice(g.length + 1);
    if (tag('kind') === 'person') { if (my.gone.includes(t.model)) return null; const id = x.person({ name: t.name, kind: 'person', job: tag('job'), at: there(t.place), own }); if (id) my.people[t.model] = id; return id || null; }
    if (['place', 'station', 'colony'].includes(tag('kind'))) return x.place({ name: t.name, kind: tag('kind'), own, tags: [...t.tags], ...(t.place && { at: there(t.place) }) }) || null;
    return x.ship({ hull: t.model, name: t.name, own, at: there(t.place), crew: 0, tags: [...t.tags], state: t.live?.add.includes('state:wreck') ? 'wreck' : 'ok' }) || null; };
  const all = Object.entries(q.cast), site = ([, t]) => (t.tags.includes('kind:place') ? 0 : 1), used = q.world.things.filter((t) => t.tags.includes('kind:place') && !have.has(t.id)); for (const t of used) made[t.id] = put(t);
  my.cast = Object.fromEntries(all.sort((a, b) => site(a) - site(b)).map(([k, t]) => { const id = t.id in made ? made[t.id] : put(t); return [k, { id, name: t.name, at: t.tags.includes('kind:place') ? id : there(t.place) ?? null }]; }));
}
const words = (w, my, t) => t?.replace(/\{(\w+)(\.at)?\}/g, (_, k, at) => (at ? w.places[my.cast[k].at]?.name || 'open space' : my.cast[k].name));
// the player flies to the first thing of the mission. A voice on the line, or a place that is gone, stops nobody
const site = (w, my, m) => { const c = my.cast[m.steps.find((s) => !m.needs[s.role].startsWith('model:@'))?.role]; return c?.at && w.places[c.at] ? c.at : null; };
const lost = (my, id) => { if (!my.cast) return; for (const [model, p] of Object.entries(my.people)) if (p === id) { my.gone.push(model); delete my.people[model]; } if (Object.values(my.cast).some((c) => c.id === id)) my.cast = null; };

export default {
  id: 'story', v: 1, up: {}, after: ['war', 'run', 'leaders'], every: 1,
  start: () => ({ state: null, cast: null, people: {}, gone: [], owed: [] }),
  step(w, my, x) { if (!my.state) return; my.owed = my.owed.filter(([f, n]) => !x.pay(f, 'me', n, 'story')); if (!my.cast && !my.state.end) cast(w, my, x); },
  on: { 'ship.lost'(w, my, x, e) { lost(my, e.ship); }, 'person.gone'(w, my, x, e) { lost(my, e.person); }, 'place.lost'(w, my, x, e) { lost(my, e.place); } },
  acts: {
    begin(w, my, x, { bg, family, save } = {}) {
      if (my.state) return { ok: false, why: 'This game has begun already.' }; if (!BACKGROUNDS[bg]) return { ok: false, why: 'Choose a background.' }; if (family && !BACKGROUNDS[bg].families?.[family]) return { ok: false, why: 'Choose one of the four families.' };
      const s = begin({ bg, family, save, seed: w.seed }), at = w.me.at ?? Object.keys(w.places).sort()[0]; my.state = s; x.set('me', { faction: s.own }); newShip(w, x, s, at); const had = w.money.me ?? 0; if (s.money > had && !x.pay(bank(s), 'me', s.money - had, 'start')) my.owed.push([bank(s), s.money - had]); if (s.money < had) x.pay('me', bank(s), had - s.money, 'start');
      for (const f of F) { const d = s.standing[f] * TEN - (w.standing[key(f)] ?? 0); if (d) x.stand(f, 'me', d, 'start'); } x.say('story.begin', { bg, faction: s.own }); cast(w, my, x); return { ok: true };
    },
    end(w, my, x, r = {}) {
      const m = my.state && current(my.state), l = links(w, x); if (!m) return { ok: false, why: 'There is no mission now.' }; if (waiting(my.state, l)) return { ok: false, why: 'First follow the traces to the end.' }; if (!my.cast) cast(w, my, x);
      const to = site(w, my, m); if (to && w.me.at !== to) return { ok: false, why: `Fly to ${w.places[to].name} first.` };
      const a = fresh(w, my.state), b = finish(a, r, l); if (b === a) { const o = options(a)[r.choice]; return { ok: false, why: o?.why || 'Choose one of the options.' }; }
      apply(w, my, x, a, b, !!m.moments || b.ship !== a.ship); my.state = b; my.cast = null; const how = b.log.at(-1).ok; x.say('story.mission', { id: m.id, how }); x.say('quest.done', { quest: m.id, how: how ? 'done' : 'failed' }); cast(w, my, x);
      const o = m.steps.find((q) => q.options)?.options[r.choice]; return { ok: true, ...(b.days > a.days && { days: b.days - a.days }), ...(b.refused && !a.refused ? { said: b.refused } : o && r.ok !== false && { mission: m.id, choice: r.choice }) };
    },
  },
  asks: { state: (w, my) => my.state && { bg: my.state.bg, of: my.state.of, own: my.state.own, body: my.state.body, leads: my.state.leads, skills: my.state.skills, mode: my.state.mode, debt: my.state.debt }, peace: (w, my, { a, b }) => my.state?.pairs[pair(a, b)] === 'peace' },
  fight(w, my, x, setup) { if (my.state) setup.story = gets(fresh(w, my.state)); }, // { wit, orders, hull, crew, strength }: the core gives it to the side of the player
  view(w, my) {
    const s = my.state; if (!s) return { begin: Object.entries(BACKGROUNDS).map(([id, b]) => ({ id, faction: b.faction, name: b.name, who: b.who, reason: b.reason, strength: b.strength, burden: b.burden, families: b.families ? Object.keys(b.families) : null })) };
    const m = current(s), base = { bg: s.bg, mode: s.mode, faction: s.of, leads: s.leads, claim: s.claim, debt: s.debt, end: s.end }; if (!m || !my.cast) return { ...base, mission: null, waits: m?.waits || null }; const f = fresh(w, s), to = site(w, my, m), t = (y) => words(w, my, y);
    return { ...base, mission: { id: m.id, title: t(m.title), place: m.place, at: to, goal: m.goal || null, also: (m.also || []).filter(([c]) => holds(f, c)).map(([, y]) => t(y)), steps: m.steps.map((q) => ({ do: q.do, text: t(q.text) })), options: options(f).map((o) => ({ ...o, text: t(o.text), why: t(o.why) })), battle: m.moments ? m.moments.filter((q) => !q.only || q.only === s.bg).map((q) => q.moment) : null, play: asPlay(m, s) } };
  },
};
// the words after a choice, for the screen: act end gives { mission, choice }
export const after = (id, i) => mission(id).steps.find((q) => q.options).options[i].then;
