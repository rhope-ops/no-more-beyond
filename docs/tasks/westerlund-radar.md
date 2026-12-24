# Westerlund: the hexagon charts and the word before a choice

Branch `local/westerlund-radar`. Code in `previews/westerlund/`. The order: last section of `docs/specs/westerlund-decisions.md`.

| Part | Files | State |
|---|---|---|
| Ship hexagon, hub | `radar-data.js` (numbers), `radar.js` (picture), `radar.css`, mounts in `hub.js`, `hub.html`, `game.js` | built |
| Faction hexagon, docked | `moods.js` (what the player was told, in the save), `radar-powers.js` (numbers), `radar.js`, `radar-page.js` (mount) | built |
| Word before a choice | `foresee.js`, `foresee-acts.js`, `foresee-names.js`, `radar-page.js` (one listener on `data-do`) | built |
| Hexagon of the enemy, meeting | `foeChart` in `radar.js`, `foeFacts` and `onScale` in `radar-data.js`, `radar-page.js` (mount) | built; waits for the host lines below |

Tests: `radar.test.mjs`, `foresee.test.mjs`. Commands of the host, in `game-serve.js`: `hub` (now with `radar`), `radar`, `foresee`. New system in `game-systems.js`: `moods`.

## Lines for the owner of game-me.js

Without these lines the meeting shows no hexagon. They were tried in a copy: the same look gives the same guess, and the save does not change. After `import { left } from './space.js';`:

```js
import { foeChart } from './radar.js';
import { foeFacts, onScale } from './radar-data.js';
```

In `view()`, directly after the statement `o.meet = { ...my.meet, name: ... };`:

```js
{ const F = q && s && foeFacts(w, my.meet.ship), N = null; /* the news of this ship, see below */ if (F) o.meet.chart = foeChart({ name: o.meet.name, truth: onScale(F, cls(s)), quality: sightNow(w, w.me.ship).quality, news: N && { day: N.day, from: N.from, conf: N.conf, at: onScale(N.facts, cls(s)) }, today: w.day, seed: `${w.me.ship}|${my.meet.ship}` }); }
```

- `foeFacts` and `onScale` give true values. They stay in the host. Only the answer of `foeChart` goes into the view.
- `N` comes from the store of the news, which is not built: `{ day, from, conf: 0 to 1, facts }`. `facts` is `foeFacts(w, id)` of the day of the news, kept as it was. `from` is the text on the screen ("Your faction") or the id of a faction.
- News is half as sure after 60 days (`HALF`). A sensor reading of now wins over old news on each axis that sensors can read.
- The world keeps no stores, mood or loyalty for ships of others, and no nevenite in their tanks. These axes are always a guess ("not known") until the world has them.

## Line for the owner of hub-view.js (optional)

The chart covers the front half of the ship, which goes into the dark there. To show the whole ship, make it smaller and move it to the left: the numbers `D0` and `mix(-210, -250, lit)` in `setViewOffset`.

## Spokes of the ship and their sources

The dashed line is a usual ship of the same size (the middle one of all faction hulls of that size), or "full". 1.9 times a usual ship is at the edge.

| Side | Spoke | Source | Measured against | Opens |
|---|---|---|---|---|
| Crew | Mood | `view.crew.crew.mood` | the calm level of `people.js` | Crew space |
| Crew | Loyalty | `view.crew.crew.people.loyal` | nobody has doubts | Crew space |
| Crew | Hands | crew of the ship, less the people in bed | a full crew | Crew space |
| Attack | Guns | `measure().arms` (`ship-rules.js`) | usual ship | Weapons |
| Attack | Missiles | `load().missiles` (`eco-supply.js`) | usual ship; "none" without a launcher | Weapons |
| Attack | Power for guns | `measure().out`, `steady`, `arms` | all guns at one time | Reactor and heat |
| Defence | Plate | plate of the parts, mean | usual ship | Shields and armor |
| Defence | Shield | `measure().store` | usual ship | Shields and armor |
| Defence | Heat | `measure().fightFor`, up to 60 s | usual ship | Reactor and heat |
| Senses | Sight | `sightOf().eye` (`danger.js`) | usual ship | Sensors |
| Senses | Detail | `sightOf().quality` | usual ship | Sensors |
| Senses | Hiding | `sightOf().glow`; less is better | usual ship | Reactor and heat |
| Movement | Acceleration | `fighter().fit.push` | usual ship | Engines |
| Movement | Change of speed | `fighter().fit.dv` | usual ship | Engines |
| Movement | Jumps | nevenite, `view.me.ship.burn` | full tank | Engines |
| Stores | Food, Fuel | `view.supply.stores` | full | Cargo and stores |
| Stores | Ammunition, or water and air when no gun needs ammunition | `view.supply.ammo`, `view.supply.stores` | full | Cargo and stores |

Weak: under half of the measure. Falls: damage took a part of it, a store is under 40%, fewer than 3 jumps are left, or the crew waits for its pay.

## The word before a choice

`foresee` does the act in copies of the saved game, with four sets of dice, and asks the true leaders. It gives only what all copies agree on. So it has no numbers of its own. It takes 10 to 220 ms in the worker, after 140 ms of hover, and one time for each button and view.

| | Acts |
|---|---|
| A test does the act and compares the sign | trade sell; research bring; run give; me attack, rob, help; leaders report, give, sell, gift; quests take, drop; crew free (a prisoner) |
| Same engine, no comparison of its own | trade buy, ship; supply unload, help; yard hand, trade, sell; me fight, leave, talk; quests do; leaders part, repay, supply, back, expose, incite, take, leave; crew answer; rescue; salvage; life share; rivals answer; holdings flag, answer; kilo; pirates |
| No leader judges it today, so no word comes | hire each kind of crew; turn a prisoner; refuse a person (run refuse); fill stores; work; patrol (only the end of a mission is judged); take a Demiurge thing (the hunt comes later) |

"Neven goods" are not in the world: only nevenite as a fuel. Xenoform finds are not sold on a market, only with `research bring`. To sell news pleases a faction only a little, because they pay for it.

Who speaks: the person on board with the highest place who comes from that faction, is not a machine and is not in bed. Without one the text starts with "We think", and an effect of the size "a little" is left out.
