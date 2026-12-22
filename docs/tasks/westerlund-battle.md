# Plan, version 2: a physical combat core and resources that run out (ordered by the Maintainer, 2026-12-22)

Status: reviewed twice; the corrections are in. Build started 2026-12-22.

**Outcome.** Mass, speed, thickness, energy, heat and time decide a fight, not hit points. The player wins by aim and timing. Done: the tests below pass, and one playable fight on the page uses the core. Version 1 failed its review (10 MAJOR, worked with numbers); this version takes in all 12 findings.

**Problem.** `sim.js` breaks hulls apart for real, but a shot is two invented numbers. Armor, shield, heat, power, flight time and defense do not exist.

**Designs.** 1: damage tables (forbidden by the order). 2: known laws in SI units, stepped in time, in front of `sim.js`. 3: full particle and heat fields (too slow). **Choice: 2.** `battle.js` is pure and has its own random source.

**One table.** `parts.js` holds every part for the ship builder and the battle: mass, power, heat, forms. The builder's own numbers move there. A *component* sits on the hull and takes no module place. A *module* takes a place inside, much more power, and an AI or an interfacer. Some parts have both forms; the module form needs a frame over 400 m. The nine approved combat screens stay as they are.

Xenoform parts are never installed: they go to the home faction for research, which unlocks new parts or better values.

**The laws** (each constant marked `law` or `sample`)
- *Guns*: slug energy = gun power × charge time × efficiency; mass follows from energy and speed, length from mass and shape. Long-rod penetration = length × √(density ratio); speed does not change it. Slugs steer at the end: 1 m spread. A thin outer skin breaks up small slugs before the plate.
- *Armor component*: a box of brittle 4 m tiles round one vital part, at its true place and size (as warships do; the models give module places, not hull plates). Path = thickness / cos(angle). A laser or a hit cracks a whole tile, so "thin it, then shoot there" works. Mass = area × thickness × density. Radiators and nozzles stay bare.
- *Armor module*, the powered belt: its field breaks up the jet of a shaped charge, and its coolant takes heat out of tiles between hits and under wide beams. It does not stop a heavy slug, and focused laser light is too fast for it. Without power it is plate.
- *Laser*: spot from wavelength, mirror and distance; burn-through time from power, area, density and heat of ablation.
- *Missile*: burn, coast, shaped charge. *Flak*: bursts per second and a limited number of targets tracked at one time, so 10 fail and 60 at the same second get through.
- *Shield*: stores GJ, sheds them as heat, goes off when full, returns at 40%. Ships of 150 m mostly have none; they live by plate, flak and turning.
- *Active defense*: orders with a start second, each with a price. Overcharge: the shield takes about 50% more for some seconds, empties the capacitors, makes heat, and stays off longer if it still breaks. Flak barrage: more bursts, then an empty magazine. Sand screen, decoys, roll, drop the shield early, vent coolant (cold at once, one time only).
- *Heat*: sinks, and radiators by εσAT⁴. JSN ships have no radiators outside: a large cold store inside, strong for a short fight, then finished.
- *Heat lance*: a heat engine from the hot sink to a cold store drives a laser. About 15% of the heat that it draws leaves as light (1,600 K to 800 K); the rest fills the cold store. So it gives a burst that radiators cannot, not a better radiator. Xenoform and NMB nevenite versions break this law, and the table says so.
- *Power*: reactor, batteries and capacitors. A ship without its reactor fights on until the batteries are empty, so the reactor is not always the best target.

- *Crew*: each person or machine has a station (a module) or a bunk (a habitat). When a module takes damage, the energy that goes in there decides who is hurt; a destroyed module kills most of those in it, and the fragments of a plate that was pierced hurt people behind it even if the module still works. A module without its interfacer stops until somebody walks there (time = distance), and an AI module goes on. *Particle beam*: a dose in gray through the plate, weakened by mass per m²; it stops people in seconds to minutes and leaves the hull whole. Water tanks and the citadel protect. *Electromagnetic*: stops machines and AI modules, not people. So a human crew and a machine crew need different attacks. *Capture*: a ship whose crew cannot fight can be boarded and taken; what still works is what you own.

- *Doctrine* (`doctrine.js`, data only): what a faction likes to fire, its distance, its order of targets, when it boards or leaves, what it counts as a victory. It moves most plans, not all. Table: `docs/specs/westerlund-decisions.md`, "Boarding and faction strategy".
- *Boarding ram*: a craft with mass and speed that must survive flak, go through the plate (the same law as a slug, but slow and heavy, with a cutting charge) and stop inside. Who comes out fights section by section, through doors that can be shut.

**Damage.** New `sim.strike(path, joules)`: damage = energy / (cell mass × J per kg) along the path, one call for each penetration, no effect on morale unless it goes in. `sim.hit()` stays for the older films. Swept hits, because a slug crosses 133 m in one step. Every fight clones its ship first.

**People in `sim.js`.** Per station: fit, hurt, down, dead. A ship whose crew is down does not fight fires, dump cargo, launch pods or scuttle, so it can be taken; capture must come before the crew leaves.

**Start values** (sample): plate round vital parts 0.40 / 0.55 / 0.85 m for 150 / 600 / 1500 m; at 600 m: slug 9 kg through 0.28 m, shield 2.2 GJ, 30 missiles, tile strength 100 / 70 / 45% after 0 / 1 / 2 hits, particle beam 40 MW. Dose: 30 to 80 Gy down within about 5 minutes, 200 Gy within one turn. The rest: the review table in `docs/reviews/westerlund-battle-plan.md`.

**A turn.** 10 s at 10 to 60 km; a fight takes about 8 to 15 turns. Both sides plan at the same time, then the clock runs. Flight time is real, so launch order is not arrival order. Pilot skill changes spread, reaction and the number of orders.

**Resources.** `deposit.js`: a body has mass, density and parts by mass. Laser energy / 2 kJ per kg (breaking rock, not boiling it) × efficiency = kg mined; the body loses what the hold gains, its size follows, and at zero it is gone. The miners in the port take from a deposit too. Food and water: demand from people on colonies, a little from stations, none from ships.

**Test.** Laws against hand-worked values. Scaling: double speed = 4 × energy, same depth. One whole fight worked by hand. Energy balance within 1%. Same seed, same fight. Stagger (missiles timed for the off window of the shield; guns do not wait) beats the same shots at once by 20 points or more over 500 fights. Each law has its own prediction when it is off: no shield limit, and stagger falls to about 50%; no tile cracking, and slugs never go through plate; no flak channels, and a full salvo is no better than a thin one. Each plan has a *different* plan that holds it to 65% or less (against stagger: drop your own shield early, which is an order). Beam only: 65% or less against human crews, almost never against machines. Each part form tested against each threat. Each doctrine has a counter that wins 60% or more against it, and no single ship and plan wins above 65% against all six. The careful attack (shield down, particle beam, boarding) takes a ship with 80% or more of its modules alive, and the brutal one does not. Every loss of crew has a cause in the log. kg mined = kg lost.
