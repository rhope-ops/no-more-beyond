# Plan: intelligence in the Westerlund war (ordered by the Maintainer, 2026-12-22)

Status: version 1, for review. Branch `claude/westerlund-intelligence`.

**Outcome.** What a survivor saw changes what its faction builds and where it attacks. Done: the tests below pass, and one page plays a real run: a fight, survivors go home, a refit, a later interception.

**Problem.** Each fight of `battle.js` starts from nothing: `HABITS` never change, nobody remembers, and no fleet is hunted because it is weak.

**Designs.** 1: a table "A saw missiles, so A builds flak" (pretended; the same answer for all). 2: each faction holds a picture of each enemy, built only from what its witnesses saw; it tests its own possible refits against that picture with real duels, inside its style, budget and slips. 3: a learning network (cannot be explained or tested). **Choice: 2.** One duel takes 10 ms (150 m ship) to 40 ms (1,500 m), so a memory of duel results makes it fast enough.

**Files.** `intel-data.js` (samples: styles, courage, refit packs, the habit of The Congress), `intel.js` (the rules), `intel-run.js` (a small war of sites, yards and fleets that uses the rules), `intel.test.mjs`, `show-world-intel.js` (the page). No drawing in the first three.

**How it works**
- *Fleet*: ships of three sizes, each with 0 to 2 refit packs (flak, plate, shield, cold, rail, light, cells, dose, pulse, drive). A pack moves the mix of `armed()`; the mass of arms stays, so each pack costs something else. A style names the packs that a faction takes gladly, takes at a high price, or never takes.
- *Fleet fight*: pairs of ships fight real duels with the log on; a winner goes on with its true damage, crew and missiles. A fleet leaves when its losses pass the limit of its courage. Assumption: a fleet fight is a row of duels, because `battle.js` knows two ships only.
- *Witness*: takes from the log only events up to its own last second, and only what can be seen (launches, beams, size, distance, what stopped its own shots, what broke its own parts). A weapon that never fired is not in the report.
- *Ways home*: a ship that left (whole report), a pod (needs a pick-up; the holder of the field can take it), a message before death (needs a bridge and power; short; can be overheard), a Reach mind (if its core lived). Each has a day of arrival and can be caught at the sites on its way. Nothing comes home: the faction knows "missing", with the last known place.
- *Picture*: for each enemy, share of each weapon and each size with a weight. Weight = confidence x half-life by age (30 days, sample). Old and new reports mix, so a changed enemy is seen late. Holograms and false trails enter as normal reports; two reports that disagree lower the confidence.
- *Answer*: a yard slip that is free draws 3 to 5 options from the style, tests each with duels against ships drawn from the picture, and takes one by score + style + chance. The Navy shares its picture with its friends; The Congress refits few ships but fast (minds move); the Spacers sell reports; the Reach learns also from a total loss; No More Beyond buys; the Union changes slowly; the Federation builds more, not better. Xenoforms draw a new habit in each visit, so a picture of them helps only in part.
- *Watch*: a scout, probe or station sees a fleet at a stop of its Folder route: heat, distance and `sensor.sees` from `parts.js`, a line without rock (`block()` in `field.js`), dust. Far or short looks give sizes only; near looks give weapons.
- *Interception*: only from the believed fleet: chance to win (duel memory), can it reach a later stop in time, nevenite for the way there and back, worth of the prize, courage. The real fight uses the real fleet.
- *Player*: the same functions with a faction `you`. `view(war, f)` is an allow-list of what f may know; the page reads only this, and shows the truth only after the run.

**What can go wrong.** All fleets become one best fleet (style limits, packs that cost mass, old reports, test 6). A picture leaks the truth (test 2). Too slow (memory of duels, small sizes in tests, a limit on duels for each day). Over-learning never ends (half-life). Interceptions never or always happen (test 5 counts both).

**Tests** (`node --test`, seeded, each under one minute; suites run at the same time)
1. No survivor and no message: the picture does not change, only "missing". 2. Two true fleets that show the same events give the same report; a silent weapon is absent. 3. Age lowers the weight; a decoy gives a wrong picture. 4. After reports of missiles the answer beats those missiles more often than the old fleet does, on fresh seeds, and a changed enemy takes that gain away. 5. Interception: a weak believed fleet is hunted, a strong one is not, no fuel means no, and a false trail leads to a lost fight. 6. 24 seeds: the fleets of two factions stay apart, the same faction differs between seeds, and no fleet beats all others. 7. The same seed gives the same run. 8. `view()` has no field of the truth.
