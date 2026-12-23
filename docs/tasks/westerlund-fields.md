# Plan: a field for each hex (order of the Maintainer, 2026-12-23, through the coordinator)

Words of the Maintainer: "I want the player to navigate across hexes and encounter things there. are you making it so hexes can contain places where combat happens on a semi random field that's thematically tied to the content of the hex?" **[M]** measured, **[S]** sample.

**Problem.** Five places are made by hand, and the mass of the enemy's arms is tuned by hand for each. In one place all fights are nearly the same, so 2% more mass moves auto from 35% to 8% [M, l1]. This cannot work for hundreds of hexes.

**Designs for the field.** (1) A table of kinds; each kind has rules for cover, sheet, dangers and one thing to use, and a seed sets the numbers. (2) Hand-made places, turned and scaled: safe, but always the same. (3) Take the bodies of the picture of `space-gen.js`: true to the picture, but its rocks are drawing data, too small or too far. **Choice: 1**, with `place(seed, family)` for sky, ring, ice or rock, warmth.

**Designs for a fair enemy.** (a) A formula from the power of both ships: fast, but it does not know the field. (b) Trial fights that search the mass for each field: true, but slow (about 0.1 s for each fight). (c) A formula, and the arms and the start distance differ from fight to fight by up to 20%, so the edge becomes a slope; trial fights only in the test, to set one number for each kind. **Choice: c**; b in the worker only if c does not hold. When the world gives a real enemy ship, nothing is changed: the page shows the odds, as now.

**Module** `field-make.js` (pure): `makeField({ content, seed, ships, war })` gives the form of a place in `field-data.js`.

| Kind | Cover | Sight and heat | Danger | To use |
|---|---|---|---|---|
| empty space | none, 1 far rock | clear | none | distance |
| belt | 5 to 8 rocks, 1 long rock near each ship | clear | none | over and under |
| ring | sheet, 2 to 4 rocks | wall between above and below | none | dive |
| moon | one very large ball at one side | clear | the ground | its horizon |
| gas cloud | cloud balls: sight stops after some km | thick | lasers fade | come near unseen |
| ice | long blocks | a warm ship shows more | none | a laser hit makes a cloud |
| dead fleet | 3 to 6 wrecks | warm false signs | none | cut them open |
| mine | one large rock with a shaft | warm rock | loose stone | the shaft |
| station, yard | long steel bodies | lights | its owner is angry when it is hit | its shadow |
| minefield | few rocks | clear | mines near the straight way | push the enemy into them |
| Demiurge work | plates in a strict pattern | clear | none | long straight lanes |
| Xenoform signs | ribs of thin bodies | false signs | none | unknown |
| near a hot sun | 3 rocks | sun side is blind | ships cool less in the light | shadow of a rock |

First step: empty, belt, ring, moon, dead fleet, ice (rules exist or are small). Second: gas cloud, hot sun, minefield (new rules). Third: station, mine, Demiurge, Xenoform.

**Fair by construction**, checked for each field, else the next number of the seed (at most 20 times, then a belt without surprises): each ship has a place to hide within 900 m and a free way out; no hull within 60 m of a rock at the start; the difference in the way to cover is under 300 m.
**Memory.** `war`: wrecks become thin bodies, scars make rocks smaller. At most 12 bodies in all.

**What can go wrong.** One number for each kind does not hold for all ships (say where) · the page needs models for wrecks and stations (step 1: the wreck model that exists) · more bodies make the search slow (`MOVE.looks` holds it) · the world gives groups, the fight knows two ships.

**Tests.** Same input, same field · 200 seeds of each kind: fair by the rules above, no body in a hull, plain data (JSON there and back) · 10 seeds of each kind with 8 fights: auto 20 to 35%, by hand 65 to 85%, each kind printed · `war` comes back as cover · the hand-made places do not change · page: one field of each kind opens and plays two turns without errors, pictures.
**Order.** 1 module and fair test · 2 enemy rule and measures · 3 page and pictures · 4 second step · 5 third step. Report after 3.

## After the review (6 MAJOR, 4 MINOR, all accepted; this part wins)

- **A stock of tested fields.** Where the rocks stand decides more than the mass (12 belts with one mass: by hand 0 to 87%). So `field-make.js` lays a field from a kind and a number, and `field-stock.mjs` (by hand, some minutes) plays fights in many of them: it searches the mass at which auto wins 20 to 35%, then the plan of a good player that wins 65 to 88%, and keeps only fields that hold both in fights on new seeds. The table goes to `field-stock.js`. A hex takes one entry by its seed. When balance changes, the script runs again. Pilot first: 12 belts.
- The start distance differs by up to 10%, and the enemy's cover moves with it. An entry is true for its pair of ships. For other ships the field is the same, `fair` is false, and the page shows the odds.
- Fair for each kind: cover for both, or, in open space, for nobody.
- Every function takes a place as an object, also the worker. The statistics run by hand with 200 fights or more for each kind; the suite has a small test.
- `after(fight).left` is plain JSON: { kind, pos, yaw, len }. Over 12 bodies the smallest go first.
- Moon: aim at the warm point, not at the middle. Ice has no cloud in the first step. Comet, storm, tide, pair, pulsar, hole: they get the kind that `content.kind` says, else quiet.

## State, 2026-12-23 (first step built, the stock waits for the new balance)

- `field-make.js`: six kinds (quiet, rocks, ice, wreck, ring, moon), `makeField()`. `field-battle.js`: `fightIn()`, `after()`. `show-field.js`: `inField(place)` opens one. Other words of the world give the nearest of the six. Tests: `field-make.test.mjs`. All six played to the end in a test page, no errors.
- One command: `node field-stock.mjs` searches, checks on other seeds and writes the table; `--check` only checks.
- **The first search** (96 layouts, old rules): 14 had fair win rates, mean auto 27%, by hand 79%. But 11 of them, ice, wreck and moon, had no cover for most ships: win rates alone do not show that a field is fair. These kinds are repaired (thicker blocks and wrecks, a higher horizon), their entries are out, and the search now refuses a layout without cover.
- **What holds now:** 3 entries. On other seeds: auto 27%, by hand 88%. By hand is over the goal. The ring went from 73% to 100%: to choose with 40 fights flatters.
- **Where it does not hold:** against Union and Spacer cruisers 1 of 48 layouts passed, and that one had no cover. Auto often beats them even with 2.6 times the arms.
- Not built: gas cloud, hot sun, minefield, station and yard, mine, Demiurge, Xenoform; the danger and the thing to use of each kind; a table for more than one own ship.

## Second step: rules (2026-12-23, ordered by the coordinator)

- *Gas cloud* (`clouds`): balls of gas. Law: light left = e^-depth, depth = way in the gas x depth for each m. Over 3 nobody sees through, under it a laser is weaker. Slugs and missiles go through. Danger: your laser fades too. Use: come near unseen.
- *Hot sun* (`sun`: direction, W/m2): a ship in the light gets flux x its lit side x .3 as heat (law; .3 sample). A rock between ship and sun gives shade. Not built: glare, because it would blind one side for the whole fight.
- *Minefield* (`mines`): a mine wakes when a ship burns within 500 m of it, flies at it with 200 m/s and hits like four missiles; flak can stop it. Who drifts past wakes nothing. Danger: a burn. Use: the enemy that closes in burns.
- *Ice* is at 90 K, so a hidden ship shows more on it. Each kind has one line for the danger and one for the use, and each line names a rule that exists.
- *Several enemies*: `at` holds one place for each ship, each with its own cover. The group fight itself is built by the playable session. The Union and the Spacers stay weak: the Maintainer wants 3 Union ships to equal one NMB ship.

**State of the second step:** built: gas cloud, hot sun, minefield, the lines for danger and use (the page shows them before the fight), places for up to 4 enemies. In 16 fights of each kind with a sheet, rocks or clouds, both ships always met; nobody saw the other in 28 to 59% of the turns. Mines woke 30 times in 16 fights.
**One table for which ships?** Checked with the 3 entries: `nmb-P-ship2` auto 33%, by hand 89%; `nmb-P-role5` 26% and 88%; `uic-A-ship3` 0% and 1%. So a table holds for a faction and a class, not for a class alone.
**Not built:** station, yard, mine, Demiurge, Xenoform; glare of the sun; the captain does not know the mines or the heat of the sun; no field of the three new kinds is tested for fairness.
