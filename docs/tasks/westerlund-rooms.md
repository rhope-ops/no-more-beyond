# Westerlund: parts for making, laboratory, medical and hangar (plan, version 2, 2026-12-23)

**Order.** The Maintainer: "modules at any size ... less efficient the smaller", and the hub "needs to show every category of ship modules". The coordinator: these parts are the work of this session. The rules of supply: `docs/tasks/westerlund-supply.md` (reviewed), numbers in `eco-supply.js`.
**Problem.** `parts.js` has no part that makes something, and none for a laboratory, a sickbay or a hangar. So no design can choose them, and the hub has four empty categories.
**Designs.** A. One part "workshop" with a setting for what it makes: few parts, but size, room and heat do not differ. **B (chosen). A part for each work, in forms by size, as the reactors have.** C. Free size in tonnes: exact, but the builder, the check, the save and the fight know only whole parts.

**The parts** (in `parts.js` and `SEATS`; no picture work, every number a sample). All sit in the core, so they take the length of the ship: that is the real limit of a small one.
| id | makes | small, any frame | medium, over 400 m | large, over 1000 m |
|---|---|---|---|---|
| `refine` `icer` `farm` `fab` `rockets` `slugs` | refinery, ice, farm, electronics, missiles, slugs | 110 t, 1 section, 2 people, 24,000 cr | 700 t, 3, 5, 150,000 cr | 4,000 t, 8, 12, 850,000 cr |
| `lab` `med` | - | 60 t, 1, 2, 30,000 cr | 300 t, 2, 6, 140,000 cr | - |
| `hangar` | - | 90 t, 1, 1, 15,000 cr | 900 t, 4, 4, 140,000 cr | - |
1. The medium form is `<id>2`, the large one `<id>3`. `makes: '<step>'` (a name of STEPS), `form`: 0, 1, 2. Yield, speed and gas come only from `eco-supply.js`: a part says step, form and mass. Power .03 MW for each t. Heat .06 MW for each t, all day: `measure()` counts it for the kinds `maker` and `lab` with the guns silent, so it needs radiators.
2. No size is forbidden: room, power, heat, beds and lift are the only limits. A part that nobody runs makes nothing (`run: 'inter'`). A machine can run it, for 1 MW at each seat (today 1 MW for the whole part: that stays for guns).
3. New kinds: `maker`, `lab`, `med`, `hangar`. In a fight they are mass and targets, and they stop a shot by their mass like each other part.
4. `civil: 1`: each faction has all of them in `START`, so a yard can build them and no faction has to learn them. The player has a topic for each one that is not basic, at the end of the own web and with an own roll, so all other topics stay as they were. Tiers: small basic, medium complex, large advanced: the player gets the larger ones by trust or by research. Makers: `refine` exu, `icer` gfd, `farm` spc, `fab` nmb, `rockets` jsn, `slugs` exu, `lab` uic, `med` jsn, `hangar` exu.
5. What they do: makers work in `join-supply.js` (economy session), which asks `yard` `rooms { ship, kind: 'maker' }` -> [{ id, kind, step, form, tonnes, seat: 'part.x.t', op }]. `lab` on the ship with somebody at it: a module is studied in 2 days, not 5. `med` (`heals`) and `hangar` (`bays`) are data for the crew session and the fight.
6. Second step, when `eco-supply.js` is in the joined branch: `check(design).n.days` for each store, with the gas that the makers burn, and what each maker needs and makes in a day, so the player sees it before the price.
**What can go wrong.** New parts move old results: the web and its dice. So the webs of the factions do not change, and a test compares. · A pump: only through `make`, which never gives more than goes in. · A ship that lives for ever: nobody makes rare metals and nobody scoops gas on board, so each ship needs a port in the end; the text of the check says what is still missing.
**Test.** Each part fits a frame of its size, and the check names the limit when it does not · the web and the first 1,500 days of research for 3 seeds are the same as before · power and heat of a maker are counted, also with a machine at it · two ships of one mass: the one with 7 makers loses to its sister with guns in 9 of 10 fights · 7 small makers do not all fit the start ship with its berths and hold · the larger form gives more for each kg · `rooms` leaves out a part without people · a yard of a faction builds the medium form for a friend, and refuses a stranger · an old design loads as before.
**Asks of others.** Economy: names of steps. Hub: categories by the four new kinds in its table, and the plain housing for a part without a shape (its plan has it). World and crew: none now.

**Review of version 1** (fresh reviewer): 5 MAJOR, 5 MINOR, all taken in.

**State** (2026-12-23): step 1 is built (`parts.js`, `ship-rules.js`, `ship-yard.js` without a change, `research.js`, `join-yard.js` ask `rooms`; test `rooms.test.mjs`). Step 2 waits for `eco-supply.js` in the joined branch. Missing pictures: all 24 parts; the builder screen does not list them until they have a shape.
