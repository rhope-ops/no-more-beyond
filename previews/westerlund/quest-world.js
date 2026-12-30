// An invented star system to try quests in, until the war simulation makes the real one. The same seed gives the same system. Every model comes from content.js, every place from the generator.
import { CONTENT } from './content.js';
import { place, placeTags } from './space-gen.js';
import { change, wreck, now } from './tags.js';
import { random } from './quests.js';
import { ruin } from './demi-form.js';
const F = ['spc', 'exu', 'jsn', 'nmb', 'gfd', 'mma', 'cng', 'uic', 'asi'], WAR = { 'uic|mma': .3, 'uic|asi': .25, 'uic|nmb': .02, 'uic|gfd': .03, 'uic|exu': .03, 'asi|spc': .45, 'asi|exu': .5, 'asi|jsn': .5, 'asi|nmb': .4, 'asi|gfd': .55, 'asi|cng': .4, 'asi|mma': .6, 'gfd|cng': .15, 'exu|cng': .15, 'jsn|cng': .05, 'nmb|cng': .02, 'spc|cng': .02, 'gfd|exu': .9, 'gfd|jsn': .35, 'exu|jsn': .2, 'spc|gfd': .1, 'spc|exu': .1, 'nmb|gfd': .05, 'nmb|exu': .05, 'nmb|jsn': .05, 'spc|jsn': .02, 'spc|nmb': .02 }, NAMES = ['Ansa', 'Bei', 'Corin', 'Dell', 'Esme', 'Farid', 'Gale', 'Hanne', 'Ilya', 'Jun', 'Kesh', 'Lune', 'Mirre', 'Noor', 'Oda', 'Pell', 'Quill', 'Rasmin', 'Sefa', 'Tove'];
const JOBS = { asi: ['envoy'], uic: ['scholar', 'engineer', 'captain', 'officer', 'broker'], mma: ['preacher', 'captain'], spc: ['captain', 'broker', 'engineer', 'foreman'], cng: ['officer', 'scholar', 'engineer', 'broker'], any: ['captain', 'broker', 'officer', 'foreman', 'scholar', 'engineer'] };
// Models marked No by the Administrator never appear in a game
export const NO = new Set(['spc/A/ship1', 'spc/A/ship4']);
const MODELS = CONTENT.filter(([id]) => !NO.has(id)).map(([model, name, t]) => { const l = t.split(' '), clean = l.map((x) => x.replace('?', '')); return { model, name, tags: clean, hidden: l.filter((x) => x.endsWith('?')).map((x) => x.slice(0, -1)), f: clean.find((x) => x.startsWith('faction:')).slice(8), kind: clean.find((x) => x.startsWith('kind:')).slice(5), crown: clean.includes('size:sovereign'), seat: clean.includes('size:seat') }; });
const POOL = {}; for (const m of MODELS) (POOL[`${m.f}/${m.kind}`] ??= []).push(m);
export function sampleWorld(seed) {
  const r = random(`system/${seed}`), pick = (l) => l[Math.floor(r() * l.length)], things = [], places = [], standing = {}, n = 5 + Math.floor(r() * 5); let count = 0;
  for (let i = 0; i < n; i++) { const p = place(`${seed}.${i}`); const t = { id: `place/${i}`, name: p.name, tags: placeTags(p), seed: p.seed, family: p.family }; if (places.some((q) => q.name === t.name)) t.name += ' II'; places.push(t); things.push(t); if (t.tags.some((x) => /^(body:(belt|ringed|broken)|sky:nebula|light:dark)$/.test(x))) t.tags = [...t.tags, 'hide:place']; }
  for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) { const a = F[i], b = F[j], w = WAR[`${a}|${b}`] ?? WAR[`${b}|${a}`] ?? 0; standing[`${a}|${b}`] = a === 'mma' || b === 'mma' ? 'war' : r() < w ? 'war' : r() < .75 ? 'trade' : 'none'; }
  for (const f of F) standing[`${f}|xft`] = f === 'mma' ? 'none' : r() < (f === 'uic' ? .15 : .6) ? 'war' : 'none';
  const put = (m, at) => { if ((m.crown || m.seat) && things.some((t) => t.model === m.model || (t.faction === m.f && ((m.crown && t.tags.includes('size:sovereign')) || (m.seat && t.tags.includes('size:seat')))))) return; // one Sovereign and one capital colony for each faction
    let t = { id: `${m.kind}/${count++}`, name: m.name, model: m.model, faction: m.f, place: at.id, tags: m.tags, hidden: m.hidden }; const q = r(); if (m.kind === 'ship') { if (q < .1) t = wreck(t); else if (q < .15) t = change(t, ['state:adrift', 'state:damaged'], ['can:fight', 'can:carry']); else if (q < .2) t = change(t, ['state:damaged']); else if (m.f === 'asi' && q < .7 && at.tags.includes('hide:place')) t = { ...t, tags: [...t.tags, 'state:hidden'] }; else if (q < .3 && at.tags.includes('hide:place')) t = change(t, ['state:hidden']); } else if (m.kind !== 'suit') { if (q < .1) t = change(t, ['state:besieged']); else if (q < .16) t = change(t, ['state:damaged']); } things.push(t); return t; };
  const person = (f, job, at) => things.push({ id: `person/${count++}`, name: `${pick(NAMES)} ${pick(NAMES)}`, faction: f, place: at.id, tags: ['kind:person', `faction:${f}`, `job:${job}`] });
  const here = F.filter(() => r() < .72); if (here.length < 2) here.push(...F.filter((f) => !here.includes(f)).slice(0, 2)); // not every faction is in every system
  for (const f of here) { const home = pick(places); if (r() < .6 && POOL[`${f}/colony`]) put(pick(POOL[`${f}/colony`]), home); if (POOL[`${f}/station`]) for (let i = 0; i < 1 + Math.floor(r() * 3); i++) put(pick(POOL[`${f}/station`]), i ? pick(places) : home); for (let i = 0; i < 4 + Math.floor(r() * 7); i++) { const at = r() < .5 ? home : pick(places); put(pick(POOL[`${f}/ship`]), at); }
    if (POOL[`${f}/suit`] && r() < .4) put(pick(POOL[`${f}/suit`]), pick(places));
    for (let i = 0; i < 1 + Math.floor(r() * 3); i++) person(f, pick(JOBS[f] || JOBS.any), r() < .7 ? home : pick(places)); }
  if (r() < .45) for (let i = 0, k = 1 + Math.floor(r() * 3), at = pick(places); i < k; i++) put(pick(POOL['xft/ship']), at);
  // a fleet that was caught on the way: two ships of one side and the ship that holds them, only between factions at war
  const wars = here.flatMap((a) => here.filter((b) => a !== b && a !== 'mma' && b !== 'uic' && POOL[`${a}/ship`] && (standing[`${a}|${b}`] || standing[`${b}|${a}`]) === 'war').map((b) => [a, b]));
  if (wars.length && r() < .5) { const [a, b] = pick(wars), at = pick(places), ship = (f) => put(pick(POOL[`${f}/ship`].filter((m) => !m.crown && m.tags.includes('can:fight') || m.tags.includes('can:carry'))), at);
    for (const [i, t] of [ship(a), ship(a)].entries()) if (t) things[things.indexOf(t)] = change(t, ['state:intercepted']); ship(b); }
  if (r() < .3) { const at = pick(places); things.push({ id: 'gate/0', name: `the gate at ${at.name}`, place: at.id, tags: ['kind:gate', r() < .6 ? 'state:open' : 'state:shut'] }); }
  // people in the pods of a dead or drifting ship
  for (const t of things.filter((x) => x.model && x.faction !== 'xft' && x.faction !== 'cng' && x.faction !== 'asi' && x.live?.add.some((s) => s === 'state:wreck' || s === 'state:adrift'))) if (r() < .5) person(t.faction, 'survivor', places.find((p) => p.id === t.place));
  // for the new systems, from their own random source, so old seeds keep their quests: ruins of the Demiurges, a prisoner and a specialist
  const q = random(`system/${seed}/run`), any = (l) => l[Math.floor(q() * l.length)];
  for (const p of places) if (q() < .12) p.tags = [...p.tags, 'demi:ruin'];
  const jails = things.filter((t) => t.model && (t.tags.includes('kind:station') || t.tags.includes('kind:colony')));
  if (jails.length && q() < .8) { const jail = any(jails), foes = here.filter((f) => f !== jail.faction && (standing[`${f}|${jail.faction}`] || standing[`${jail.faction}|${f}`]) === 'war' && f !== 'asi'); if (foes.length) person(any(foes), 'prisoner', places.find((p) => p.id === jail.place)); }
  if (jails.length && q() < .7) { const at = any(jails).place; person(any(here.filter((f) => f !== 'asi' && f !== 'cng').concat('spc')), 'specialist', places.find((p) => p.id === at)); }
  // a front: a place where armed ships of two factions at war are at the same time
  for (const p of places) { const armed = [...new Set(things.filter((t) => t.place === p.id && now(t).has('can:fight')).map((t) => t.faction))]; if (armed.some((a) => armed.some((b) => (standing[`${a}|${b}`] || standing[`${b}|${a}`]) === 'war'))) p.tags = [...p.tags, 'war:front']; }
  // what the Demiurges left. Its own random source, and last in the list, so the rest of a system is the same with it and without it
  const d = random(`system/${seed}/demi`); if (d() < .4) { const at = places[Math.floor(d() * places.length)], it = ruin(`${seed}/work`, d() < .3 ? { role: 'sleeper' } : {}); things.push({ id: 'work/0', name: it.name, faction: 'dem', place: at.id, tags: it.tags }); }
  return { seed, things, standing };
}
