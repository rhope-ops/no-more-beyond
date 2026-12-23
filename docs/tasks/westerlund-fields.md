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

## Third step: the field matches the sky (2026-12-23, ordered by the Maintainer)

**Problem.** The field takes only two sky colours from the body. The ring has fixed brown colours, a random depth and a random thickness; the rocks are grey-brown everywhere; the light comes from one fixed direction; and each hex of one ring gets another ring, because the hex key is in the seed of the body. The Maintainer: the hex must match what the player sees. The first example that must be perfect: a fight deep in the ring of a gas giant.

**Designs.** (1) The field reads the colours of a finished sky picture: simple, but the rules and the tests cannot check it. (2) One pure file turns the description of the body (`place()` in `space-gen.js`) into material and light, and the sky and the field both read it. (3) The sky session makes the whole ring, near and far: no seam, but the rules would not know what hides a ship. **Choice: 2.** The description exists, it is plain data, and each value can be tested.

**What is built**
- `noise.js`: the noise for the processor, moved out of `show-sky-kit.js` (which exports it as before), so files without three.js can use it.
- `field-body.js` (pure): `across(ring, x)`: density and colour at x (0 inner edge, 1 outer edge), the formula of `ringPicture()`, which then calls it, so there is one formula. `ringAt(ring, x)`: colour, optical depth, half thickness, pieces. `spot(ring, x, wide, r)`: a hex is 100,000 km wide, so the fight stands at a place in it where the ring is dense enough to hide a ship. `turned(p, ...)`: the axes that turn the sky to the frame of the fight. `matter(p, kind)`: colours of the rocks, the ice, the gas.
- Frame: the ring lies flat (normal = +y), the sun is on the side of the ships, the world stands near the enemy when the angle to the sun allows it. Without a ring the light stays behind the player, and the sky turns with it.
- `makeField()` gives `body: { axes, light, ring, stone, gas }`. `content.body` can bring `{ seed, family, x, wide }` or a finished `place` from `skyOf`.
- `field-ring.js`: the sheet takes colour, depth and sun from the body, with the scattering law of the far ring; grooves run round the world that the player sees; pieces of the ring stand around both ships (one draw for each ship, no work for each frame but one position).
- The sky itself (world, sun, moons, far ring) comes from the sky session.

**What can go wrong.** Another optical depth changes a tested fight: checked with the stock entry before and after. A faint ring hides nobody: the fight takes at least .12, stated here. Pieces cost time without a graphics card: measured, limit 10% of the frame. The two sessions choose different brightness: one constant, compared in one picture.

**Test.** Same body and other hex: same material, same light colour, other place in the ring. Same formula: `across()` against numbers from `ringPicture()`. Axes: right-handed, the ring normal goes to +y, the sun goes over the ring. Every family gives a complete field. Pictures of three rings (ice, rock, dust) with their giant.

**State of the third step (2026-12-23).** Built and tested, with the plan review (5 MAJOR) and the first code review (5 MAJOR) repaired:
- One body gives one ring, one rock and one light in all its hexes. With the real world branch (e809ffa0): 17,400 hexes in 2 games, none fails, one ring for each body.
- `content.in` (what lies round a place) gives the ground: a station, a signal or a wreck in a ring has the ring. Until `skyOf` is there, one body has rock in the field where the map says ice.
- The young ring has clumps along its circle in the sky and not in the field.
- Each hex has its own layout. Of eight hexes of a kind at most the tested share says `fair`. The table keeps one entry (quiet: auto 28%, by hand 75%, 80 fights); rocks and ring went out, because by hand they won 95 and 98%. `node field-stock.mjs --check --prune` does this.
- Ships up to 3.3 km: cover, distance and the search of the pilot grow with the ship. Ships up to 900 m are as before.
- `after(fight).left` is the whole list for the next fight: new and old wrecks, cuts, halves, wear. Places are those of the layout, so the start distance does not move them. A ship that left or was taken is no wreck.
- Not built: the world, the star and the far ring behind the field (sky session); clumps of a young ring.
- **The way from the map to the fight and back** (`game-arena.js`, pure; `game-fight.js`, the page): `arena(setup, ship)` makes the place from the hex, `result(battle, setup)` gives lost, fled, taken, hurt, dead and `left` (all that lies in the hex now, a lost ship with its id of the world). Played on `game.html` with the world branch: a ring hex and a rock hex, from the open fight to the next day of the world, no errors. The world does not store `left` yet (asked for, with the world session). The arms of an enemy (`ARMS`) were tuned in the old fixed fields: on that page auto wins 5 to 30% in the ring and 0 to 5% between rocks.

## Fourth step: terrain is worth a decision (ordered 2026-12-23, plan)

**Problem.** Cover exists, but most kinds give one idea (hide). The Maintainer wants 2 or 3 real choices in each field that change who wins, each with a price that the player sees before the order. Goal: a good player in the own terrain wins about 15 points more than in open space, and one who ignores it wins nothing more; the crew without a captain uses some of it, and the enemy too; and the map gives a reason to choose the place.

**Designs.** (1) A bonus for each kind (+20% shield in dust): simple, but no decision and no physics. (2) New rules for each kind, one by one: rich, but nine sets of rules, and no captain knows them. (3) Four general rules that each kind uses in its own way, so one captain can weigh them all. **Choice: 3.**

**The four rules**
- *Break it:* a railgun or a laser at a rock or an ice body for one turn makes a cloud there (law: mass from the energy of the shot, ice boils at 2.6 MJ/kg; then the depth of the cloud over its size). It hides both sides for 20 to 40 s. Price: the guns do not hit the enemy, and you see nothing through it either.
- *Crowded space:* in the plane of a ring and in dust, the pieces hit a ship: heat and small wear, by its cross-section and speed (law: energy = depth x area x density x v^2 / 2). A ship of 3 km takes about 20 times more than a frigate. Price: you take some too.
- *Pull:* near a moon or deep in the well of the giant, a fall gives speed without burn and without heat, down only. Price: the climb back costs propellant.
- *Bait:* a mine field, a gap in the ring and a wreck stop who follows. A player can lay mines from the own missiles into a gap (one salvo gives two mines). Price: those missiles are gone.
- With the rules that exist: shade against a hot star, wrecks that light cuts, warm rock that betrays a ship.

**Choices for each kind:** ring: dive, pull a large ship into the plane, mine the gap · ice: boil a cloud, warm-ice hunt, hide · rocks: cloud of dust, over or under, hide · dust and gas: hide and lose own sight, stay at the edge to shoot out, drift cold · moon: shade, fall behind the horizon, climb last · sun: keep the enemy in the light, share of shade, shield up late · wreck: hide, cut, bait · mines: drift, lure, clear with flak · open space: none (this is the measure).

**What the player sees:** the Move and Guns rows show for each choice one line with gain and price, from the same function that the captain uses (`worth()`), before the order. The brief names the 2 or 3 choices. **The map** shows for each hex, for the own ship against a usual enemy there: good, even or bad ground, and why (large ship: not the ring).

**Order.** 1. crowded space + break it (ring, ice, rocks, gas), captain and page. 2. pull (moon). 3. mines from missiles. 4. the word on the map (world session).
**Test.** For each kind 200 fights on fixed seeds, frigate against a stronger ship: by hand with the choices, by hand without them, auto; the same pair in open space. Goal: first minus open space 10 to 20 points, second within 5 points of open space. Each law against a number by hand. Time of a plan as now or less.
**What can go wrong.** Cloud everywhere makes fights long: a limit of one cloud for each rock. The captain wins more than the player: his skill stays. The balance changes for fields that exist: c2, l1, a1 keep the new rules off until the numbers are good.
