# Westerlund: people together, the lines for the central files

Rows 16, 17, 10 and 18 of `docs/reviews/2026-12-24-westerlund-inventory.md`. The rules stand in `crew-bonds.js`, `crew-mix.js`, `neven-mind.js`, `secrets.js` and `crew-read.js`, with their tests. This file holds the lines that connect them, made against `origin/ag/westerlund-3` at `b37bcc4d` (each old text also stands one time at `2032c5f9`). They go in when round 3 is merged. Take them all together: `people.js`, `mood.js` and `staff.js` need each other.

**How to put them in.** Each block `old <file>` stands exactly one time in that file; the block `new` after it takes its place. From `previews/westerlund/`:

```sh
node -e "const fs=require('fs'),t=fs.readFileSync('../../docs/tasks/westerlund-people-lines.md','utf8'),R=/\x60{3}old (\S+)\n([\s\S]*?)\n\x60{3}\n\x60{3}new\n([\s\S]*?)\n\x60{3}/g,F={};for(const[,f,a,b]of t.matchAll(R)){const s=F[f]??=fs.readFileSync(f,'utf8');if(s.split(a).length!==2)throw Error(f+': '+a);F[f]=s.replace(a,()=>b)}for(const f in F)fs.writeFileSync(f,F[f])"
```

It changes nothing when one old text is missing. Then rename `crew-lines.hand.mjs` to `crew-lines.test.mjs` (until then it is red without the lines, so it is no `.test.mjs`) and run `node run-tests.mjs crew-lines mood.test staff.test loyal.test work.test hub.test join-crew game-panels.test game.test join-story join-campaign join-salvage join-rescue sandbox-play`.

**No line for `battle.js` and `crew.js`.** A fight reads the number of each person in `team` and `teams`, which `aboard()` writes already. `strength.mjs` builds its ships without `aboard()`, and each new factor is 1 for a crew that is not the player's, so the ranks of the factions cannot move.

**Files beyond the list of the task:** `captains.js` (neven in a captain), `join-leaders.js` (news told with leave is a report and no leak), `game.js` (the question on the first screen), `game-bot.js`, `story-real.mjs`, `sandbox-play.mjs`, `game-feel.mjs` and `kilo-long.mjs` (the test players answer it), `game-me.js` (the hold), `join-hub.js` (the two words, from the real room of each person).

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
| 200 people: one `view()` of `crew`, and its size as JSON | 2.3 ms, 24 kB | 1.9 ms, 24 kB |
| 200 people: one `view()` of `hub`, and its size as JSON | 3.0 ms, 7 kB | 5.4 ms, 35 kB (the words and causes of each person) |
| New crew of the Golden Federation, mean work in rooms of 1, 2, 4 and 8 seats | 1.00 in each | 1.09, 1.09, 1.07, 1.21 |
| Mood of the same crew | 60.8, 66.8 | 60.8, 67.8 |

A new crew of the Golden Federation works 9 % faster in rooms with 1 or 2 seats than today, and 21 % faster in rooms with 8. Nine of ten are robots that are linked. In a small room the link gives at most the 1.10 of 4 seats. In a fight nothing changes for a new crew without traits. The rules alone cost 9 to 12 ms for 200 people and 365 days in the steps of 5 days that the world uses, and 35 to 52 ms in steps of one day (`crew-mix.test.mjs`, test 10; its limits are 20 and 80 ms). Look at the income of a player of that faction after the lines are in.

**What a secret costs.** Each piece costs each person who knows it 2 loyalty, one time. There is no limit: 20 pieces at once cost 40, as 4 pieces at each of 5 docks. A new hand has about 50, and they break an order only under 15. The button names the price and how many people will then stand there. "Tell them everything" is free.

**No answer, no departure.** `hop()` in `game-me.js` holds each trip and "Fly on" until each piece has an answer, for the dock where the ship is and for those on the way. Silence costs nothing and tells nothing. These departures do not go through `hop()`, so the next dock asks: a leg of a campaign, a tow, `salvage.board`, a watch, a tug, a door of the makers. A hold there would throw the player out of a campaign.

**Open: the cost of a move in the hub.** `moveAll()` in `join-hub.js` sends one order for each person, and each answer holds the full view of the world: N + 2 views for N people. The words are 28 kB of each view for 200 people. The remedy is one order for many people (`post` with a list) and one answer. That is a change of the hub, not of these rules.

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
import { captainOf } from './captains.js'; import { hash } from './people.js'; import { grow, cohesion } from './crew-bonds.js'; import { open as unanswered, price as priceOf, order as silence, COST } from './secrets.js'; import { load as charge, guard, loader, signs, warn } from './neven-mind.js';
```

**29.** hush: the orders for each piece of news, faction and ship (`secrets.js`). Test: `crew-lines.hand.mjs 8`.

```old join-crew.js
told: {}, wiped: {}, hits: {}, know: {} });
```
```new
told: {}, wiped: {}, hits: {}, know: {}, hush: {} });
```

**30.** An old save has no orders yet. Test: `crew-lines.hand.mjs 8`.

```old join-crew.js
id: 'crew', v: 3, up: {
```
```new
id: 'crew', v: 4, up: { 3: (old) => ({ ...old, hush: {} }),
```

**31.** The question. One function for the page, the answer, the price and the hold, so they cannot differ. Test: `crew-lines.hand.mjs 8`.

```old join-crew.js
wiped: my.wiped, zero: w.day - c.clock });
```
```new
wiped: my.wiped, zero: w.day - c.clock, hush: { H: my.hush, ship: s, waits: w.ships[s]?.at === w.ships[w.me.ship]?.at } }), age = (w) => (c) => w.day - c.clock;
// the cybernetic people ask what they may tell: at the first dock that has pieces of news without an answer, of the one where the ship is and those on the rest of its trip. Made anew each time, nothing of it is saved. ships: at this dock all own ships there, for one on the way the ship of the player and its escorts
function question(w, my, x) { const s = w.me.ship, M = w.ships[s], T = w.sys.me?.trip; if (M?.at == null) return null; for (const at of [M.at, ...(T ? T.stops.slice(T.n).map((q) => q.at) : [])]) { const f = w.places[at]?.own, l = kept(x, f).filter((q) => !my.told[q.id]); if (!l.length) continue; const ships = Object.fromEntries(Object.keys(my.crews).filter((q) => q === s || w.ships[q]?.at === M.at && (at === M.at || my.captains[q]?.do === 'escort')).map((q) => [q, read(my, q)])), items = unanswered(ships, f, l, my.hush, age(w)); if (items.length) return { f, at, ships, items }; } return null; }
const shown = (w, my, x) => { const Q = question(w, my, x), cost = (l) => priceOf(Q.ships, Q.f, l, my.hush, age(w)); return Q && { f: Q.f, at: Q.at, here: Q.at === w.ships[w.me.ship].at, cost: COST, all: cost(Q.items), items: Q.items.map((q) => ({ id: q.id, kind: q.kind || 'news', d: q.d, ...cost([q]) })) }; };
```

**32.** Each ship has its own orders. Test: `crew-lines.hand.mjs 8`.

```old join-crew.js
how = (w, my, c) => (
```
```new
how = (w, my, c, s = w.me.ship) => (
```

**33.** The same. Test: `crew-lines.hand.mjs 8`.

```old join-crew.js
function gossip(w, my, x, c, f) {
```
```new
function gossip(w, my, x, c, f, s) {
```

**34.** The same. Test: `crew-lines.hand.mjs 8`.

```old join-crew.js
day: w.day, ...how(w, my, c) })) {
```
```new
day: w.day, ...how(w, my, c, s) })) {
```

**35.** Who had leave to speak betrays nobody. Test: `crew-lines.hand.mjs 8`.

```old join-crew.js
known = opens(c, q.i), k = hash(
```
```new
known = opens(c, q.i), leave = my.hush[q.item]?.[f]?.[s] === 'tell' && KIND[c.kind[q.i]] === 'cyborg', k = hash(
```

**36.** The same: no message about a traitor. Test: `crew-lines.hand.mjs 8`.

```old join-crew.js
shows: known ? w.day : k % 2
```
```new
shows: leave ? 0 : known ? w.day : k % 2
```

**37.** The leaders hear that it is a report and no leak. Test: `crew-lines.hand.mjs 8`.

```old join-crew.js
item: q.item, sure: q.sure }); } const l
```
```new
item: q.item, sure: q.sure, ...(leave && { open: true }) }); } const l
```

**38.** `neven.load` waits for row 8. Test: `crew-lines.hand.mjs 9`.

```old join-crew.js
    arrive(w, my, x, e) { const c = load(w, my, x, e.ship);
```
```new
    'neven.load'(w, my, x, e) { const c = read(my, e.ship); if (!c) return; for (let k = Math.min(12, e.charges || 0); k > 0; k--) charge(c, [loader(c)].filter((i) => i >= 0)); for (const q of warn(c)) tell(w, my, { say: q.say }); my.crews[e.ship] = c.save(); }, // from the builder of the neven weapons (row 8): { ship, charges }
    arrive(w, my, x, e) { const c = load(w, my, x, e.ship);
```

**39.** News of the way is a new question at the dock, also when an escort comes later. Test: `crew-lines.hand.mjs 8`.

```old join-crew.js
const own = w.places[e.at].own; gossip(w, my, x, c, own);
```
```new
const own = w.places[e.at].own; if (w.ships[w.me.ship]?.at === e.at && question(w, my, x)) x.stop('secrets'); gossip(w, my, x, c, own, e.ship);
```

**40.** An order is forgotten when its piece leaves the leaders' hand. Test: `crew-lines.hand.mjs 16`.

```old join-crew.js
    my.know = {}; for (const f of
```
```new
    const hand = x.ask('leaders', 'hand', {}); if (hand) for (const id in my.hush) if (!hand.includes(id)) delete my.hush[id];
    my.know = {}; for (const f of
```

**41.** A fight that they had together counts as days, a victory as more. Test: `crew-lines.hand.mjs 9`.

```old join-crew.js
if (won) deed(c, 'won', { size: dg });
```
```new
if (won) deed(c, 'won', { size: dg }); grow(c, { danger: dg, won });
```

**42.** Somebody guards the neven in the hold, and the others see small, wrong things. Each new step of a person gives one message with the cure, never by chance. `hold.neven` is the name that row 8 must use, or this line follows its name. Test: `crew-lines.hand.mjs 9`.

```old join-crew.js
for (const q of steps.slice(0, 3)) tell(w, my, { say: `${c.name(q.i)} ${q.sign}.` });
```
```new
for (const q of steps.slice(0, 3)) tell(w, my, { say: `${c.name(q.i)} ${q.sign}.` }); if (S.hold?.neven > 0) guard(c, [loader(c, 'deck')].filter((i) => i >= 0), EVERY); for (const q of warn(c)) tell(w, my, { say: q.say }); for (const q of signs(c, EVERY).slice(0, 1)) tell(w, my, { say: q.say });
```

**43.** The answer for the pieces that the page showed. What is no question any more is no part of it. At the dock they speak at once. Test: `crew-lines.hand.mjs 8`.

```old join-crew.js
    ashore(w, my, x, { on = true } = {})
```
```new
    hush(w, my, x, { f, items, how } = {}) { const Q = question(w, my, x), l = Q?.f === f && Array.isArray(items) ? Q.items.filter((q) => items.includes(q.id)) : []; if (!l.length || !['keep', 'tell'].includes(how)) return { ok: false, why: 'Nobody asks that now.' }; silence(Q.ships, f, l, my.hush, how, age(w)); for (const s in Q.ships) { my.crews[s] = Q.ships[s].save(); if (Q.at === w.ships[w.me.ship].at) gossip(w, my, x, Q.ships[s], f, s); } return { ok: true, n: l.length }; },
    ashore(w, my, x, { on = true } = {})
```

**44.** The question of `game-me.js` before a departure. Test: `crew-lines.hand.mjs 14`.

```old join-crew.js
  asks: { beds:
```
```new
  asks: { waits: (w, my, q, x) => !!question(w, my, x), beds:
```

**45.** Who goes knows the orders of that ship too. Test: `crew-lines.hand.mjs 8`.

```old join-crew.js
gossip(w, my, x, c, w.places[at].own);
```
```new
gossip(w, my, x, c, w.places[at].own, ship);
```

**46.** How well they know each other, 0 to 1. Test: `crew-lines.hand.mjs 10`.

```old join-crew.js
o.crew = { n: c.n, ...pulse(c),
```
```new
o.crew = { n: c.n, ...pulse(c), bond: cohesion(c),
```

**47.** The question for the page, with the price of each answer. Test: `crew-lines.hand.mjs 8`.

```old join-crew.js
ashore: my.ashore, risk: c ?
```
```new
ashore: my.ashore, secrets: shown(w, my, x), risk: c ?
```

## `game-me.js`

**48.** No answer, no departure. Before `halts()`, because that pays the toll. Test: `crew-lines.hand.mjs 14`.

```old game-me.js
function hop(w, my, x, free = false) {
```
```new
const asks = (x) => x.ask('crew', 'waits', {}) && x.stop('secrets'), ANSWER = { ok: false, why: 'First answer your cybernetic people.' }; // they ask what they may tell at a dock (join-crew.js): each flight waits for it
function hop(w, my, x, free = false) {
```

**49.** The same. An old gate is no question of this trip. Test: `crew-lines.hand.mjs 14`.

```old game-me.js
  if (!free && halts(w, my, x, q, t.toll)) return false; my.gate = null; return
```
```new
  my.gate = null; if (!free && (asks(x) || halts(w, my, x, q, t.toll))) return false; return
```

**50.** A trip that is still held does not get later. Test: `crew-lines.hand.mjs 14`.

```old game-me.js
function resume(w, my, x, free) {
```
```new
function resume(w, my, x, free) { if (!free && asks(x)) return false;
```

**51.** "Fly on" says why nothing happens. Test: `crew-lines.hand.mjs 14`.

```old game-me.js
why: 'First settle the gate.' }; if (x.ask(
```
```new
why: 'First settle the gate.' }; if (asks(x)) return ANSWER; if (x.ask(
```

**52.** News that comes while the ship waits at a gate, before the toll is paid. Test: `crew-lines.hand.mjs 14`.

```old game-me.js
      let g = my.gate; if (g && w.places
```
```new
      if (asks(x)) return ANSWER; let g = my.gate; if (g && w.places
```

**53.** The view asks the leaders. Test: `crew-lines.hand.mjs 8`.

```old join-crew.js
  view(w, my) {
```
```new
  view(w, my, x) {
```

## `join-hub.js`

**54.** The two words of each person come from the hub, because only the hub knows who works in which module. Test: `crew-lines.hand.mjs 10`.

```old join-hub.js
import { designOf } from './join-yard.js';
```
```new
import { designOf } from './join-yard.js'; import { read } from './crew-read.js';
```

**55.** With the same people, seats, place and leaders that `work()` gets, so the word is the speed that the rules give. Who is off watch or in bed has no post: the words then say nothing about links, distrust and cohesion. Test: `crew-lines.hand.mjs 10`.

```old join-hub.js
waste, risk }]; })), places };
```
```new
waste, risk }]; })), places, words: () => { const job = {}; for (const m of places) { const l = by[m.key] || [], seats = Math.max(1, Math.round(m.need || m.room)); for (const i of l) job[i] = { what: m.what, place: m.place, mates: l, seats, F, fresh: fresh.has(c.id[i]) }; } return Object.fromEntries(P.map((p) => { const R = read(c, p.i, { post: job[p.i] || null, ship: F.mates }); return [p.id, { works: R.works, obeys: R.obeys, why: [...R.why.works, ...R.why.obeys].map((q) => q.say) }]; })); } };
```

**56.** Only `view()` makes the words. A plan does not: the page reads only `at` and `work` of it. Test: `crew-lines.hand.mjs 10`.

```old join-hub.js
return { at: p.at, on: p.on, work:
```
```new
return { at: p.at, on: p.on, ...(words && { words: p.words() }), work:
```

**57.** The same: the switch. Test: `crew-lines.hand.mjs 10`.

```old join-hub.js
export function state(w, moves = []) {
```
```new
export function state(w, moves = [], words = false) {
```

**58.** The same: the view turns it on. Test: `crew-lines.hand.mjs 10`.

```old join-hub.js
design: save(q.d), ...state(w) };
```
```new
design: save(q.d), ...state(w, [], true) };
```

## `join-leaders.js`

**59.** With the leave of the player it is a report by the crew: thanks, and no blame for keeping it back. Test: `crew-lines.hand.mjs 8`.

```old join-leaders.js
'crew.told'(w, my, x, e) { if (knows(my, e.to))
```
```new
'crew.told'(w, my, x, e) { if (e.open && knows(my, e.to)) { run(w, my, x, null, (C, war) => { for (const how of ['report', 'give']) { const q = { id: e.item, to: e.to, how, at: w.me.at }; if (!bar(C, war, q)) { tellNews(C, war, q); break; } } }); return; } if (knows(my, e.to))
```

**60.** The ids of the hand: an order is forgotten when its piece is not there any more. Test: `crew-lines.hand.mjs 16`.

```old join-leaders.js
    kept: (w, my, q) => (knows(my, q.f)
```
```new
    hand: (w, my) => my.C.hand.map((it) => it.id),
    kept: (w, my, q) => (knows(my, q.f)
```

## `game-panels.js`

**61.** The question on the crew page. Test: `crew-lines.hand.mjs 13, game-panels.test.mjs`.

```old game-panels.js
if (!K || !v.me.ship) return ''; let o = revolt(v);
```
```new
if (!K || !v.me.ship) return ''; let o = revolt(v) + hush(v);
```

**62.** Cohesion of the ship in words. Test: `crew-lines.hand.mjs 10`.

```old game-panels.js
Mood ${Math.round(C.mood * 100)} of 100. Pay
```
```new
Mood ${Math.round(C.mood * 100)} of 100. ${C.bond >= .9 ? 'They all know each other' : C.bond >= .5 ? 'Most of them know each other' : C.bond >= .15 ? 'Some of them know each other' : 'They are strangers to each other'}. Pay
```

**63.** Two words for each person, the causes on a click. A ship without a hub (no design) shows level and mood as today. Test: `crew-lines.hand.mjs 10`.

```old game-panels.js
Q.slice(0, 40).map((q) => p(`${q.name}: ${q.dept}, level ${q.level}, mood ${q.mood}${q.bed ? `, in bed for ${many(q.bed, 'day')}` : ''}${q.traits.length ? `, ${q.traits.join(', ')}` : ''}`)).join('')
```
```new
Q.slice(0, 40).map((q) => { const W = v.hub?.words?.[q.id], now = `Level ${q.level}, mood ${q.mood}${q.bed ? `, in bed for ${many(q.bed, 'day')}` : ''}${q.traits.length ? `, ${q.traits.join(', ')}` : ''}.`; return W ? `<details><summary>${esc(`${q.name}: ${q.dept}. Works ${W.works}, obeys ${W.obeys}`)}</summary>${p(now)}${W.why.map((t) => p(t)).join('')}</details>` : p(`${q.name}: ${q.dept}. ${now}`); }).join('')
```

**64.** The question: Keep and Tell for each piece, and for all of them, with the price and who will then break the order. Test: `crew-lines.hand.mjs 13, 19, game-panels.test.mjs`.

```old game-panels.js
// a crew that turns against the player:
```
```new
// the cybernetic people ask what they may tell at a dock. Each piece of news needs an answer before the ship leaves. Without a question: a control that is shut, and nothing at all when nobody on board is cybernetic
export function hush(v) { const A = v.crew?.secrets, b = (l, how, t, off = false) => btn('crew', 'hush', { f: A?.f, items: l.map((q) => q.id), how }, t, 'small', off); if (!A) return v.crew?.crew?.people.kind.includes('cyborg') ? `<details><summary>Secrets</summary>${p('Your cybernetic people ask what they may tell at a dock. Now nobody asks.')}${b([], 'keep', 'Keep it secret', true)}</details>` : ''; const N = A.items.length, then = (q) => (q.low ? `. ${many(q.low, 'person', 'people')} will then be ready to break the order.` : ''); return h('What may they tell?') + p(`Your ship ${A.here ? 'is at' : 'goes to'} ${name(v, A.at)}. This place belongs to ${WHO[A.f] || A.f}. Your cybernetic people can tell them these pieces of news. Your ship does not leave before each piece has an answer. To tell is free. To keep a piece secret costs ${A.cost} loyalty of each person who knows it.`) + A.items.map((q) => `<div class="line"><span>${esc(`${up(q.kind)}, day ${q.d}: ${many(q.n, 'person knows', 'people know')} it`)}</span>${b([q], 'keep', `Keep it secret: costs ${q.most || 'no'} loyalty${then(q)}`)}${b([q], 'tell', 'Tell them')}</div>`).join('') + (N > 1 ? row(b(A.items, 'tell', `Tell them everything (${N})`), b(A.items, 'keep', `Keep all ${N} secret: costs ${A.all.most ? `each person up to ${A.all.most}` : 'no'} loyalty${then(A.all)}`)) : ''); }
// a crew that turns against the player:
```

**65.** The order stands on the page only when cybernetic people are on board or a question is open, so it goes into the list of orders that the page gives by itself. Test: `game-panels.test.mjs`.

```old game-panels.js
story: ['begin'] };
```
```new
story: ['begin'], crew: ['hush'] };
```

## `game.js`

**66.** The question also stands on the first screen. Test: `game page, by hand`.

```old game.js
ESCORT, revolt, talk,
```
```new
ESCORT, revolt, hush, talk,
```

**67.** The same: it stands before the next leg, because the ship does not leave without the answers. Test: `game page, by hand`.

```old game.js
if (v.crew?.revolt) return `<div class="pan wide">${revolt(v)}</div>`;
```
```new
if (v.crew?.revolt) return `<div class="pan wide">${revolt(v)}</div>`; if (v.crew?.secrets) return `<div class="pan wide"><div class="body">${hush(v)}</div></div>`;
```

## `game-bot.js`

**68.** The test player answers the question that holds the ship. Test: `crew-lines.hand.mjs 11, 12`.

```old game-bot.js
    if (v.life?.ask) {
```
```new
    if (v.crew?.secrets) { const Q = v.crew.secrets; if (g.act('crew', 'hush', { f: Q.f, items: Q.items.map((q) => q.id), how: r() < .5 ? 'keep' : 'tell' }).ok) continue; }
    if (v.life?.ask) {
```

## `story-real.mjs`

**69.** The same for the player of the campaigns. Test: `crew-lines.hand.mjs 21`.

```old story-real.mjs
    if (v.life?.ask) { const l
```
```new
    if (v.crew?.secrets) { const Q = v.crew.secrets; g.act('crew', 'hush', { f: Q.f, items: Q.items.map((q) => q.id), how: 'tell' }); continue; }
    if (v.life?.ask) { const l
```

## `sandbox-play.mjs`

**70.** The view of the crew asks the leaders, so it gets the same third value as in `game-core.js`. Test: `sandbox-play.test.mjs`.

```old sandbox-play.mjs
o[q.id] = q.view(g.see(null), g.w.sys[q.id]); return o; };
```
```new
o[q.id] = q.view(g.see(null), g.w.sys[q.id], g.x(q.id)); return o; };
```

**71.** The third test player answers too. Test: `sandbox-play.test.mjs`.

```old sandbox-play.mjs
    if (v.me.at == null) { g.days(1); continue; } if (v.me.gate)
```
```new
    if (v.crew?.secrets) { const Q = v.crew.secrets; if (act('crew', 'hush', { f: Q.f, items: Q.items.map((q) => q.id), how: r() < .5 ? 'keep' : 'tell' }).ok) continue; }
    if (v.me.at == null) { g.days(1); continue; } if (v.me.gate)
```

## `game-feel.mjs` and `kilo-long.mjs`

**72.** The player of the measurement by hand answers. Test: `crew-lines.hand.mjs 22`.

```old game-feel.mjs
    if (v.life?.ask) { busy = true;
```
```new
    if (v.crew?.secrets) { const Q = v.crew.secrets; if (g.act('crew', 'hush', { f: Q.f, items: Q.items.map((q) => q.id), how: r() < .5 ? 'keep' : 'tell' }).ok) continue; }
    if (v.life?.ask) { busy = true;
```

**73.** The helper leaves the question to `play()`. Test: `by hand, node kilo-long.mjs 1 1 0 gfd`.

```old kilo-long.mjs
if (v.fight || v.rescue.call || v.me.meet || !k
```
```new
if (v.crew?.secrets || v.fight || v.rescue.call || v.me.meet || !k
```

## `hub-view.js`

**74.** The words come from small functions that a test can call without a browser. Test: `crew-lines.hand.mjs 20`.

```old hub-view.js
import { Staff, bodiesFor } from './hub-people.js';
```
```new
import { Staff, bodiesFor } from './hub-people.js'; import { withWords, brief, lines } from './crew-read.js';
```

**75.** The words of the hub go to its people. Test: `crew-lines.hand.mjs 20, crew-read.test.mjs`; look at the page by hand too.

```old hub-view.js
people = peopleOf(o.people)
```
```new
people = withWords(peopleOf(o.people), o.hub.words)
```

**76.** The same after each move. Test: `crew-lines.hand.mjs 20, crew-read.test.mjs`; look at the page by hand too.

```old hub-view.js
people = peopleOf(q.people)
```
```new
people = withWords(peopleOf(q.people), q.hub.words)
```

**77.** The two words in place of the mood, which is one of the causes. Test: `crew-lines.hand.mjs 20, crew-read.test.mjs`; look at the page by hand too.

```old hub-view.js
: p.kind === 'machine' ? '' : WORD(p.mood).toLowerCase()].filter(Boolean)
```
```new
: brief(p) ?? (p.kind === 'machine' ? '' : WORD(p.mood).toLowerCase())].filter(Boolean)
```

**78.** A click on a person opens the causes beside the choice of a module. Test: `crew-lines.hand.mjs 20, crew-read.test.mjs`; look at the page by hand too.

```old hub-view.js
' Plus and minus change how many go.' : ''}</p>`
```
```new
' Plus and minus change how many go.' : ''}</p>${lines(who(held), esc)}`
```
