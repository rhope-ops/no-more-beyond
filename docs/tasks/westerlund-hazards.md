# Plan: cover, hazards and sensors (ordered by the Administrator, 2026-12-22)

Status: reviewed on 2026-12-22 (6 MAJOR, all accepted). The part "After the review" at the end wins over the text before it. Paths are in `previews/westerlund/`. **[M]** = I measured or calculated it today from the numbers in the code. **[G]** = guess or sample. Line numbers can move, because other agents edit this tree. No fact here comes from memory notes.

**1. Outcome.** Where a ship stands decides what it sees, what can hit it, and who shoots first. **Done:** all tests in table E pass. A Jovian ship that starts in cover fires first without an answer in 70% of 200 fights or more; the right counter cuts that to 30% or less. Two elements on the previewer page run on the real rules, not on a script.

**2. What exists.**
- *The fight is a duel by distance.* `battle.js` has one number `d` and one speed `drift` (:57, :203). Side 0 stands at the origin and side 1 at +x (:165). `1 - S.k` is everywhere (:119, :148). There are no positions, no bodies and no third ship.
- *Can be used:* plate and parts on a line in 3D, `line()` (:94), and "this part is behind another part" (:242). Also `scan`, which makes the sender brighter (:139, :161), decoys (:128, :191), sand that weakens light (:170), heat, radiators and ice (:156), and `mine` and `split` (deposit.js:13, :18). Wreck pieces come from `Sim.bodies` (sim.js:55). Places carry `field`, `ring`, `comet`, `event` and `sun.flare` (space-gen.js:28, :70, :83-109). The tag `state:hidden` exists (tags.js:18).
- *Pictures:* cells without an answer (show-charts-hex.js:51), the "No line" sign (:32), the guess of the next place (:70). `show-charts-hex-turns.js` c1 already draws rock shadows on cells, but only as a toy: nothing in `battle.js` knows it.
- *Missing:* positions, bodies, zones, a real sensor law, memory, hiding. `look()` (:239) always gives every part of the enemy. The two 1,500 m ships have no sensor part [M]. Gravity weapons and mines have films but no law in `battle.js`. One part of the law is ready: the limit of a hole, 4,000 t, in `hole-law.js` (the Administrator, 2026-12-24).

**3. Designs.**
- (1) *Zone cards:* each cell has a modifier. Cheap, but a pretended sim, which the order forbids.
- (2) *Real bodies on the plane:* ships keep x, z and speed. A body is 1 to 4 balls with mass, speed and temperature, up to 200 m above or below the plane [G]. A zone is a ball, a cone or a sheet with an opacity for each wavelength.
- (3) *Full 3D with orbits and particles:* true, but hard to plan on hexes, and slow.
- **Choice: 2.** Cells are 2 km wide (817 cells for 64 km) and are only the way to read and to order; the rules use metres.
- *Line of sight:* a segment against a ball, in 3D. With `u` = unit vector from a to b and s = (c − a)·u, the line is blocked if 0 < s < d and |a + s·u − c| < R. It is tested for each target part, so a small rock covers only some parts. One function serves the fight, the enemy planner and the sign on the screen. Zones weaken by e^−τ (Beer and Lambert), with τ = opacity × length inside.

**4. Sensors.** The worked numbers decide the design:
- *Calibration.* "Sees a warm ship at 90,000 km" (parts.js:36, :58) with 528 MW from the radiators of a cruiser gives a floor of 5.2e-9 W/m2 [M].
- *So nobody hides in open space.* A 600 m hull at only 50 K shows at about 480 km, at 150 K at about 5,600 km [M, skin area G]. A fight is at 10 to 60 km. Cold alone hides nothing.
- *Three real ways to hide.* (a) Behind a body. (b) Inside a cloud: τ of about 14 for a hot cruiser, about 9 for a silent one, at 30 km [M]. (c) Among lookalikes: an 80 m rock at 150 K gives 2.1 MW, the same as the skin of a silent cruiser at 150 K [M]. Then the enemy sees it, but does not know it.
- *Stored heat is the clock.* Radiators shut, shield and flak off: a ship of 150 or 600 m has about 13 turns, a Navy capital ship about 43 turns of ice [M]. Then it opens its radiators, or its guns stop (battle.js:34).
- *A burn is seen by all.* Jet power = thrust × exhaust speed / 2. A cruiser at an exhaust speed of 50 km/s [G] gives about 6 TW. The plume behind the ship gets its own line test, so a burn can betray a ship behind a rock.
- *Range.* Heat gives only a direction. Range comes from two eyes far apart: error = d² × 12 µrad / base. A slug needs 30 m or less (`SHIFT.divert`, battle.js:21), so a 600 m ship has a solution at 39 km, a 150 m ship only at 19 km [M]. Else it moves sideways or sends a ping.
- *Ping.* It gives range to 1 m and goes through fine dust, but not through rock. Everybody with a line to the sender then has a full solution on the sender.
- *Memory.* The last place grows by ½·a·t²: 216 m after 10 s and 866 m after 20 s for a cruiser [M].
- *A ship without a sensor part* sees with its hull: one tenth of the range, and no ping [G]. States: table A.

**5. Hazards:** table B. **What blocks what:** table C.

**6. Bodies that change.** Each body holds a `deposit()`, so mass, size and shadow shrink together.
- By the approved 2 kJ/kg, a 5 m rock breaks after about 10 cruiser slugs, a 10 m rock after 75, a 20 m rock after 600. A 40 MW laser needs 31 minutes for a 10 m rock [M]. So a rock that hides a whole ship outlasts a fight.
- In a fight, cover is lost because a ship moves, because a rock drifts or turns, because small rocks and wrecks break, or because a ship pulls the rock: a cruiser moves an 80 m rock 100 m in about 67 s [M].
- Between fights, mining makes it smaller for good. `split` adds two smaller bodies.
- *Wrecks:* about 0.16 m of steel on average [M]. They block all sight, light for seconds, and many slugs not at all. Pieces that break off a living ship become bodies at once. A whole ship as a new wreck needs a fight of more than two.

**7. Ambush:** table D. The enemy planner gets only its own knowledge, never the true state. Every ambush leaves at least one sign before the first shot: a warm lump, a hidden star, one rock too many.

**8. What the player sees.** Little text, four signs:
- *Plane:* cells that your sensors cannot see are black (the approved a2). Cells where the enemy cannot see you have a bright edge.
- *Before you commit:* for each weapon a line to the target. It is whole if free, and it stops at the rock with a cross and the word "Blocked" if not. For the end of the turn it shows a second, thin line.
- *Contacts:* a smear (unknown), a ring (contact), a ring with a direction (track), a cross on parts (solution). Shapes differ, not only colors. A lost contact is a circle that grows.
- *3D view:* the shadow of a rock is a faint dark cone while time stands still. In the sequence, a ship that you do not see is not drawn. Your heat shows as one bar: "Hidden for 6 turns".

**9. Files and jobs.** The door is a subclass, so **nobody edits `battle.js`**: `FieldBattle extends Battle` overrides `tick`, `send`, `land`, `shine`, `engine`, `flak`, `los` and `obey`, which are all called through `this`. `sight(b, k)` wraps `look`. `duelField` replaces `duel`, because `duel` calls `look` directly (:303). First write the format of body and zone in 20 lines at the top of `field.js`; then three builders work at once.
- **Job A, rules:** `field-data.js` (numbers, each marked law or sample), `field.js` (bodies, zones, `block`, shadow map, motion), `sight.js` (states, memory, ping, decoys), `field-battle.js`, `field.test.mjs`.
- **Job B, places and factions:** `hazards.js` (`fieldOf(place)` reads space-gen.js and changes nothing in it; timed events), `ambush.js` (table D as data, search and hide plans), `ambush.test.mjs`.
- **Job C, pictures:** `show-field.js`, `show-field-kit.js`, `show-field-sight.js`. It starts with a small field made by hand.
- **Integration, last:** the word `'field'` in `PARTS` and a line in `WEAK` (show.js:22, :25), the status file, the previewer. `show-charts-hex.js` stays untouched; it has open work of others.
- *Rules of the door:* never draw from `b.r`; every joule goes through `S.ins` or `S.outs`; an empty field gives the same fight, byte for byte. If the balance agent renames one of these methods, a test fails.

**10. Tests and cost:** table E.

**11. First slice.** Three hazards: **rocks** (`belt`), **a comet jet** (`comet`), **old wrecks** (any place). Two new elements with 3 versions each. The previewer gets each element as soon as it runs.
- *Combat, "Cover and debris":* c1 A cruiser steps behind a rock, and the laser cuts the rock. l1 Two ships in a comet jet: light fails, a ping and a slug do not. a1 A Navy ship wakes between wrecks.
- *Interface, "What your sensors know":* built on the approved a2 (blind cells), l1 (lines and numbers) and a3 (where it will be). The player moves and sees the blocked line change.
- *Order:* rules and "Blocked" sign, then film c1 on the page, then sensors, then the ambush. Slice 2: ring plane, hot fragments, flare, thrown rocks. Slice 3: more than two ships, mines, gravity.

**12. What can go wrong.**
- The drawn rock and the rule differ, so the sign lies (test 4; draw the rock from its balls).
- Both sides hide and nothing happens (the heat clock, and a hidden ship cannot win; test 10).
- Moves are slow: 330 m from rest to rest takes 17 s for a cruiser, one cell takes 43 s [M]. So fights must start with speed, and cover must be near.
- A 1,370 m ship needs a rock of about 700 m in radius; in most fields it hides behind a world or in a cloud.
- The player calls an ambush unfair (show the sign that was missed after the fight).
- Three-sided fights need a layer above `battle.js`. Until then a third ship can only join after the first duel ends.
- Balance changes under us: test with an empty field first.

**13. The Administrator decides.**
1. *Does the 3D sequence show an enemy that your ship cannot see?* **REC:** no; a replay after the fight shows it. Else: a ghost outline.
2. *May a big rock outlast a fight?* **REC:** yes, true energy; cover is lost by motion, small rocks and later mining. Else: loose rubble that breaks about 100 times more easily.

The documents answer the rest: dense fields are the model (decisions, line 161), and battles are "as big as needed" (answer 16).

## A. States

| State | Needs | Player sees | Allows |
|---|---|---|---|
| Unknown | no line, or signal under 5 × noise | nothing, or black cells | a shot at a cell |
| Contact | signal of 5 × noise or more | smear or ring, direction, heat | a ping, a probe |
| Track | range and speed; known as a ship by a burn, extra heat, or a path that no rock takes | ring, course, error circle | missiles, boarding craft |
| Solution | error of 30 m or less, and a free line | parts, hits in % | slugs; lasers and beams on parts |
| Memory | was a track, line lost | last place, growing circle | missiles for about 25 s [G] |

Decoy: a burning load of 2 t at 5 MJ/kg gives 500 MW for 20 s, enough to look like a cruiser. It is smaller and hotter, so a track shows the trick.

## B. Hazards

| Hazard, family | Mechanism | Sensors | Weapons, shield, hull, crew, heat, fuel | Use it to | Best |
|---|---|---|---|---|---|
| Asteroid field, `belt` | balls; number above size R falls as R^−2.5 | line blocked, lookalikes | stops slugs and light; a collision at 50 m/s is ½mv² | hide, make missiles go round | Spacers |
| Ring plane, `ring` | light left = e^(−τ / sin angle); τ = 1 at 10° leaves 0.3% [M] | a wall between above and below | light stopped, most slugs pass; crossing costs small hits | dive through, shoot from below | Navy |
| Dust and gas, `pair`, `pulsar` shell | τ = 1.5 × kg/m2 / (density × grain size) | heat and light fade, radar passes | light fades, missile eyes are blind | blind a laser ship | Union |
| Comet jet, `comet` | 100 t/s at 500 m/s, 1 km wide, 10 µm grains: τ about 30 [M]. The long tail is thin and hides nothing | opaque near the head only | light stopped, slugs pass, small push | hide a hot ship | Navy |
| Ice that melts, `belt`, `ring`, `comet` | 2.8 MJ/kg to turn ice to gas; heat of radiators on a wall = P / 4πr² | a warm spot on the ice betrays a ship | a laser hit makes a cloud for some seconds; ice gives fuel | read the warm spot | Spacers |
| Debris of an old battle, any | 0.16 m of mean steel; cools by εσT⁴ | false warm contacts | many slugs pass; power on the shield = ½ρAv³ (at 1e-6 kg/m3 about 120 MW at 2 km/s, more than its 80 MW of cooling) [M] | play dead | Reach, Navy |
| Molten fragments, `tide` | a 50 m rock at 1,200 K gives 3.3 GW [M] | even open radiators are lost in it | radiators work worse: T⁴ − T⁴ of the walls | hide hot | NMB |
| Radiation belt, `storm`, `ring` at a giant | charged particles; near Io about 0.004 Gy in a turn: no harm in a fight, harm in days | false points, noise × 10 [G] | bare AI modules can stop, as in `PULSE` | meet a machine crew here | Reach |
| Stellar flare, `belt` or `quiet` with `sun.flare` | 1e28 J in 1,000 s at 0.05 AU = 14 kW/m2 [M] | blind near the star | adds heat to each lit m2; a rock gives shade | fight from the shade | Union |
| Star at your back, any with a sun | blind cone of half the star's width + 5° [G] | hides who comes out of it | none | attack from the sun | Federation |
| Pulsar sweep, `pulsar` | beam 5 to 13°, once in 6 to 15 s (space-gen.js:105) | radio blind in the sweep | trips bare electronics; plate and rock protect | time a ping or a move | Navy |
| Black hole, `hole` | tide = 2GMr/d³; ten suns at 300,000 km: 2.9 m/s² over 30 km. Clocks differ by 0.005%: no effect [M] | light bends only very near | ships drift apart, holding costs fuel and heat | make the enemy burn | NMB |
| Lightning, `storm` | a flash behind a ship shows its outline for 0.1 s | one free fix by chance | none in orbit; a strike only inside clouds, not in this plan | wait for the flash | Navy |
| Live mines, any near a wreck | warm or magnetic fuse, jet of `MISSILE`; cold as a stone | a lookalike until a ping | 66 MJ jet; the shield takes it | sweep with a decoy | Spacers |

## C. What a body stops

| Thing | Rock | Dust | Why |
|---|---|---|---|
| Heat sensor, laser, lance | yes | yes, by τ | 40 MW needs 2.2 s for each metre of rock at 30 km [M] |
| Radar, pulse | yes | no | 3 cm waves pass 10 µm grains |
| Slug | yes, over 0.46 m [M] | no | length × √(density ratio) |
| Particle beam | yes, over about 1.4 m [G] | no | its range is a mass per m2 |
| Missile, normal | goes round if the target is over 5.6 R behind the rock [M] | blind eye | it keeps 300 m/s to steer at 1,700 m/s |
| Missile, slow order | goes round almost all rocks | blind eye | 1,000 m/s: 32 s, not 20 s, for 30 km, and more time for flak [M] |
| Flak, fragments | yes | no | straight lines; flak starts only when it sees |
| Rams, pods, cutters | go round | pass | slow, and they steer all the way |
| Gravity weapon | no | no | nothing shields gravity (law); its rule in the fight does not exist yet [G]; its limit does: 4,000 t, then the hole is gone (`hole-law.js`) |
| Neutrinos of a reactor | no | no | not usable: 1 GW gives about one count in 900 days for each tonne of detector at 30 km, if it is fission [M, reactor type G] |

## D. Factions

| Faction | Hides or hunts | Counter |
|---|---|---|
| Golden Federation | A small picket sees; many launchers fire from behind rocks | Kill the picket, and their missiles fly blind |
| Extrasolar Union | Does not hide. Guards its flanks with rocks and aims down the one open lane | Never enter the lane; use dust, come from the side |
| Jovian Systems Navy | Cold on ice, no radiators. Lights up at close range with lasers and pulses | Ping early, stay out of 15 km, then make it long |
| No More Beyond | Charges behind a rock, steps out, fires, steps back; later gravity weapons through the rock | Many small threats from two sides, when it is empty |
| Spacers | Know every rock from their chart; nets and mines at the good hiding places | Do not take the best cover; pull a rock away |
| Perdition's Reach | Plays dead between wrecks, then a fast attack inside 16 km | Shoot warm wrecks, keep a free lane, seal the doors |
| Xenoforms | One rock too many, and its mass does not fit its size | Count the rocks, watch which one does not drift |

## E. Tests that can fail, and cost

| No. | Test | Limit |
|---|---|---|
| 1 | Empty field against `Battle`, 50 seeds | same log |
| 2 | Method names and the shape of `look` that the door needs | all there |
| 3 | By hand: ranges, τ, stored heat, 0.46 m, 2.2 s, 5.6 R | within 1% |
| 4 | Sign before the turn = what the fight does, same positions, 10,000 lines; outline of the drawn rock against its balls | 0 wrong; 5% |
| 5 | Energy balance `leak`; mass of all bodies | 1%; 1e-9 |
| 6 | Same seed, same fight; enemy plan unchanged when only a hidden fact changes | 100% |
| 7 | Silent cruiser in a field of 40 rocks against one in the open: known as a ship after 3 turns | 30% or less; 100% |
| 8 | A ping finds it, and the sender is then hit more often | 90% or more; +20 points |
| 9 | Same ship from cover against open; with the right counter | +15 points or more; within 5 points |
| 10 | Fights with no shot in 10 turns; ambushes without a sign | under 5%; 0 |
| 11 | Each hazard off: its own prediction disappears | all in table B that are built |
| Cost | Rules for each turn with 64 bodies; a turn today takes 11 to 81 ms with plans [M] | 3 ms more |
| Cost | Shadow map, 817 cells × 4 ships × 64 bodies: 1.4 ms in node [M] | 4 ms, only on a change |
| Cost | Each frame: extra script; draw calls; lamps | 1 ms; 6; none |
| Cost | Both test files together (they run by themselves, check.local.sh:14) | 40 s |

60 FPS at 4K needs a graphics card and a person; I cannot measure it here. Assumptions: 2 km cells (medium); skin areas 6,000 / 80,000 / 500,000 m2 (low, take them from the meshes before the first test); bodies near the plane (medium).

### Critical Files for Implementation
- previews/westerlund/battle.js (read, do not edit)
- previews/westerlund/deposit.js
- previews/westerlund/space-gen.js
- previews/westerlund/show-charts-hex.js
- previews/westerlund/show.js

## After the review (this part wins)

1. **Slugs.** An error in range lies along the path of the slug. What counts is the miss to the side: angle error × distance, plus crossing speed × range error / slug speed. So a ship with a free line can shoot at normal distances without a ping.
2. **No lookalikes at fight range.** At 30 km a 600 m ship is about 1,700 pixels long for such a sensor: its shape gives it away. A ship hides behind a body or inside a cloud, never as "one more rock". Lookalikes stay for long range (thousands of km), before a fight. Ambush signs at fight range: a warm glow on the ice, gas at the edge of a rock, a star that goes dark, a missing echo.
3. **Cover that works.** Fights at cover start at rest relative to a rock, 200 to 500 m from its edge. Rocks stand in dense clusters, 150 to 300 m in radius. Orders to move are in metres: "step out", "step back", "go round". The hex cells show the place; they are not the step.
4. **A blind side cannot aim.** Without a line, `obey`, `send` and `shine` refuse the order; missiles can go to a remembered place. A test proves it: today a side with an empty list of targets still hits.
5. **One truth.** Positions and speeds are the only state; `d` and `drift` are read from them. A burn has a direction and books its heat and propellant. Tests: a straight empty field gives the same log as `Battle`, and a sideways burn has its own test by hand.
6. **The bridge comes first.** No page file uses `battle.js` yet. The first job draws one real duel on the hex plane, with real plans, and the player gives the orders.
7. **Smaller corrections.** 625 km, not 480 km, for a hull at 50 K; a missile needs about 22 s for 30 km; slugs and lasers break rock by one rule; the film shows a small rock that breaks or a hole, not a big rock cut in two; the view of a side is an allow-list for each state, so that a new field in `look` cannot leak. Fights in the test files are fixed scenes; statistics (200 fights and more) run by hand.
8. **Decided by the Administrator (2026-12-22):** the 3D fight does not show an enemy that your ship cannot see (what it can sense still shows: launches, flashes, incoming fire), and a replay shows it later. A big rock can outlast a fight.

**First slice, one builder:** (1) the bridge; (2) positions, a burn with a direction, one `block()` for the rules and the sign; (3) one cluster of 5 to 8 large rocks, both ships start near cover; (4) rocks stop light, slugs and sight, with the signs "Blocked" and black cells; (5) one Jovian ambush and its counter, playable on the page. Then the comet jet, then wrecks, then the rest of table B.
