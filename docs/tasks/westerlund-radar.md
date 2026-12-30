# Westerlund: the hexagon charts and the word before a choice

Branch `local/westerlund-radar`. Code in `previews/westerlund/`. The order: last section of `docs/specs/westerlund-decisions.md`.

| Part | Files | State |
|---|---|---|
| Ship hexagon, hub | `radar-data.js` (numbers), `radar.js` (picture), `radar.css`, mounts in `hub.js`, `hub.html`, `game.js` | built |
| Faction hexagon, docked | `moods.js` (what the player was told, in the save), `radar-powers.js` (numbers), `radar.js`, `radar-page.js` (mount) | built |
| Word before a choice | `foresee.js`, `foresee-acts.js`, `foresee-names.js`, `radar-page.js` (one listener on `data-do`) | built |
| Hexagon of the enemy, meeting | `foeChart` in `radar.js`, `foeFacts` and `onScale` in `radar-data.js`, `radar-page.js` (mount) | built |

Tests: `radar.test.mjs`, `foresee.test.mjs`. Commands of the host, in `game-serve.js`: `hub` (now with `radar`), `radar`, `foresee`. New system in `game-systems.js`: `moods`.

## The enemy's hexagon in a meeting

`view()` of `game-me.js` sends `me.meet.chart`, the answer of `foeChart`. `foeFacts`, `newsOf` and `onScale` give true values and stay in the host.

- Food, fuel, mood and loyalty of others are not in the chart (the Administrator, 2026-12-24: "you'd probably never know these.").
- `newsOf` reads the register of the ships (`join-ships.js`): the newest sighting or deed that the player was told, before today, who told it, and wear and crew of the ship on that day. Without news: "Sensors only".
- The save gets no best look. The error of the best look that there can be is a part of each look, always the same for this ship, and a poorer look has an error of its own on top. So many looks come to the best look, never to the true value. The seed must not hold the own ship.
- Sensors and news count in steps of a quarter. News is half as sure after 60 days (`HALF`). A reading of now wins over old news on each axis that sensors can read. `CONF` in `radar-data.js` is a sample, .9 for all.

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

`foresee` does the act in copies of the saved game, with four sets of dice, and asks the true leaders. Each fight is played to four ends: the other ship is destroyed or taken, the player gets away or loses the ship.

| The sign | The word |
|---|---|
| in all copies the same | no condition |
| only in a win, or only without one | "if you win", "if you do not win" (also when the other ship gets away). When a chase without a fight has no effect: "if you fight and do not win" |
| turns with the end | both halves in one sentence, sign ± |
| only by luck | "this can please", or "if they catch you" for `risk` acts |
| turns by luck | no word |

More than 3 powers with the same condition stand in one line. So it has no numbers of its own. It takes 10 to 220 ms in the worker, after 140 ms of hover, and one time for each button and view.

| | Acts |
|---|---|
| A test does the act and compares the sign | trade sell; research bring; run give; me attack, rob, help; leaders report, give, sell, gift; quests take, drop; crew free (a prisoner); kilo sabotage, steal, spy; me gate (slip through) |
| Same engine, no comparison of its own | trade buy, ship; supply unload, help; yard hand, trade, sell; me fight, leave, talk; quests do; leaders part, repay, supply, back, expose, incite, take, leave; crew answer; rescue; salvage; life share; rivals answer; holdings flag, answer; kilo; pirates |
| No leader judges it today, so no word comes | hire each kind of crew; turn a prisoner; refuse a person (run refuse); fill stores; work; patrol (only the end of a mission is judged); take a Demiurge thing (the hunt comes later) |

A mission against a ship names the owner of that ship only when this is its first step. A later step is a secret, as in the view of `join-quests.js`. Who hears of the player for the first time and only learns whom it serves is left out: this happens with each act.

"Neven goods" are not in the world: only nevenite as a fuel. Xenoform finds are not sold on a market, only with `research bring`. To sell news pleases a faction only a little, because they pay for it.

Who speaks: the person on board with the highest place who comes from that faction, is not a machine and is not in bed. Without one the text starts with "We think", and an effect of the size "a little" is left out, but not the plain risk to be caught.
