// The new game of the Union on one screen: six lives, two traits, eight points, a first ship. Pure: data and rules, no drawing. The screen: new-game.js. The plan: docs/plans/2026-12-28-westerlund-new-game.md
//   let c = fresh('officer'); c = live(c, 'tow'); c = trait(c, 'kind'); c = point(c, 'trade', 3); … every step gives a new c that is whole and allowed
//   person(c) -> the same thing that person() of start-union.js gives, so every scene of the sandbox can take it
//   does(k, n), LIKE, RULE: what a skill, a trait and a part of the past do today, in words. start-self.test.mjs compares the numbers in them with the scenes
import { SKILLS, PERSON, GOOD, BAD, POINTS, DESIGNS, PEOPLE, STIPEND, LIVES as OLD, opposite, design, priceOf, shop, add, take } from './start-union.js';
import { PARTS } from './parts.js'; import { check, save, sheet } from './ship-rules.js';
export { SKILLS, PERSON, POINTS, STIPEND, PARTS, opposite, design, priceOf, shop, add, take, sheet };

// ---------- the lives. good, bad: ids of start-union.js. ships: the first one is the ship of this life. says: who you were. now: why you fly today
export const LIVES = {
  officer: { name: 'Officer of the watch', says: 'Four years on the night watch, looking at other people’s ships. This morning they gave you one.', good: 'intel', bad: 'beacon', ships: ['jackal', 'watch'], person: ['bold', 'disciplined'], points: [2, 3, 1, 0, 1, 1] },
  volunteer: { name: 'The volunteer', says: 'You hauled freight until raiders burned your home port. That night you packed one bag and signed up.', good: 'freight', bad: 'papers', ships: ['tranquility', 'ilmenite'], person: ['careful', 'kind'], points: [1, 1, 3, 2, 0, 1] },
  surveyor: { name: 'The surveyor', says: 'You’ve put 31 moons on the map, mostly alone. You named the last one after somebody, and the assembly hated it.', good: 'surveyor', bad: 'enemy', ships: ['explore', 'ilmenite'], person: ['curious', 'careful'], points: [2, 1, 2, 0, 3, 0] },
  tow: { name: 'The tow captain', says: 'When a Union ship breaks, somebody has to go and get it. For nine years that was you.', good: 'prize', bad: 'wound', ships: ['haul', 'tranquility'], person: ['disciplined', 'kind'], points: [2, 1, 4, 1, 0, 0] },
  delegate: { name: 'The delegate', says: 'You stood up in the assembly and voted against the war. You lost. So now you’re going out there yourself.', good: 'assembly', bad: 'pressed', ships: ['watch', 'explore'], person: ['ruthless', 'curious'], points: [2, 1, 0, 1, 1, 3] },
  custom: { name: 'Someone else', says: 'The suit’s been hanging here for a month. Nobody’s come to ask for it. Who are you?', good: null, bad: null, ships: ['fight', 'haul', 'explore', 'blank'], person: ['bold', 'curious'], points: [2, 2, 1, 1, 1, 1] },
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

// ---------- the traits. they: who on your first crew likes it. does: what only this captain can do on the first order (a function takes the skill in Diplomacy)
export const LIKE = {
  bold: { does: 'You can leave six hours early, before anyone out there is ready for you.', they: 'Brandt, your gunner' }, curious: { does: 'You can stay on a strange signal and learn how it moves.', they: 'Lindqvist, on sensors' }, ruthless: { does: (n) => `You can give a ship one minute to clear out. It works ${40 + n * 8}% of the time.`, they: 'Ruiz, your marine' },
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
export function fresh(life = 'officer') { const L = LIVES[life]; return { life, person: [...L.person], good: L.good ? [L.good] : ['intel', 'prize'], bad: L.bad || 'wound', points: dict(L.points), ship: L.ships[0], design: null, job: 'fight', name: '', own: false, mine: null }; }
// Another life. What the player changed by hand stays; what nobody touched becomes that of the new life
export function live(c, life) { if (!LIVES[life] || life === c.life) return c; const n = fresh(life), o = { ...n, design: c.design, job: c.job, name: c.name, own: c.own, mine: c.mine }; if (c.own) { o.person = [...c.person]; o.points = { ...c.points }; } if (life === 'custom' && c.mine) Object.assign(o, { good: [...c.mine.good], bad: c.mine.bad }); else if (life === 'custom') { const was = LIVES[c.life]; o.good = [was.good, STRONG.find((id) => id !== was.good)]; o.bad = was.bad; } return fit(o); }
// a trait goes on. The third one pushes out the oldest, and its opposite always goes
export function trait(c, id) { if (c.person.includes(id) || !LIKE[id]) return c; const rest = c.person.filter((p) => p !== opposite(id)); return { ...c, own: true, person: [...rest.slice(-1), id] }; }
export const bonus = (c, k) => [...c.good, c.bad].reduce((n, id) => n + (ALL[id]?.skill === k ? ALL[id].n : 0), 0);
// how many points of the player fit into a skill: 4, or less where the past already gives some
export const room = (c, k) => Math.min(POINTS.one, POINTS.most - Math.max(0, bonus(c, k)));
export const left = (c) => POINTS.all - sum(c.points);
export const skills = (c) => dict(SKILLS.map((k) => Math.max(0, Math.min(POINTS.most, c.points[k] + bonus(c, k)))));
// n points in one skill. When none are left, they come out of the skill that has the most
export function point(c, k, n) {
  const p = { ...c.points }, b = bonus(c, k); if (!SKILLS.includes(k)) return c; p[k] = Math.max(0, Math.min(room(c, k), Math.round(n) || 0)); if (p[k] && p[k] + b <= 0) p[k] = p[k] > c.points[k] ? 1 - b : 0; /* a burden eats the first point, so the first step is two */ if (p[k] === c.points[k]) return c;
  while (sum(p) > POINTS.all) p[SKILLS.filter((q) => q !== k).sort((a, z) => p[z] - p[a])[0]]--; return fit({ ...c, own: true, points: p }, k);
}
// after a change: points that a skill cannot take, or that a burden eats whole, go to the skill that has the least. keep: the skill that the player just set
function fit(c, keep) { const p = { ...c.points }, give = (k) => { p[k]--; const q = SKILLS.filter((x) => x !== k && x !== keep && p[x] < room(c, x) && p[x] + 1 + bonus(c, x) > 0).sort((a, b) => p[a] - p[b])[0]; if (q) p[q]++; }; for (const k of SKILLS) { while (p[k] > room(c, k)) give(k); if (p[k] + bonus(c, k) <= 0) while (p[k] > 0) give(k); } return { ...c, points: p }; }
// the past of a custom life: the third strength pushes out the oldest, one burden stands
export function past(c, id) { if (c.life !== 'custom' || c.good.includes(id) || c.bad === id) return c; const n = STRONG.includes(id) ? { ...c, good: [c.good[1], id] } : WEAK.includes(id) ? { ...c, bad: id } : c; return fit({ ...n, mine: { good: [...n.good], bad: n.bad } }); }
export const sail = (c, id) => (LIVES[c.life].ships.includes(id) ? { ...c, ship: id, design: id === 'blank' ? c.design || design('blank') : c.design } : c);
export const build = (c, id) => { const d = c.ship === 'blank' && shop(c).includes(id) && add(c.design || design('blank'), id); return d ? { ...c, design: d } : c; };
export const strip = (c, id) => { const i = c.design ? c.design.parts.findLastIndex(([p]) => p === id) : -1; return i < 0 ? c : { ...c, design: take(c.design, i) }; };
export const order = (c, id) => (JOBS[id] ? { ...c, job: id } : c);

// ---------- money
export const stipend = (c) => Math.round(STIPEND * (1 + [...c.good, c.bad].reduce((n, id) => n + (ALL[id]?.mods.stipend || 0), 0)));
const hullOf = (c) => (c.ship === 'blank' ? c.design || design('blank') : READY[c.ship] ? null : design(c.ship));
export const cost = (c) => { const d = hullOf(c); return d ? priceOf(d) : STIPEND; };

// what the first scene gets. The same fields as person() of start-union.js, with `life` for the new lives too
export function person(c) {
  const faults = [], no = (step, text) => faults.push({ step, text }), l = [...c.good, c.bad].map((id) => ALL[id]).filter(Boolean), d = hullOf(c), S = SHIPS[c.ship]; let ship = null, job = c.job;
  if (c.person.length !== 2) no('person', 'Pick two sides of yourself.'); if (l.length !== c.good.length + 1 || c.good.length !== (c.life === 'custom' ? 2 : 1)) no('past', 'Pick two good things and one bad one.'); if (left(c) > 0) no('points', `You’ve still got ${left(c)} ${left(c) === 1 ? 'point' : 'points'} to spend.`);
  if (!LIVES[c.life].ships.includes(c.ship)) no('ship', 'Pick a ship.'); else if (!d) { ship = { id: c.ship, ...READY[c.ship] }; job = ship.job; } else {
    const D = DESIGNS[c.ship], q = check(sheet(d)), over = cost(c) - stipend(c); ship = { id: c.ship, name: c.ship === 'blank' ? c.name || 'Your ship' : D.name, design: d, ...(D.look && { look: D.look }), line: save(d), people: PEOPLE, tonnes: Math.round(q.n.tonnes) }; job = D.job || c.job;
    if (!q.ok) no('ship', q.faults[0].say); if (c.ship === 'blank' && over > 0) no('ship', `You’re ${over.toLocaleString('en')} credits over.`); if (c.ship === 'blank' && q.ok && q.n.beds < PEOPLE) no('ship', `${PEOPLE} people are coming with you, and you’ve got ${q.n.beds} beds.`);
  }
  const rest = stipend(c) - cost(c), mods = Object.assign({}, ...l.map((s) => s.mods)); mods.listen = l.reduce((n, s) => n * (s.mods.listen || 1), 1);
  return { ok: !faults.length, faults, skills: skills(c), money: Math.max(0, rest) + 5000, debt: Math.max(0, -rest) + (mods.owes ? Math.round(STIPEND * .1) : 0), rules: l.map((s) => ({ name: RULE[s.id].name, rule: RULE[s.id].does, now: true, small: s.small, bad: s.n < 0 })), mods, ship, job, person: [...c.person], life: c.life };
}

// a saved captain. Every field is looked at, and a wrong one becomes that of the life
export function mend(o) {
  const life = LIVES[o?.life] ? o.life : 'officer', c = fresh(life); if (!o || typeof o !== 'object') return c; const two = (l, ok) => Array.isArray(l) && l.length === 2 && l[0] !== l[1] && l.every((x) => typeof x === 'string' && ok(x)); c.own = o.own === true;
  if (two(o.mine?.good, (x) => STRONG.includes(x)) && WEAK.includes(o.mine.bad)) c.mine = { good: [...o.mine.good], bad: o.mine.bad };
  if (two(o.person, (x) => !!Object.hasOwn(LIKE, x)) && opposite(o.person[0]) !== o.person[1]) c.person = [...o.person]; if (life === 'custom') { if (two(o.good, (x) => STRONG.includes(x))) c.good = [...o.good]; if (WEAK.includes(o.bad)) c.bad = o.bad; }
  if (SKILLS.every((k) => Number.isInteger(o.points?.[k]) && o.points[k] >= 0 && o.points[k] <= POINTS.one) && sum(o.points) <= POINTS.all) c.points = dict(list(o.points)); if (LIVES[life].ships.includes(o.ship)) c.ship = o.ship; if (Object.hasOwn(JOBS, String(o.job))) c.job = o.job; if (typeof o.name === 'string') c.name = o.name.slice(0, 24);
  if (Array.isArray(o.design?.parts)) try { const d = { ...design('blank'), parts: o.design.parts.map(([id, x, t]) => [id, x, t]) }; if (d.parts.every(([id, x, t]) => shop(c).includes(id) && Number.isInteger(x) && Number.isInteger(t))) { sheet(d); c.design = d; } } catch { /* a new hull */ } return fit(c);
}
