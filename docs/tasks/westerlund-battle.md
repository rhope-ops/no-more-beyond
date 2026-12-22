# Plan, version 2: a physical combat core and resources that run out (ordered by the Maintainer, 2026-12-22)

**Outcome.** Mass, speed, thickness, energy, heat and time decide a fight, not hit points. The player wins by aim and timing. Done: the tests below pass, and one playable fight on the page uses the core. Version 1 failed its review (10 MAJOR, worked with numbers); this version takes in all 12 findings.

**Problem.** `sim.js` breaks hulls apart for real, but a shot is two invented numbers. Armor, shield, heat, power, flight time and defense do not exist.

**Designs.** 1: damage tables (forbidden by the order). 2: known laws in SI units, stepped in time, in front of `sim.js`. 3: full particle and heat fields (too slow). **Choice: 2.** `battle.js` is pure and has its own random source.

**One table.** `parts.js` holds every part for the ship builder and the battle: mass, power, heat, forms. The builder's own numbers move there. A *component* sits on the hull and takes no module place. A *module* takes a place inside, much more power, and an AI or an interfacer. Some parts have both forms; the module form needs a frame over 400 m. The nine approved combat screens stay as they are.

**The laws** (each constant marked `law` or `sample`)
- *Guns*: slug energy = gun power × charge time × efficiency; mass follows from energy and speed, length from mass and shape. Long-rod penetration = length × √(density ratio); speed does not change it. Slugs steer at the end: 1 m spread. A thin outer skin breaks up small slugs before the plate.
- *Armor component*: a box of brittle 4 m tiles round one vital part, at its true place and size (as warships do; the models give module places, not hull plates). Path = thickness / cos(angle). A laser or a hit cracks a whole tile, so "thin it, then shoot there" works. Mass = area × thickness × density. Radiators and nozzles stay bare.
- *Armor module*, the powered belt: its field breaks up the jet of a shaped charge, and its coolant takes heat out of tiles between hits and under wide beams. It does not stop a heavy slug, and focused laser light is too fast for it. Without power it is plate.
- *Laser*: spot from wavelength, mirror and distance; burn-through time from power, area, density and heat of ablation.
- *Missile*: burn, coast, shaped charge. *Flak*: bursts per second and a limited number of targets tracked at one time, so 10 fail and 60 at the same second get through.
- *Shield*: stores GJ, sheds them as heat, goes off when full, returns at 40%. Ships of 150 m mostly have none; they live by plate, flak and turning.
- *Heat*: sinks, and radiators by εσAT⁴. JSN ships have no radiators outside: a large cold store inside, strong for a short fight, then finished.
- *Heat lance*: a heat engine from the hot sink to a cold store drives a laser. About 15% of the heat that it draws leaves as light (1,600 K to 800 K); the rest fills the cold store. So it gives a burst that radiators cannot, not a better radiator. Xenoform and NMB nevenite versions break this law, and the table says so.
- *Power*: reactor, batteries and capacitors. A ship without its reactor fights on until the batteries are empty, so the reactor is not always the best target.

**Damage.** New `sim.strike(path, joules)`: damage = energy / (cell mass × J per kg) along the path, one call for each penetration, no effect on morale unless it goes in. `sim.hit()` stays for the older films. Swept hits, because a slug crosses 133 m in one step. Every fight clones its ship first.

**A turn.** 10 s at 10 to 60 km; a fight takes about 8 to 15 turns. Both sides plan at the same time, then the clock runs. Flight time is real, so launch order is not arrival order. Pilot skill changes spread, reaction and the number of orders.

**Resources.** `deposit.js`: a body has mass, density and parts by mass. Laser energy / 2 kJ per kg (breaking rock, not boiling it) × efficiency = kg mined; the body loses what the hold gains, its size follows, and at zero it is gone. The miners in the port take from a deposit too. Food and water: demand from people on colonies, a little from stations, none from ships.

**Test.** Laws against hand-worked values. Scaling: double speed = 4 × energy, same depth. One whole fight worked by hand. Energy balance within 1%. Same seed, same fight. Stagger (shield, then its off window, then the vital part) beats the same shots at once by 20 points or more over 500 fights; **with one law switched off, its advantage must go away** (shield limit, tile cracking, radiators, flak channels). Equal-mass ships; a search for the best answer to each plan finds no plan that wins above 65% against all. Each part form tested against each threat. kg mined = kg lost.
