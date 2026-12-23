# Plan: the Demiurges (ordered by the Maintainer, 2026-12-23)

**Outcome.** Ruins, worlds, artifacts, two ships and a crew member of the Demiurges ("Demis") are on the Westerlund page, with their technology and what people believe about them. Done = the tests below pass, each part has measured budgets, and picture sheets are in `previews/westerlund/stills/new/demi-*.jpg`.

**Problem.** The nine gates have no written form language, so nothing new can belong to them. New alien forms can fall into the look of the Xenoforms (hundreds of dark blades, thin dark shells), ASI (black slivers), The Congress (stars, inverted pyramids, sliced spheres), the Navy (black square slabs) or No More Beyond (wedges with sheen).

**Three languages, simplest first**
1. *The Opening.* Each work is one thick mass of gray gate metal with one exact, empty opening through it. The mass is cut into a few long blocks. The blocks slide on their shared faces, and that sets the opening. Outside: the alloy of the gates, a little lighter, with pits and dust when you are near. In the cuts: narrow, bright mirror faces. The work happens in the opening, never on the outside.
2. *The Held Swarm.* Many equal rods round an empty point (gate a3). Strong, but near to the Xenoform set A, and it needs many parts.
3. *The Row.* Frames in frames, always one more (gate a1). Near to the Xenoform station Tally of Three, and hard to use for a tool or a body.

**Choice: 1.** Each of the nine gates is made round one empty way: that is the rule of the family. In four gates (aperture, spear, room for five, fork) sliding blocks set the opening, and new works follow these four. The other five stay as they are; the limits below are for new works only. No other fleet is one thick mass with one opening. People name the works after parts of a door: Sill, Lintel, Latch, Ajar.
Limits that a test can measure: at most 72 blocks; a gray mass, not black; a free line through an open work; no lamp, window, bolt, rim or mast; light only inside a cut. A sleeping work is shut and has no light.

**The generator** (`demi-form.js`, no three.js). work(seed, options) = mass (5 closed shapes) x sides of the opening (2, 3, 4, 6, 12) x cuts along the length (1 to 24) with a turn from one length to the next x state (dead, half awake, awake) x size (hand to 400 km) x damage (lost, displaced and broken blocks). A block of the closed mass moves in one straight line, so shut and open forms are exact and no block goes through another. The same seed gives the same work. Worlds: the same opening through a planet (`demi-world.js`: a shaft, a gap between two halves), a coast that follows a rule, and one world two times.

**Slices.** (a) Ruins: World element `demi`, 9 films from the generator (small, medium, vast; dead, half awake, awake), and three structures in the Structures tab. The structures and ships touch through a core or keys (`connect.mjs`); only a ruin in a film may float. (b) Worlds: element `made`, 3 films. (c) Artifacts: element `relics`, 3 films, from a hand to a hangar. (d) Ships: fleet `dem`: Sill (small, never seen awake) and Lintel (3 km, wakes). (e) Crew: `body-dem.js`, one body in three versions, only as pay of a quest. (f) `demi-lore.js`: 12 technologies in the fields of `parts.js`, and the beliefs of each faction. At least 6 quests by hand; a crew member is `reward: { crew }`, because `pay` is a number.

**What can go wrong**
- It looks like ASI, because ASI hulls are also cut solids that open. So: gray, thick, blunt ends, few blocks, and you see through it. Check before slice (a): one sheet with a gate, a work and an ASI hull.
- It looks like a toy, because the forms are simple. So: age at each scale (pits, dust, plates, chipped edges), a ship beside it for size, and hard light.
- A line settles what the Xenoforms are. Each belief has an owner and a doubt, the three ideas get equal weight, a test looks for bad sentences, and a fresh person reads all lines.
- The new fleet breaks quests or fights of others. All five models have the new kind `work` (tags: no `can:`), so no old search finds them. They come from an own random source: for 200 seeds the cast of each old quest stays the same (test). `dem` is in `NEW_ONLY`, has no strength, no war, no crew in the damage model and no human way to build it.
- Relics make a player too strong. Each has a price and a risk; the numbers are samples; nothing is in the fight yet.

**Test** (`demi.test.mjs`). 2,000 seeds: the volumes of the blocks add up to the mass; no two blocks overlap, shut or open; the free line exists; the limits above hold; the number of different works; tags are known and true. Also: 12 technologies with one strength, one price, one risk; quests without faults; the crew member is only in `reward`. By hand: `connect.mjs`, `clip.mjs`, `body-fit.mjs`, `show-bench.mjs`, `tag-models.mjs --check`. Not possible here: frames per second on a graphics card.

**After the fresh review (2026-12-23): 8 MAJOR, all taken in** (quests, reward, catalog list, kind `work`, old casts, contact, metal, truth about the gates). Why a crew member is active is a question for people in the game; nobody knows if it lives.

## State (2026-12-23)

| Part | Where | Pictures in `stills/new/` |
|---|---|---|
| Form and generator | `demi-form.js` (numbers), `demi-draw.js` (surface) | `demi-language.jpg` (gate, work, ASI, Xenoform), `demi-variety.jpg` (12 seeds) |
| Ruins, 9 films | World tab, `show-demi.js` | `demi-ruins.jpg` |
| Shaped worlds, 4 films | `show-demi.js`, `demi-world.js` | `demi-worlds.jpg` |
| Artifacts, 3 films; Keeper, 3 forms | `show-demi-relics.js`, `body-dem.js` | `demi-artifacts.jpg` |
| Ships Sill and Lintel; structures Latch, Embrasure, Keep | `fleet-dem.js` | `demi-ships.jpg` |
| Technology, beliefs, Keeper rules | `demi-lore.js` | none |
| 8 quests, 2 with the reward | `quests-hand.js`, faction `dem` | none |

**Questions for the Maintainer** (work goes on with the recommendation)
1. Form language. A: The Opening (**REC**). B: The Held Swarm. C: The Row.
2. Technology on a ship. A: research only, as with Xenoform parts. B: one work for each ship, as found; nobody can repair or copy it (**REC**: "you can study a Xenoform and never wear it; you can wear a work and never understand it"). C: both, and research gives a human part that is a tenth better.
3. Crew member. A: the standing stone that walks (**REC**). B: only a voice in a machine. C: a person that a work changed.
4. Which form: Keeper (three blocks in the head), Porter (four, broad), Warden (a slot, tall), or all three (**REC**).
5. Name of the gates. A: Precursor Gates stay, and people say Demis for the builders (**REC**). B: Demiurge Gates.
6. How often. A: a work in about 4 of 10 systems (**REC**, now in `quest-world.js`). B: in 1 of 10.

**Weak points.** The two ships are plain when they are shut. The skin of the Keeper shows soft stains from near. Nothing of the technology is in the fight. Frames per second on a graphics card are not measured.
