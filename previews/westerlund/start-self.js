// The new game: your name, two traits, a job (six of them), a ship. Pure: data and rules, no drawing. The screen: new-game.js. The plan: docs/plans/2026-12-28-westerlund-new-game.md
//   let c = fresh(); c = called(c, 'Mara Voss'); c = trait(c, 'kind'); c = trait(c, 'curious'); c = live(c, 'tow'); c = sail(c, 'haul'); … every step gives a new c that is allowed
//   person(c) -> the same thing that person() of start-union.js gives, and `captain`, the name. So every scene of the sandbox can take it
//   A job brings its skills. Only 'custom' (Someone else) sets them: past(c, id), point(c, skill, n)
import { SKILLS, PERSON, GOOD, BAD, POINTS, DESIGNS, PEOPLE, STIPEND, LIVES as OLD, opposite, design, priceOf, shop, add, take } from './start-union.js';
import { PARTS } from './parts.js'; import { check, save, sheet } from './ship-rules.js';
export { SKILLS, PERSON, POINTS, STIPEND, PARTS, opposite, design, priceOf, shop, add, take, sheet };

// ---------- who asks. to: whom you tell your name. serve: how this faction asks for your job. Only the Union has jobs so far
const asks = (name, to, verb, the = 'the ') => ({ name, to, serve: `How do you ${verb} ${the}${name}?` });
export const ASK = {
  exu: asks('Extrasolar Union', 'President Rosa Caldby', 'serve'), gfd: asks('Golden Federation', 'the Emperor', 'obey'), spc: asks('Spacers Guild', 'the four families', 'work for'), jsn: asks('Jovian Systems Navy', 'the Council of Admirals', 'serve'), nmb: asks('No More Beyond', 'the Board', 'work for', ''),
  uic: asks('Ultramarine Combine', 'the Council', 'work with'), cng: asks('Congress', 'the Speaker', 'serve'), mma: asks('Reach', 'the Mother', 'follow'), asi: asks('Intelligence', 'the one mind', 'serve'),
};

// ---------- the jobs. good, bad: ids of start-union.js. gives, takes: the same two in the words of this job. points: its skills, eight points before what the past adds
export const LIVES = {
  officer: { name: 'Watch officer', gives: 'You did four years on the night watch. You’ll hear what a Congress ship carries before you leave the dock.', takes: 'The Navy won’t let you switch your beacon off. Everyone sees you coming.', good: 'intel', bad: 'beacon', ships: ['jackal', 'watch'], points: [2, 3, 1, 0, 1, 1] },
  volunteer: { name: 'Volunteer', gives: 'You grew up hauling freight, and your family put in 32,100 credits.', takes: 'Raiders burned your home port. You owe the Union money before you’ve even left the dock.', good: 'freight', bad: 'papers', ships: ['tranquility', 'ilmenite'], points: [1, 1, 3, 2, 0, 1] },
  surveyor: { name: 'Surveyor', gives: 'You’ve put 31 moons on the map. The Union pays you 2,500 credits for each new chart, up to eight.', takes: 'Somebody on the pay committee can’t stand you. Every order pays 5% less.', good: 'surveyor', bad: 'enemy', ships: ['explore', 'ilmenite'], points: [2, 1, 2, 0, 3, 0] },
  tow: { name: 'Tow captain', gives: 'You’ve brought broken ships home for nine years. Beat a ship and you keep one of its modules.', takes: 'Your back can’t take a hard burn anymore, so it’s harder to keep your distance in a fight.', good: 'prize', bad: 'wound', ships: ['haul', 'tranquility'], points: [2, 1, 4, 1, 0, 0] },
  delegate: { name: 'Delegate', gives: 'You voted against the war and lost, but you’ve still got friends. You can swap one order you don’t like.', takes: 'Your crew didn’t volunteer. On payday, each of them decides if they stay.', good: 'assembly', bad: 'pressed', ships: ['watch', 'explore'], points: [2, 1, 0, 1, 1, 3] },
  custom: { name: 'Someone else', good: null, bad: null, ships: ['fight', 'haul', 'explore', 'blank'], points: [2, 2, 1, 1, 1, 1] },
};
export const LIFE = Object.keys(LIVES);

// ---------- the past: what works in the game today, and when you notice it. Each word here is about something that a scene really does
export const RULE = {
  intel: { name: 'Naval intelligence', does: 'You know what a Congress ship carries before you leave the dock.' },
  freight: { name: 'Freight family', does: 'Your family put in 32,100 credits, and they taught you how to pack a hold.' },
  surveyor: { name: 'Licensed surveyor', does: 'The Union buys a chart of each new stretch of space you scan. 2,500 credits each, for up to eight charts.' },
  prize: { name: 'Prize rights', does: 'Beat a ship and you keep one of its modules. Everyone else has to hand them in.' },
  assembly: { name: 'Friends in the assembly', does: 'Don’t like your next order? You can swap it once.' },
  beacon: { name: 'Open beacon', does: 'The Navy won’t let you switch your beacon off. Everyone out there sees you coming.' },
  papers: { name: 'In debt', does: 'You owe the Union money before you’ve even left the dock.' },
  enemy: { name: 'An enemy in the assembly', does: 'Somebody on the pay committee can’t stand you. Every order pays 5% less.' },
  wound: { name: 'Old wound', does: 'Your back can’t take a hard burn anymore. In a fight, it’s harder to keep the distance you want.' },
  pressed: { name: 'Pressed crew', does: 'Your crew didn’t volunteer. On payday, each of them decides if they stay.' },
};
export const STRONG = ['intel', 'freight', 'surveyor', 'prize', 'assembly'], WEAK = ['beacon', 'papers', 'enemy', 'wound', 'pressed'];
const ALL = Object.fromEntries([...GOOD, ...BAD].map((s) => [s.id, s]));
export const partOf = (id) => ALL[id];

// ---------- the traits. they: who on your first crew likes it. does: what only this captain can do on the first order
export const LIKE = {
  bold: { does: 'You can leave six hours early, before anyone out there is ready for you.', they: 'Brandt, your gunner' }, curious: { does: 'You can stay on a strange signal and learn how it moves.', they: 'Lindqvist, on sensors' }, ruthless: { does: 'You can give a ship one minute to clear out, and some of them will.', they: 'Ruiz, your marine' },
  careful: { does: 'When an offer looks like a trap, you can say yes and load the guns first.', they: 'Osei, your pilot' }, disciplined: { does: 'You get your people back on board in 40% less time.', they: 'Castellan, your mate' }, kind: { does: 'People you pull out of a wreck trust you sooner.', they: 'Mwangi, your medic' },
};

// ---------- the skills: what n points do today
export const SAY = {
  captain: (n) => (n ? `When your crew plans a fight, it’s ${n * 15}% less of a guess.` : 'Your crew guesses a lot when it plans a fight.'),
  gunnery: (n) => (n ? `You get ${n * 6}% more time to line up a shot.` : 'You get no extra time to line up a shot.'),
  engineering: (n) => (n ? `Your ship cools ${n * 4}% faster, and you take wrecks apart ${n * 4}% faster.` : 'Your ship cools like any other.'),
  trade: (n) => (n ? `What you pull out of a wreck sells for ${n * 5}% more.` : 'You sell for whatever they offer.'),
  science: (n) => (n ? `Your sensors reach ${n * 4}% farther.` : 'Your sensors reach as far as anyone’s.'),
  diplomacy: (n) => (n >= 2 ? `You can try to talk a ship into leaving. It works ${Math.round((.15 + .13 * n) * 100)}% of the time.` : 'Nobody out there listens to you yet. That starts at 2.'),
};

// ---------- the ships. Two kinds come together here: a ready ship with its own hull, and a design of the ship builder
const READY = Object.assign({}, ...Object.values(OLD).map((l) => l.ships || {}));
export const SHIPS = {
  jackal: { name: 'Jackal', what: 'Gunboat. Railguns, a beam, missiles and 20 people.' }, watch: { name: 'Common Watch', what: 'Patrol ship. Railguns, a beam, missiles and 24 people.' }, tranquility: { name: 'Tranquility', what: 'An old frigate. Third owner, still shoots straight.' }, ilmenite: { name: 'Ilmenite', what: 'Mining ship. A cutter, a crane and flak. No gun.' },
  fight: { name: 'Second Watch', what: 'Built to fight. A railgun, a laser and nine missiles.' }, haul: { name: 'Long Haul', what: 'Built to carry. Two holds, a crane and a mining laser.' }, explore: { name: 'Far Look', what: 'Built to look. A lab and three sensors.' }, blank: { name: 'An empty hull', what: 'And your money. Build it yourself.' },
};
export const shipOf = (id) => READY[id] || (DESIGNS[id] && { ...DESIGNS[id], people: PEOPLE });
export const JOBS = { fight: 'A Congress ship that won’t leave', secure: 'Rare metal from a rock', explore: 'A relay that went quiet' };

// ---------- one captain in work. Every function gives a new one and never one that the rules do not allow
const list = (o) => SKILLS.map((k) => o[k]), dict = (l) => Object.fromEntries(SKILLS.map((k, i) => [k, l[i]])), sum = (o) => SKILLS.reduce((n, k) => n + o[k], 0);
export const fresh = () => ({ captain: '', person: [], life: null, good: [], bad: null, points: dict([0, 0, 0, 0, 0, 0]), ship: null, design: null, job: 'fight', mine: null });
export const called = (c, name) => ({ ...c, captain: String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 40) });
// a trait goes on, or off again. The third one pushes out the oldest, and its opposite always goes
export function trait(c, id) { if (!Object.hasOwn(LIKE, id)) return c; if (c.person.includes(id)) return { ...c, person: c.person.filter((p) => p !== id) }; return { ...c, person: [...c.person.filter((p) => p !== opposite(id)).slice(-1), id] }; }
// a job brings its past and its skills; the ship is the next choice. What the player made of "Someone else" is kept in `mine`
export function live(c, life) { if (!Object.hasOwn(LIVES, life) || life === c.life) return c; const L = LIVES[life], own = life === 'custom', m = c.mine; return fit({ ...c, life, good: own ? [...(m?.good || [])] : [L.good], bad: own ? m?.bad || null : L.bad, points: own && m ? { ...m.points } : dict(L.points), ship: null }); }
const keep = (c) => ({ ...c, mine: { good: [...c.good], bad: c.bad, points: { ...c.points } } });
export const bonus = (c, k) => [...c.good, c.bad].reduce((n, id) => n + (ALL[id]?.skill === k ? ALL[id].n : 0), 0);
// how many points of the player fit into a skill: 4, or less where the past already gives some
export const room = (c, k) => Math.min(POINTS.one, POINTS.most - Math.max(0, bonus(c, k)));
export const left = (c) => POINTS.all - sum(c.points);
export const skills = (c) => dict(SKILLS.map((k) => Math.max(0, Math.min(POINTS.most, c.points[k] + bonus(c, k)))));
// n points in one skill. When none are left, they come out of the skill that has the most
export function point(c, k, n) {
  const p = { ...c.points }, b = bonus(c, k); if (!SKILLS.includes(k) || c.life !== 'custom') return c; p[k] = Math.max(0, Math.min(room(c, k), Math.round(n) || 0)); if (p[k] && p[k] + b <= 0) p[k] = p[k] > c.points[k] ? 1 - b : 0; /* a burden eats the first point, so the first step is two */ if (p[k] === c.points[k]) return c;
  while (sum(p) > POINTS.all) p[SKILLS.filter((q) => q !== k).sort((a, z) => p[z] - p[a])[0]]--; return keep(fit({ ...c, points: p }, k));
}
// after a change: points that a skill cannot take, or that a burden eats whole, go to the skill that has the least. keep: the skill that the player just set
function fit(c, keep) { const p = { ...c.points }, give = (k) => { p[k]--; const q = SKILLS.filter((x) => x !== k && x !== keep && p[x] < room(c, x) && p[x] + 1 + bonus(c, x) > 0).sort((a, b) => p[a] - p[b])[0]; if (q) p[q]++; }; for (const k of SKILLS) { while (p[k] > room(c, k)) give(k); if (p[k] + bonus(c, k) <= 0) while (p[k] > 0) give(k); } return { ...c, points: p }; }
// the past of "Someone else": two strengths and one burden. A press on what is on takes it off, and the third strength pushes out the oldest
export function past(c, id) { if (c.life !== 'custom') return c; const on = c.good.includes(id); if (STRONG.includes(id)) return keep(fit({ ...c, good: on ? c.good.filter((x) => x !== id) : [...c.good.slice(-1), id] })); return WEAK.includes(id) ? keep(fit({ ...c, bad: c.bad === id ? null : id })) : c; }
export const sail = (c, id) => (LIVES[c.life]?.ships.includes(id) ? { ...c, ship: id, design: id === 'blank' ? c.design || design('blank') : c.design } : c);
export const build = (c, id) => { const d = c.ship === 'blank' && shop(c).includes(id) && add(c.design || design('blank'), id); return d ? { ...c, design: d } : c; };
export const strip = (c, id) => { const i = c.design ? c.design.parts.findLastIndex(([p]) => p === id) : -1; return i < 0 ? c : { ...c, design: take(c.design, i) }; };
export const order = (c, id) => (JOBS[id] ? { ...c, job: id } : c);

// ---------- money
export const stipend = (c) => Math.round(STIPEND * (1 + [...c.good, c.bad].reduce((n, id) => n + (ALL[id]?.mods.stipend || 0), 0)));
const hullOf = (c) => (!c.ship ? null : c.ship === 'blank' ? c.design || design('blank') : READY[c.ship] ? null : design(c.ship));
export const cost = (c) => { const d = hullOf(c); return d ? priceOf(d) : STIPEND; };

// what the first scene gets. The same fields as person() of start-union.js, with `life` for the new jobs too, and `captain`
export function person(c) {
  const faults = [], no = (step, text) => faults.push({ step, text }), l = [...c.good, c.bad].map((id) => ALL[id]).filter(Boolean), d = hullOf(c); let ship = null, job = c.job;
  if (!c.captain) no('name', 'What’s your name?');
  if (c.person.length !== 2) no('person', 'Pick two sides of yourself.'); if (!c.life) no('life', 'Pick a job.'); else if (l.length !== c.good.length + 1 || c.good.length !== (c.life === 'custom' ? 2 : 1)) no('past', 'Pick two good things and one bad one.'); if (left(c) > 0) no('points', `You’ve still got ${left(c)} ${left(c) === 1 ? 'point' : 'points'} to spend.`);
  if (!LIVES[c.life]?.ships.includes(c.ship)) no('ship', 'Pick a ship.'); else if (!d) { ship = { id: c.ship, ...READY[c.ship] }; job = ship.job; } else {
    const D = DESIGNS[c.ship], q = check(sheet(d)), over = cost(c) - stipend(c); ship = { id: c.ship, name: c.ship === 'blank' ? 'Your ship' : D.name, design: d, ...(D.look && { look: D.look }), line: save(d), people: PEOPLE, tonnes: Math.round(q.n.tonnes) }; job = D.job || c.job;
    if (!q.ok) no('ship', q.faults[0].say); if (c.ship === 'blank' && over > 0) no('ship', `You’re ${over.toLocaleString('en')} credits over.`); if (c.ship === 'blank' && q.ok && q.n.beds < PEOPLE) no('ship', `${PEOPLE} people are coming with you, and you’ve got ${q.n.beds} beds.`);
  }
  const rest = stipend(c) - cost(c), mods = Object.assign({}, ...l.map((s) => s.mods)); mods.listen = l.reduce((n, s) => n * (s.mods.listen || 1), 1);
  return { ok: !faults.length, faults, skills: skills(c), money: Math.max(0, rest) + 5000, debt: Math.max(0, -rest) + (mods.owes ? Math.round(STIPEND * .1) : 0), rules: l.map((s) => ({ name: RULE[s.id].name, rule: RULE[s.id].does, now: true, small: s.small, bad: s.n < 0 })), mods, ship, job, person: [...c.person], life: c.life, captain: c.captain };
}

// a saved captain. Every field is looked at, and a wrong one becomes that of the life
export function mend(o) {
  let c = fresh(); if (!o || typeof o !== 'object') return c; const some = (l, n, T) => (Array.isArray(l) ? [...new Set(l)].filter((x) => T.includes(x)).slice(0, n) : []), pts = (p) => (p && SKILLS.every((k) => Number.isInteger(p[k]) && p[k] >= 0 && p[k] <= POINTS.one) && sum(p) <= POINTS.all ? dict(list(p)) : null);
  if (typeof o.captain === 'string') c = called(c, o.captain); for (const id of some(o.person, 2, Object.keys(LIKE))) c = trait(c, id); const m = o.mine; if (m && typeof m === 'object') c.mine = { good: some(m.good, 2, STRONG), bad: WEAK.includes(m.bad) ? m.bad : null, points: pts(m.points) || dict(LIVES.custom.points) };
  if (typeof o.life === 'string') c = live(c, o.life); if (Object.hasOwn(JOBS, String(o.job))) c.job = o.job; if (c.life && LIVES[c.life].ships.includes(o.ship)) c.ship = o.ship;
  if (Array.isArray(o.design?.parts)) try { const d = { ...design('blank'), parts: o.design.parts.map(([id, x, t]) => [id, x, t]) }; if (d.parts.every(([id, x, t]) => shop(c).includes(id) && Number.isInteger(x) && Number.isInteger(t))) { sheet(d); c.design = d; } } catch { /* a new hull */ } return c;
}
