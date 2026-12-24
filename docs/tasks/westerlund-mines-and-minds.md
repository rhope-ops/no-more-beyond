# Westerlund: mines, neven weapons and a new alien faction (order of 2026-12-24)

The words of the Maintainer stand in `docs/specs/westerlund-decisions.md`, last section. This file is the work order. Texts in "Proposal" are the builder's, not the Maintainer's.

**Outcome.** The show room has films of all mines and neven weapons, and six directions for the new alien faction to choose from. Done = each version runs on the page with no error, its pictures passed the look of the coordinator, and the page is updated. The laws for the game come after the talk with the Maintainer.

## 1. Films (one builder for each file)

Each version is a film of 14 to 22 s with real ships of this game, real damage (`show-damage-kit.js`, `sim.js`) and light effects of `fx-*.js`. Level to reach: the best films of `show-xeno-gravity.js`. Not a second time: its version c2, "Mine", a black hole for every ship.

**`show-mines.js`, element `mines`.** Columns: c "Gravity well", l "Living mine".
- Gravity well: the NAM of the first game (`docs/design.md`, "NAM"): thrown core, short wait, violet field that pulls, then a blast that grows with what it took in. It pulls only what carries nevenite.
- c1 *Umbrella*: defence. A salvo bends out of its way into the well, and one shell of plain metal flies on untouched. c2 *Heart failure*: attack. The field takes hold of the Folder engine and the reactor inside the hull. The ship is dragged, the mounts tear, the light goes out from the middle. c3 *Toll*: three wells asleep in a lane. An empty ore ship passes. The next ship carries nevenite.
- Living mine (Perdition's Reach, `reach-kit.js`): asleep like a stone, it feels an enemy, bursts open, throws tendrils that grip, pulls itself in, goes off on contact. l1 *Embrace*: the whole act on one cruiser. l2 *Brood*: a dead ship full of them wakes when a salvage ship comes near. l3 *Cut it loose*: the answer: flak and hull lasers cut the tendrils, and the last one holds. No people and no blood in the picture.

**`show-mines-strike.js`, element `strike`.** Columns: c "It flies in", l "It holds on", a "It deceives". Six versions, one faction each, in the shapes of that faction.
- c1 *Cold start* (Extrasolar Union): a stone-cold cylinder wakes, burns, drives through the plate and goes off inside. c2 *Twelve lances* (Golden Federation): a ball opens and fires all lances into one side. c3 *Slow drill* (No More Beyond): lands without a shock, cuts a round hole and goes in; the ship learns of it from its own lamps.
- l1 *Anchors* (Spacers Guild): four anchors on cable pierce the hull, winches pull them tight and a whole module comes off, whole and ready to sell. l2 *Ball and chain* (Jovian Systems Navy): the anchors pierce the hull, the other end is fast in a rock of a million tonnes; the ship burns and tears itself. a1 *Wreckage* (ASI): pieces of a dead ship drift past and join behind the ship.

**`show-neven.js`, element `neven`.** Neven weapons: a known weapon with a sinister second act. Columns: c "Shots", l "Warheads", a "Light, and the price".
- c1 *The wound that closes inward* (railgun slug): the hole does not stay a hole; the hull round it folds into it for eight seconds. c2 *Hanging iron* (flak): the splinters do not fly away; they hang and draw in what passes. l1 *Echo* (missile): the blast happens again at the same place, weaker each time, also after the ship has moved on. l2 *Inside out* (torpedo): in first, then out. a1 *Bent light* (laser with a neven charge in the lens; without a charge it is a usual laser): the beam goes round the armor. a2 *The rack* : the loading in the planning phase, the small store with a limit, and then a hit on that store.
- Colour: the violet of nevenite, dark at the middle. Not a second colour for danger.

## 2. Six directions for the alien faction (`fleet-mi1.js` to `fleet-mi6.js`, films in `show-minds-a.js` and `show-minds-b.js`, element `minds`)

A direction is a colour theme, a material, a shape law, a way in which telepathy rules the ship, one weapon, and a weak point that a human captain can use. For each: a small ship (150 to 250 m) and a capital ship (900 to 1,500 m) as real models; the film shows both beside a ship of the Extrasolar Union, a look into the place of the minds, and the weapon on a real target. This is enough to choose a direction; the full fleet, the stations and the bodies come after the choice.

For all six: minds that hear each other need no bridge, no signs, no screens and no intercom, but they need nearness and quiet. So the ship is built round the place where the minds are, and noisy machines stand far away from it. Alien, but a human engineer can say what each part does. Not Xenoform (no spikes, no blades that float, no grown scales), not Demiurge (no leaves, rings or bands with no purpose), not a toy, not one of the colours of the ten factions.

| Id | Working title | Colours and material | Shape law and telepathy | Weapon | Weak point |
|---|---|---|---|---|---|
| mi1 | Choir | Celadon glaze, cream bisque, dark bronze | One deep shell round one hall; all minds sit in rings and face the middle. The hull is a sound box, thick and smooth, engines on long stalks | *Resonance*: finds the own note of a hull and shakes its plates loose | A hole into the hall: the whole ship stops |
| mi2 | Two bodies | Coral rose, chalk, deep teal shadow | Each ship is two halves that never touch. Half of each pair of minds lives in each half | *Crossfire*: two beams that hurt only where they meet, also behind armor | Push the halves apart: past a distance both go dull |
| mi3 | Loom | Green copper, raw copper, linen grey | Long strands woven to a hull, each strand a street of minds; no strand ends inside | *Thread*: a net of wire that finds a hull and conducts | Cut strands: each cut costs skill, not only mass |
| mi4 | Lantern | Amber resin, clear honey glass, indigo metal | The minds float together in lit resin at the heart, seen through deep windows; armor is a dark cage | *Noon*: one long pulse of heat and light that blinds all sensors | Cold and dark: the resin sets and thought slows |
| mi5 | Herd | Pale ochre, ink stripes, warm grey | Forty small equal hulls close to one ship and part again; no hull is the leader | *Volley*: shots from forty places that arrive in one second | Below a number of hulls the mind is a crowd |
| mi6 | Deaf stone | Blue basalt, cobalt glaze in the cuts, tin | Heavy, closed, no window, all noise kept inside; long still arms listen to others | *Hush*: takes the other crew's words: orders arrive late or twice | Noise: electric weapons and open radio make it deaf |

## 3. Laws for the game (proposal, no code before the talk and a fresh review; then work for Antigravity after round 3, because the files are its own now)

- *What the gravity well pulls:* Folder engine, advanced modules, nevenite in the hold, neven munitions, and guided missiles, which carry a grain of it in the drive. Not slugs, not lasers. It pulls the own ship too. Xenoform parts are full of it.
- *Neven munitions:* loaded in the planning phase, for one weapon and one phase. The store is a small part of the module, more in a larger one, never more than a few shots. A hit on a full store is worse than a hit on a usual magazine. Lasers and beams need no munition; a neven charge in the lens is an extra, not a need. Ways to get it: buy, smuggle, steal, find; later make it (research).
- *Links:* see the questions to the Maintainer in section 4.

## 4. Open for the talk (answers go into the decisions file)

Speed and range of each link, what breaks it, where distrust acts, who can keep a secret, how far the new faction can be a friend, what "neven" may do to its own users.
