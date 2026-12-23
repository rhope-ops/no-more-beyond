# Plan: the Demiurges (ordered by the Maintainer, 2026-12-23)

**Outcome.** Ruins, worlds, artifacts, two ships and a crew member of the Demiurges ("Demis") are on the Westerlund page, with their technology and what people believe about them. Done = the tests below pass, each part has measured budgets, and picture sheets are in `previews/westerlund/stills/new/demi-*.jpg`.

**Problem.** The nine gates have no written form language, so nothing new can belong to them. New alien forms can fall into the look of the Xenoforms (hundreds of dark blades, thin dark shells), ASI (black slivers), The Congress (stars, inverted pyramids, sliced spheres), the Navy (black square slabs) or No More Beyond (wedges with sheen).

**Three languages, simplest first**
1. *The Opening.* Each work is one thick, pale mass with one exact, empty opening through it. The mass is cut into a few long blocks. The blocks slide on their shared faces, and that sets the opening. Outside: old, pitted, dusty. In the cuts: a perfect mirror. The work happens in the opening, never on the outside.
2. *The Held Swarm.* Many equal rods round an empty point (gate a3). Strong, but near to the Xenoform set A, and it needs many parts.
3. *The Row.* Frames in frames, always one more (gate a1). Near to the Xenoform station Tally of Three, and hard to use for a tool or a body.

**Choice: 1.** All nine gates have an opening that their blocks set: aperture (12 blocks), spear and room for five (3), corridor (6), needles, slit and fork (2), the cut ball, the rods round a free way. One sentence tells a player what it is: you can look through it. No other fleet has that. People name the works after parts of a door: Sill, Lintel, Latch, Ajar.
Limits that a test can measure: at most 72 blocks; a light mass, not black; a free line through an open work; no lamp, window, bolt, rim or mast; light only inside a cut. A sleeping work is shut and has no light.

**The generator** (`demi-form.js`, no three.js). work(seed, options) = mass (5 closed shapes) x sides of the opening (2, 3, 4, 6, 12) x cuts along the length (1 to 24) with a turn from one length to the next x state (dead, half awake, awake) x size (hand to 400 km) x damage (lost, displaced and broken blocks). A block of the closed mass moves in one straight line, so shut and open forms are exact and no block goes through another. The same seed gives the same work. Worlds: the same opening through a planet (`demi-world.js`: a shaft, a gap between two halves), a coast that follows a rule, and one world two times.

**Slices.** (a) Ruins: World element `demi`, 9 films from the generator (small, medium, vast; dead, half awake, awake), and three structures in the Structures tab. (b) Worlds: element `made`, 3 films. (c) Artifacts: element `relics`, 3 films, from a hand to a hangar. (d) Ships: fleet `dem`: Sill (small, never seen awake) and Lintel (3 km, wakes). (e) Crew: `body-dem.js`, one body in three versions, only as pay of a quest. (f) `demi-lore.js`: 12 technologies in the fields of `parts.js`, and the beliefs of each faction. Quests in `quests-hand.js`.

**What can go wrong**
- It looks like ASI, because ASI hulls are also cut solids that open. So: pale, thick, blunt ends, few blocks, and you see through it. Check: one sheet with both beside each other.
- It looks like a toy, because the forms are simple. So: age at each scale (pits, dust, plates, chipped edges), a ship beside it for size, and hard light.
- Parts that touch nothing. In a ship the shut blocks touch, and in open ships a dark core carries them. Ruins hold by a field, as the gates do; the text says so.
- A line settles what the Xenoforms are. Each belief has an owner and a doubt, the three ideas get equal weight, and a test looks for sentences that settle it.
- The new fleet breaks quests or fights of others. It gets no strength, no war and no place in `battle.js`; a wild world gets its works from an own random source, so old seeds stay.
- Relics make a player too strong. Each has a price and a risk; the numbers are samples; nothing is in the fight yet.

**Test** (`demi.test.mjs`). 2,000 seeds: the volumes of the blocks add up to the mass; no two blocks overlap, shut or open; the free line exists; the limits above hold; the number of different works; tags are known and true. Also: 12 technologies with one strength, one price, one risk; quests without faults; the crew member is only in `pay`. By hand: `connect.mjs`, `clip.mjs`, `body-fit.mjs`, `show-bench.mjs`, `tag-models.mjs --check`. Not possible here: frames per second on a graphics card.
