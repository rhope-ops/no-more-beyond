# Westerlund: research and ship building, the real rules (plan, 2026-12-23)

**Order**: `docs/specs/westerlund-decisions.md`, "List of the systems", "Xenoform parts are for research", "Resources", "Rules the visuals must show". Pure modules, no pictures. Done = the tests at the end pass over many seeds, and the ships of the factions are checked.

**Problem.** The builder screen (`show-panels-build.js`), the fight (`battle.js`) and the yards (`build-data.js`) each have their own idea of a ship. Measured with the rule of the screen (all guns on the reactor, all heat on the radiators, 1.5 x lift): 0 of 53 hulls of the factions pass (heat stops 49, lift 41, power 39, the bridge 15). The fight allows more: guns load from the battery. Research is one screen with six factions; nothing in the war uses it.

**Designs, ship building**
- A. The rules of the screen for everybody. Simplest, but every fleet fails, and the fight disagrees.
- **B (chosen). One neutral sheet, one check.** `ship-rules.js`: `sheet()` from a saved design, from a state of the screen or from a ship of the fight; `check(sheet)` gives faults (it does not work) and notes (it works, but). Each number is what `battle.js` does with it.
- C. Try each design in a real fight. True, but slow, and it gives no reason in words.

**Rules of the check.** Size: a reactor feeds its `size` in sections, and a section carries at most 450 t of parts (measured: hulls of the factions have 154 to 448). Command: the bridge counts what takes orders (guns, shields, drives, sensors), not tanks, cargo and beds (measured: 8 small hulls are still over the 12 of their bridge). Lift: 1.5 x the Folder engines; more mass needs more of them (open: 41 hulls are over it, and the ASI has no Folder engine). Power: all without guns must fit the reactor; guns may use the battery, and the sheet says for how many seconds. Heat: the same at rest; in the fight, seconds until the guns stop, by the law of `engine()`. Crew: a hand at each station, a bed for each person that needs one, one leader for each open department (`staff.js`); room, weight and green go to the mood (`yard-life.js`) as notes. Forms: a large form only over its length. At most one Demiurge piece. No Xenoform part. Places: no two parts in one place.
**Yard** (`ship-yard.js`): price, goods and days from `PARTS`, `MIX`, `GANG` and `STYLE`; a slip that is long enough; a refit pays for what changes; who sells what to whom (maker, standing, tier, research). Saved form: one short line of text with a version.

**Designs, research**
- A. A fixed tree with points. Simple, one best order.
- **B (chosen). A web from a seed.** `research.js`: topics in six fields (parts, efficiency, construction, counters, Xenoform copies, Demiurges). A topic asks for one of 2 to 4 earlier topics, chosen by seed and faction; price and evidence differ by run. A laboratory has people; more people help less and less. Evidence (salvage, samples, data of fights, tonnes built) sets how far a topic can go, and the same evidence again gives half. A faction has a style for each field.
- C. Free research without topics (only levels). Nothing to choose, nothing to steal.

**War.** `research-war.js`, a subclass of the war in `intel-run.js`, so that file does not change: fights give data and salvage, a Xenoform wreck gives samples, UIC and the Navy share, the Spacers sell, the ASI buys and steals and gives nothing. A copy never teaches more than its source knows. Result: a small level for ships, days in the yard, and `war.tech()` of the building simulation.
**Row 11, price of growth (proposal)**: level 2 = 45 days of a usual laboratory and 200,000 t built, level 3 = 120 more days and 2 million t. So growth comes from building first.
**No endless gain.** Each line has three steps with less in each. The sum for a ship stays under 12% of level, so the order of `strength.js` stays. Counters grow old (half in 120 days). Knowledge bought cannot be sold at a profit. No topic makes research faster.

**What can go wrong.** A topic nobody can reach (each needs only lower ranks; test) · the check allows a ship that fails in the fight (test with random designs) · the screen and the check disagree (the screen stays stricter; it shows both) · the balance moves (nothing changes without a laboratory; the default war is the same) · one best way (test with four plans) · branches of others change the same lines (edits in their files: 5 lines at most).

**Test.** `ship-rules.test.mjs`: all hulls of the factions, with a list of those that fail and why; 300 random designs: each allowed one shoots, moves and keeps its energy account in a fight; each fault alone gives its sentence; save and load. `research.test.mjs`: 200 seeds x 10 laboratories: every topic and every part can be reached; two runs differ; the sum has a limit; 20 years give no more than the caps; no plan of four wins in more than half of the runs. `research-war.test.mjs`: a short war with laboratories, the same seed gives the same war. All present tests stay as they are.
