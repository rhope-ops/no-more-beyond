# The fight that starts from the world: true ships in, true damage out

**Order.** The coordinator, 2026-12-23: "make the fight that a player starts from the world yours: from game.html into the fight and back, with the true ships, crew, damage, magazines, wrecks. The world session owns game.html, you own the fight screen. Then the chance that an order is followed." The Administrator, same day: "ammunition needs to be considered". Plan reviewed one time (8 MAJOR, 6 MINOR), code one time (3 MAJOR, 8 MINOR); the repairs are in, and have no review of their own.

**Problem** (code of cc60e2c4).
1. `fightView()` in `game-fight.js` ignores the data of both ships. It builds the start ship new and arms the enemy from its hull. Lost for the fight: the own design, the crew, research, hunger, pirate modules.
2. The enemy never gets parts or people: `setup` in `game-serve.js` gives a copy of the plain world ship, so the systems that change a battle ship skip it.
3. The crew is seated before `yard.fight` makes the own ship again, so also the data that the page ignores has no crew. Pirates do the same to a ship with modules.
4. Damage is one number, spread evenly. Missiles are always full. The shared table `PLACES.yard1` changes while the fight runs.

**Designs.** A. *More patches in `game-fight.js`*: two truths stay. **B (chosen). *One maker, one entrance*:** the worker makes both battle ships, the systems only change them, the page shows and plays them. C. *The fight runs in the worker*: a rewrite of the film.

**In.**
- New file `play-world.js`, pure. `fighter(S, id)` is the only maker of a battle ship. Own yard ship: `dataOf({ ...S, wear: 0 })`, because the parts carry the damage and `dataOf()` slows the drives by wear too. Others: a copy of `dress(hull, mods)`, never the cached object. No data for a hull: the usual one of its size. People: the ratio of `S.crew` to the crew of the bare hull, because `dress()` adds stations.
- Strength of an enemy: one switch, `SOFT_ENEMIES` in `play-world.js`. **It is off since 2026-12-23** (the strength of an enemy comes from who it is and where: `danger.js`). It was on: level 1 and the weak arms of `ARMS` (`game-arena.js`), a temporary step until the common balance pass (the coordinator, 2026-12-23). Measured with `world-odds.mjs`, 40 fights each, open space: with the switch off the start ship wins 0% against all 16 small enemies, by auto and by hand. So none is fair with its true level. On: auto 5 to 88%, the captain by hand 100% against 14 of 16, and an escape is all or nothing, because each fight starts at one fixed distance.
- Asked from other sessions: world: `setup: () => g.setup(fighter)` and a line for `join-fight.js` (`after`: yard, pirates, research, crew). Yard and pirates: skip a ship that has `parts` already (pirates keep the style). Until these lines are there, `game-fight.js` does the same in the page, without the systems for the enemy.
- `arena()` and `result()` of the movement session (`game-arena.js`) stay the base: the field of the hex, and what lies there after the fight. `open(ctx, { place, own, foe, done })` in `show-field.js` takes that place and two finished ships. An id of a place still works, for the show room.
- The picture: an own ship is raised from its design, others from their model. The order of parts is NOT the same (42 of 53 hulls differ), so `sim` goes to the part of the same kind within 1 m. A part that `armed()` added has no picture. Checked in review: on all 53 hulls each part of the model finds its partner. A hull that the player took, and a yard ship that pirates stole, have their own model too.

**Out**, to `done(battle)` and `fight.end`: as today, and the nevenite of an escape, which nobody pays now. New file `join-fight.js`:
- First version: only the ship of the player keeps damage for each part (system id `damage`). Enemies keep `wear`, as today.
- `look()`: `[number, hurt]` for each changed part. The entry also holds hull, design text and wear after the fight. When hull or design differ, it is dropped. A repair pays the hurt parts first, then the destroyed ones, and a destroyed part works again only when all of it is paid. Wear from a storm or a job comes on top, the same for each part. `gone` is never set on a yard ship.
- A ship without an entry starts with hurt = wear x .5 on each part, and wear after a fight = share of lost parts x 1.6, both as before.
- Magazines: `ship.ammo = { missiles, slugs }` from `join-supply.js` (economy session): what is loaded. No number = full. `battle.sides[k].slugs` and the stock of each cell are what is left; the economy reads them.
- Wrecks: `salvage.look()` reads the battle already, now with the true ship.
- Screen: "Go on" only. It names lost parts, people who are down and missiles used. Who is dead decides the crew system later.
- Open, with the economy session: a ship that has only railguns and no slug left counts as having no weapon, so it loses the fight and becomes a wreck.

**Then: the chance that an order is followed**, with `loyal.js`: see `westerlund-group.md`, the battle of several ships.

**What can go wrong.** An improved ship makes fights easier: measure auto and by hand for the start ship against each pirate hull before and after, report, do not tune · a save without a `join-fight` part gets an empty one · a large crew: measure the frame · the page dies in a fight: the save holds the state before it.

**Test.** (1) All hulls: each part of the page model finds its partner in `fighter()`. (2) All small hulls fight 3 turns. (3) Through all `SYSTEMS`: a skilled crew, research and hunger change the side in the battle; the cache of `dress()` stays equal. (4) Fight, end, second fight: the damage is that of the end of the first. (5) Partial repair, full repair, refit, captured ship: scaled, whole, dropped, dropped. (6) The ships that the worker gets are equal to `b.sides[].P`. (7) `PLACES` is equal before and after. (8) Start ship at wear .4: push slowed one time. (9) Old tests do not change. (10) `game-play.mjs` in the browser: fight by hand, back, wreck, second fight, save, load; pictures; time of a frame.

**Not here, for others.** "Let the crew fight" (`auto()` in `game-core.js`) uses fixed odds and ignores the ships. What a destroyed part costs, and where: yard.
