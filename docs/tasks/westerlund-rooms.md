# Westerlund: parts for making, laboratory, medical and hangar (plan, version 1, 2026-12-23)

**Order.** The Maintainer: "modules at any size ... less efficient the smaller", and the hub "needs to show every category of ship modules". The coordinator: these parts are the work of this session. The rules of supply: `docs/tasks/westerlund-supply.md` (reviewed), numbers in `eco-supply.js`.
**Problem.** `parts.js` has no part that makes something, and none for a laboratory, a sickbay or a hangar. So no design can choose them, and the hub has four empty categories.
**Designs.** A. One part "workshop" with a setting for what it makes: few parts, but size, room and heat do not differ. **B (chosen). A part for each work, in forms by size, as the reactors have.** C. Free size in tonnes: exact, but the builder, the check, the save and the fight know only whole parts.

**The parts** (in `parts.js` and `SEATS`; no picture work, every number a sample)
| id | makes | small, any frame | medium, over 400 m | large, over 1000 m |
|---|---|---|---|---|
| `refine` | refinery | 110 t, 2 people | 700 t, 5 | 4,000 t, 12 |
| `icer` | ice | the same | the same | the same |
| `farm` | farm | the same | the same | the same |
| `fab` | electronics | the same | the same | the same |
| `arms` | missiles or slugs, the player chooses | the same | the same | the same |
| `lab`, `med` | - | 60 t, 2 people | 300 t, 6 | - |
| `hangar` | - | 90 t, 1 person | 900 t, 4 | - |
1. The medium form is `<id>2`, the large one `<id>3`. `makes: [steps]` (names of STEPS), `form`: 0, 1, 2. The yield, the speed and the gas come only from `eco-supply.js`: a part says step, form and mass, never a yield. Power .03 MW for each t, heat the `gw` of the step.
2. No size is forbidden. Room, power, heat, beds and lift are the only limits, by the present `check()`. A part that nobody runs makes nothing (`run: 'inter'`, stations as in the table; a robot counts).
3. New kinds: `maker`, `lab`, `med`, `hangar`. They stop no shot and shoot nothing; in a fight they are mass, room and targets. No model yet: a plain housing.
4. Tiers: small forms basic, medium complex, large advanced (with nevenite, as all). So the player can buy the small ones at once, and the others come by trust or research. Makers: `refine` exu, `icer` gfd, `farm` spc, `fab` nmb, `arms` jsn, `lab` uic, `med` jsn, `hangar` exu. Better technology is a share of the loss (`TECH` in `eco-supply.js`), not another part.
5. What they do: makers work in `join-supply.js` (economy session), which asks `yard` `makers { ship }` -> [{ id, step, form, tonnes, seat: 'part.x.t' }]. `lab`: the ship counts as an own laboratory for the study of a module (2 days, not 5). `med` and `hangar`: only data (`heals`, `bays`), for the crew session and for the fight.
6. `check(design).n` gets `days` for each store and what each maker makes and needs in a day, from `use`, `tanks` and `make` of `eco-supply.js`, so the player sees it before the price.
**What can go wrong.** New parts move old results: the research web of each faction gets topics, `START` and the prices of the war change. So the new parts have no topic and no place in `FIT`, until a balance run says that they may (flag `civil: 1`; the web, `START` and the doctrine leave them out, the yards sell them). · A small ship lives alone for nothing: then it has no room for guns, see the test. · A pump: only through `make`, which never gives more than goes in.
**Test.** Each part fits a small or a large frame, and the check names the limit when it does not · results of research and war for one seed are the same as before, byte for byte · a small ship that makes all it needs (about 770 t) loses to its armed sister in 9 of 10 fights · two ships of one mass with and without makers: days in space, room and cost differ · the larger form gives more for each kg · `makers` leaves out a part without people and a part that is gone.
**Asks of others.** Economy: `makes` is a list; the numbers of the table. Hub: categories by kind. World and crew: none now.
