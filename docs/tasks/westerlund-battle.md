# Plan: a physical combat core and resources that run out (ordered by the Maintainer, 2026-12-22)

**Outcome.** A fight is decided by mass, speed, thickness, energy, heat and time, not by hit points. The player wins by aim and timing. Done: the physics tests and the tactics tests below pass, and one playable fight on the page uses the core.

**Problem.** `sim.js` breaks hulls apart for real (cells, joints, drift), but a shot is two invented numbers (`r`, `e`). No armor, shield, heat, power, flight time or defense exists. The nine combat screens show sample numbers.

**Designs.** 1: tables (weapon against armor gives damage). Fast to tune, and exactly the pretended simulation that the order forbids. 2: a small physical model with known laws in SI units, stepped in time, in front of `sim.js`, which stays the judge of what breaks. 3: full particle and heat fields. Too slow for a browser. **Choice: 2**, in `battle.js` (pure, no three.js, own random source).

**The laws**
- *Slug*: energy ½mv², flight time d/v. It misses by gun spread × distance plus the way the target can move in that time (½at²). Penetration of a long rod at these speeds: length × √(density of rod / density of plate).
- *Armor is not a module.* It is plate over a region of the hull: material, thickness, side. Path through it = thickness / cos(angle); a flat angle can turn a slug away. It costs only mass (area × thickness × density), and mass costs turn rate, acceleration and nevenite. Each hit takes thickness away at that place, so two shots at one place matter. Radiators and nozzles cannot be covered.
- *Laser*: spot size from wavelength, mirror and distance; intensity in the spot melts plate at power / (area × density × heat of ablation). Dwell time on one place matters.
- *Missile*: burn, then coast; flight time from its own acceleration. Shaped charge: penetration from its diameter.
- *Shield*: stores energy up to a limit. Each hit goes in as energy; part of it stays as heat. Over the limit it goes off, and it comes back only when it has cooled below a set value. Types differ: thick in front, panes, scales (few hits at one time), field (good against slugs and plasma, nothing against light).
- *Heat*: everything makes heat. Heat sinks: mass × heat capacity × temperature rise. Radiators: εσAT⁴. Shoot the radiators and the shield stays off longer, the guns stop and the reactor must throttle.
- *Power*: a reactor in watts charges capacitors in joules; guns, lasers and shields share them.
- *Defense*: flak cloud (fragments per m² against the size of the missile gives the chance), point defense laser (dwell per missile, so many at once get through), sand screen (mass per m² weakens a beam and grows thin as it spreads), decoys (split the seekers), roll (spreads a beam round the hull, turns a strong side to the enemy).

**A turn.** Time stops. Both sides give orders with a start second, a weapon and a target part. Then the clock runs, 1/60 s steps, and flight time is real, so the order of launch is not the order of arrival. Pilot skill changes spread, reaction time and how many orders fit. The enemy uses the same orders and the same laws. Residual energy behind the plate goes into `sim.hit()` at that point; crater size from energy^(1/3). A dead module changes power, heat and thrust at once.

**Resources.** `deposit.js`: a body has mass, density and parts by mass (rock, ice, metal, nevenite). A mining laser removes laser power × efficiency / energy per kg. The body loses exactly what the hold gains; its size follows from the mass left, and at zero it is gone. Large bodies split into pieces. Food and water: goods with demand from colonies only; no ship or person uses them.

**What can go wrong.** Real space distances make fights slow (choose 5 to 200 km, and say it). One best order wins always (tactics test). Energy appears from nothing (balance test). Numbers look exact but are samples: each constant has its source and a "sample" or "law" mark.

**Test** (`battle.test.mjs`, `deposit.test.mjs`, node): each law against hand-worked values; energy in = energy out + stored within 1%; same seed, same fight; a slug that stops at 200 mm goes through after a laser has thinned the plate; a staggered attack (break the shield, hit in its off window, then the reactor) wins clearly more often than the same shots at once, over 500 fights; killing radiators makes the off window longer; flak stops 10 missiles but not 60 at the same second; no single weapon wins more than 65% against all six sample ships; kg mined = kg lost.
