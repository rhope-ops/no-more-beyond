// An invented star system to try quests in, until the war simulation makes the real one. The same seed gives the same system. Every model comes from content.js, every place from the generator.
import { CONTENT } from './content.js';
import { place, placeTags } from './space-gen.js';
import { change, wreck } from './tags.js';
import { random } from './quests.js';
const F = ['spc', 'exu', 'jsn', 'nmb', 'gfd', 'mma'], WAR = { 'gfd|exu': .9, 'gfd|jsn': .35, 'exu|jsn': .2, 'spc|gfd': .1, 'spc|exu': .1, 'nmb|gfd': .05, 'nmb|exu': .05, 'nmb|jsn': .05, 'spc|jsn': .02, 'spc|nmb': .02 }, NAMES = ['Ansa', 'Bei', 'Corin', 'Dell', 'Esme', 'Farid', 'Gale', 'Hanne', 'Ilya', 'Jun', 'Kesh', 'Lune', 'Mirre', 'Noor', 'Oda', 'Pell', 'Quill', 'Rasmin', 'Sefa', 'Tove'];
// Models marked No by the Maintainer never appear in a game
export const NO = new Set(['spc/A/ship1', 'spc/A/ship4']);
const MODELS = CONTENT.filter(([id]) => !NO.has(id)).map(([model, name, t]) => { const l = t.split(' '), clean = l.map((x) => x.replace('?', '')); return { model, name, tags: clean, hidden: l.filter((x) => x.endsWith('?')).map((x) => x.slice(0, -1)), f: model.slice(0, 3), kind: clean.find((x) => x.startsWith('kind:')).slice(5), crown: clean.includes('size:sovereign'), seat: clean.includes('size:seat') }; });
const POOL = {}; for (const m of MODELS) (POOL[`${m.f}/${m.kind}`] ??= []).push(m);
export function sampleWorld(seed) {
  const r = random(`system/${seed}`), pick = (l) => l[Math.floor(r() * l.length)], things = [], places = [], standing = {}, n = 5 + Math.floor(r() * 5); let count = 0;
  for (let i = 0; i < n; i++) { const p = place(`${seed}.${i}`); const t = { id: `place/${i}`, name: p.name, tags: placeTags(p), seed: p.seed, family: p.family }; if (places.some((q) => q.name === t.name)) t.name += ' II'; places.push(t); things.push(t); }
  for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) { const a = F[i], b = F[j], w = WAR[`${a}|${b}`] ?? WAR[`${b}|${a}`] ?? 0; standing[`${a}|${b}`] = a === 'mma' || b === 'mma' ? 'war' : r() < w ? 'war' : r() < .75 ? 'trade' : 'none'; }
  for (const f of F) standing[`${f}|xft`] = f === 'mma' ? 'none' : r() < .6 ? 'war' : 'none';
  const put = (m, at) => { if ((m.crown || m.seat) && things.some((t) => t.model === m.model || (t.faction === m.f && ((m.crown && t.tags.includes('size:sovereign')) || (m.seat && t.tags.includes('size:seat')))))) return; // one Sovereign and one capital colony for each faction
    let t = { id: `${m.kind}/${count++}`, name: m.name, model: m.model, faction: m.f, place: at.id, tags: m.tags, hidden: m.hidden }; const q = r(); if (m.kind === 'ship') { if (q < .1) t = wreck(t); else if (q < .15) t = change(t, ['state:adrift', 'state:damaged'], ['can:fight', 'can:carry']); else if (q < .2) t = change(t, ['state:damaged']); } else if (q < .1) t = change(t, ['state:besieged']); else if (q < .16) t = change(t, ['state:damaged']); things.push(t); };
  const here = F.filter(() => r() < .72); if (here.length < 2) here.push(...F.filter((f) => !here.includes(f)).slice(0, 2)); // not every faction is in every system
  for (const f of here) { const home = pick(places); if (r() < .6) put(pick(POOL[`${f}/colony`]), home); for (let i = 0; i < 1 + Math.floor(r() * 3); i++) put(pick(POOL[`${f}/station`]), i ? pick(places) : home); for (let i = 0; i < 4 + Math.floor(r() * 7); i++) put(pick(POOL[`${f}/ship`]), r() < .5 ? home : pick(places));
    for (let i = 0; i < 1 + Math.floor(r() * 3); i++) { const job = pick(f === 'mma' ? ['preacher', 'captain'] : f === 'spc' ? ['captain', 'broker', 'engineer', 'foreman'] : ['captain', 'broker', 'officer', 'foreman', 'scholar', 'engineer']); things.push({ id: `person/${count++}`, name: `${pick(NAMES)} ${pick(NAMES)}`, faction: f, place: (r() < .7 ? home : pick(places)).id, tags: ['kind:person', `faction:${f}`, `job:${job}`] }); } }
  if (r() < .45) for (let i = 0, k = 1 + Math.floor(r() * 3), at = pick(places); i < k; i++) put(pick(POOL['xft/ship']), at);
  return { seed, things, standing };
}
