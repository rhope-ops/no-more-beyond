// The quests joined to the one world (contract: docs/tasks/westerlund-world.md). No drawing. Tests: join-campaign.test.mjs
// The rules of a quest are in quests.js. Here: the things come from the world, and the player does one step at a time where the role is.
import { earned } from './backgrounds.js';
import { QUESTS, make, random, sums } from './quests.js';
import { CONTENT } from './content.js';
import { room, TANK } from './game-me.js';
import { cls } from './game-map.js';
import { gather } from './play-world.js';

const EVERY = 7, OFFERS = 6, TRIES = 10, KG = 1000; // days between new offers; offers at one time; kg in one container (sample)
const PER = { nevenite: 10, xenotech: 100 }; // kg in one container of what is dear and rare; all else KG
const GOODS = { raremetal: 'rare', water: 'supplies' }; // ids that the world writes in another way
const good = (g) => GOODS[g] || g;
const load = (s) => (s.count || 0) * (PER[good(s.goods)] || KG); // kg of a step
// where the goods of a role lie, and where the role is now. null: a ship on its way, or between the places
const holder = (w, c) => (w.ships[c.id] ? c.id : c.at);
const live = (w, c) => (w.ships[c.id] ? (w.places[w.ships[c.id].at] ? w.ships[c.id].at : null) : c.at);
const is = (c, id) => c.id === id || c.id.split('#')[0] === id; // a station or a person that the quests made goes with its place
const free = (w, g) => { const s = w.ships[w.me.ship]; return !s ? 0 : g === 'nevenite' ? TANK[cls(s)] - (s.hold.nevenite || 0) : room(s); };
// offered only when the giver has the goods now and the ship of the player has room for them
const can = (w, m, cast) => m.steps.every((s) => !((s.do === 'carry' && s.to) || ((s.do === 'mine' || s.do === 'salvage') && s.goods))
  || (load(s) <= free(w, good(s.goods)) && (s.do !== 'carry' || ((w.places[holder(w, cast[s.role])]?.store || w.ships[cast[s.role].id]?.hold || {})[good(s.goods)] || 0) >= load(s))));
const factionOf = (t) => t.faction || t.tags.find((x) => x.startsWith('faction:'))?.slice(8) || null;
const MODELS = new Map(CONTENT.map(([id, , tags]) => [id.replaceAll('/', '-'), tags.split(' ').map((t) => t.replace('?', ''))])); // the hull ids of the world
const JOBS = ['captain', 'broker', 'officer', 'foreman', 'scholar', 'engineer'], NAMES = ['Adair', 'Bex', 'Corwin', 'Dema', 'Ilo', 'Kestrel', 'Maro', 'Nadir', 'Orla', 'Pim', 'Quill', 'Sefa', 'Tamsin', 'Vey'];
// The world says what is there. The words that quests search for are added here: a ship gets the tags of its model; a place with an owner gets a station,
// the first one of each owner also a colony, and two people with a job. The same world gives the same people
function dress(w, list, onlySys = undefined) {
  const out = [], homes = new Set();
  for (const t of list) {
    const f = t.faction, isPlace = t.tags.includes('kind:place');
    const isFirst = f && isPlace && !homes.has(f);
    if (f && isPlace) homes.add(f);
    if (onlySys !== undefined && w.places[t.place] && (w.places[t.place].system ?? onlySys) !== onlySys) continue;
    const tags = [...new Set([...t.tags, ...(t.tags.includes('kind:ship') ? MODELS.get(t.model) || [] : []), ...(f ? [`faction:${f}`] : [])])];
    out.push({ ...t, tags: tags.filter((g) => !(tags.includes('state:wreck') && /^(can|arms):/.test(g))) });
    if (!f || !isPlace) continue;
    const site = (mark, name, more) => out.push({ id: `${t.id}#${mark}`, name, faction: f, place: t.id, tags: [...more, `faction:${f}`, 'can:dock', 'can:trade', 'can:repair'] });
    site('s', `${t.name} Station`, ['kind:station', 'size:base', 'role:port']);
    if (isFirst) site('c', `${t.name} Colony`, ['kind:colony', 'size:normal', 'role:home']);
    const r = random(`${w.seed}/${t.id}/people`), pick = (l) => l[Math.floor(r() * l.length)];
    for (let i = 0; i < 2; i++) out.push({ id: `${t.id}#h${i}`, name: `${pick(NAMES)} ${pick(NAMES)}`, faction: f, place: t.id, tags: ['kind:person', `faction:${f}`, `job:${pick(JOBS)}`] });
  }
  return out;
}
// the world as quests.js reads it: what is in the star system of the player. A quest is local, and a search over 24 systems takes too long
function scene(w, x) {
  const sys = w.places[w.me.at]?.system, things = dress(w, x.things(), sys).filter((t) => w.places[t.place] && t.id !== w.me.ship && t.faction !== 'me' && !w.ships[t.id]?.tags?.includes('role:trader') // places only, never a hex; never the player; never a convoy of the economy, because it is always on its way
    && (sys === undefined || (w.places[t.place].system ?? sys) === sys));
  const fs = [...new Set(things.map(factionOf).filter(Boolean))].sort(), standing = {};
  for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) { const r = x.rel(fs[i], fs[j]); standing[`${fs[i]}|${fs[j]}`] = r === 'ally' ? 'trade' : r === 'cold' ? 'none' : r; }
  return { seed: w.seed, things, standing };
}
// new offers: every EVERY days the list of quests is mixed, and some of them are tried each day until there are enough
function offer(w, my, x) {
  if (!my.queue.length && !my.offers.length || w.day % EVERY === 0) { my.offers = []; my.queue = QUESTS.map((q, i) => [x.r(), i]).sort((a, b) => a[0] - b[0]).map((p) => p[1]); }
  if (my.offers.length >= OFFERS || !my.queue.length) return;
  const world = scene(w, x);
  for (let n = 0; n < TRIES && my.queue.length && my.offers.length < OFFERS; n++) {
    const q = QUESTS[my.queue.shift()]; if (!q || my.run.some((m) => m.id === q.id) || (q.by === 'hand' && my.done[q.id])) continue;
    const m = make(q, { ...world, sums: true }, w.day); if (!m.ok) continue;
    const cast = Object.fromEntries(Object.entries(m.cast).map(([k, t]) => [k, { id: t.id, name: t.name, at: t.tags.includes('kind:place') ? t.id : t.place, faction: factionOf(t) }]));
    if (Object.values(cast).some((c) => my.bonds.includes(c.id)) || !can(w, m, cast) || my.debts.some((d) => d.to === patron({ cast }))) continue;
    for (const c of Object.values(cast)) c.seen = w.day;
    my.offers.push({ key: `${q.id}@${w.day}`, id: m.id, title: m.title, pay: m.pay, cast, steps: m.steps, lost: m.lost });
  }
}
const patron = (m) => Object.values(m.cast).find((c) => c.faction)?.faction;
const FINE = 2000; // credits for each container, when no price is known (sample)
// what a load is worth: the dearest price at any place, so that to sell it and not give it back never pays
const worth = (w, x, g, kg) => Math.ceil(Math.max(FINE * kg / (PER[g] || KG), ...Object.keys(w.places).map((at) => x.ask('trade', 'quote', { at, good: g, kg }) ?? (x.ask('trade', 'price', { at, good: g }) ?? 0) * kg * 1.1)));
// a load that was not delivered goes back. What is gone is paid for: now as far as the money goes, the rest stays as a debt
function giveBack(w, my, x, m) {
  if (!m.loaded?.good) return;
  // the giver, or when it is gone another place of its faction, wants the goods back, or their worth
  const back = w.me.ship ? Math.min(m.loaded.kg, held(w, m.loaded.good)) : 0, homes = [m.loaded.from, ...Object.keys(w.places).filter((p) => w.places[p].own === patron(m))];
  const gone = m.loaded.kg - (back > 0 && homes.some((to) => x.move(w.me.ship, to, m.loaded.good, back)) ? back : 0); if (gone <= 0) return; // only what is missing is paid for
  const to = patron(m) || 'spc', all = worth(w, x, m.loaded.good, gone), now = Math.min(all, w.money?.me || 0), paid = now > 0 && x.pay('me', to, now, 'lost load') ? now : 0;
  if (all > paid) my.debts.push({ to, cr: all - paid });
  x.stand(to, 'me', -10, 'lost load');
}
// a quest is done only when each of its deliveries and tows was made, also when a lost role led past one
const made2 = (m) => (m.delivered || 0) >= m.steps.filter((s) => s.to && (s.do === 'carry' || s.do === 'tow')).length;
const told = (w, text) => sums(text, (cr) => earned(w, cr));
const end = (w, my, x, m, how) => { if (how === 'done' && !made2(m)) how = 'failed'; if (how !== 'done') giveBack(w, my, x, m); my.run = my.run.filter((q) => q !== m); if (how === 'done') { my.done[m.id] = w.day; const p = patron(m); if (p && m.pay) x.pay(p, 'me', earned(w, m.pay), 'quest'); } x.say('quest.done', { quest: m.id, how, faction: (!m.thanked && patron(m)) || null, pay: m.pay || 0 }); }; // faction: the giver, so the leaders can count it as a good deed. Null when a choice was that deed already
// a load that is aboard is still delivered, also when its giver is gone
const skipped = (m) => m.i < m.steps.length && ((!m.loaded && m.gone.includes(m.steps[m.i].role)) || m.gone.includes(m.steps[m.i].to));
// a delivery or a tow with days has a last day
const date = (w, m) => { const s = m.steps[m.i]; m.due = s && (s.do === 'carry' || s.do === 'tow') && s.days ? w.day + s.days : 0; };
// a delivery or a tow that cannot be done any more ends the quest: nothing is paid for it
function settle(w, my, x, m) { const was = m.i; while (skipped(m)) { if (['carry', 'tow'].includes(m.steps[m.i].do)) return end(w, my, x, m, 'failed'); m.i++; } if (m.i !== was) date(w, m); if (m.i >= m.steps.length) end(w, my, x, m, 'done'); }
function next(w, my, x, m) { m.i++; date(w, m); settle(w, my, x, m); }
// a role that is gone: the quest fails, skips its steps or goes to another step. byMe: the player did it
function goneRole(w, my, x, id, byMe = false) {
  my.offers = my.offers.filter((o) => !Object.values(o.cast).some((c) => is(c, id)));
  for (const m of [...my.run]) {
    const s = m.steps[m.i]; if ((s.do === 'destroy' || s.do === 'disable') && m.cast[s.role].id === id) { if (byMe) next(w, my, x, m); else end(w, my, x, m, 'failed'); continue; } // the task: done by the player, or by somebody else
    for (const [role, c] of Object.entries(m.cast)) {
      if (!is(c, id) || m.gone.includes(role) || !m.lost[role] || !my.run.includes(m)) continue; const { then, text } = m.lost[role]; m.gone.push(role); m.said = text;
      if (then === 'fail') end(w, my, x, m, 'failed'); else { if (then !== 'skip') { m.i = then - 1; date(w, m); } settle(w, my, x, m); }
    }
  }
}
// what the player has of a good, and whether a step carries real goods: a freight from its giver, or what an earlier step mined or salvaged.
// Every other load is part of the story (people, a data core, sealed containers): it moves no goods
const held = (w, g) => w.ships[w.me.ship].hold?.[g] || 0;
const made = (m, s) => m.steps.slice(0, m.i).some((p) => (p.do === 'mine' || p.do === 'salvage') && p.goods && p.goods === s.goods);
// takes the price of a choice through the tools; false when the player cannot pay it
function price(w, my, x, m, cost) {
  const ship = w.me.ship, p = patron(m);
  if (!ship && (cost.hull || cost.crew || cost.load)) return false; // in the pod
  if (cost.load && Object.values(w.ships[ship].hold || {}).reduce((n, kg) => n + kg, 0) < cost.load * KG) return false;
  if (cost.money && !x.pay('me', p || 'spc', cost.money, 'quest choice')) return false;
  if (cost.hull) x.harm(ship, cost.hull / 100);
  if (cost.crew) x.set(ship, { crew: Math.max(0, w.ships[ship].crew - cost.crew) });
  if (cost.load) { let n = cost.load * KG; for (const [g, kg] of Object.entries(w.ships[ship].hold || {})) { const take = Math.min(n, kg); if (take > 0 && x.use(ship, g, take, 'quest')) n -= take; } }
  if (cost.standing) for (const [f, n] of Object.entries(cost.standing)) x.stand(f, 'me', n * 10, 'quest');
  if (cost.lives) my.lives += cost.lives;
  if (cost.bond) { const c = Object.values(m.cast).find((c) => c.name === cost.bond); if (c) my.bonds.push(c.id); }
  return true;
}
const target = (w, c) => w.ships[c.id];

// where the player finds a role: a ship tells its giver where it lies, or its port and the day when it arrives. at: a place to fly to now
const where = (w, c) => { const s = w.ships[c.id], at = live(w, c); return s && !at && w.places[s.to] ? { at: s.to, due: s.due, seen: w.day } : { at: at ?? c.at, seen: at ? w.day : c.seen }; };
export default {
  id: 'quests', v: 1, up: {}, after: ['war', 'run'], every: 1,
  start: () => ({ offers: [], queue: [], run: [], done: {}, bonds: [], later: [], lives: 0, debts: [] }),
  step(w, my, x) {
    offer(w, my, x);
    for (const d of my.debts) { const n = Math.min(d.cr, w.money?.me || 0); if (n > 0 && x.pay('me', d.to, n, 'debt')) d.cr -= n; }
    my.debts = my.debts.filter((d) => d.cr > 0);
    for (const m of [...my.run]) if (m.due && w.day > m.due) end(w, my, x, m, 'failed'); // too late
    // a cost that comes later waits until the player can pay it
    my.later = my.later.filter((l) => { if (w.day < l.due || !price(w, my, x, { cast: l.cast }, l.cost)) return true; x.say('quest.later', { text: told(w, l.text) }); return false; });
  },
  on: {
    'ship.lost'(w, my, x, e) { goneRole(w, my, x, e.ship, e.by === 'me'); },
    // a target that the player took is defeated too. Another ship of a quest that has a new owner is still there
    'ship.taken'(w, my, x, e) { if (e.own === 'me') for (const m of [...my.run]) { const s = m.steps[m.i]; if ((s.do === 'destroy' || s.do === 'disable') && m.cast[s.role].id === e.ship) next(w, my, x, m); } },
    'person.gone'(w, my, x, e) { goneRole(w, my, x, e.person); },
    'place.lost'(w, my, x, e) { goneRole(w, my, x, e.place); },
  },
  acts: {
    take(w, my, x, q) { const m = my.offers.find((o) => o.key === q?.key); if (!m) return { ok: false, why: 'This offer is closed.' }; my.offers = my.offers.filter((o) => o !== m); const q2 = { ...m, i: 0, gone: [], loaded: 0, said: '' }; date(w, q2); my.run.push(q2); return { ok: true }; },
    drop(w, my, x, q) { const m = my.run.find((o) => o.key === q?.key); if (!m) return { ok: false, why: 'You do not have this quest.' }; end(w, my, x, m, 'dropped'); return { ok: true }; },
    // the current step, done where its role is. option: the number of a choice
    do(w, my, x, q) {
      const m = my.run.find((o) => o.key === q?.key); if (!m) return { ok: false, why: 'You do not have this quest.' };
      if (!w.me.ship) return { ok: false, why: 'You have no ship.' };
      const s = m.steps[m.i], c = m.cast[s.role], to = s.to && m.cast[s.to], kg = load(s), ship = w.me.ship, two = to && (s.do === 'carry' || s.do === 'tow');
      const where = two && m.loaded ? to : c, at = live(w, where); // first to the source, then to the goal
      // a word to a ship reaches it by radio in its star system, from the place where it was seen last. A tow, a load or a boarding needs the ship itself
      const radio = w.ships[where.id] && ['talk', 'scan', 'go', 'guard', 'choose'].includes(s.do) && w.me.at === where.at && (!at || w.places[at].system === w.places[w.me.at].system);
      if (w.me.at !== at && !radio) { // ships move: at the place where it was seen last, people say where it went
        if (w.me.at !== where.at) return { ok: false, why: two && !m.loaded ? `Start at ${c.name}.` : `You are not where ${where.name} is.` };
        if (!at) return { ok: false, why: `${where.name} has left and is on its way.` };
        where.at = at; where.seen = w.day; return { ok: false, why: `${where.name} has left. People here know where it went.` };
      }
      if (!radio) where.at = at;
      where.seen = w.day;
      if (two && !m.loaded) { const from = holder(w, c); if (s.do === 'carry' && (kg > free(w, good(s.goods)) || !x.move(from, ship, good(s.goods), kg))) return { ok: false, why: 'This load is not here, or your hold is full.' }; m.loaded = s.do === 'carry' ? { from, good: good(s.goods), kg } : {}; return { ok: true }; }
      if (s.do === 'destroy' || s.do === 'disable') { const t = target(w, c); if (t && t.state !== 'wreck' && !(s.do === 'disable' && t.state === 'disabled')) {
        // the player opens the fight here. A target that is beaten ends the step (ship.lost by the player)
        if (w.ships[w.me.ship] && x.fight?.({ ...gather(w, [[ship], [c.id]], w.me.at), why: `You attack ${c.name}.` })) return { ok: true, fight: true };
        return { ok: false, why: `Defeat ${c.name} first.` };
      } }
      if (s.do === 'carry') { if ((two || made(m, s)) && (held(w, good(s.goods)) < kg || !x.move(ship, holder(w, where), good(s.goods), kg))) return { ok: false, why: 'You do not have this load.' }; }
      if (two) { m.loaded = 0; m.delivered = (m.delivered || 0) + 1; }
      if ((s.do === 'mine' || s.do === 'salvage') && s.goods && (kg > free(w, good(s.goods)) || !x.make(ship, good(s.goods), kg, s.do))) return { ok: false, why: 'Your hold is full.' };
      // days pass for a scan, a wait and a guard, and for the work of mining. The days of a delivery are its last day (date)
      let days = s.do === 'mine' || s.do === 'salvage' ? 1 + Math.ceil((s.count || 0) / 100) : ['scan', 'wait', 'guard'].includes(s.do) ? s.days : 0;
      if (s.do === 'choose') {
        const o = Number.isInteger(q.option) ? s.options[q.option] : null; if (!o) return { ok: false, why: 'Choose one of the options.' };
        if (!price(w, my, x, m, o.cost)) return { ok: false, why: 'You cannot pay this.' };
        if (o.gain?.money && patron(m)) x.pay(patron(m), 'me', earned(w, o.gain.money), 'quest choice');
        for (const [f, n] of Object.entries(o.gain?.standing || {})) { x.stand(f, 'me', n * 10, 'quest'); if (n > 0 && f === patron(m)) m.thanked = true; }
        if (o.later) my.later.push({ due: w.day + o.later.days, text: o.later.text, cost: o.later.cost, cast: m.cast });
        days = o.cost.days;
      }
      next(w, my, x, m); return { ok: true, ...(days && { days }) };
    },
  },
  asks: { wants: (w, my, { ship }) => !!my?.run?.some((m) => { const s = m.steps[m.i]; return s && (s.do === 'destroy' || s.do === 'disable') && m.cast[s.role].id === ship; }), running: (w, my) => my?.run?.map((m) => m.id) ?? [] },
  fight() {},
  view: (w, my) => ({ offers: my.offers.map((m) => ({ key: m.key, title: m.title, pay: earned(w, m.pay), first: told(w, m.steps[0].text) })), running: my.run.map((m) => { const s = m.steps[m.i]; return { key: m.key, title: m.title, pay: earned(w, m.pay), step: told(w, s.text), verb: s.do, ...where(w, s.to && m.loaded ? m.cast[s.to] : m.cast[s.role]), options: s.options?.map((o) => ({ text: told(w, o.text), cost: o.cost })), /* never what comes later */ said: m.said }; }) }),
};
