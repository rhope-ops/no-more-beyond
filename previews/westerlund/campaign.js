// The frame of a campaign: missions that remember. Pure: no three.js, no screen. The stories are data (story-<faction>.js, joined in campaigns.js), the 20 starts too (backgrounds.js). All numbers are samples.
//
//   begin({ bg, seed, family?, save? })   a new state. save: of runsave.js, for New Game+
//   current(state)                        the mission of now, or null (sandbox, or the end)
//   waiting(state, links)                 the thread of the search (run.js) that must be complete first, or null
//   options(state)                        of its choice: [{ i, text, open, why }]
//   finish(state, result)                 the next state. result: { ok, choice?, moments?, ship? (one of results.ships) }. A mission that is lost goes on too: { ok: false }
//   stage(state, mission, world)          the living world with everybody that the mission needs. show(...) gives the mission with names
//   asPlay(mission, state)                the shape of PLAY in training.js. play() and tick() run it: a third mistake loses the mission
//   fight(state)                          what the background and the skills give a fight
//
// mission: a quest (quests.js) with { faction, act, place, next, also?, fail?, foes?, many?, slips?, teaches?, war?, waits?, moments?, results? }
//   next, also    a list of [condition, value]; the first that is true counts (next), or all (also). A plain value is always true
//   condition     'flag', '!flag', [name, op, value], or a list of these that must all be true. Names: READS
//   option        { text, cost, then, gain?, if?, why?, set?, claim?, learn?, go?, body?, ship?, crew?, seat?, war?, peace?, work?, end? }. Every option costs something, and one of them has no condition
//   go            a mission of another faction: the change of side. One in each campaign
//   work          'keep' | 'give' | 'leave': what happens to the work of the Demiurges that the trail found (hunt.js)
//   moments       of the battle: { skill, moment, test, well, badly, only? }; results: { from, tier, title, text, ship, crew, debt }
// state: plain data, so a save can hold it as it is
import { parse, fits, change, wreck, now } from './tags.js';
import { CONTENT } from './content.js';
import { place, placeTags } from './space-gen.js';
import { COSTS, RELATIONS, make, faults as questFaults, random } from './quests.js';
import { MEASURES, PLAY, OUTCOMES } from './training.js';
import { BACKGROUNDS } from './backgrounds.js';
import { STORIES } from './campaigns.js';
import { ngPlus } from './runsave.js';

export const POWERS = ['spc', 'exu', 'jsn', 'nmb', 'gfd', 'mma', 'cng', 'uic', 'asi', 'xft']; // who can have a view of the player. The makers (dem in tags.js) are not there to have one
export const ACTS = ['open', 'battle', 'rise', 'war', 'join', 'lead', 'trail', 'home'];
export const SKILLS = ['gunnery', 'helm', 'engineering', 'command', 'trade', 'science', 'diplomacy'];
export const NEED = { own: 4, other: 3 }; // of the claim (votes, shares ...), before the last step to leadership
// the bodies that each faction takes. A new body comes only by an option that says so
export const ACCEPTS = {
  nmb: ['baseline', 'xeno', 'cyber', 'meta', 'digital', 'machine'], uic: ['baseline', 'xeno', 'cyber', 'meta', 'digital'], exu: ['baseline', 'xeno', 'cyber'], gfd: ['baseline', 'xeno', 'cyber', 'machine'], spc: ['baseline', 'xeno', 'cyber', 'machine'],
  jsn: ['baseline', 'xeno', 'cyber'], cng: ['baseline', 'xeno', 'cyber', 'meta', 'digital'], mma: ['baseline', 'xeno', 'cyber', 'meta', 'digital'], asi: ['machine', 'baseline'],
};
// everything that this file asks of other sessions. A stand-in says yes
export const LINKS = {
  thread: () => true,                          // is this thread of the search complete? run.js: searchLinks()
  seat: () => ({ ok: true }),                  // leaders: { faction, how, own, body, claim } -> { ok, why? }. The real one: seatLink() in campaign-search.js
};
// measures that training.js does not have. For the playable fights
export const MORE_MEASURES = { heat: 'per cent of the heat that your ship can hold', seen: '1 when the enemy sees you', held: 'seconds that your net holds the actor', angle: 'degrees between your bow and the actor', fired: 'shots that you fired in this step', salvo: 'per cent of your salvo that landed while its shield was off', able: 'people of the actor who can still fight', bodies: 'your own drones or machine bodies that work' };
export const RANGE = { distance: [0, 1e6], speed: [0, 3e4], docked: [0, 1], scanned: [0, 1], tonnes: [0, 1e4], shield: [0, 100], off: [-60, 60], stopped: [0, 100], boost: [0, 60], hull: [0, 100], towed: [0, 1], alive: [0, 9999], time: [0, 3600], heat: [0, 100], seen: [0, 1], held: [0, 600], angle: [0, 180], fired: [0, 200], salvo: [0, 100], able: [0, 9999], bodies: [0, 200] };
export const HITS = ['drive', 'shield', 'bridge', 'bridge power', 'reactor', 'gun', 'launcher', 'radiator', 'relay', 'hatch', 'hangar', 'tether', 'dark place'];
const OWN_SHIPS = new Set([...Object.values(PLAY).map((p) => p.craft), ...OUTCOMES.flatMap((o) => o.ships)].map((x) => `nmb/${x}`)); // the craft of campaign-nmb.js
const MODELS = new Map(CONTENT.map(([id, name, t]) => { const l = t.split(' '); return [id, { model: id, name, tags: l.map((x) => x.replace('?', '')), hidden: l.filter((x) => x.endsWith('?')).map((x) => x.slice(0, -1)) }]; }));
export const isShip = (id) => id === 'pod' || OWN_SHIPS.has(id) || !!MODELS.get(id)?.tags.includes('kind:ship');

// ---------- conditions
const OPS = { '<': (a, b) => a < b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '>=': (a, b) => a >= b, '=': (a, b) => a === b, '!=': (a, b) => a !== b };
export const READS = { claim: (s) => s.claim, ready: (s) => s.claim >= NEED[s.of === s.own ? 'own' : 'other'], own: (s) => s.of === s.own, body: (s) => s.body, bg: (s) => s.bg, from: (s) => s.own, tier: (s) => s.tier, leads: (s) => s.leads || 'nobody', again: (s) => s.run > 1 };
export const read = (s, name) => { const [g, k] = name.split('.'); if (k) { if (g === 'skill' && SKILLS.includes(k)) return s.skills[k]; if (g === 'standing' && k in s.standing) return s.standing[k]; } else if (READS[name]) return READS[name](s); throw new Error(`No value "${name}".`); };
const one = (s, c) => (Array.isArray(c) ? OPS[c[1]](read(s, c[0]), c[2]) : c[0] === '!' ? !s.set[c.slice(1)] : c in READS ? !!READS[c](s) : !!s.set[c]);
const plain = (c) => typeof c === 'string' || (c.length === 3 && typeof c[1] === 'string' && c[1] in OPS);
export const holds = (s, c) => c === undefined || (plain(c) ? one(s, c) : c.every((x) => one(s, x)));
export const names = (c) => (c === undefined ? [] : plain(c) ? [Array.isArray(c) ? c[0] : c.replace('!', '')] : c.flatMap(names));
const ways = (next) => (Array.isArray(next) ? next.map((x) => (Array.isArray(x) ? x : [undefined, x])) : [[undefined, next]]);
const way = (s, next) => ways(next).find(([c]) => holds(s, c))[1];

// ---------- the state
export const mission = (id) => STORIES[id?.split('.')[0]]?.missions[id] || null;
export const pair = (a, b) => [a, b].sort().join('|');
export function begin({ bg, seed = 0, family, save } = {}) {
  const b = BACKGROUNDS[bg]; if (!b) throw new Error(`No background "${bg}".`);
  const kin = b.families && b.families[family || Object.keys(b.families)[0]]; if (family && !kin) throw new Error(`No family "${family}".`);
  const run = save?.run || 1, ng = ngPlus(run, seed), skills = Object.fromEntries(SKILLS.map((k) => [k, (b.skills[k] || 0) + (kin?.skills[k] || 0)]));
  return { v: 1, seed, run, points: save?.points || 0, bg, family: kin ? family || Object.keys(b.families)[0] : null, own: b.faction, of: b.faction, mode: b.faction ? 'campaign' : 'sandbox', at: b.faction ? STORIES[b.faction].open[bg] : null,
    ship: kin?.ship || b.ship, crew: b.crew, money: b.money, debt: b.debt, hull: 100, days: 0, body: b.body, skills, standing: Object.fromEntries(POWERS.map((f) => [f, b.standing[f] || 0])), leaders: { ...b.leaders, ...kin?.leaders }, bonds: [],
    claim: b.mods.claim || 0, tier: null, turned: false, leads: null, work: null, set: {}, refused: {}, pairs: Object.fromEntries(ng.wars.map(([x, y]) => [pair(x, y), 'war'])), strength: ng.strength, events: ng.events, log: [], end: null };
}
export const current = (s) => (s.end ? null : mission(s.at));
export const waiting = (s, links = LINKS) => { const m = current(s); return m?.waits && !links.thread(m.waits) ? m.waits : null; };
export const choice = (m) => m.steps.find((x) => x.do === 'choose') || null;
export const options = (s) => (choice(current(s) || { steps: [] })?.options || []).map((o, i) => ({ i, text: o.text, open: holds(s, o.if) && !(o.seat && s.refused[o.seat]), why: !holds(s, o.if) ? o.why : (o.seat && s.refused[o.seat]) || '' }));

const clamp = (x) => Math.max(-10, Math.min(10, x));
const pays = (s, n) => { const left = s.money - n; return left >= 0 ? { ...s, money: left } : { ...s, money: 0, debt: s.debt - left }; }; // money that is not there becomes a debt
const floor = (hull, by) => Math.max(Math.min(10, hull), Math.round(hull - by)); // 10: below it a ship cannot fly any more (game-map.js), and no choice may do that
function spend(s, cost, k) {
  const m = BACKGROUNDS[s.bg].mods; let z = { ...s };
  for (const [what, v] of Object.entries(cost || {})) {
    if (what === 'money') z = pays(z, Math.round(v * (m.price || 1)));
    else if (what === 'crew') z.crew = Math.max(0, z.crew - Math.max(0, v - (m.spare || 0)));
    else if (what === 'hull') z.hull = floor(z.hull, v * (m.hull || 1));
    else if (what === 'days') z.days += Math.round(v * (m.days || 1));
    else if (what === 'standing') { z.standing = { ...z.standing }; for (const [f, n] of Object.entries(v)) z.standing[f] = clamp(z.standing[f] + n - (m.down?.[f] || 0)); }
    else if (what === 'bond') z.bonds = [...new Set([...z.bonds, k ? `${k.id}/${v}` : v])];
  }
  return z; // lives and load are told, not counted
}
// what an option costs this player, with the strength and the burden in it. The screen shows it before the choice. What an option gives is not shown
export function price(s, i) {
  const c = choice(current(s)).options[i].cost, m = BACKGROUNDS[s.bg].mods, out = {};
  for (const [k, v] of Object.entries(c)) out[k] = k === 'money' ? Math.round(v * (m.price || 1)) : k === 'crew' ? Math.min(s.crew, Math.max(0, v - (m.spare || 0))) : k === 'hull' ? s.hull - floor(s.hull, v * (m.hull || 1)) : k === 'days' ? Math.round(v * (m.days || 1)) : k === 'standing' ? Object.fromEntries(Object.entries(v).map(([f, n]) => [f, n - (m.down?.[f] || 0)])) : v;
  if (out.money > s.money) out.debt = out.money - s.money; return out;
}
function gain(s, g) {
  const m = BACKGROUNDS[s.bg].mods, z = { ...s };
  for (const [what, v] of Object.entries(g || {})) { if (what === 'money') z.money += Math.round(v * (m.pay || 1)); else if (what === 'crew') z.crew += v; else if (what === 'standing') { z.standing = { ...z.standing }; for (const [f, n] of Object.entries(v)) z.standing[f] = clamp(z.standing[f] + n + (m.up?.[f] || 0)); } }
  return z;
}
function effects(s, o, links) {
  let z = { ...s };
  if (o.seat) z.leads = s.of;
  const m = BACKGROUNDS[s.bg].mods;
  if (o.set) z.set = { ...z.set, ...Object.fromEntries([o.set].flat().map((k) => [k, true])) };
  if (o.claim) z.claim += o.claim;
  if (o.learn) { z.skills = { ...z.skills }; for (const [k, n] of Object.entries(o.learn)) z.skills[k] += n + (m.learn || 0); }
  for (const k of ['body', 'ship', 'crew', 'work']) if (o[k] !== undefined) z[k] = o[k];
  if (o.ship) z.hull = 100;
  for (const k of ['war', 'peace']) for (const [a, b] of o[k] || []) z.pairs = { ...z.pairs, [pair(a, b)]: k };
  if (o.go) { const to = o.go.split('.')[0]; if (to !== z.of) z = { ...z, of: to, turned: true, claim: 0 }; }
  if (o.end) { z.end = o.end; z.mode = o.end === 'stay' ? 'sandbox' : 'ended'; }
  return z;
}
export const score = (s, m, list) => { const l = m.moments.filter((x) => !x.only || x.only === s.bg); return l.filter((_, i) => list[i]).length; };
export function finish(s, result, links = LINKS) {
  const { ok = true, choice: pick, ship } = result || {}, moments = Array.isArray(result?.moments) ? result.moments : [];
  const m = current(s); if (!m) return s; if (waiting(s, links)) return s;
  const mods = BACKGROUNDS[s.bg].mods; let z = effects({ ...s, debt: Math.round(s.debt * (1 + (mods.interest || 0))) }, { war: m.war }, links), o = null, next = m.next;
  if (m.moments) { const n = score(s, m, moments), r = m.results.find((x) => n >= x.from); z = { ...z, tier: r.tier, ship: r.ships?.includes(ship) ? ship : r.ship, hull: 100, crew: r.crew, debt: z.debt + r.debt }; z = effects(gain(z, r.gain), { set: r.set }, links); }
  else if (!ok) { const f = m.fail; z = effects(spend(z, f.cost, m), f, links); next = f.next || next; }
  else {
    const c = choice(m); if (c) { o = c.options[pick]; if (!o || !options(s)[pick].open) return s;
      if (o.seat) { const a = links.seat({ faction: s.of, how: o.seat === true ? 'campaign' : o.seat, own: s.of === s.own, body: s.body, claim: s.claim }); if (!a.ok) return { ...s, refused: { ...s.refused, [o.seat]: a.why || 'They say no.' } }; } // it costs nothing, the mission goes on, and this option is closed
      if (o.go && o.go.split('.')[0] !== s.of && s.turned) return s; z = spend(z, o.cost, m); }
    z = gain(z, { money: m.pay || 0 }); if (o) { z = effects(gain(z, o.gain), o, links); if (o.go) next = o.go; }
  }
  z.log = [...s.log, { id: m.id, ok: m.moments ? z.tier : ok, ...(o && { choice: pick }) }];
  z.at = z.end ? null : next ? way(z, next) : s.at; return z; // the last mission is tried again until the player chooses
}
// what a fight gets. wit: the skill of the pilot (battle.js), 0 to 1. orders: more or fewer in each turn. strength: of the enemies in New Game+
export const fight = (s) => { const m = BACKGROUNDS[s.bg].mods; return { wit: Math.max(.2, Math.min(.98, +(.5 + .05 * s.skills.gunnery + .04 * s.skills.helm + .02 * s.skills.command + (m.wit || 0)).toFixed(3))), orders: m.orders || 0, hull: s.hull, crew: s.crew, strength: s.strength }; };

// ---------- the living world gets what a mission needs
const isPlace = (q) => /(^| )kind:place/.test(q), ADDED = ['demi', 'war', 'hide'];
const person = (q) => { const key = q.match(/^model:@(\w+)\.(\w+)$/); if (!key) return null; const p = STORIES[key[1]].people[key[2]]; if (!p) throw new Error(`No person "${q}".`); return { id: `person/@${key[1]}.${key[2]}`, model: `@${key[1]}.${key[2]}`, name: p.name, faction: p.faction, tags: ['kind:person', `faction:${p.faction}`, `job:${p.job}`] }; };
const POOL = [...MODELS.values()].filter((m) => !['spc/A/ship1', 'spc/A/ship4'].includes(m.model)); // marked No (quest-world.js)
const found = new Map();
function newPlace(q, r) {
  const own = parse(q).filter((w) => ADDED.includes(w.g) && !w.no), rest = q.split(' ').filter((w) => !ADDED.some((g) => w.startsWith(`${g}:`))).join(' ');
  if (!found.has(rest)) { const l = []; for (let i = 0; i < 4000 && l.length < 12; i++) { const p = place(`story/${i}`), t = { name: p.name, tags: placeTags(p), seed: p.seed, family: p.family }; if (fits(t, rest)) l.push(t); } found.set(rest, l); }
  const l = found.get(rest); if (!l.length) return null; const p = l[Math.floor(r() * l.length)]; return { ...p, tags: [...p.tags, ...own.map((w) => w.any[0])] };
}
function newThing(q, r) {
  const p = person(q); if (p) return p; const w = parse(q), states = w.filter((x) => x.g === 'state' && !x.no).map((x) => x.any[0]), base = q.split(' ').filter((x) => !x.startsWith('state:')).join(' ');
  const crown = /size:\S*(sovereign|seat)/.test(q), l = POOL.filter((m) => fits(m, base) && (crown || !m.tags.some((x) => x === 'size:sovereign' || x === 'size:seat'))); if (!l.length) return null; let t = { ...l[Math.floor(r() * l.length)] }; t.faction = t.tags.find((x) => x.startsWith('faction:')).slice(8);
  for (const s of states) t = s === 'state:wreck' ? wreck(t) : change(t, [s]); return t;
}
export function stage(s, m, world) {
  const r = random(`stage/${m.id}/${world.seed}/${s.seed}`), standing = { ...world.standing }, put = (key, v) => { const [a, b] = key.split('|'); delete standing[`${b}|${a}`]; standing[key] = v === 'peace' ? 'trade' : v; };
  for (const [k, v] of Object.entries(s.pairs)) put(k, v); for (const [a, b] of m.war || []) put(pair(a, b), 'war');
  let w = { ...world, standing, things: [...world.things] }; if (make(m, w).ok) return w;
  const roles = Object.keys(m.needs), have = {}, links = m.links || [];
  for (const k of roles) if (isPlace(m.needs[k])) { have[k] = w.things.find((t) => !Object.values(have).includes(t) && fits(t, m.needs[k])); if (!have[k]) { const p = newPlace(m.needs[k], r); if (!p) return null; w.things.push(have[k] = { ...p, id: `place/${m.id}/${k}` }); } }
  const places = w.things.filter((t) => t.tags.includes('kind:place')), only = (q) => /size:\S*(sovereign|seat)/.test(q); // one of these for each faction, never a second one
  for (const k of roles) { if (have[k]) continue; const old = only(m.needs[k]) || person(m.needs[k]) ? w.things.find((t) => fits(t, m.needs[k]) || t.id === person(m.needs[k])?.id) : null, t = old || newThing(m.needs[k], r); if (!t) return null; have[k] = { ...t, id: t.id || `story/${m.id}/${k}`, place: t.place || places[Math.floor(r() * places.length)].id }; }
  const free = roles.filter((k) => !isPlace(m.needs[k])), good = () => links.every(([a, rel, b]) => RELATIONS[rel](w, have[a], have[b]));
  const seat = (i) => { if (i === free.length) return good(); for (const p of places) { have[free[i]] = { ...have[free[i]], place: p.id }; if (links.every(([a, rel, b]) => (free.indexOf(a) > i || free.indexOf(b) > i) || RELATIONS[rel](w, have[a], have[b])) && seat(i + 1)) return true; } return false; };
  if (!good() && !seat(0)) return null;
  const ids = new Set(free.map((k) => have[k].id)); w = { ...w, things: [...w.things.filter((t) => !ids.has(t.id)), ...free.map((k) => have[k])] }; return w;
}
// the mission as a screen shows it, with the names of its people
export function show(s, m, world) {
  const w = stage(s, m, world); if (!w) return { ok: false, why: `Nobody can be staged for ${m.id}.` }; const q = make(m, w, s.seed); if (!q.ok) return q;
  const at = (t) => w.things.find((x) => x.id === (now(t).has('kind:place') ? t.id : t.place))?.name || 'open space', say = (t) => t?.replace(/\{(\w+)(\.at)?\}/g, (_, k, dot) => (dot ? at(q.cast[k]) : q.cast[k].name));
  return { ...q, place: m.place, also: ways(m.also || []).filter(([c]) => holds(s, c)).map(([, t]) => say(t)), steps: q.steps.map((x) => (x.options ? { ...x, options: x.options.map((o) => ({ ...o, then: say(o.then), open: holds(s, o.if) })) } : x)), fail: m.fail && { ...m.fail, text: say(m.fail.text) }, ...(m.moments && { moments: m.moments.filter((x) => !x.only || x.only === s.bg) }), world: w };
}

// ---------- a mission in the hand of the player
const DO = { go: 'fly', talk: 'fly', carry: 'fly', wait: 'guard', destroy: 'disable', salvage: 'mine' };
export const LIVES = 3; // mistakes until a mission is lost
export function asPlay(m, s = {}) {
  if (m.training) return { ...PLAY[m.training], craft: m.craft }; // the first missions of No More Beyond, as they are
  const side = (k) => (m.foes?.includes(k) ? 'foe' : isPlace(m.needs[k]) ? 'none' : 'own');
  return { craft: m.craft || s.ship, actors: Object.fromEntries(Object.entries(m.needs).filter(([, q]) => !q.startsWith('model:@')).map(([k, is]) => [k, { is, side: side(k), count: m.many?.[k] || 1 }])),
    steps: m.steps.filter((x) => x.until).map((x) => ({ do: x.until.some(([n]) => n === 'docked') ? 'dock' : DO[x.do] || x.do, at: x.role, say: x.text, until: x.until })), fail: [...(m.slips || []), { when: ['hull', '<=', 0], say: 'Your craft is lost. Start again.', back: 0 }] };
}
export const met = ([m, op, v], sample, at) => { const x = sample[`${m}:${at}`] ?? sample[m]; return x !== undefined && OPS[op](x, v); };
export const play = () => ({ step: 0, slips: 0, on: -1, done: false, lost: false, said: '' });
export function tick(p, run, sample) {
  const s = p.steps[run.step]; if (run.done || run.lost || !s) return run;
  const on = p.fail.findIndex((f) => f.back <= run.step && met(f.when, sample, s.at)), bad = p.fail[on]; if (bad) { if (on === run.on) return run; const slips = run.slips + 1; return { ...run, slips, on, lost: slips >= LIVES, step: bad.back, said: bad.say }; } // one mistake counts once, as long as it lasts
  if (run.on >= 0) run = { ...run, on: -1 };
  if (!s.until.every((u) => met(u, sample, s.at))) return run; const step = run.step + 1; return { ...run, step, done: step === p.steps.length, said: p.steps[step]?.say || '' };
}
// values that meet all conditions of a step at the same time and are no mistake (fail), or null. For tests and for a pilot of the machine
export function sample(until, fail = []) {
  const out = {}; for (const [m] of until) { const l = until.filter((u) => u[0] === m); if (m === 'hit') { const v = l[0][2]; if (!l.every(([, op, x]) => op === '=' && x === v)) return null; out.hit = v; continue; } const [a, z] = RANGE[m] || [1, 0], v = [a, z, ...[...l, ...fail.map((f) => f.when).filter((u) => u[0] === m)].flatMap(([, , x]) => [x, x - 1, x + 1, x - .25, x + .25])].filter((x) => x >= a && x <= z).find((x) => l.every(([, op, y]) => OPS[op](x, y)) && !fail.some(({ when: [n, op, y] }) => n === m && OPS[op](x, y))); if (v === undefined) return null; out[m] = v; }
  return out;
}

// ---------- every mistake that a writer can make in a mission, as text
const EFFECTS = ['text', 'cost', 'then', 'gain', 'if', 'why', 'set', 'claim', 'learn', 'go', 'body', 'ship', 'crew', 'seat', 'war', 'peace', 'work', 'end', 'later'];
export function faults(m) {
  const out = questFaults(m), no = (t) => out.push(t), known = (c, where) => names(c).forEach((n) => { if (n.includes('.')) { const [g, k] = n.split('.'); if (!(g === 'skill' && SKILLS.includes(k)) && !(g === 'standing' && POWERS.includes(k))) no(`${where}: no value "${n}"`); } }), roles = Object.keys(m.needs);
  const text = (t, where) => { for (const [, k] of (t || '').matchAll(/\{(\w+)(?:\.at)?\}/g)) if (!roles.includes(k)) no(`${where}: no role "${k}"`); }, to = (id, where) => { if (!mission(id)) no(`${where}: no mission "${id}"`); };
  if (!ACTS.includes(m.act)) no(`no act "${m.act}"`); if (!m.place) no('no place');
  if (m.act !== 'home') { const l = ways(m.next); l.forEach(([c, id]) => { known(c, 'next'); to(id, 'next'); }); if (l.at(-1)[0] !== undefined) no('next: the last way needs no condition'); }
  for (const [c, t] of ways(m.also || [])) { known(c, 'also'); text(t, 'also'); }
  if (!m.moments && !m.fail) no('no result for a lost mission'); if (m.fail) { text(m.fail.text, 'fail'); if (!m.fail.text || !Object.keys(m.fail.cost || {}).length) no('fail: text and cost are necessary'); if (m.fail.next) to(m.fail.next, 'fail'); }
  const cs = m.steps.filter((x) => x.do === 'choose'); if (cs.length > 1) no('one choice for each mission');
  for (const o of cs.flatMap((x) => x.options)) { for (const k of Object.keys(o)) if (!EFFECTS.includes(k)) no(`option: no effect "${k}"`); text(o.then, 'then'); known(o.if, 'if'); if (!o.then) no(`option without a result: ${o.text}`); if (o.if && !o.why) no(`a closed option needs a reason: ${o.text}`); if (o.go) to(o.go, 'go'); if (o.ship && !isShip(o.ship)) no(`no ship "${o.ship}"`); for (const k of Object.keys(o.learn || {})) if (!SKILLS.includes(k)) no(`no skill "${k}"`); for (const k of Object.keys(o.gain || {})) if (!['money', 'crew', 'lives', 'standing'].includes(k)) no(`no gain "${k}"`); }
  if (cs.length && !cs[0].options.some((o) => !o.if)) no('every option has a condition');
  for (const [i, x] of m.steps.entries()) for (const [n, op, v] of x.until || []) if (!(n in MEASURES || n in MORE_MEASURES) || !OPS[op] || (n === 'hit' && !HITS.includes(v))) no(`step ${i + 1}: no measure ${n} ${op} ${v}`); else if (!sample(x.until)) no(`step ${i + 1}: the conditions can not be met together`);
  for (const [k, v] of Object.entries(m.many || {})) if (!roles.includes(k) || !(v > 1)) no(`many: ${k}`); for (const k of m.foes || []) if (!roles.includes(k)) no(`foes: ${k}`); for (const f of m.slips || []) if (!sample([f.when]) || !(f.back >= 0 && f.back < m.steps.filter((x) => x.until).length)) no(`slips: ${f.say}`);
  if (m.moments) { if (m.results?.length !== 3 || m.results.at(-1).from !== 0) no('a battle has three results, the last from 0'); for (const x of m.moments) if (!x.skill || !x.well || !x.badly || !sample([x.test])) no(`moment: ${x.moment}`); for (const r of m.results || []) if (!isShip(r.ship) || !(r.crew >= 0) || !r.text) no(`result: ${r.tier}`); }
  return out;
}
export { COSTS };
