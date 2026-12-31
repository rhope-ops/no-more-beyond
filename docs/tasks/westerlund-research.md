# Westerlund: research and ship building, the real rules (plan, 2026-12-23)

**Order**: `docs/specs/westerlund-decisions.md`, "List of the systems", "Xenoform parts are for research", "Resources", "Rules the visuals must show". Pure modules, no pictures. Done = the tests at the end pass over many seeds, and the ships of the factions are checked.

**Problem.** The builder screen (`show-panels-build.js`), the fight (`battle.js`) and the yards (`build-data.js`) each have their own idea of a ship. Measured with the rule of the screen (all guns on the reactor, all heat on the radiators, 1.5 x lift): 0 of 53 hulls of the factions pass (heat stops 49, lift 41, power 39, the bridge 15). The fight allows more: guns load from the battery. Research is one screen with six factions; nothing in the war uses it.

**Designs, ship building**
- A. The rules of the screen for everybody. Simplest, but every fleet fails, and the fight disagrees.
- **B (chosen). One neutral sheet, one check.** `ship-rules.js`: `sheet()` from a saved design, from a state of the screen or from a ship of the fight; `check(sheet)` gives faults (it does not work) and notes (it works, but). Power and heat in a fight follow the formula of `engine()`.
- C. Try each design in a real fight. True, but slow, and it gives no reason in words.

**Rules of the check.** Size: a reactor feeds its `size` in sections, and a section carries at most 450 t of parts (measured: hulls of the factions have 154 to 448). Command: the bridge counts what takes orders (guns, shields, drives, sensors), not tanks, cargo and beds (measured: 8 small hulls are still over the 12 of their bridge). Lift: 1.5 x the Folder engines; more mass needs more of them. `parts.js` has no engine for large hulls, so a large ring round a large hull lifts more (table `LIFT`); the ASI has no Folder engine and fails. Power: all without guns must fit the reactor; guns may use the battery, and the sheet says for how many seconds. Heat: a fault only when the ship gets too hot with its guns silent; else seconds until the guns stop. Ice in place of radiators: seconds until it is used up, a note. Crew: a hand at each station, a bed for each person that needs one (a hull of the fight does not list its cabins: a note "not in the data"), one leader for each open department (`staff.js`); room, weight and green go to the mood (`yard-life.js`) as notes. Forms: a large form only over its length. At most one Demiurge piece, with the note that every faction will want it. No Xenoform part. Places: no two parts in one place.
**Yard** (`ship-yard.js`): price, goods and days from `PARTS`, `MIX`, `GANG` and `STYLE`; a slip that is long enough; a refit pays for what changes; who sells what to whom (maker, standing, tier, research). Saved form: one short line of text with a version.

**Designs, research**
- A. A fixed tree with points. Simple, one best order.
- **B (chosen). A web from a seed.** `research.js`: topics in six fields (parts, efficiency, construction, counters, Xenoform copies, Demiurges). A topic asks for one of 2 to 4 earlier topics, chosen by seed and faction; price and evidence differ by run. A laboratory has people; more people help less and less. Evidence (salvage, samples, data of fights, tonnes built) sets how far a topic can go, and the same evidence again gives half. A faction has a style for each field.
- C. Free research without topics (only levels). Nothing to choose, nothing to steal.

**War.** `research-war.js`, a subclass of the war in `intel-run.js`, so that file does not change: fights give data and salvage, a Xenoform wreck gives samples, UIC and the Navy share, the Spacers sell, the ASI buys and steals and gives nothing. A copy never teaches more than its source knows. Result: a small level for ships, days in the yard, and `war.tech()` of the building simulation.
**Row 11, price of growth (proposal)**: level 2 = 1,500 kg of salvaged technology studied and 3 finished structures, level 3 = 6,000 kg more and 10 structures. The kilograms are those of the economy (`LAB` in `eco-data.js`, agreed), and `war.tech()` of `build-war.js` takes the level. So growth comes from building first.
**No endless gain.** Each line has three steps with less in each. The sum for a ship stays under 5% of level, with the levels and the lead of the economy inside it. Measured, 40 fights for each of 5 neighbouring pairs: at 5% the order of `strength.js` stays, at 12% capital Congress ships win 34 of 40 against No More Beyond (0 before). Counters grow old (half in 120 days). Knowledge bought cannot be sold at a profit. No topic makes research faster.

**What can go wrong.** A topic nobody can reach (each needs only lower ranks; test) · the check allows a ship that fails in the fight (test with random designs) · the screen and the check disagree (`trouble()` of the screen takes its verdict from the check, and adds its own stricter stop for power and heat, because `yard.test.mjs` asks for it: a question for the Administrator) · the balance moves (nothing changes without a laboratory; the default war is the same) · one best way (test with four plans) · branches of others change the same lines (edits in their files: 5 lines at most).

**Test.** `ship-rules.test.mjs`: all hulls of the factions, with a list of those that fail and why; 300 random designs: each allowed one shoots, moves and keeps its energy account in a fight; each fault alone gives its sentence; save and load. `research.test.mjs`: 200 seeds x 10 laboratories: every topic and every part can be reached; two runs differ; the sum has a limit; 20 years give no more than the caps; no plan of four wins in more than half of the runs. `research-war.test.mjs`: a short war with laboratories, the same seed gives the same war. All present tests stay as they are.

**Review (2026-12-23, fresh reviewer): 5 MAJOR, 5 MINOR, all taken in.** Not reproduced: 533 t for a section; with the shares of the parts the most is 448 t.

## State, 2026-12-23

Built: `ship-rules.js`, `ship-yard.js`, `research.js`, `xeno-lab.js` (the rules of the research screen, moved), `research-war.js`, and four test files. `trouble()` of the builder and `toShip()` of `yard-ship.js` use the new rules.
- Hulls of the factions: 43 of 53 pass. Too heavy for the Folder engine: `exu-P-role1`, `exu-P-role3`. No Folder engine: all six ASI hulls. No cooling in a fight (a fault in `shipdata.js`, told to the balance session): the two small Navy hulls and the two small ASI hulls.
- Four plans of research in 120 runs: better parts 12 wins, counters 44, Xenoform copies 30, Demiurges 34.
- Stand-ins: `insideOf()` until `eco-data.js` is merged; the ids in `DEMI` until `demi-lore.js` is merged; in the war of `intel-run.js` five new ships count as one structure.
- Code review (2026-12-23, fresh reviewer): 4 MAJOR, 8 MINOR, all fixed. Review of the fixes (another fresh reviewer): 2 MAJOR, 3 MINOR, all fixed with tests; these last five fixes have only a self-review. The builder screen keeps its stricter stop for power and heat until the Administrator decides.
- Not built: a save of a complete `LabWar` (the war of `intel-run.js` has none; `World.save()` keeps the research), a screen for the web, the buttons of the player's own laboratory, and salvage from the rescue branch.

## Joined to the one world, 2026-12-23

Contract: `westerlund-world.md`, version 3. Files: `join-research.js`, `join-yard.js`, test `join.test.mjs` with the real core. The branch `claude/westerlund-world` (1ce31ff8) is merged into this one for the test.
- Research: a laboratory at each capital; it eats `salvage` and `xenotech` from the store there. The player rents one, chooses topics, brings goods. Five years, 3 seeds: 0.1 ms for a day, 33 to 36 KB, level 2 from day 233 to 1,450, level 3 from day 567.
- Yards: the design is one line of text in `mods[0]` of the ship; refit, new ship, board, sell, price, parts. The yard writes class and tonnes of a design on the ship (`cls`, `t`), so large ships (up to 2,600 m, the longest slip of a capital) are known to the map.
- The price of growth is one table, `GROWTH` in `research.js` (A now).
- Open: the war of the world does not ask for `level`, `days` and `thrift` yet; the trade stand-in does not know `salvage` and `xenotech`; the screen of both.
- Reviews of the joins: first 3 MAJOR and 9 MINOR, then 2 MAJOR and 4 MINOR in the fixes; the review of the coordinator of 808caef3: 5 MAJOR and 3 MINOR. All fixed with tests. The last fixes have only a self-review.
- `BATTERY` in `ship-rules.js`: guns on the battery in the builder, off, waits for row 17 of `westerlund-waiting.md`.
