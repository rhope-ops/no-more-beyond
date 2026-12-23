# The fight that starts from the world: true ships in, true damage out

**Order.** The coordinator, 2026-12-23: "make the fight that a player starts from the world yours: from game.html into the fight and back, with the true ships, crew, damage, magazines, wrecks. The world session owns game.html, you own the fight screen. Then the chance that an order is followed." The Maintainer, same day: "ammunition needs to be considered"; a module that was not hit can be recovered whole.

**Problem** (read in the code of cc60e2c4).
1. `fightView()` in `game-fight.js` ignores the data of both ships. It builds the start ship new, and `outfit()` arms the enemy from its hull. Lost for the fight: the own design (`dataOf()` in `join-yard.js`), the crew (`aboard()`), research (`improve()`), hunger (`vigour()`), pirate modules (`dress()`), an improved enemy.
2. The enemy never gets parts or people: `setup` in `game-serve.js` gives a copy of the plain world ship. So the systems that change a battle ship skip it.
3. Damage is one number: `wear` is spread evenly over all parts, `gone` is not read, and after the fight only a share comes back.
4. Missiles are always full, and nobody hears what was used.
5. It changes the shared table `PLACES.yard1` while the fight runs, because the fight takes only the id of a place.

**Designs.** A. *More patches in `game-fight.js`*: quick, but the rules and the screen keep two truths. B. *One entrance with the finished ships*: the worker makes both battle ships, the systems change them, the page only shows and plays them. C. *The fight runs in the worker*, the page draws frames: clean, but a rewrite of the film.
**Choice: B.**

**In.**
- New file `play-world.js`, pure. `fighter(S)`: a ship of the world as a battle ship. Own yard: `dataOf()` does it already, later in the chain. Others: `dress(hull, mods)` of `intel.js` with the name and level of S; each place in `gone` becomes `kind: 'none'`; the people are cut to `S.crew`, those with a station last; a hull without data gets the usual one of its size, as in `join-salvage.js`. `wear` stays on the ship as `worn`.
- The world session changes one line: `setup: () => g.setup(fighter)`. Until then `game-fight.js` calls it in the page for a ship that has no parts, and the systems still miss the enemy.
- Which part is worn: a fixed hash of ship id and part number, mean = `wear`, never a lost part. After a fight the true damage of each part is kept, see "Out".
- `open(ctx, { own, foe, rules, field, seed, done })` in `show-field.js`: `Fight` takes a place object and two finished ships in place of an id. `match()`, `trial()`, `asked()` and `play-worker.js` take the same object, so the numbers on the choice screen come from the same ships. A place id still works, for the show room. No shared table changes.
- The picture: an own ship is raised from its true design (`designOf()`), others from their model. Rules and model have the same order of parts (`shipFrom()`), so the page adds only `sim` by number; when the counts differ it stops with a clear error, not with a wrong part. A lost part is dark from the start.
- The arms of an enemy stay weak for the first ship (`ARMS`, samples of the world session) until the common balance pass. They go through `rules.mass`, so it is one number at one place.

**Out**, to `done(battle)` and then `fight.end`: as today (`won`, `lost`, `fled`, `taken`, `hurt`, `dead`), and from a `look` of a new system file `join-fight.js`: for each ship `parts: [[number, hurt, missiles left]]` for parts that changed, and `gone`: numbers of destroyed parts. `join-fight.js` keeps this for ships of the player and for enemies that live, gives it to the next fight, and drops it when a repair takes `wear` away. It sets `gone` by `x.set`. It has no own dice.
- Magazines: `ammo` comes from the economy session (form asked: pieces for each kind, missing = full). Until it is there: a ship of the player keeps the missiles that are left, and a port with `parts` in store fills them; no price yet.
- Wrecks: `salvage.look()` reads the battle already. It gets true ships now, so its ledger is right without a change.
- Screen: "Go on" only, no "Fight again". The end names lost parts, dead people and missiles used.

**Then: the chance that an order is followed**, with `loyal.js` (crew session): the plan is in `westerlund-group.md`. The own crew first, because a world fight has one ship on each side.

**What can go wrong.** An improved ship makes the first fights too easy or too hard: measure auto and by hand for the start ship against each pirate hull before and after, report it, do not tune · a save from before has no `join-fight` part: `start()` gives an empty one · 178 people in the start fight: measure the frame · the page dies in a fight: the save holds the state before it · two systems set `gone`: salvage sets it after a cut, the fight adds to it.

**Test.** (1) For all hulls in `HULLS`: `fighter()` gives a ship that fights 3 turns. (2) A ship with three `gone` parts and `wear` .4: those parts are off, the mean is .4, the same twice. (3) Each `fight()` of a system reaches the battle: a skilled crew, research and hunger change the numbers of the side. (4) Fight, end, second fight: the damage and the missiles are those of the end of the first. (5) Repair: all whole. (6) The trials of the choice screen use the same parts as the screen. (7) `PLACES` is equal before and after. (8) The old tests of play, yard and game do not change. (9) In the browser, `game-play.mjs`: start, fight by hand, back, wreck, second fight, save and load; pictures; time of a frame.
