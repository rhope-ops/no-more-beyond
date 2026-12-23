// The rules of a holding. Pure: no world is changed here, and no dice are thrown. The world: join-holdings.js, the numbers: hold-data.js
import { GANG, STYLE, RECIPE, DAY } from './build-data.js';
import { will } from './staff.js';
import { content, base, parse } from './game-hex.js';
import { share } from './game-stars.js';
import { KINDS, GROUND, DIG, ASSEMBLE, EAT, FORCE, LIMIT, ASKS } from './hold-data.js';
export const sum = (l, f) => l.reduce((n, q) => n + f(q), 0), clip = (n, a, b) => Math.max(a, Math.min(b, n)), goods = (o) => Object.entries(o).filter(([, kg]) => kg > 1e-6);
// what lies in a hex: { rock, kg } or null. It follows from the seed, so to look again gives the same answer
export function ground(w, k) { const c = content(w, k).kind, G = GROUND[GROUND[c] ? c : base(w, k).kind]; if (!G) return null; const B = w.systems[parse(k).y].bodies[parse(k).b], rich = clip((G[0] === 'ore' ? B.metal : B.ice) || .5, .5, 1.5); return { rock: G[0], kg: Math.round((G[1] + (G[2] - G[1]) * share(`${w.systems[parse(k).y].seed}/${k}/hold`)) * rich) }; }
// what the people do together, in people of usual skill. Who is in bed does not count
export const hands = (crew) => sum([...crew.id.keys()].filter((i) => crew.fit(i)), (i) => (.7 + .1 * crew.skill(i)) * will(crew, i));
export const labour = (crew, need) => Math.min(1.3, hands(crew) / need); // against the number for full work
// days of work of one person for these goods. Plate goes by the gang of the building simulation, the rest is put in by hand
export const toil = (need) => (need.plate || 0) / (GANG.place / GANG.people * DAY) + ((need.parts || 0) + (need.electronics || 0)) / ASSEMBLE;
export const pace = (f) => STYLE[f]?.place ?? 1;
export const part = (need, k) => Object.fromEntries(goods(need).map(([g, kg]) => [g, Math.round(kg * k)]));
// what comes out of rock. The rest is slag
export const smelt = (rock, kg) => Object.fromEntries(Object.entries(RECIPE[rock]).filter(([g]) => g !== 'slag').map(([g, q]) => [g, kg * q * DIG.yield]));
export const eats = (n, days) => Object.fromEntries(Object.entries(EAT).map(([g, kg]) => [g, kg * n * days]));
export const full = (H, store) => sum(Object.values(store), (kg) => kg) / KINDS[H.what].store;
// days until the people have nothing to eat or to breathe
export const lasts = (n, store) => (n ? Math.floor(Math.min(...Object.entries(EAT).map(([g, kg]) => (store[g] || 0) / (kg * n)))) : null);
export const most = (command) => clip(LIMIT.first + Math.floor(Math.max(0, (command ?? 2) - 2)), LIMIT.first, LIMIT.most);
export const defence = (H, crew) => sum([...crew.id.keys()], (i) => (crew.fit(i) ? FORCE.person : 0)) + (H.arms ? FORCE.armed * H.hp : 0);
export const demand = (worth, money) => Math.round(clip(Math.min(worth * ASKS.share + ASKS.least, Math.max(ASKS.least, money * .4)), ASKS.least, ASKS.most));
