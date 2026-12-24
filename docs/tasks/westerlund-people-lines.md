# Westerlund: people together, the lines for the central files

Rows 16, 17, 10 and 18 of `docs/reviews/2026-12-24-westerlund-inventory.md`. The rules stand in `crew-bonds.js`, `crew-mix.js`, `neven-mind.js`, `secrets.js` and `crew-read.js`, with their tests. This file holds the lines that connect them, made against `origin/ag/westerlund-3` at `a02bb71e`. They go in when round 3 is merged. Take them all together: `people.js`, `mood.js` and `staff.js` need each other.

**How to put them in.** Each block `old <file>` stands exactly one time in that file; the block `new` after it takes its place. From `previews/westerlund/`:

```sh
node -e "const fs=require('fs'),t=fs.readFileSync('../../docs/tasks/westerlund-people-lines.md','utf8'),R=/\x60{3}old (\S+)\n([\s\S]*?)\n\x60{3}\n\x60{3}new\n([\s\S]*?)\n\x60{3}/g,F={};for(const[,f,a,b]of t.matchAll(R)){const s=F[f]??=fs.readFileSync(f,'utf8');if(s.split(a).length!==2)throw Error(f+': '+a);F[f]=s.replace(a,()=>b)}for(const f in F)fs.writeFileSync(f,F[f])"
```

It changes nothing when one old text is missing. Then rename `crew-lines.hand.mjs` to `crew-lines.test.mjs` (until then it is red without the lines, so it is no `.test.mjs`) and run `node run-tests.mjs crew-lines mood.test staff.test loyal.test work.test hub.test join-crew game-panels.test`.

**No line for `battle.js` and `crew.js`.** A fight reads the number of each person in `team` and `teams`, which `aboard()` writes already. `strength.mjs` builds its ships without `aboard()`, and each new factor is 1 for a crew that is not the player's, so the ranks of the factions cannot move.

**Files beyond the list of the task:** `captains.js` (neven in a captain), `join-leaders.js` (news told with leave is a report and no leak), `game.js` (the question on the first screen), `game-bot.js` (the test player answers it).

**Measured in a patched copy of the branch, 2026-12-24** (one computer with other work on it).

| What | Before the lines | With the lines |
|---|---|---|
| `mood`, `staff`, `loyal`, `join-crew`, `game-panels`, `strength`, `b11-captains` (tests) | green | green |
| `work.test.mjs`, `join-holdings.test.mjs` | red on one time limit each, the computer was busy | green; `work` was red one time in 5 on the same limit. Processor time of its automatic choice: 29 to 31 ms before, 29 to 30 ms after |
| `hub.test.mjs` | 21 green; test 21 cannot run in this copy, it needs `stills/hub-light` of that branch | the same. Run test 21 after the merge |
| Share of fights won, 5 pairs of factions, 10 fights each, same seeds | 75, 50, 65, 55, 60 % | 75, 50, 65, 55, 60 % |
| Half robots, half humans, 120 fights, 240 days together against new | - | 73 to 45, 2 open |
| Mean speed of the modules, No More Beyond, day 10 and day 240 | 1.040, 1.040 | 1.039, 1.095 |
| The world, 200 people on the ship, 365 days: step of `crew` | 1.0 to 1.1 ms a day | 1.0 to 1.2 ms a day |
| The same: one `view()` of `crew`, and its size as JSON | 1.9 to 2.2 ms, 25 kB | 4.3 to 4.6 ms, 56 kB (the causes of each person) |
| Mood of the same crew | 60.8, 66.8 | 60.8, 67.8 |

A new crew of the Golden Federation works 21 % faster in modules with 2 seats than today, because nine of ten are robots that are linked. In a fight nothing changes for a new crew without traits. The rules alone cost 9 to 12 ms for 200 people and 365 days in the steps of 5 days that the world uses, and 35 to 52 ms in steps of one day (`crew-mix.test.mjs`, test 10). Look at the income of a player of that faction after the lines are in.

**No silent answer.** The clock stops for the question. Who docks without an answer, or leaves the dock without one, has said keep, and pays 2 loyalty for each secret. To hold the ship at the dock until there is an answer needs a line in `game-me.js`.

**Waits for others.** Row 8 (neven weapons): the event `neven.load` { ship, charges } and the good `neven` in a hold; until then nobody gets exposure. Row 14 (the listeners): `heard(crew)` in `neven-mind.js` gives the hexes from which they hear a ship. The page and the hub with these lines were not opened in a browser.


## `people.js`

**1.** The bond of a crew follows its people. Test: `crew-lines.hand.mjs 1`.

```old people.js
import { KINDS } from './crew.js';
```
```new
import { KINDS } from './crew.js'; import { joined, forget, past } from './crew-bonds.js';
```

**2.** The bond goes into the save. A save without it loads as before: nothing yet. Test: `crew-lines.hand.mjs 1`.

```old people.js
'ties', 'more', 'seen'];
```
```new
'ties', 'more', 'seen', 'bond'];
```

**3.** A new crew has no bond; grow() makes it, and only for the player's crew. Test: `crew-lines.hand.mjs 1`.

```old people.js
more: {}, seen: {} });
```
```new
more: {}, seen: {}, bond: null });
```

**4.** Who comes from another ship brings the time with old friends along. Test: `crew-lines.hand.mjs 2`.

```old people.js
step = 0, aboard = 0 }) {
```
```new
step = 0, aboard = 0, past: before = null }) {
```

**5.** A new person is a stranger from this day on. Test: `crew-lines.hand.mjs 1, 2`.

```old people.js
this.names?.add(this.name(this.n - 1)); return this.n - 1; }
```
```new
this.names?.add(this.name(this.n - 1)); joined(this, id, before); return this.n - 1; }
```

**6.** The same, on the way out. Test: `crew-lines.hand.mjs 2`.

```old people.js
aboard: this.clock - this.came[i] }; }
```
```new
aboard: this.clock - this.came[i], past: past(this, id) }; }
```

**7.** Who is gone is forgotten, so the save does not grow. Test: `crew-lines.hand.mjs 1`.

```old people.js
if (!stay[i]) delete this.more[b]; });
```
```new
if (!stay[i]) { delete this.more[b]; forget(this, b); } });
```

## `work.js`

**8.** The mix of kinds counts in each module. Test: `crew-lines.hand.mjs 3`.

```old work.js
import { effects } from './perks.js';
```
```new
import { effects } from './perks.js'; import { together, whole } from './crew-mix.js';
```

**9.** The ship is counted one time for all modules. Not the player's crew: nothing changes. Test: `crew-lines.hand.mjs 3, 8`.

```old work.js
return { E, team: (d) => team[inside(d)] };
```
```new
return { E, team: (d) => team[inside(d)], mates: crew.own ? whole(crew) : null };
```

**10.** Links, distrust, taste, cohesion and the fast hands of neven in one number for each person. Test: `crew-lines.hand.mjs 3`.

```old work.js
  const q = l.map((i) => one(crew, i, what, F, place) * (fresh?.has(crew.id[i]) ? .5 : 1))
```
```new
  const mix = F.mates ? together(crew, l, { seats: full, ship: F.mates }) : () => 1, q = l.map((i) => one(crew, i, what, F, place) * mix(i) * (fresh?.has(crew.id[i]) ? .5 : 1))
```

## `staff.js`

**11.** The same in a fight. Test: `crew-lines.hand.mjs 4`.

```old staff.js
import { heart, refuse, deed } from './loyal.js';
```
```new
import { heart, refuse, deed } from './loyal.js'; import { seats as beside } from './crew-mix.js'; import { sense } from './neven-mind.js';
```

**12.** 1 for the usual crew of this ship, so the tuned fights stay. battle.js reads it in `team` of each person and needs no line. Test: `crew-lines.hand.mjs 4, 5`.

```old staff.js
  const who = list.map(([i]) => i), dept = who.map(home)
```
```new
  const M = crew.own ? beside(ship, crew, list) : null, mate = (i) => M?.get(i) ?? 1, who = list.map(([i]) => i), dept = who.map(home)
```

**13.** Gunners and engineers as a department (`teams` in battle.js). Test: `crew-lines.hand.mjs 4`.

```old staff.js
l.reduce((s, i) => s + will(crew, i, foe), 0) / l.length : 1;
```
```new
l.reduce((s, i) => s + will(crew, i, foe) * mate(i), 0) / l.length : 1;
```

**14.** Each person at the station. Test: `crew-lines.hand.mjs 4`.

```old staff.js
team: team[dept[k]].factor * will(crew, i, foe) }))
```
```new
team: team[dept[k]].factor * will(crew, i, foe) * mate(i) }))
```

**15.** The sense for danger of people with neven in them: at most one step of skill at the helm and at the sensors. Test: `crew-lines.hand.mjs 7`.

```old staff.js
(N ? N.all + (N.skill[dept] || 0) : 0) + (KIND[crew.kind[i]] === 'machine' ? 0 : E.skill[dept] || 0)); };
```
```new
(N ? N.all + (N.skill[dept] || 0) : 0) + (KIND[crew.kind[i]] === 'machine' ? 0 : E.skill[dept] || 0) + (dept === 'helm' || dept === 'sensors' ? sense(crew, i) : 0)); };
```

## `mood.js`

**16.** Time and the whole ship. Test: `crew-lines.hand.mjs 1, 6`.

```old mood.js
import { lean, deed } from './loyal.js';
```
```new
import { lean, deed } from './loyal.js'; import { grow } from './crew-bonds.js'; import { feeling } from './crew-mix.js'; import { fade } from './neven-mind.js';
```

**17.** The weak effect of the whole ship, one time for each step. Test: `crew-lines.hand.mjs 6`.

```old mood.js
all = payroll(crew, player), k = 1 - Math.exp(-step / MONTHS), near = {};
```
```new
all = payroll(crew, player), k = 1 - Math.exp(-step / MONTHS), near = {}, feel = feeling(crew);
```

**18.** The same. Test: `crew-lines.hand.mjs 6`.

```old mood.js
more: P.mood }), m =
```
```new
more: P.mood + feel(i) }), m =
```

**19.** Pairs get older together, and exposure to neven falls slowly. Test: `crew-lines.hand.mjs 1, 6`.

```old mood.js
crew.clock += step; crew.since += step;
```
```new
grow(crew, { days: step }); fade(crew, step); crew.clock += step; crew.since += step;
```

## `loyal.js`

**20.** Orders to keep silent. Test: `crew-lines.hand.mjs 7`.

```old loyal.js
import { TRAITS, traitsOf, SHOWS } from './traits.js';
```
```new
import { TRAITS, traitsOf, SHOWS } from './traits.js'; import { slip } from './secrets.js';
```

**21.** SHIFT: steps of loyalty that one won even fight moves: to the faction that they serve now, away from the old one. "faction loyalty can shift with victories and successes". Today a victory moves only the loyalty to the captain. Test: `crew-lines.hand.mjs 7`.

```old loyal.js
kept: 3, help: 4 }, BAD
```
```new
kept: 3, help: 4 }, SHIFT = { now: 2, from: 1 }, BAD
```

**22.** The same. Test: `crew-lines.hand.mjs 7`.

```old loyal.js
kind === 'help' && !theirs(i) ? 0 : GOOD[kind]) * x);
```
```new
kind === 'help' && !theirs(i) ? 0 : GOOD[kind]) * x);
  if (kind === 'won') for (const i of l) { const home = HOME[crew.home[i]]; add(crew, i, 'now', SHIFT.now * x); if (home !== crew.serve && home !== 'mma' && crew.from[i] > FLOOR) crew.from[i] = Math.max(FLOOR, tenth(crew.from[i] - SHIFT.from * x)); } // the Reach does not forget its own
```

**23.** A person with much neven in them follows an order less surely in danger. Without `firm`: as today. Test: `crew-lines.hand.mjs 7`.

```old loyal.js
* Math.max(0, 60 - who.captain) / 60 + against(who, foe) / 100), LOWEST, 1));
```
```new
* Math.max(0, 60 - who.captain) / 60 + against(who, foe) / 100 + 1 - (who.firm ?? 1)), LOWEST, 1));
```

**24.** hush: the orders of the player (secrets.js). Without it: as today. Test: `crew-lines.hand.mjs 7`.

```old loyal.js
{ ashore = true, wiped = {}, zero = 0 } = {}) {
```
```new
{ ashore = true, wiped = {}, zero = 0, hush = null } = {}) {
```

**25.** Cybernetic people obey the order. The throw, one in 30 days, stays that of today. Test: `crew-lines.hand.mjs 7`.

```old loyal.js
if (home === 'mma' && f !== 'mma') continue; const D
```
```new
if (hush && KIND[crew.kind[i]] === 'cyborg') { const p = slip(crew, i, f, q, hush); if (p > 0) l.push([i, p]); continue; } if (home === 'mma' && f !== 'mma') continue; const D
```

## `captains.js`

**26.** A captain can have neven in them too. Test: `crew-lines.hand.mjs 7`.

```old captains.js
import { lean, obey } from './loyal.js';
```
```new
import { lean, obey } from './loyal.js'; import { firm } from './neven-mind.js';
```

**27.** The same. Test: `crew-lines.hand.mjs 7`.

```old captains.js
now: c.now[i], home: HOME[c.home[i]], skill
```
```new
now: c.now[i], firm: firm(c, i), home: HOME[c.home[i]], skill
```

## `join-crew.js`

**28.** The new rules in the one world. Test: `crew-lines.hand.mjs 8`.

```old join-crew.js
import { captainOf } from './captains.js'; import { hash } from './people.js';
```
```new
import { captainOf } from './captains.js'; import { hash } from './people.js'; import { grow, cohesion } from './crew-bonds.js'; import { whole } from './crew-mix.js'; import { question, order as silence, COST } from './secrets.js'; import { load as charge, guard, loader, signs } from './neven-mind.js'; import { read as reads } from './crew-read.js';
```

**29.** hush: the orders to keep silent. ask: the open question, { ship, f, at, items: [{ id, n, kind, d }] }. Test: `crew-lines.hand.mjs 8`.

```old join-crew.js
told: {}, wiped: {}, hits: {}, know: {} });
```
```new
told: {}, wiped: {}, hits: {}, know: {}, hush: {}, ask: null });
```

**30.** An old save has no orders yet. Test: `crew-lines.hand.mjs 8`.

```old join-crew.js
id: 'crew', v: 3, up: {
```
```new
id: 'crew', v: 4, up: { 3: (old) => ({ ...old, hush: {}, ask: null }),
```

**31.** The question before a dock. Test: `crew-lines.hand.mjs 8`.

```old join-crew.js
wiped: my.wiped, zero: w.day - c.clock });
```
```new
wiped: my.wiped, zero: w.day - c.clock, hush: my.hush });
// before a dock the cybernetic people ask what they may tell there. The clock stops. There is no silent answer: who docks without one, or leaves the dock, has said keep, and pays for it
function answered(w, my, A, l, how) { const all = Object.keys(my.crews).map((s) => [s, read(my, s)]); silence(all.map(([, c]) => c), my.hush, A.f, l, how, (c) => w.day - c.clock); for (const [s, c] of all) my.crews[s] = c.save(); A.items = A.items.filter((q) => !l.includes(q)); if (!A.items.length) my.ask = null; }
function silent(w, my) { const A = my.ask, n = A.items.length; answered(w, my, A, A.items, 'keep'); tell(w, my, { say: `You gave your cybernetic people no answer. They keep ${n === 1 ? 'one thing' : `${n} things`} secret, and it costs you some of their loyalty.` }); }
function asks(w, my, x, s, c, at, docked = false) { const f = w.places[at]?.own, l = kept(x, f).filter((q) => !my.told[q.id]), Q = f && f !== 'me' ? question(c, f, l, my.hush, w.day - c.clock) : null; if (Q) { my.ask = { ship: s, f, at, docked, items: Q.items.map((q) => { const k = l.find((z) => z.id === q.id); return { id: q.id, n: q.n, kind: k.kind || 'news', d: k.d, matters: k.matters ?? .5, ...(k.secret && { secret: true }) }; }) }; x.stop('secrets'); } else if (my.ask?.ship === s) my.ask = null; }
```

**32.** Who had leave to speak betrays nobody. Test: `crew-lines.hand.mjs 8`.

```old join-crew.js
known = opens(c, q.i), k = hash(
```
```new
known = opens(c, q.i), leave = my.hush[q.item]?.[f] === 'tell' && KIND[c.kind[q.i]] === 'cyborg', k = hash(
```

**33.** The same: no message about a traitor. Test: `crew-lines.hand.mjs 8`.

```old join-crew.js
shows: known ? w.day : k % 2
```
```new
shows: leave ? 0 : known ? w.day : k % 2
```

**34.** The leaders hear that it is a report and no leak. Test: `crew-lines.hand.mjs 8`.

```old join-crew.js
item: q.item, sure: q.sure }); } const l
```
```new
item: q.item, sure: q.sure, ...(leave && { open: true }) }); } const l
```

**35.** The question comes at the start of a trip to a port. `neven.load` waits for row 8. Test: `crew-lines.hand.mjs 8, 9`.

```old join-crew.js
    arrive(w, my, x, e) { const c = load(w, my, x, e.ship);
```
```new
    leave(w, my, x, e) { if (my.ask?.docked && my.ask.ship === e.ship) silent(w, my); const c = w.places[e.to]?.own ? read(my, e.ship) : null; if (c) asks(w, my, x, e.ship, c, e.to); else if (my.ask?.ship === e.ship) my.ask = null; },
    'neven.load'(w, my, x, e) { const c = read(my, e.ship); if (!c) return; for (let k = Math.min(12, e.charges || 0); k > 0; k--) charge(c, [loader(c)].filter((i) => i >= 0)); my.crews[e.ship] = c.save(); }, // from the builder of the neven weapons (row 8): { ship, charges }
    arrive(w, my, x, e) { if (my.ask?.ship === e.ship && my.ask.at === e.at) silent(w, my); const c = load(w, my, x, e.ship);
```

**36.** No answer until the dock counts as keep. News of the last days is a new question at the dock. Test: `crew-lines.hand.mjs 8`.

```old join-crew.js
const own = w.places[e.at].own; gossip(w, my, x, c, own);
```
```new
const own = w.places[e.at].own; asks(w, my, x, e.ship, c, e.at, true); gossip(w, my, x, c, own);
```

**37.** A fight that they had together counts as days, a victory as more. Test: `crew-lines.hand.mjs 9`.

```old join-crew.js
if (won) deed(c, 'won', { size: dg });
```
```new
if (won) deed(c, 'won', { size: dg }); grow(c, { danger: dg, won });
```

**38.** Somebody guards the neven in the hold, and the others see small, wrong things. `hold.neven` is the name that row 8 must use, or this line follows its name. Test: `crew-lines.hand.mjs 9`.

```old join-crew.js
for (const q of steps.slice(0, 3)) tell(w, my, { say: `${c.name(q.i)} ${q.sign}.` });
```
```new
for (const q of steps.slice(0, 3)) tell(w, my, { say: `${c.name(q.i)} ${q.sign}.` }); if (S.hold?.neven > 0) guard(c, [loader(c, 'deck')].filter((i) => i >= 0), EVERY); for (const q of signs(c, EVERY).slice(0, 1)) tell(w, my, { say: q.say });
```

**39.** The answer: for one thing or for all. To keep a thing costs 2 of the loyalty of each who knows it, one time. Test: `crew-lines.hand.mjs 8`.

```old join-crew.js
    ashore(w, my, x, { on = true } = {})
```
```new
    hush(w, my, x, { item = null, how } = {}) { const A = my.ask; if (!A) return { ok: false, why: 'Nobody asks what they may tell.' }; if (!['keep', 'tell'].includes(how)) return { ok: false, why: 'Tell it, or keep it.' }; const l = A.items.filter((q) => item === null || q.id === item); if (!l.length) return { ok: false, why: 'Nobody asks about that.' }; answered(w, my, A, l, how); if (w.ships[A.ship]?.at === A.at) { const c = read(my, A.ship); if (c) gossip(w, my, x, c, A.f); } return { ok: true, n: l.length }; },
    ashore(w, my, x, { on = true } = {})
```

**40.** Two words for each person, and the causes for a click. Test: `crew-lines.hand.mjs 10`.

```old join-crew.js
const columns = (c, posts) => { const o = {
```
```new
const columns = (c, posts) => { const all = c.own ? whole(c) : null, o = { works: [], obeys: [], why: [],
```

**41.** The same. Test: `crew-lines.hand.mjs 10`.

```old join-crew.js
o.sign.push(shows(c, i)); });
```
```new
o.sign.push(shows(c, i)); const R = reads(c, i, { ship: all }); o.works.push(R.works); o.obeys.push(R.obeys); o.why.push([...R.why.works, ...R.why.obeys].map((q) => q.say)); });
```

**42.** How well they know each other, 0 to 1. Test: `crew-lines.hand.mjs 10`.

```old join-crew.js
o.crew = { n: c.n, ...pulse(c),
```
```new
o.crew = { n: c.n, ...pulse(c), bond: cohesion(c),
```

**43.** The open question for the page. Test: `crew-lines.hand.mjs 8`.

```old join-crew.js
ashore: my.ashore, risk: c ?
```
```new
ashore: my.ashore, secrets: my.ask && { ...my.ask, cost: COST }, risk: c ?
```

## `join-leaders.js`

**44.** With the leave of the player it is a report by the crew: thanks, and no blame for keeping it back. Test: `crew-lines.hand.mjs 8`.

```old join-leaders.js
'crew.told'(w, my, x, e) { if (knows(my, e.to))
```
```new
'crew.told'(w, my, x, e) { if (e.open && knows(my, e.to)) { run(w, my, x, null, (C, war) => { for (const how of ['report', 'give']) { const q = { id: e.item, to: e.to, how, at: w.me.at }; if (!bar(C, war, q)) { tellNews(C, war, q); break; } } }); return; } if (knows(my, e.to))
```

## `game-panels.js`

**45.** The question on the crew page. Test: `crew-lines.hand.mjs 10, game-panels.test.mjs`.

```old game-panels.js
if (!K || !v.me.ship) return ''; let o = revolt(v);
```
```new
if (!K || !v.me.ship) return ''; let o = revolt(v) + hush(v);
```

**46.** Cohesion of the ship in words. Test: `crew-lines.hand.mjs 10`.

```old game-panels.js
Mood ${Math.round(C.mood * 100)} of 100. Pay
```
```new
Mood ${Math.round(C.mood * 100)} of 100. ${C.bond >= .9 ? 'They all know each other' : C.bond >= .5 ? 'Most of them know each other' : C.bond >= .15 ? 'Some of them know each other' : 'They are strangers to each other'}. Pay
```

**47.** Two words for each person, the causes on a click. Test: `crew-lines.hand.mjs 10`.

```old game-panels.js
Q.slice(0, 40).map((q) => p(`${q.name}: ${q.dept}, level ${q.level}, mood ${q.mood}${q.bed ? `, in bed for ${many(q.bed, 'day')}` : ''}${q.traits.length ? `, ${q.traits.join(', ')}` : ''}`)).join('')
```
```new
Q.slice(0, 40).map((q) => `<details><summary>${esc(`${q.name}: ${q.dept}. Works ${q.works}, obeys ${q.obeys}`)}</summary>${p(`Level ${q.level}, mood ${q.mood}${q.bed ? `, in bed for ${many(q.bed, 'day')}` : ''}${q.traits.length ? `, ${q.traits.join(', ')}` : ''}.`)}${(q.why || []).map((t) => p(t)).join('')}</details>`).join('')
```

**48.** The question with its price, one answer for each thing or for all. Test: `crew-lines.hand.mjs 10, game-panels.test.mjs`.

```old game-panels.js
// a crew that turns against the player:
```
```new
// the cybernetic people ask what they may tell at the next dock. Without a question the control is there and shut
export function hush(v) { const A = v.crew?.secrets, b = (item, how, t, off = false) => btn('crew', 'hush', { item, how }, t, 'small', off); if (!A) return `<details><summary>Secrets</summary>${p('Before a dock your cybernetic people ask what they may tell there. Now nobody asks.')}${b(null, 'keep', 'Keep it secret', true)}</details>`; return h('What may they tell?') + p(`Your ship goes to ${name(v, A.at)}. Its people belong to ${WHO[A.f] || A.f}. Your cybernetic people can tell them what they know. An order to keep a thing secret costs you ${A.cost} of the loyalty of each person who knows it. They break the order only when their loyalty is very low.`) + A.items.map((q) => `<div class="line"><span>${esc(`${up(q.kind)}, day ${q.d}: ${many(q.n, 'person knows', 'people know')} it`)}</span>${b(q.id, 'tell', 'Tell them')}${b(q.id, 'keep', 'Keep it secret')}</div>`).join('') + row(b(null, 'tell', 'Tell them everything'), b(null, 'keep', 'Keep all of it secret')); }
// a crew that turns against the player:
```

## `game.js`

**49.** The question also stands on the first screen. Test: `game page, by hand`.

```old game.js
ESCORT, revolt, talk,
```
```new
ESCORT, revolt, hush, talk,
```

**50.** The same: it stands before the next leg, so no answer is a silent one. Test: `game page, by hand`.

```old game.js
if (v.crew?.revolt) return `<div class="pan wide">${revolt(v)}</div>`;
```
```new
if (v.crew?.revolt) return `<div class="pan wide">${revolt(v)}</div>`; if (v.crew?.secrets) return `<div class="pan wide"><div class="body">${hush(v)}</div></div>`;
```

## `game-bot.js`

**51.** The test player answers a question that stops the clock. Test: `crew-lines.hand.mjs 8`.

```old game-bot.js
    if (v.life?.ask) {
```
```new
    if (v.crew?.secrets) { if (g.act('crew', 'hush', { how: r() < .5 ? 'keep' : 'tell' }).ok) continue; }
    if (v.life?.ask) {
```

## `hub-view.js`

**52.** The two words in place of the mood, which is one of the causes. Test: `not proved by a test: look at the hub page by hand`.

```old hub-view.js
: p.kind === 'machine' ? '' : WORD(p.mood).toLowerCase()].filter(Boolean)
```
```new
: p.works ? `works ${p.works}, obeys ${p.obeys}` : p.kind === 'machine' ? '' : WORD(p.mood).toLowerCase()].filter(Boolean)
```

**53.** A click on a person opens the causes beside the choice of a module. Test: `not proved by a test: look at the hub page by hand`.

```old hub-view.js
' Plus and minus change how many go.' : ''}</p>`
```
```new
' Plus and minus change how many go.' : ''}</p>${(who(held).why || []).map((t) => `<p>${esc(t)}</p>`).join('')}`
```
