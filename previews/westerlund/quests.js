// Quests as data. A quest written by hand and a quest from a template have the same shape and use the same code: roles are searches over tags (tags.js), and cast() finds who plays them.
// All quests, pay and numbers here are samples. No three.js here.
// quest: { id, title, by: 'hand' | 'template', needs: { role: search }, links: [[role, relation, role]], steps: [{ do, role, to?, goods?, count?, days?, text }], lost: { role: { text, then } }, pay }
//   count, days, pay   a number, or [low, high] for a template. goods: one word, or a list
//   lost.then          'fail', 'skip' (the quest goes on without that role) or a step number
//   options            of a choose step: [{ text, cost, gain? }]. Every option costs something. COSTS says what each word means
//                      later: { days, text, cost } is a cost that the player learns only `days` days after that choice
//   reward             { crew: 'demi-mind' }: a crew member that nobody can hire (KEEPER in demi-lore.js). pay stays a number
//   faction            of a hand-made quest: whose voice it is. frame: of a template, the kind of state it uses
//   text               {+1000}: credits that the player gets, told as sums() says it (a world with sums: true keeps it, for who knows the pay of the player). {role} {role.at} (the place it is at) {goods} {count} {days} {pay}
// world: { seed, things: [...], standing: { 'gfd|exu': 'war' } }
import { VOCAB, parse, fits, now, describe } from './tags.js';
import { HAND } from './quests-hand.js';
import { FRAMES } from './quests-frames.js';
import { DEMI } from './quests-demi.js';
export const REWARDS = { crew: ['demi-mind'] };
import { RUN_FRAMES } from './quests-run.js';
export const VERBS = ['go', 'talk', 'carry', 'mine', 'salvage', 'tow', 'scan', 'guard', 'disable', 'destroy', 'board', 'wait', 'choose'];
const faction = (t) => [...now(t)].find((x) => x.startsWith('faction:'))?.slice(8), at = (t) => (now(t).has('kind:place') ? t.id : t.place);
export const COSTS = { money: 'credits paid or given up', crew: 'people of your crew lost', lives: 'other people lost', hull: 'per cent of your hull', days: 'days lost', load: 'containers lost', bond: 'a role that does not deal with you again', standing: '{ faction: change below 0 }' };
export const standing = (w, a, b) => (!a || !b ? 'none' : a === b ? 'own' : w.standing[`${a}|${b}`] || w.standing[`${b}|${a}`] || 'none');
export const RELATIONS = {
  at: (w, a, b) => at(a) === b.id, near: (w, a, b) => at(a) === at(b), away: (w, a, b) => at(a) !== at(b),
  own: (w, a, b) => faction(a) !== undefined && faction(a) === faction(b), other: (w, a, b) => faction(a) !== faction(b), enemy: (w, a, b) => standing(w, faction(a), faction(b)) === 'war', trades: (w, a, b) => ['own', 'trade'].includes(standing(w, faction(a), faction(b))),
};
export const random = (seed) => { let s = 2166136261; for (const c of String(seed)) s = Math.imul(s ^ c.charCodeAt(0), 16777619); return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const mix = (l, r) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };

// every mistake that a writer can make, as text
export function faults(q) {
  const out = [], roles = Object.keys(q.needs || {}), role = (r, where) => { if (!roles.includes(r)) out.push(`${where}: no role "${r}"`); };
  if (!q.id || !q.title || !roles.length || !q.steps?.length) out.push('id, title, needs and steps are necessary');
  for (const [r, s] of Object.entries(q.needs || {})) try { parse(s); } catch (e) { out.push(`${r}: ${e.message}`); }
  for (const [a, rel, b] of q.links || []) { role(a, 'links'); role(b, 'links'); if (!RELATIONS[rel]) out.push(`links: no relation "${rel}"`); }
  (q.steps || []).forEach((s, i) => { const w = `step ${i + 1}`; if (!VERBS.includes(s.do)) out.push(`${w}: no verb "${s.do}"`); role(s.role, w); if (s.to) role(s.to, w); if (!s.text) out.push(`${w}: no text`); for (const g of [s.goods || []].flat()) if (!VOCAB.goods.includes(g)) out.push(`${w}: no goods "${g}"`);
    for (const [, k, dot] of (s.text || '').matchAll(/\{(\w+)(\.at)?\}/g)) if (dot || !['goods', 'count', 'days', 'pay'].includes(k)) role(k, `${w}, text`); else if (k !== 'pay' && s[k] === undefined) out.push(`${w}, text: {${k}} has no value`); });
  (q.steps || []).forEach((s, i) => {
    if (s.do !== 'choose') return; const w = `step ${i + 1}`, o = s.options || []; if (o.length < 2) out.push(`${w}: a choice needs 2 options`);
    for (const x of o) { const c = Object.entries(x.cost || {}), later = x.later; if (!x.text || !c.length) out.push(`${w}: each option needs text and a cost`); if (later && !(later.days > 0 && later.text && Object.keys(later.cost || {}).length)) out.push(`${w}: a later cost needs days, text and a cost`);
      for (const [k, v] of [...c, ...Object.entries(later?.cost || {})]) if (!COSTS[k]) out.push(`${w}: no cost "${k}"`); else if (k === 'bond') role(v, w); else if (k === 'standing') { if (!Object.keys(v).length || !Object.entries(v).every(([f, n]) => VOCAB.faction.includes(f) && n < 0)) out.push(`${w}: standing is { faction: below 0 }`); } else if (!(v > 0)) out.push(`${w}: ${k} must be above 0`);
      for (const [, k] of `${x.text || ''} ${later?.text || ''}`.matchAll(/\{(\w+)(?:\.at)?\}/g)) role(k, `${w}, option`); }
  });
  if (q.reward && !(Object.keys(q.reward).join() === 'crew' && REWARDS.crew.includes(q.reward.crew))) out.push('reward: { crew: one of REWARDS.crew }');
  for (const r of roles) if (!/kind:place/.test(q.needs[r]) && !q.lost?.[r]) out.push(`lost: nothing says what happens when "${r}" is gone`);
  for (const [r, l] of Object.entries(q.lost || {})) { role(r, 'lost'); if (!l.text || !(l.then === 'fail' || l.then === 'skip' || (Number.isInteger(l.then) && l.then >= 1 && l.then <= q.steps.length))) out.push(`lost, ${r}: text and then ('fail', 'skip' or a step number) are necessary`); }
  if ((q.steps || []).filter((s) => (s.do === 'carry' || s.do === 'tow') && s.to).length > 1) out.push('steps: at most one carry or tow step');
  return out;
}

// Fills each role with a different thing: { ok: true, cast } or { ok: false, why }. It tries every combination that the links allow, so a "no" is true
export function cast(q, world, seed = 0) {
  const r = random(`${q.id}/${world.seed}/${seed}`), roles = Object.keys(q.needs), links = q.links || [], can = {}, things = [...world.things].sort((a, b) => (a.id < b.id ? -1 : 1));
  for (const k of roles) { can[k] = things.filter((t) => fits(t, q.needs[k])); if (!can[k].length) return { ok: false, why: `Nobody in this system can be the ${k} (${q.needs[k]}).` }; }
  for (let go = true; go;) { go = false; for (const [a, rel, b] of links) { const R = RELATIONS[rel], A = can[a].filter((x) => can[b].some((y) => x !== y && R(world, x, y))), B = can[b].filter((y) => A.some((x) => x !== y && R(world, x, y))); if (A.length < can[a].length || B.length < can[b].length) go = true; can[a] = A; can[b] = B; if (!A.length) return { ok: false, why: `No ${a} and ${b} with the relation "${rel}".` }; } }
  for (const k of roles) can[k] = mix(can[k], r); const order = [], got = {}, tied = (k) => links.filter(([a, , b]) => (a === k && order.includes(b)) || (b === k && order.includes(a))).length;
  while (order.length < roles.length) order.push(roles.filter((k) => !order.includes(k)).sort((a, b) => tied(b) - tied(a) || can[a].length - can[b].length || (a < b ? -1 : 1))[0]);
  const put = (i) => { if (i === order.length) return true; const k = order[i]; for (const t of can[k]) { if (Object.values(got).includes(t)) continue; got[k] = t; if (links.every(([a, rel, b]) => !(got[a] && got[b]) || (a !== k && b !== k) || RELATIONS[rel](world, got[a], got[b])) && put(i + 1)) return true; delete got[k]; } return false; };
  return put(0) ? { ok: true, cast: Object.fromEntries(roles.map((k) => [k, got[k]])) } : { ok: false, why: 'Each role has somebody, but not all at the same time.' };
}

// the text says what the player gets, not what the quest is worth: earn(cr) is the same function that pays it (earned() in backgrounds.js)
export const sums = (text, earn) => text.replace(/\{\+(\d+)\}/g, (_, n) => earn(+n).toLocaleString('en-US'));
// A quest with its cast and its numbers, ready to show
export function make(q, world, seed = 0) {
  const c = cast(q, world, seed); if (!c.ok) return c; const r = random(`${q.id}/${world.seed}/${seed}/numbers`), num = (v) => (Array.isArray(v) ? v[0] + Math.round(r() * (v[1] - v[0])) : v), pay = q.pay === undefined ? 0 : Math.round(num(q.pay) / 100) * 100;
  const place = (t) => world.things.find((x) => x.id === at(t))?.name || 'open space', say = (text, s = {}) => (world.sums ? text : sums(text, (n) => n)).replace(/\{(\w+)(\.at)?\}/g, (_, k, dot) => (dot ? place(c.cast[k]) : k === 'pay' ? pay.toLocaleString('en-US') : k === 'goods' ? { xenotech: 'Xenoform parts', parts: 'machine parts', supplies: 'crew supplies', raremetal: 'rare metals', gas: 'gas', electronics: 'electronics', salvage: 'salvaged technology' }[s.goods] || s.goods : ['count', 'days'].includes(k) ? s[k].toLocaleString('en-US') : c.cast[k].name));
  const named = (cost) => ({ ...cost, ...(cost.bond && { bond: c.cast[cost.bond].name }) });
  const steps = q.steps.map((s) => { const z = { ...s }; for (const k of ['count', 'days']) if (k in s) z[k] = num(s[k]); if (s.goods) z.goods = [s.goods].flat()[Math.floor(r() * [s.goods].flat().length)]; const same = q.steps.findIndex((x) => x !== s && x.goods === s.goods && s.goods); return { ...z, same }; });
  steps.forEach((s, i) => { if (s.same >= 0 && s.same < i) { s.goods = steps[s.same].goods; if (q.steps[s.same].count === q.steps[i].count || String(q.steps[s.same].count) === String(q.steps[i].count)) s.count = steps[s.same].count; } delete s.same; s.text = say(q.steps[i].text, s); if (s.options) s.options = s.options.map((o) => ({ ...o, text: say(o.text), cost: named(o.cost), ...(o.later && { later: { ...o.later, text: say(o.later.text), cost: named(o.later.cost) } }) })); }); // the same goods in two steps are the same load
  return { ok: true, ...(q.reward && { reward: { ...q.reward } }), id: q.id, by: q.by, title: say(q.title), cast: c.cast, steps, pay, lost: Object.fromEntries(Object.entries(q.lost || {}).map(([k, l]) => [k, { ...l, text: say(l.text) }])) };
}
// What the player can be offered in this world now: hand-made quests that fit first, then `n` from the templates
export function offers(world, n = 4, seed = 0) { const hand = [], gen = [], r = random(`${world.seed}/${seed}/offers`); for (const q of QUESTS.filter((x) => x.by === 'hand')) { const m = make(q, world, seed); if (m.ok) hand.push(m); } for (const q of mix(QUESTS.filter((x) => x.by === 'template'), r)) { if (gen.length >= n) break; const m = make(q, world, seed); if (m.ok) gen.push(m); } return [...hand, ...gen]; }
// What happens to a quest that runs when a thing is gone
export const gone = (m, id) => { const k = Object.keys(m.cast).find((x) => m.cast[x].id === id); return k ? { role: k, ...m.lost[k] } : null; };
// Plays a quest to its end, as a screen does. choose(step) gives the number of the option; lost(number of the step) gives a role that is gone now, or nothing
export function play(m, { choose = () => 0, lost = () => null } = {}) {
  const gone = new Set(), costs = [], later = [], seen = []; let i = 0;
  while (i < m.steps.length) {
    const role = lost(i);
    if (role && !gone.has(role) && m.lost[role]) { const { then, text } = m.lost[role]; gone.add(role); seen.push(text); if (then === 'fail') return { done: false, pay: 0, costs, later, seen }; if (then !== 'skip') { i = then - 1; continue; } }
    const s = m.steps[i++]; if (gone.has(s.role) || gone.has(s.to)) continue;
    seen.push(s.text); if (s.do !== 'choose') continue; const o = s.options[choose(s)]; costs.push(o.cost); if (o.later) later.push(o.later);
  }
  return { done: true, pay: m.pay, ...(m.reward && { reward: m.reward }), costs, later, seen };
}
export { describe };
export const QUESTS = [...HAND, ...DEMI, ...FRAMES, ...RUN_FRAMES];
