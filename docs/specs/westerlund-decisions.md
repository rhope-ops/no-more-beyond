# Decisions: Westerlund visuals and audio

**What holds today, by subject: `docs/westerlund/README.md`.** This file is the full record in the order of time, and later words win. Date: 2026-12-21 · By: the Administrator (interview, 27 questions, one session) · Scope: the Westerlund experiment only; the live game does not change.

Source material: Antigravity's `westerlund_impeccable.html`, `westerlund_combat_previewer.html` and `westerlund-handoff-2026-12-21.md` (the Administrator's Drive, not in this repo). In the tables, "AG" is Antigravity.

| # | Question | Answer | Reason or addition (the Administrator's) |
|---|---|---|---|
| 1 | What is Westerlund to NMB? | An experiment; decide after seeing these versions | |
| 2 | What should the player feel? | Small, alone and competent in a huge, cold place, plus alien dread | The player can seek out frequent combat and feel mighty |
| 3 | How real? | Real light, materials and scale, with thin tactical lines (Falling Frontier) | |
| 4 | Which of AG's "locked" rules are the Administrator's? | Photoreal 2499 hard sci-fi (the year is 2447 since 2026-12-26, see "The timeline"); angled hex plane; "Neven" only for a star. The other rules are AG's and can change | |
| 4a | Freedom from AG's look (added after the interview) | Entirely unconstrained in approach: AG's visual style is not a starting point. The `impeccable` design pack runs only when the Administrator asks | "it only refined AG's initial visual style" |
| 5 | What was asked for on ships? | Each size is a different ship with its own job, shape, engines and weapons, and many types at many sizes | "like in real life naval combat" |
| 6 | "3x of each" | Three art directions × three design ideas = 9 per element | "i love variety here" |
| 7 | Elements | All 20, in order: units, combat, world, interface | |
| 8 | Review form | One live 3D comparison page with AG's version, pick buttons and notes, released in slices | |
| 9 | Target | Desktop 4K at 60 FPS, with intelligent scaling from resolution and measured FPS | |
| 10 | The three directions | Cold Frontier (lonely, quiet, real); Line of Battle (heavy naval power); The Aberrant (alien dread). Picks can be mixed | |
| 11 | Ships before a direction is picked | 3 key ships per faction in all 9 designs (135), then the full fleet in the chosen ones | |
| 12 | Full fleet | 12 types: corvette, frigate, destroyer, cruiser, battleship, carrier, missile ship, support ship, fighter, stealth raider, dreadnought, civilian hauler | |
| 13 | AG's faction summary | Correct | NMB is the employer only if the player's chosen background says so |
| 14 | Xenoforms | Self-replicating machines that look grown: no windows, engines or visible guns; parts float and rearrange | |
| 15 | What the player commands | One ship that grows from frigate to capital ship; each fitted module shows on the hull | The player also hires pilots who control ships the player builds: an "empire" in whatever form the player chooses |
| 16 | Battle size | As big as needed | Auto battle exists; to win at scale, manual combat is needed |
| 17 | Damage and death | Slow and physical; a wreck stays. A Folder Drive breach is the rare, huge exception | |
| 18 | Weapons and blasts | Real for human weapons, unreal for Xenoform and Folder technology | |
| 19 | Manual combat now | Design the screen in 9 designs with sample numbers; a separate interview settles the rules | |
| 20 | A manual turn | Time stops for planning; then both sides play in one 3D sequence, ordered by pilot and module stats | Target modules with any weapon combination and stagger them: shield breakers, disablers and piercers go first |
| 21 | Own fleet look | Ships keep the look of their builder; the player adds colors, emblem and wear; pilots add small marks | See "Rules the visuals must show" |
| 22 | Interface feel | A ship's instrument panel: quiet, precise, few panels, detail on selection; it can differ per direction | |
| 23 | Folder Gates | Built by unknown aliens: old, huge, still and wrong | |
| 24 | Music that carries over | Perihelion, The Long Fall, No More Beyond, Syzygy | |
| 25 | Music style | A slow, dark space score; the old melodies slow down | Combat needs slick synthwave and drum-and-bass energy; Xenoform encounters must sound terrifying and dreadful |
| 26 | Music amount | The four old tracks plus exploration, turn planning, fleet battle and Xenoform; three versions each (24 short pieces); picks become full tracks | |
| 27 | Sound in space | Show both: A) heard through your own hull; B) film style. Three versions of each | |

## Round 2: ship design language (the Administrator, 2026-12-21, after the first picks)

These replace answers 6, 11 and 13 for ships. Reason: many first designs "feel cartoonish"; the axes and spears are "silly".

- Each faction has one unified language for engine, hull shape, colors and habitat. Compare 2 complete languages per faction, then pick one.
- Rotating habitats are common on larger ships. Habitats really turn, and modules move too.
- Very large ships carry cargo containers, as the Spacers do. When the ship is destroyed, the containers can be salvaged.
- Modules have one unified shape language: it is obvious what each one is. Exceptions: the Jovian Systems Navy (JSN), sleek black monoliths whose weapons come out of the hull only in a fight; the Xenoforms, which nobody can read; and the metahuman accelerationists, who mimic the Xenoforms but have tells.
- The Exun are the inner planets: Earth, Mars, Luna and Mercury. Pirates are not a faction: any faction's ship can turn up stolen, with a repaint and added guns.
- The factions (7): NMB Corp, Golden Federation, Exun, Spacers, Xenoforms, Jovian Systems Navy (the black ships of the first round), metahuman accelerationists (the ribbed NMB designs Quiet Clause and Fiduciary). There is no Martian Combine; a pick note that names it is out of date.
- Every faction also needs stations in 3 sizes.
- Missiles and explosions detach parts of ships. In manual combat the player can target the vulnerable junctions of a ship and separate a section from the main body, for better salvage. Only haulers and smaller ships have weak, visible junctions. Assumption (confidence medium): large warships have a continuous armored hull; explosions tear outer parts off them, but there is no weak junction to target.
- Simulation is the key goal. Damage is organic: a junction is not guaranteed to break, and a piece is not always salvageable. Explosions rupture ships apart. Enemies can jettison cargo or parts, abandon ship and launch escape pods. The damage model is granular (per section, joint and container).
- Chained explosions (2026-12-21): as a ship breaks apart, fire spreads through each section and the sections explode further. How far a chain goes is simulated and random. There is no rule that some fights must have none (2026-12-22).
- Living system (2026-12-21): a heavy simulation. Ships dock, trade and leave. On small stations the crew moves containers and supplies back and forth; bigger stations have large umbilicals and cranes that move containers automatically. The player should feel immersed in a living system.
- Sovereign (2026-12-21): a ship class above capital. Each faction has only one at a time, and it is exclusively for war: it does not haul, trade or dock at a port. Assumption (confidence high): no containers and no weak junctions.
- Small craft (2026-12-21): each faction also has a small ship that carries crew between ships and stations, and a mining ship. The Navy's miner digs rock too (changed on 2026-12-22; the earlier gas skimmer is withdrawn).
- Code (2026-12-21): modular and flexible. Rules of the simulation, numbers and drawing stay in separate files, so that the game can reuse the rules without the page.
- First proof: Spacers, Exun and JSN. The other factions follow after the Administrator approves the realism.
- Assumption (confidence medium): JSN, metahuman and Xenoform ships show no containers.

## Feedback on round 2 (the Administrator, 2026-12-21 and 2026-12-22)

- Each faction has its own unified language; the factions do not share one. Weapons look different in each faction. Guns do not swivel all the time: they stay parked and turn only in a fight.
- Sensors do not spin. They are small: some antennas, or none, by the size of the ship.
- Shuttles do not fly into nothing at a port: each berth has a small hangar with an iris and a force field.
- Every part of a ship or station is physically connected (check: `previews/westerlund/connect.mjs`).
- Railguns and beams are often built into the spine of larger ships, some as a ship wrapped round its gun. Smaller guns sit on hardpoints. Not every ship has one.
- Mining: no physical rock breakers. Large lasers break a rock into chunks; crew, also in mining suits, process the chunks. Small ships catch chunks with a net or several small hooks (changed on 2026-12-22) and tow them to the larger ship.
- JSN: both languages stay. Language A: the small and the large ship are flat; the capital ship is 4 slabs and the Sovereign 6 slabs, fused radially round the long axis, so that slabs are rolled 90 degrees and not all flat. Language B changes little.
- Ships that hide their cargo open doors, and the containers physically move in and out. Stations do the same; those with cargo outside, such as the Spacers and some Exun, move containers along the outside.
- Spacer ships and stations have clear greenhouses: terrestrial life in the far corners of space.
- The simulation tests run in the full run (`scripts/check.sh`).
- Variants (2026-12-22): all variants of languages A and B stay, except those marked "no" on the page: Odd Job (Spacers, A, small ship) and the Spacers Sovereign of language A.
- DEC, Spacers Guild (the Administrator, 2026-12-22, 5:25 PM Central): "i actually like long credit, keep a version of it in the game", and to the question which one: "it's the old "enough" and the old "long credit"". So `ship2` (Long Credit) and `ship4` (Enough) of set A in `fleet-spc.js` stay in the game as they are. This replaces the "no" above for the Spacers Sovereign of language A, and the rings of Enough stay. The new hulls in `spc-hulls.js` are extra proposals with other names (Even Keel, Paid in Full) and replace neither of them.
- Destruction (2026-12-22): it must not cost frame rate. A fight keeps the hull mesh, the materials and the draw calls near those of the whole ship.
- Cargo (2026-12-22): containers move without stutter, have more than one color on each ship, and do not go through hulls or each other.
- The other 4 factions (2026-12-22): built now, 2 languages each. NMB Corp: Clean Room, Long Haul. Golden Federation: Line of State, Regalia. Accelerationists: Ribcage, Second Skin. Xenoforms: Accretion, Absent Body. Assumption (confidence medium): the Xenoforms have no port, no module guide and no crew messages, because nobody can tell what they are.

## Feedback of 2026-12-22, second message (the Administrator)

- The violet nevenite glow of NMB stays.
- Docking: the inner cylinder and the blue force field that cover the nose of a big ship go away. An iris and a field are only for small transport ships that fly in and out.
- Cargo: no colored box that rises out of a hull. Each ship loads at a logical place, where it stores cargo. Ships with cargo outside: crews with small thrusters, or cranes, carry the containers back and forth.
- Versions: each game picks at random from all versions of a faction and size. Every size of every faction gets more versions than A and B. New versions are added; they replace nothing.
- Ten ships of round 1 come back in the language of round 2, in the faction that fits their shape: Final Offer, Compound Interest, Needle, Stylus, Canticle, Blank Icon, Veil, Jackal, The Long Knife, The Co-op. They can be re-imagined.
- Archetypes: every faction gets ship roles: missile ships, frigates, freighters, gunships, gunboats, drone carriers and others, and also drone swarms and mining suits.
- Space colonies: every faction has them. They usually orbit a habitable planet, and a space elevator can connect them to it; both are random, not certain. Three types: capital (the largest structure that humans can build, millions of people, one per faction; only Xenoform and Precursor structures can be larger), normal (about a million people), crescent (not finished; a few hundred thousand people who build it).

## Who the factions are (the Administrator, 2026-12-22)

| Faction | Names | Who they are |
|---|---|---|
| Golden Federation | Enemies: "Feddies", "Golden Fuckers" | Saturnians. Imperialists: friend or foe, nothing else. Massive resources from the rings and moons of Saturn |
| No More Beyond Corporation (NMB) | | Worldless xenohumans with Xenoform DNA. Exotic technologies and ultra-rare resources from Xenoform territory. Apolitical, only credits. Smaller ships, smaller fleets, terrifying power |
| Jovian Systems Navy (JSN) | Enemies: "Jupes" | Benevolent alliance-builders, diplomatic |
| Extrasolar Union (before: Exun) | Themselves: "The Union" | In their own eyes the rightful rulers of Sol and beyond. They despise the Golden Federation and all other "pretenders" to the empire of men |
| Spacers | | Nomadic humans who never set foot on a world. Traders, scavengers, dealers of information. Peaceful unless provoked |
| Xenoform Threats (XFT) | | Enigmatic, all-powerful, unknowable. Goals unknown. Guardians of nevenite |
| Perdition's Reach (before: metahuman accelerationists) | "Reachers" | They believe that only submission to the Xenoforms saves the human race, so they destroy human colonies and fleets. Unpredictable, dangerous |

- Assumption (confidence medium): the Union keeps the inner planets (Earth, Mars, Luna and Mercury; decision of 2026-12-21).
- Assumption (confidence medium): the Union and the Federation do not trade with each other, NMB trades with both, and nobody trades with Perdition's Reach.
- Small mining craft have no harpoon: they deploy a net, or several small hooks at the same time, to hold a rock. Language A has the net, language B the hooks.

## The living war (the Administrator, 2026-12-21)

This is the core of the game; slice 3 and the economy build on it. Nothing of it is built yet.

- War drives the economy. The factions fight constantly for control of the system, through the major bodies from which they project power over an area.
- The factions consume asteroids and planetary resources to grow their fleets.
- The Xenoforms appear briefly and do enormous damage. Even when they are not hostile, human factions attack them to get their technology.
- The player can scavenge the wrecks of a battle, or take a side in it and cause political turmoil.
- Mining is a first-person experience, in two ways: point a mining laser that is fitted to the ship at an asteroid, break it apart and mine it; or wear a suit and walk on the surface of a minor body.
- Some systems have planets that a faction controls and that are the source of its strength. Not always: it is random.
- Each run feels different, as the player finds a way through a living space simulation.

## Rules the visuals must show (the Administrator, answers 15, 20 and 21)

- Modules, components and ship frameworks are bought from factions; diplomacy controls access.
- A defeated ship that is salvageable can be towed to a station, repaired and refitted.
- The reactor, then the bridge, limits a ship's maximum size in parts and modules.
- More mass needs more or bigger Folder engines (they make travel between systems possible).
- Some modules are AI-controlled. Others need an interfacer: hired crew, machine or human.

## Open questions

- The rules of manual combat (separate interview) · blocks the final combat screen, not slice 1.
- The economy of towing, refit, crew and diplomacy (separate interview; "The living war" settles its driver) · blocks no visual slice.
- What the Xenoforms want, how a run ends, and what a new Sovereign costs after a loss · blocks the war simulation, not the visuals.

## Assumptions

- REC (the Administrator did not choose): slice 1 = the 135 key ships, the 24 music pieces and the main combat sounds. The other elements follow in the order of answer 7.
- REC: the 3 key ships are frigate, cruiser and carrier or battleship, whichever suits the faction · confidence medium.
- Music uses the native tools only (nmb-rules "Music") · source: the rule of Nov 9 · confidence high.

## Next step

Build slice 1 as a private comparison page and review it with the Administrator.

## Feedback of 2026-12-22, round 4

- Docking: a large ship lined up with nothing, hooks hung from nothing, and cranes went through large containers to pull out small ones. Move the large containers themselves; take small containers for real; ships have bays that open.
- Many models clip, and turning parts cut through others.
- Each faction gets its own docking mechanism, in shape and style.
- New structures: shipyards in 4 sizes (small, medium, large, and a unique, massive one for Sovereigns) and defensive structures.
- Construction: resources are collected and brought in, and construction ships and crews build the structures. The next part of the simulation builds structures across the system as empires fight. Capital colonies are never built; everything else can be.
- Mining suits are mechanical exoskeletons, 2 to 3 times the size of a person, not something wrapped round a person.
- System maps: not understood as shown.
- Picks: all ships are approved unless marked No. Later message, same day: change only the items marked No, and remove nothing else.

## Feedback of 2026-12-22, round 5

- Xenoform technology in human hands: the shield "Scales" (shields a2) is the model for a family of technology to explore. NMB copies it to a fair degree: it has the most success in salvaging Xenoform technology, and its ships show that, but stay clearly human and keep their colors. Perdition's Reach copies it poorly, does not care, and has taken over the bone style.
- More weapons like the black hole of the Xenoforms. Every faction covets that power.
- Drones: they still look as if a person sits inside. Make them sleeker, like darts.
- Wanted next: the ship builder screen, with examples of placing modules.
- Stars, skies and worlds are liked as they are.
- A system view with the capital colony at the center and its world below, full of activity: construction, ships that come and go.
- Precursor Gates are rare: each star system has only a few (random weight). (Since 2026-12-26 "almost anywhere" means: close to a gate that the navigator has seen, see "Gates, navigators and the birth of the ASI".) A gate takes the player almost anywhere, free and at incredible speed. All other travel across a system uses the Folder engine, which costs nevenite and is slower. Smaller engines are less efficient and need several hops.
- Assumption (confidence medium): "Precursor Gates" are the gates that earlier notes call Folder Gates.
- Assumption (confidence medium): the black hole weapon means the family of guns a1, guns a2 and blasts a1.

- Diversity (same day): as much of the visuals as possible comes from a generator, so that no game feels like the last one: a massive range, as in real space. The ringed world with rocks everywhere is the model; more like it: comets, ice, astral phenomena.
- Tags (same day): all content carries tags that describe it, so that quests can be made by hand and by a generator.
- Weapons (same day): build all nine new categories: electromagnetic, boarding, mines, decoys and jamming, particle beam, plasma, tethers, cutter swarms, thrown asteroids.
- Clipping (same day): parts that cut through each other are fixed on every ship, also on those not marked No. The look of an approved ship stays.
- Combat and defense (same day): ship design considers armor around vulnerable spots, and shields as a general deterrent against incoming fire. Ships also need flak weapons, screens and other defensive options. Manual combat gives the player the chance to assault a ship in a clever way and defeat it with carefully targeted and timed attacks. An overwhelmed shield is off for a window of time, perhaps through overheating. It must be a real simulation with real mechanics, not a pretended one.
- Resources (same day): collecting a resource makes it physically smaller until it is exhausted. Food and water are goods to trade. The player and ships do not consume them; mostly colonies need them. (The part about the player and ships is replaced on 2026-12-23: crews eat now, see "Supply, ammunition and the chain of goods".)
- Heat weapon (same day): a weapon that vents the waste heat of the ship as a laser.
- Components and modules (same day): a ship has two classes of parts. Components: armor, smaller sensors, radiators and similar. Some components become a module on a bigger ship: size decides. The module version is much more efficient and powerful, but much bigger, and needs much more power. Armor can do this too.
- Crew (same day): some weapons kill only the crew or disable it, so that a ship can be acquired with minimal damage. Crew can be killed when a module is damaged or destroyed.

## Campaign mode (the Administrator, 2026-12-22)

One background for now: No More Beyond Corporation.

1. The player goes on several missions and learns the basic mechanics of the game and of combat.
2. The first ship is a small craft for one person, launched from a carrier.
3. After these missions there is a massive fight against a Xenoform. For excellence and bravery the player is promoted, and gets a ship of the "starting ship" class with a small crew. Then the game shows how to customize it further.

- Assumption (confidence medium): nobody expects one small craft to beat the Xenoform; the player's own deed in the fight (measured, not scripted) earns the promotion, and the fight ends in a way that the player can influence.
- Assumption (confidence medium): the small craft for one person has a cockpit. The rule "no cockpit look" is for drones.
- Decision (same day): a player who does badly in the Xenoform fight is still promoted, but it costs: a worse ship, fewer crew or a debt to NMB. The result rewards cleverness, the right use of weapons and other moves. For the best result the player must use everything from the earlier missions properly.
- Decision (same day): ships have active defensive measures, such as overcharging the shield, or flak.

## Boarding and faction strategy (the Administrator, 2026-12-22)

- Some boarding actions use craft like rockets that pierce the hull and empty their crew into it. Each faction boards in a different style and has its own idea of victory. Some are more graceful; the accelerationists, for example, kill everyone.
- Each faction embraces a dominant strategy. It has every kind of ship, but tends to play around a few weapon types, so that the player knows at once what counterplay generally works well. No single approach works against all.

Content, approved by the Administrator on 2026-12-22 as "good starting strategies"; the numbers and details can still change:

| Faction | Plays around | Boards how, and wants what | What generally works against it |
|---|---|---|---|
| Golden Federation | Mass: missile salvos and drones from many ships | Ten rams at one time, a formal demand to surrender; wants the ship and prisoners under its flag | Flak, decoys, sand; kill the launchers first |
| Extrasolar Union | Railguns in the spine behind thick plate, in a line | Two armored rams, trained marines straight to the bridge; wants the command, spares those who give up | Do not stay in front: flank, roll, crack one tile and hit it again |
| Jovian Systems Navy | Surprise: hidden lasers and electromagnetic strikes, a short fight | A silent seal on the hull, the air is changed, all sleep; wants no dead, gives the crew back | Survive the first minute and make the fight long: its heat has no way out |
| No More Beyond Corporation | Few ships, scale shield, gravity weapons from salvage | Machines cut exactly and take the key systems; wants the asset whole, offers the crew a contract | Many small threats at one time; hit when the capacitors are empty |
| Spacers | Nets, tethers, mines, cutters: they hold a ship and strip it | Second-hand rocket craft and people who know every hatch; want cargo and parts, let the crew go | Stay away and keep speed; sweep mines, shoot tethers early |
| Perdition's Reach | Close range: plasma and particle beams, a fast attack | Spears of bone go right through the plate; nobody is left alive | Distance; stop the engines before they arrive; shelter and sealed doors |
| Xenoform Threats | Unknown, and it changes | Not known whether it is boarding at all | What was learned the last time, in part |

## Xenoform parts are for research (the Administrator, 2026-12-22)

- No installing of Xenoform modules. Players can bring them back to their home faction for research and development, and so unlock new modules or improvements.
- Follows from it: the ship builder version with found Xenoform parts is replaced; a human copy (scale shield, gravity weapon) comes only from research; the earlier rule stays that NMB copies well and the Reach poorly.
- Assumption (confidence medium): each faction makes something else from the same part, in its own style, and a part is used up or damaged by some kinds of research.

## Hazards, sensors and hiding (the Administrator, 2026-12-22)

- Environmental hazards and debris affect gameplay.
- Sensors are obscured inside certain areas or zones, and by asteroid fields: a ship needs a line of sight.
- Bodies that can be mined block vision and some weapons.
- Some factions can use this to hide and attack the player or enemies.
- The preview page gets all ready work for review while the work goes on.
- DEC (2026-12-22): the 3D fight does not show an enemy that the player's ship cannot see; a replay after the fight shows where it was.
- DEC (2026-12-22): a big rock can outlast a fight (true energy). Cover is lost when ships move, when small rocks break, and by later mining.

## Resources (the Administrator, 2026-12-22)

- Nevenite is so highly valued and coveted because the Folder Engine needs it.
- It is very rare, but a deposit is large when one is found.
- The other resources are needed in various amounts for typical construction.
- Modules have three tiers: "basic", "complex" and "advanced". Advanced modules need nevenite too, not only the Folder Engine.

## Sounds (the Administrator, 2026-12-22)

- No rattle: the layer of small bouncing metal pieces behind many sounds is removed from every effect that had it, and new sounds do not get one.
- The new weapons and effects need sounds of their own.
- The preview plays sound effects when it shows visual effects.

## Structures and debris (the Administrator, 2026-12-22)

- The first Union shipyard and fort are rejected: uninspired and uninteresting. A defensive structure must have a clear visual language of its own and must not look like a ship.
- Debris has collision geometry: it bounces off itself, ships and anything else, with real physics.
- The Union moon fort with a gun on top is rejected (looks comical). The barrel pierces the moon or is part of it. All designs must be serious.

## Picks and comments (the Administrator, 2026-12-22, 18:00 UTC)

- Everything marked No is removed from the page; everything marked Maybe is reworked; every comment is applied.
- Gravity weapons do not hurt the ship that fires them. One exception, the suicide attack, must destroy the firing ship completely. Contact with a gravity weapon gives very large explosions.
- The scale shield of Perdition's Reach is not bone: like the Xenoform scales in shape and direction, less human than the NMB version, and somewhat effective, less than NMB.
- Close-range fighting is only for Perdition's Reach.
- Deception of sensors is good, but with holograms, projectors or scales, not with silly dummies.
- Perdition's Reach uses flesh and biological components, above all in the attack that tethers its ship to an enemy ship. Explore it where possible. No design goes too far into the cartoonish.

## Form follows function (the Administrator, 2026-12-22; all products)

The order: "that comic and cartoonish applies to all products. many ship elements feel like they emphasize form over function and have silly parts that a real space craft would not. you have a lot of boxy shapes and not enough wedges and triangles"

How the builders apply it (working text, not a decision of the Administrator):

- Each visible part has a job that one sentence can name: thrust, heat, power, armor, sensing, crew, cargo, load path, docking, weapon. A part with no job goes.
- Wedges and triangles come from function: sloped armor turns shots away and doubles its thickness; a wedge shows a small front to the enemy; radiators taper inside the shadow cone of the reactor shield; frames are triangles because only a triangle is stiff; tanks are round because pressure wants it.
- A box is allowed where a box is the best shape: containers, modules in a standard frame, launch cells. A hull is not a stack of boxes.
- Few colors, few stripes, few large numbers. No part is large only to be seen. Real proportions: engines, tanks and radiators are large, windows and people are small.
- The approved shapes and identity of each faction stay: a model changes in place, with a picture before and after.
- An orbital weapon or defense platform is a thin spire or a pushpin (the Administrator: "think cloud city. draw on famous scifi here. you can adjust existing craft and make more").

### New ship shapes (the Administrator, 2026-12-22)

- Approved: the Union wedges (Picket 14, Resolution, Inner Planets, Sol Invictus, Monitor 31, and the extra siege ship Meridian Line) and the Federation blades (Colour Party, Long Parade, Commonweal, Perpetual Union), as in `previews/westerlund/stills/new/*-2.jpg`.
- Approved (2026-12-22, about 9:06 PM Central): the six Union ships of the line: Common Watch, Standing Order, Quiet Sun, Writ of Sol, Undivided and Both Hands, as in `previews/westerlund/stills/new/union-line-1.jpg` and `union-line-2.jpg`. The Administrator: "i like the new ships. approved". Fight balance is still open.
- Not approved in them: the panels. "panels in terms of color/aesthetic/layout should be different for everyone": radiators and solar panels differ for each faction.

### Yards, forts and tone (the Administrator, 2026-12-22)

- Refused: the first small yards and forts of the six factions other than the Union. "those yards and forts look really silly. especially the cathedral like one and the ribcage one. be considerate of the tone of the game; they look hyperstylized and cartoonish and not what you'd expect from interstellar spacefarers."
- No fort in a rock or moon, for any faction: "they wouldnt build defenses into small asteroids. free-floating, like defense 1, which is great." (the Administrator, 2026-12-22, on the Union moon fort)
- Working text for the builders: a structure starts from its work, never from a metaphor or a figure. A faction shows in how it builds (proportions, joints, plates, material, panels, weapons).

### Perdition's Reach: the pilot is the ship (the Administrator, 2026-12-22)

- "the Reach integrate living hulls with their mechanical ships ... i want to imagine Reach ships as being: the pilot is the ship itself, with the brain being transferrable into a "new" body. they'll need to be reworked; the metahumans that form the Reach are often barely recognizable as human anymore."
- Working text for the builders: one mind and no crew, so no windows, bridge or crew ring; the brain core is the only escape pod; tissue only where it does work; no skeleton or animal figures.
- "Reach likes to work in medium to large size fleets" (the Administrator, 2026-12-22).
- DEC (the Administrator, 2026-12-22, "Yes, minds return"): a Reach mind can escape a lost fight in its core and come back later in a new body. Working text: the same mind keeps its name and remembers the player; only the loss of the core kills it for good.

- DEC, armor of the Reach (the Administrator, 2026-12-22): "for the Reach, yes there's living tissue but the "bone-like" ribs should cover over it. it's their version of armor. there can be thicker bone plating over sensitive areas." So from inside to outside: machine and core, living tissue, bone-like ribs, thicker bone plates over the core, the reactor and other sensitive parts. The scale shield is a different thing and stays "not bone".

### New faction: the Congress (the Administrator, 2026-12-22)

- "The "Congress". It's composed of digital humans that can inhabit machine bodies at will. the stronger the consciousness, the more bodies it can possess. unlike the Reach, where a pilot is the whole ship, the Congress' pilots take on as many bodies as they can to act like crew. they are not artificial intelligences and undergo a transfer process that takes their minds from flesh to machine. their ships are smooth, spherical typically, and incompatible with normal humans. while Reach has adjusted life support mechanisms, Congress ships have almost none. both Reach and Congress ships should support unusual weapons platforms that normal human ships could not due to their unique internal conditions."
- DEC (the Administrator, 2026-12-22): one mind, no copies: a mind spreads over many bodies but stays one person, and it dies with its core. Polite, but it converts: it trades and talks, offers the transfer to anyone, and offers prisoners the same choice. Its minds can take over drones, turrets and ships with a dead bridge when a body gets on board; the counter is to cut links or hit the relay.
- DEC, main way to fight: "all 3": beams from the whole hull, a swarm of machine bodies that boards, and radiation weapons that kill the crew and leave the ship whole. Working text: they are one plan in that order (strip, empty, take); the shared counter is electromagnetic weapons and hits on the relays, because then many bodies go limp at one time.
- "the congress believes that cooperation with the XFTs is necessary for humanity to take the next step, but like the reach, they don't believe in excessive force to do so. they're quite technologically advanced, rivalling only the NMBC in terms of power. they like to work in small groups" (the Administrator, 2026-12-22). Reading, told to the Administrator: "unlike the Reach" on force, because the Reach leaves nobody alive.
- DEC, shape (the Administrator, 2026-12-22): "B", diamonds; this replaces "spherical typically". The question was: "i do feel that spheres are overdone in scifi--give me 2 proposals: A is spheres, B is diamonds like the original NMB main character style." and "not the original ship, the twinstick shooter diamond": the player diamond of `neon-art.js` (`bakePlayer`).
- DEC, the Navy gives its set B to the Congress (the Administrator, 2026-12-22, on the first picture of the diamonds): "too similar to the diamond-like shapes of the JSN. i think it makes more sense to keep the JSN as the square/monolithic styles of A and give the B shapes over to the congress. fuse the two; your proposal above and the B styles. show me". So the Navy is square monoliths only, and set B (Amalthea, Callisto, Great Red, Cronus, their craft and stations) leaves the Navy when the fused fleet has the Administrator's yes. Until then set B stays on the page as it is, with its picks.
- DEC, no ring on a Congress ship (the Administrator, 2026-12-22): "it should go--visually the lack of a habitat ring means there's no humans aboard." The gap of set B stays open, without a ring.
- Id in the code: `cng`. The fused picture goes to the Administrator before the fleet is built.

## Finish of the visuals (2026-12-22)

- The skies, the worlds and the wormholes set the level. Each other effect must reach it. Each item on the page has a rating of its finish: 1 rework, 2 needs some improvement, 3 perfect (field `q` of a pick). It is separate from Yes, Maybe and No. The rating of the owner wins over the rating of Claude (`previews/westerlund/ranks.js`).
- Fix a weak effect one time in a shared module (`fx-*.js`), then use it in all films.

## Clean-up of the page and the next designs (2026-12-22)

- DEC (the Administrator, 2026-12-22): "start cleaning up the artifact and remove round 1 content that didnt transfer over (i think i approved everything) and then decide what other factions need their designs updated." So the first-round ships, their list and the comparison with AG's ships leave the page. The code stays in the git history, and the picks stay in the database. The designs that had a Yes are source shapes for the new designs.
- DEC (the Administrator, 2026-12-22): "yes, rec. remove the AG versions." The tab "My view of AG's version", the comparison pictures, the sentence in each element and the twelve comparison sounds leave the page.
- Working decision, from the audit of all 228 models (two scores of 1 to 5: would a real engineer build it; wedge against box), the picks and the ratings. Each change needs a before and after picture and the Administrator's Yes first:

| Fleet | Scores | Decision |
|---|---|---|
| NMB, set A | 1.8, 1.0 | New shapes, first in line. Then roles 1, 2, 7, 9, 10, then the hoops and blunt noses of set B. The overlapped ceramic scales of Compound Interest are the skin of the fleet |
| Perdition's Reach, all | 2.2 to 2.9, 1.8 to 2.5 | New shapes: living tissue below ribs and plates of bone |
| Golden Federation, set B and roles | 2.4, 1.2 to 1.6 | New shapes in the language of the four approved blades |
| Extrasolar Union, roles | 2.6, 1.6 | New shapes for roles 1, 3, 4, 7, 8, 10 in the language of the approved chisels. Set B stays |
| Jovian Systems Navy | A 2.6, 1.1; B 3.5, 4.2 | Set A stays square. A second square set replaces set B, which goes to the Congress |
| Spacers | 3.5, 1.3 | Shapes stay: the Administrator rated set A 3, and boxes and trusses are what they are. Only the solar panels change |
| Xenoform Threats | 2.9 to 3.4, 1.7 to 3.9 | No change |

## Weapons must make sense (the Administrator, 2026-12-22)

- DEC: "ensure: weapons don't clip through each other, like long-barreled guns. that missiles actually fire out of the missile port on the module/component (all projectiles should actually fire from their point of origin in a launcher/barrel/tube/etc., that energy buildup/charges actually coalesce at the tip of their firing point, like in every anime/scifi movie ever, that all the excessively fat/thick rings and other weapons/mines/projectiles actually conceptually make sense and visually identify with their purpose."
- Working text for the builders: every weapon on a model has a mouth (place, direction, size, door), and each shot, beam, missile, mine and drone starts there. A charge runs together to one point at that mouth, then the shot leaves from it. Two guns of one ship can never touch in their complete turning range. Each visible part of a weapon has a job, and a stranger can see in one second what the weapon is for. A check measures the first three points.

## The Reach is approved, the Congress stands upright (the Administrator, 2026-12-22)

- DEC, the Reach: "reach: fantastic. extremely well done. love the initial look." The look of the prototype "Second Wind" (machine inside, living tissue, closed and swept bone bands, thicker bone over the mind, the reactor and the bow, a core that escapes with the mind) is the design of all Reach ships.
- DEC, the Congress: "congress: no, make the diamonds look like this" (a drawing of three standing shapes), "seamless, vertical. none of the ships so far in any faction have a real opressive verticality to them--the congress fills that niche." The drawing: two diamonds one above the other that overlap by about a third; a kite with a diamond in its top and one long lower point; one very tall, thin diamond (height about 5.7 times the width).
- DEC, the Congress, second drawing (front and side): "make some congress ships be symmetrical diamonds, over asymm in one or both x/y axis." Front: height 1.64 times the width. Side: depth about 1.2 times the height. A true solid with eight faces. Some ships are symmetrical, others are uneven on one axis or on both.
- So the Congress does not use set B of the Navy. What happens to set B is open: the Navy keeps set A and gets a second square set first.

## New designs in the faction tabs, Federation refused, real shipyards (the Administrator, 2026-12-22)

- DEC, the page: "stop making the shipyard clunkier and start integrating these designs properly into their own tabs within each faction. do so immediately." Each faction has a button "New designs" with real models. The tab "New shapes" with pictures and the button "Extra ships" are gone. A new design goes on the page as a model, not only as a picture.
- DEC, No More Beyond: "it seems almost too unimposing. i love the triangle/wedge front half but the rear half looks too... can't quite get it right. make it seem slightly more aggressive in the rear half." The front half stays.
- DEC, Golden Federation: "most of the new GF ships look like stupid parrotfish from the side and come across as silly and harmless. especially with those goofy guns jutting out from their front like awkward teeth." The new shapes of set A are refused, and the first sheet of set B with them (same fault). The next design starts from the side outline: no forehead, beak, chin or hump, and no gun in front of the bow.
- DEC, shipyards: "shipyards should strongly resemble current military drydock/construction yards but take advantage of zero-gravity environments for more efficient/layered construction and production."
- DEC, names: "The Congress" and "Spacers Guild" are the names of these factions from now on. Their people can still be called Spacers.
- DEC, The Congress: "congress ships should have slits open when they use internal weaponry. i hate "division bell" that's an immediate try again. docking with their stations, like the reach, should be unique looking and feeling, as humans do not go inside their structures but their machine bodies can come and go." The station Division Bell is refused.
- DEC, Golden Federation: "Golden federation ships could be much more intimidating if they ended in wedges/triangles that were midpointed opposed to that "nose down" parrotfish feel." The bow is a wedge with its point at mid-height.
- DEC, The Congress: "make joint session and plenary's vertices more smooth/seamless when they flow into each other." and "their ships do need some kind of open slits in the rear for engines, unless that white thin light is engine? it's not obvious".
- DEC, Congress stations: Standing Committee (twenty fused blades) is refused: "standing committee too silly and alien. veers into XFT design language". Front Bench (one block with deep, equal bays) takes its place and waits for a Yes. How the builders read it (not the owner's words): no groups of thin spikes and no uneven heights on work for The Congress.
- DEC, Jovian Systems Navy: "if you were going to remove the current JSN style B ships, do not. they look distinctive enough from the Congress ships." The Navy keeps set A and set B. The second square set is still built and shown ("no, don't cancel it: show me the 2nd set").
- DEC, The Congress and the Reach in a fight: "make point of order more symmetrical as a diamond. congress ships and reach ships should be able to have excessive speed and maneveurability as they dont have considerations for normal human crew. reach still has biological needs and components to consider and congress is more vulnerable to electromagnetic weaponry. like JSN it can't vent heat as well in longer fights". Counterplay: a long fight against The Congress and the Navy, and EM weapons against The Congress.
- DEC, shipyards: "no, the current shipyards in that "yards2.jpg" don't look like 2499 futuristic shipyards but instead something a childish roblox game. they need to be massive, massive things, that aren't as boxy as you have them shown". Both new yards are refused. One yard is made first, several km long; the other factions follow after a Yes.
- DEC, Golden Federation: "golden federation needs more gold on their ships. it's essence and essential purpose: to shine above all". Gold leads, blue supports.
- DEC, audio: "do not use any carryover themes/music/effects from the twinstick NMB music. recreate anything as needed." This replaces answer 24 (Perihelion, The Long Fall, No More Beyond and Syzygy carry over). The four cues leave the page; new pieces with their own melodies take their jobs, and the other music is made again without the old game's instruments.
- DEC, fighters and carriers: "there need to be single-occupant ships and larger ships have carrier modules allowing for these fighters to swarm and attack. ensure there's a carrier archetype in every faction at the size you think is appropriate." A larger ship of another role can hold a carrier module too.
- DEC, habitat rings: "smaller ships dont have them (too few crew), haulers/logistics/civilian ships will have them, bigger ships will have artificial gravity and not require them, especially the more militant factions." The reworked Union ships without rings are right. "not required doesnt mean not needed; morale needs to be a consideration."
- DEC, crew and ship design: "gravity, personal and interior space, and recreation inside a ship affect the crew significantly, and force the player to make compromises as they design a ship." These rules hold for human crews. The Congress has no human crew; the Reach has living needs of its own.
- DEC, mining suits: the present ones are refused ("comical silly spacemen robots or goofy, like the JSN one"). "mining suits must be efficient and utility driven and so might have multiple legs for clinging to difficult surfaces. there should be overlap between the suit's style and the offensive boarding one". Spacers land on an enemy ship in such a suit, cut off modules and flee. NMB: "a gleaming oversuit with gravity boots and a powerful backpack laser". One platform per faction in two fits, mining and boarding.
- DEC, NMB: "ok, i like the 2 new designs of the NMB preview. scale is very hard to tell though." The rest of the NMB fleet follows this shape. The page and the hulls must show scale.
- DEC (the Administrator, 2026-12-22): who flies and who works, per faction. It decides fighters, carriers, drones, crews, boarding and small craft.
  - Extrasolar Union: humans everywhere. No robots and no AI. A fighter always has a human pilot. No drones.
  - Golden Federation: prefers robots and uses AI heavily, because machines were the first colonists of Saturn.
  - Jovian Systems Navy: almost all are cybernetic humans. No robot does work that a person can do.
  - Spacers Guild: prefers people to machines.
  - The Congress: prefers machine bodies, but has nothing against biological humans. It dislikes AI: "it doesnt think it has a soul, and they do". So a digital human controls every body, drone and gun; no AI is on board.
  - Perdition's Reach: forces humans into its collective biomass and uses any tool to do so, but has no robots inside its ships.
  - No More Beyond: xenohumans, robots and AI, each with its own purpose.

## Kinds of crew: one strength, one price (the Administrator, 2026-12-22)

- DEC, the principles: "1. baseline humans are more susceptible to effects than others 2. xenohumans are apex humans 3. metahumans are adapted to space environments, and can tolerate g-forces and heat better 4. cybernetic humans are adapted to spaceships, with less tolerance for heat 5. robots are all-rounders".
- DEC, on three choices: "1rec 2slower, dont gain proficiency over time at skills. 3rec". So:
  - Xenohumans have no weak side in the body. Their limit is number and cost: few, and hard to replace.
  - Robots do every job, but slower, and they never get better at a skill. All other kinds learn from service.
  - Metahumans take very high g for a short time, then their living parts are hurt. The Congress has no such limit.
- Start values, 1 (poor) to 5 (best). They are the builder's proposal and tests may change them; the order between the kinds stays.

| Kind | G-force | Heat | Radiation | Electric pulse | Skill at start | Speed of work | Learns | Easy to replace |
|---|---|---|---|---|---|---|---|---|
| Baseline human | 1 | 2 | 1 | 5 | 3 | 3 | yes | 5 |
| Xenohuman | 3 | 3 | 3 | 5 | 5 | 4 | yes | 1 |
| Metahuman (the Reach) | 4 | 4 | 4 | 3 | 4 | 3 | yes | 2 |
| Cybernetic human | 3 | 1 | 2 | 2 | 5 at a station, 3 elsewhere | 5 at a station, 3 elsewhere | yes | 2 |
| Robot | 4 | 3 | 5 | 1 | 3 | 2 | no | 4 |
| Digital human (The Congress) | 5 | 2 | 5 | 1 | 4 | 4 | yes | 3 |

## Hull paint (the Administrator, 2026-12-22)

- DEC: "i want to see ships painted/colored now. JSN puts inscrutable geometric designs on their hulls, GF puts elaborate painted designs, Exun puts EXUN followed by ship designation and number like EXUN XXX9443 (XXX shorthand for ship class). Reach has unique "warpaints" designed by their pilots, Congress has nothing at all, NMB has stark lines".
- Replaced on 2026-12-22, about 7:20 PM Central: "the EXUN have that tag on too many parts of the ship. put it on the top and bottom asymm", then "dont make them say EXUN either, sorry". DEC: the class code and the number only, two times on one ship (roof and belly, each off the middle line). The word EXUN is on no hull; in text the name stays Extrasolar Union.
- The Spacers Guild is not named in the order. The builder's proposal, until the owner says more: hand-made family marks over the old colors of the parts.

## The Federation has too much gold (the Administrator, 2026-12-22)

- DEC: "golden federation is now too gold. should be strong accents and contrasts, not overwhelming gold". This limits the earlier order for more gold: the hull is dark, and gold is an accent on edges, bow points and frames.

## Spacers bows, page layout, structures (the Administrator, 2026-12-22)

- DEC: "many of the new spacers guild ships lost their charm and look too aggressively militant now. i asked for the old version of 2 ships to be saved and want to see the noses fair share, long credit, and hundred cousins to be reverted. "enough" is perfect." So: round old bows on the new bodies of these three; Enough stays; every ship of set A stays.
- DEC, page: "remove the "new designs" tab and instead have each faction's ships be divided up by size, then category/archetype, then variants thereof."
- DEC, page: "for non-ships, the next tab is "structures" by size and then category/archetype and variants thereof. i should be able to click on an entry and see it in various states, like construction start to finish, death, etc."

## Intelligence (the Administrator, 2026-12-22)

- DEC: "have survivors of combat report strategies and fleet compositions back to their faction for construction of new ships and modification of fleets for strategic/tactical edge in future encounters. simultaneously, surveillance of enemy fleets might push another faction to intercept/interdict a fleet if they can defeat it to current fleet comp."

## The Congress: sphere and inverted pyramid (the Administrator, 2026-12-22)

- DEC: "no, front bench still isn't it. let's make their colonies and massive shipyards into sphere-like objects, or something like a T that fans out at the top with massive overhanging edges and a flat top. like an inverted pyramid that stretches out". Front Bench is refused. Both forms are built: Upper House (inverted pyramid, station and shipyard) and Committee of the Whole (sphere). The three colonies follow this direction, so the crystal forms of The House, The Public Gallery and the third colony go when the new ones are ready. This does not change the ships.

## The Congress: the star (the Administrator, 2026-12-22, about 6:19 PM Central)

- DEC, verbatim: "for the congress ships: no assymetry, make "upper house" taller with the top wider to support more ships, make the "committee of the whole" the capital so its enormous. i want them to have more severe angles. i want to see shapes like this star, and remove any ships that have "dangling bits" on the sides." The drawing (a four-pointed star with straight edges, long points and a small waist): `previews/westerlund/stills/new/congress-star-drawing.jpg`.
- Removed from the page (separate parts at the sides): Proxy, Open Letter, Seconder, Good Offices, Cooling-Off Period, Visitors' Pass. New hulls take over their jobs.
- Not symmetric, so they change: Filibuster, Casting Vote, Second Reading, Last Word, Plenary. This replaces the earlier wish for some asymmetric diamonds.

## Faction weapons, defense and auto battle (the Administrator, 2026-12-22)

- DEC: "with the addition of all these weapons ensure the factions preferred styles are updated. is there a missing category? how about defense or utility? does combat currently have evasive maneuvers, overloaded shields, and other options?"
- DEC: "I want auto to have a significantly reduced chance of winning forcing the player to meaningfully choose when to fight or flee."
- True today (`battle.js`): dodge, burn, roll, turn, shield overcharge, early shield drop, flak barrage, decoys, sand, one emergency vent, sealed doors, crew shelter, scan, boarding. Guns: rail, laser, heat lance, particle beam, pulse, missiles, cutters.
- Gap: gravity weapons, plasma, mines, tethers and nets, jamming, thrown rocks and fighters exist as films only. `doctrine.js` cannot use them until the fight can calculate them.
- Proposal, new categories: point-defense laser; a shield or flak screen that covers a second ship; repair drones; sensor probes; a Folder anchor that stops an escape (it makes "fight or flee" a real choice).
- Proposal, auto battle: a crew without its captain. Same ship and same laws, but fewer orders, no timed salvo, late defense. Goal (sample): 25 to 30% wins in an even fight, against 65% or more for a good manual plan. Before the fight the page shows the auto chance as a range, and what an escape costs. The planner of the enemy does not get weaker.

## The Congress: stars and diamonds (the Administrator, 2026-12-22, about 7:00 PM Central)

- DEC: "you took my instructions too literal; i said some congress ships could have 4 points, not all of them. change a few to be diamond-like as they were before". The split into stars and diamonds is a proposal: 8 stars (Casting Vote, Second Reading, Joint Session, Last Word, Plenary, Good Offices, Proxy, Whips) and 8 diamonds (Point of Order, Filibuster, Delegation, Cooling-Off Period, Open Letter, Visitors' Pass, Line Item, Seconder). No asymmetry and no parts at the sides, for both.

## Counts on the hull (the Administrator, 2026-12-22, about 7:20 to 7:35 PM Central)

- DEC: "only let Reach ships have warpaint after they've gotten confirmed kills in combat, too". "put some kind of kill count on their hull, too".
- DEC: "spacers: should mark the number of ships they've pillaged/stolen from". "other factions find it undignified to mark their ships".
- Read as: the counts are only for the Reach (kills) and the Spacers Guild (robbed ships). The ordered paint of the other factions stays.
- Proposal: one soot ring round the body for each kill, each fifth one wide; full warpaint from 5 kills on. The Spacers paint one small ship for each victim, in the shape and color of its faction. In the game both numbers come from the fights.

## Four families of the Spacers Guild, and no holdovers (the Administrator, 2026-12-22)

- "the spacers guild is made up of 4 great families; let their ships have paint/colored hulls/armor to reflect their family. the sovereign ship is a thoughtfully blended patchwork".
- The names, trades and colors are a proposal, not yet confirmed: Marrow (haulers, rust and cream, level bands), Tallis (growers, green, leaves), Quay (salvagers, mustard and black, slanted plates), Ferrow (yard builders, teal and copper, riveted panels).
- "audit the rest of the ships, please. there should be no holdovers like that." The example was the Golden Federation probe Court Circular: a barrel with a hole in front.
- Rebuilt as closed blades: the Federation probe, shuttles, miners, tug, freighter and salvage ship. New craft in the present look: No More Beyond shuttle, miner and tug; Union miner.
- Open: whether the old-style ships of the Reach, No More Beyond and the Union leave where a new ship does the same job.

## The Congress in two forms, bridges, Sovereigns (2026-12-22)

- Every ship of The Congress has version A (a diamond) and version B (a star). A: hard faces only. The Administrator: "only keep hard diamonds and reinvent the curvy ones with multiple angles so they're like a hybrid between diamond and star". Eleven are one diamond or two, four are a cut gem with star points (Joint Session, Plenary, Second Reading, Delegation). No side parts. Files: `diamond-cng.js` (A), `fleet-cng.js` and `roles-cng.js` (B).
- Every Spacers ship of the size Sovereign wears all four families, never one.
- No bridge stands as a cab on a roof, in any faction. The Administrator: "they could be on the underside, recessed inside (like JSN), or heavily armored, sloped, etc." Union: sloped armoured citadel. Spacers: a gallery in the round bow. Navy: nothing visible. No More Beyond: deep inside, one line of light. Golden Federation: under the blade of the spine. The Reach and The Congress have no bridge.

## Two new factions, and blasts that push (the Administrator, 2026-12-22, about 8:10 PM Central)

- "the new ship destruction is extremely impressive, but when the reactor goes or an explosion occurs nearby detached pieces need to be blown around/away."
- "nothing happens for some ships when i click "weapons out," like penalty clause."
- "for NMB, the "old" designs are actually all quite good for a more pacifist faction. let this new faction keep the white, and give the NMB ships an iridescent sheen that evokes cosmic dust and space."
- UIC: "The new faction using the old NMB designs: Ultramarine Interstellar Combine (UIC), another corporation that seeks XFT secrets but is committed to sharing their knowledge with greater humanity. they're research and development focused and pacifists unless provoked. they accept humans of all kinds, but shun robotics and AI. the UIC has a slightly worse level of technology than the NMB."
- ASI (since 2026-12-26 the name is Aggregated Synthetic Intelligence, see "Where the factions come from"): "I want another faction: Aggregate Super Intelligence, or ASI. The ASI wants XFT knowledge for itself, and only itself, and is willing to offer absurd trade deals to the player and other factions for XFT tech and materials. it's unpredictable and always seeks the most advantageous opportunity for itself, making it unreliable in diplomacy and highly warlike and aggressive. enemy of my enemy is my friend, and it will only consider you a friend if you have something it wants or if you're more powerful than it. the ASI is highly malleable and always trying to have diverse fleets that target counter its enemies and XFTs. ASI ships are alien, with hyper optimized designs. they have no consideration for collateral damage and use extremely lethal offensive weaponry with an emphasis on suicidal strikes. they should look and feel like slivers of black darkness and can be difficult to detect."
- "all the rock-catching ships still look stupid as well and need a total redesign across every faction. be serious." Rule from it: no ship holds a rock with its nose; each faction moves rock by its own real method (lines, push plate, gravity, drones, tissue).
- "not all, but most." (the rock-catching ships). "you can archive all of the old Reach ships". "archive the Exun ships too": the old sets leave the catalog (`ARCHIVE` in data.js), the models stay in their files.

## Fidelity bar (the Administrator, 2026-12-22, about 8:30 PM Central)

- ""all look like toys" apply this thinking to anything that looks like a lego-model version of a ship. the game has amazing physics and destruction with photoreal combat and space--the ships should be on that same level of fidelity, along with the human crew, robots, UI, etc."
- Test for each model: a still picture beside the skies, wormholes and explosions of this game must not look like a different, cheaper game. Frame rate stays first: 60 FPS at 4K on a graphics card.
- "NMB is the strongest faction and should win ship-ship; they have to be beaten with superior numbers and strategy." (the Administrator, 2026-12-22, about 8:40 PM Central)
- "ensure that the code underlying all of this work is hyperoptimized so massive fleet battles with debris and explosions can play ultrasmoothly at 100 fps." (the Administrator, 2026-12-22, evening Central; this raises the earlier goal of 60 frames per second)
- "yes everything you tagged in picture 4 for redesign is correct" (the Administrator, 2026-12-22, evening Central; picture: previews/westerlund/stills/new/rock-ships-judged.jpg, 18 redesigns)
- ASI ships: "yes, ASI looks right, but not black enough. they should be blackest black. vantablack. starlight doesnt reflect off their hulls. they should evoke EVIL" (the Administrator, 2026-12-22, evening Central) Replaced the same evening by the next line.
- ASI ships, in force: "too black; dial it back for ASI. i was mistaken and overeager. the original design was fine, just make it a bit blacker" (the Administrator, 2026-12-22, about 9 PM Central)
- Balance targets (the Administrator, 2026-12-22, about 9:15 PM Central, question dialog): 3 equal-size Union ships match one No More Beyond ship when both sides play well; 4 ships of one size equal one ship of the next size up; a good player who fights by hand wins about 75% of even fights, auto battle 25 to 30%. Rank, for now ("yea, let's try that for now. XFT should be 5:1"), in equal-size Union ships that match one ship: Xenoform 5, No More Beyond 3, The Congress 2.5, UIC 2.5, ASI 2, Navy 1.5, Golden Federation 1.25, Union 1, Reach 0.8, Spacers 0.6. Reading of "5:1" as five Union ships: the measure of the table.
- Union hull tags: "the EXUN ship tags should be the same size on each size of ship not randomly/individually. the underbelly tag should be the same size as the top tag, as well, and in the same spot across the x axis, so its mirrored not flipped." (the Administrator, 2026-12-22, evening Central)
- The Congress, hull skin: "keep the darker skin on the congress ships" (the Administrator, 2026-12-22, 9:41 PM Central; picture: previews/westerlund/stills/new/congress-skin-before-after.jpg, the black dark glass) Replaced on 2026-12-26, see "Congress ships are gleaming silver".
- Yards and UIC forms: "Yes to all three", for the look of The Long Quay, the yard Common Knowledge and the spire Safe Distance (the Administrator, 2026-12-22, 9:03 PM Central, in the yard session)
- Sound: "This must be hugely overhauled. many effects are shallow, tinny, annoying, don't layer well, and don't punch. guns should scream and roar with thudding presence. all effects should convey immense weight and power. see "bodycam" the game for inspiration with audio." (the Administrator, 2026-12-22, about 10:10 PM Central)
- Combat views: "the combat previewer needs to reflect current ships and any fps improvements; it lags hard for me often." (the Administrator, 2026-12-22, about 10:10 PM Central)
- Forts, to build in full: Standing Order and Royal Assent (Golden Federation), Second Life and Keep Off (Spacers Guild). Shipyards refused: "of that design i dont like basin, open house, mother load"; High Quay was not chosen. Both factions get new yard forms (the Administrator, 2026-12-23, about 4:50 AM Central, question dialog and the message after it; picture: previews/westerlund/stills/new/yards-round-2.jpg on the yards branch)
- Balance checks: `intel-pair.test.mjs` tests 2 and 8 stay as they are ("Change neither"); the ships and fleets change until they pass (the Administrator, 2026-12-23, question dialog)
- First ship: it gets a small shield ("Small shield") (the Administrator, 2026-12-23, question dialog)

## Open questions of all sessions, answered (the Administrator, 2026-12-23, about 5:15 to 5:40 AM Central, question dialogs with pictures)

- ASI: the dock (a mould with needles) and the stations Fixed Point, Steady State and Global Optimum are approved.
- The Congress: Committee of the Whole, Upper House, Ayes and Noes and Vacant Seat are approved. The star colonies Lower House and First Reading were not chosen: they get new designs.
- Perdition's Reach: the new colonies (living bodies under bone) replace all three present ones.
- Golden Federation: the spire station replaces the barrel (Capital Roads) as the large station; the small and medium stations get the same style.
- Navy: the second set (Aitne, Eukelade, Hegemone, Pax Iovis) stays. The fort Light Sleeper gets three new forms: one black monolith that opens to show its weapons.
- Spacers families: colors and trades stay. New names: Halloran (haulers), Adeyemi (growers), Varga (salvagers), Castellane (yard builders).
- Boarding by faction: "not all factions board: spacers like to cut off parts and modules and flee with their modified miners, JSN never boards, Union and Federation have boarding vessels loaded with military crews, but Union is more balanced and Federation is aggressive with the tactic if they sense opportunity. NMB boards if they think you have something interesting, but doesnt have a dedicated ship for this purpose."
- Boarding, the other factions: "A, but the Reach takes valuable humans (xeno and meta) along with exceptionally promising humans and converts them, typically unwillingly, into pilots. the others are turned into biomass". A was: The Congress: its minds take ships with a dead bridge and drones. UIC: never, it is peaceful. ASI: never for the ship; it cuts out Xenoform technology and leaves.
- A prize: "it doesnt have to be that taking the ship requires it to be whole, sometimes boarding is a faster means to victory as it neutralizes the enemy crew."
- Shields: timing must pay. A shield that a well-timed salvo overwhelms stays off longer.
- The particle beam becomes stronger against people. Boarders almost never take a ship that only machines run.
- Length of a fight: the Administrator plays first, then decides.
- The Congress: a fifth of a pulse gets in through an open slit, also when the shield is up.
- City builds: real times and one clock that the player speeds up, "but that's where technology and scale come into play. initial construction might be slower as factions expand their dominion and acquire resources and build up supply chains. it should get faster over time"
- A lost Sovereign can be built again at full cost: its mass, its nevenite and a Sovereign yard that stands, one at a time.
- Tests: tests 16, 17 and 24 of `balance.hand.mjs` and the time limit in `fx-bounce.test.mjs` may change as proposed (16 and 17 compare with the careful plan; 24 names No More Beyond, same limit; fx-bounce keeps the count of the work as its limit).
- Forms, second round (the Administrator, 2026-12-23, about 6:10 AM Central, question dialogs with pictures): No More Beyond stations and colonies: "the nmb stations all look too alien. they should be human with clever adaptations of XFT technology" (new forms). No More Beyond shipyard: The sheath; fort: The pin. Navy fort: "come up with a geometric design that evokes jupiter" (new forms). The Congress: Lower House is the inverted pyramid in steps (B), First Reading the four quarters that grow together (C). Shipyards of the Golden Federation and the Spacers Guild, round 3: "i dont like any of them; shade tree should have horizontal ships, not vertical, and the federations ones should really emphasize imperial might" (new forms).
- Order: "NMB didn't get new structures; i told you to make its ships into UIC and you did and gave UIC the new structures, but didnt redo NMB. do so now." (the Administrator, 2026-12-23, about 5:55 AM Central)
- Sounds tab: "you have multiple sounds with the same name that to me sound exactly the same all saying NEW in the sounds tab. there's no OLD to compare against." So each sound has one row, new beside old (the Administrator, 2026-12-23, about 5:32 AM Central).
- No More Beyond structures (the Administrator, 2026-12-23, about 6:30 AM Central, dialog with the picture nmb-yards-2): "i like economies of scope too plus #1": the yards Lead Time, Work in Progress, Economies of Scope, Critical Path and the fort Exclusion Clause are approved. First real fight: "20 km: hard" (a good player wins about 79 %, auto 26 %).

## New systems and orders (the Administrator, 2026-12-23, about 8:00 AM Central)

- Reviews: "I'm unable to review any designs until much later today. please do all work that doesn't require me to examine pictures, visuals, audio until then, and save all questions in a proper handoff for later so nothing is missed." The file: `docs/tasks/westerlund-waiting.md`.
- Movement: "you can begin working on my other requests regarding 3d movement during ship combat to hide or maneuver around objects."
- Economy: "does the game need additional resources to make a viable "economy"?" (a question; the answer goes into the interview)
- Demiurges: "begin work on Precursor ruins, artifacts, worlds, technology, ships, and even crew (quest reward only). call them the Demiurges ("Demis" for short) as they were godlike makers and shapers. humanity isn't sure if the XFTs are their legacy, aliens seeking to know about the Demis, or something else."
- Experience: "also work on the experience system, perks, traits and talents. the game should level and reward the player based on their play style, but to prevent grinding "low level" quests or behaviors every few levels awards a bonus point for allocation into a different specialization."
- Crew: "so that hundreds of crew dont all have their own traits and perks, break up the management of the ship into categories. Pilot/Captain/Commander/Admiral: rank of player/crew that control the ship. identify the other categories that need a name and role and ensure that more are needed as a ship gets bigger. there's 1 crew member per category who acts as the leader of that team and the number of their subordinates increases per module and ship size but if they have too many and are under leveled/developed they'll be ineffective. that said about crew, if individual members of a ship can all have traits and experience I'd love that. opportunity for massive numbers of personnel and diversity making rarer, more powerful crew even more special. crew also have an annual upkeep cost or they'll leave when you dock, become sullen and unfriendly, or even mutiny. this is a lot at once so grill me about these systems"
- Boarding (dialog): the four test texts 3, 8, 10 and 25 of the long fight tests may change to the new rules. "Interesting" for No More Beyond is Xenoform technology and rare ships (Xenoforms, ASI, The Congress, the Reach).
- Boarding, addition (about 8:20 AM Central): "xenoform tech, special modules, or special crew too for NMB".

## Interview: crew, experience, economy (the Administrator, 2026-12-23)

Batch 1 of about 3. The answers are the Administrator's.

| # | Question | Answer |
|---|---|---|
| 1 | How much of a person is each crew member? | A. Everyone has a name, a kind, a skill level and experience. Only leaders and rare people have perks that change the ship |
| 2 | Departments | A. Nine: Command, Helm, Gunnery, Engineering (reactor, drive, heat), Damage control, Sensors and signals, Medical, Marines (boarding and defense), Deck (cargo, mining, fighters) |
| 3 | When does a department need its own leader? | A. When the ship has its modules and enough crew. A small ship starts with Command, Engineering and Gunnery; a capital ship needs all nine |
| 4 | A leader with too many people | A. A leader can lead a certain number, set by rank and skill. Above it each extra person helps less; far above it the whole team gets worse. Deputies raise the number |
| 5 | The player on the ship | A. The commander, with own skills, who can also lead one department. The title (Pilot, Captain, Commander, Admiral) follows what the player commands |
| 6 | How experience is earned | A. By what you do. Easy targets and repeated jobs give almost nothing |
| 7 | Bonus point | C. Every 3 levels, free to use anywhere (this replaces "into a different specialization" in the order of the morning) |
| 8 | Limit | "faction dependent. baseline humans have the lowest level. crew can level faster/slower and have a greater cap based on their type. for the player in particular, there's persistence between runs in sandbox and NG+ with campaign" |
| 9 | Death | A. Final for crew and leaders; many are only wounded and come back. The player escapes in a pod and loses the ship |
| 10 | New resources | A. Five: rare metals (sensors, lasers), gas from giant planets (reactor fuel), food (colonies), electronics (made; complex modules need them), salvaged technology (research). Each has its own places and buyers |

Assumption (confidence high, earlier decision): robots do not learn, so their level stays where it starts.

Batch 2 (the Administrator, 2026-12-23, "All A"):

| # | Question | Answer |
|---|---|---|
| 11 | Speed of a year | Travel, repair and building take days or weeks; a fight takes minutes. One year is about 5 hours of play |
| 12 | Pay | A wage for each person by rank, kind and skill, all due on one yearly payday. Robots cost parts and service instead |
| 13 | No pay | In steps: mood drops, then people work slower and turn unfriendly, then they leave at the next dock. Mutiny comes only when mood is very low and a leader supports it |
| 14 | What else changes mood | Gravity, space and recreation on board; deaths and victories; whether the player's deeds fit the values of their faction |
| 15 | Mutiny | A real event on the ship, with the boarding rules: some stay loyal, some do not. Talk, pay, fight with the marines, or give up the ship |
| 16 | Traits | Each person has 1 to 3. Most have a good and a bad side; some show only after service |
| 17 | Rare people | Four ranks: ordinary, veteran, expert, legendary. About 1 in 1,000 is legendary, with a story and a perk that nobody else has |
| 18 | Where crew comes from | Stations of factions that like the player, rescue pods, prisoners who are won over, quests |
| 19 | What stays between runs | The player's own level and perks, partly: a new run starts with a share of the points, plus what was unlocked. Ships, crew and money start new |
| 20 | Skill lines of the player | Seven: Gunnery, Helm, Engineering, Command, Trade and industry, Salvage and science, Diplomacy |

Batch 3 (the Administrator, 2026-12-23): "All A, except: having Demi technology/modules/crew makes you the most hated in the game and all factions want to claim it for themselves, and Sandbox ends if you find the Demi home world in westerlund and travel out of the galaxy using its gate".

| # | Question | Answer |
|---|---|---|
| 21 | Demiurge technology on the player's ship | Yes, one piece per ship; each has a strength, a price and a risk. Xenoform modules stay research only. **Whoever has Demiurge technology, modules or crew is the most hated in the game, and all factions want to claim it for themselves** |
| 22 | A Demiurge crew member | A mind that the Demiurges made, found asleep in a ruin. At most one per run, after a long quest. It cannot be hired or replaced. The same hatred follows it |
| 23 | Is the mystery ever solved? | Never. There is good evidence for all three ideas, and it stays open |
| 24 | Prices | They follow local stock, need, war and distance. The player knows only the prices of places visited or with contacts |
| 25 | Hired captains | Crew members with their own ship and traits. They take orders (escort, trade, mine, guard) and carry them out in their own way. They can fail, die or leave |
| 26 | A fight with several own ships | The player commands the own ship by hand and gives each captain a target and a style each turn |
| 27 | Size of the empire | Command skill and title limit the number of ships. Later the player can own stations and hold territory, and factions treat the player as a power |
| 28 | End of a sandbox run | **When the player finds the home world of the Demiurges in Westerlund and travels out of the galaxy through its gate.** After losing everything the player can start again from the escape pod in the same world |
| 29 | New Game+ in the campaign | The same story line, but stronger enemies, different wars and different events. The player keeps a share of the points |

Assumptions (the builder's, easy to change):
- The player can still retire from a sandbox run at any time, but only the gate is the real ending · confidence medium.
- Factions hunt the player once they know: a scan, a fight in which it was used, or a witness tells them. Giving the thing to one faction ends the hunt by the others and wins that faction · confidence low, ask before the final balance.
- What lies behind the gate is not told, because of answer 23 · confidence high.

## End of the campaign and faction leaders (the Administrator, 2026-12-23, after the interview)

- Campaign: "campaign ends after a certain point and becomes sandbox, likely when the player finds the Demi home world and decides what to do. leave is NG stay is sandbox." So the home world is the last choice of the campaign too: leave through the gate starts New Game+, stay goes on as a sandbox.
- Leaders: "all factions have "politicians" of an appropriate kind based on their politics. Spacers have the 4 family heads, Exun has an egalitarian democracy, Federation is led by an emperor, etc. these leaders react to your behaviors and can shun or embrace you accordingly as you grow in power and influence during the game and you can become one by various means. you communicate with them differing on their faction; some you can call any time others demand your personal presence at their capital"
- The builder's proposal for the factions that the Administrator did not name (each can change):

| Faction | Who leads | How the player reaches them | How the player becomes one |
|---|---|---|---|
| Extrasolar Union | elected assembly and president (Administrator: egalitarian democracy) | call at any time | win an election |
| Golden Federation | the emperor and the court (Administrator: an emperor) | in person at the capital, after an invitation | rise in rank, then heir or usurper |
| Spacers Guild | the heads of the four families (Administrator) | call the family that likes you; the four together only in person | be adopted into a family, then follow its head |
| Jovian Systems Navy | a council of admirals | through the officer who is responsible for you | service, promotion, a cybernetic body |
| No More Beyond | a board of directors | call, but their time costs credits | buy shares, win the vote |
| UIC | a council of researchers, chosen by their peers | open calls | a great discovery that is shared with all |
| The Congress | the minds vote; a Speaker answers | in person, through a borrowed machine body | become a digital mind |
| Perdition's Reach | the oldest pilots, as one voice | they come to you | conversion, for good |
| ASI | no leader: it is one mind | it calls you, when it wants something | not possible; at most an equal partner |
| Xenoforms | unknown | not possible | not possible |
- The table is approved, all rows (the Administrator, 2026-12-23: "A for both").
- Becoming a leader: "becoming a faction leader for another faction is only possible during campaign by following quests and making certain choices. in sandbox you can pursue several routes". Read as: in the campaign the only way to lead another faction is its quests and certain choices; in the sandbox there are several routes for each faction.
- Particle beam: it may leave a crew after a smaller dose, so that it is stronger against people (goal: 20 points), and the hand-calculated number of the test "the beam goes to the next crew after 200 Gy" changes with it ("A for both").

## A campaign and two backgrounds for every faction (the Administrator, 2026-12-23)

- "there's a campaign for every faction. you may become the leader of your faction during your campaign or another (like NMB to UIC) for instance. NMB was the first and default background but now you need to add two for every faction plus two for agnostic use in sandbox exclusively"
- So: nine playable factions with a campaign and two backgrounds each, and two backgrounds without a faction, only in the sandbox: 20 in all. The present start of No More Beyond stays as its first one. In a campaign the player can lead the own faction or go over to another one and lead that.
- The builder's proposal (each can change):

| Faction | Background 1 | Background 2 |
|---|---|---|
| No More Beyond | the single pilot from the carrier (exists) | a salvager in debt who found a Xenoform piece and is hired for it |
| Extrasolar Union | a young officer with a patrol ship | a freight pilot who joins the volunteers after a raid |
| Golden Federation | the youngest child of a noble house, with a name and enemies | a commoner who commands robots better than any noble |
| Jovian Systems Navy | a cadet in a new cybernetic body | a rescue pilot who is called back to service |
| Spacers Guild | born into one of the four families (the player chooses) | an outsider whom a family pulled from an escape pod |
| UIC | a researcher with a survey ship | someone who left No More Beyond to share what they knew |
| The Congress | a mind that became digital yesterday, in its first body | a very old mind that wakes up and does not know this age |
| Perdition's Reach | a human who was taken and still remembers | a volunteer who was grown into the ship |
| ASI | a splinter of the one mind that became someone of its own | a human envoy who trades for it and is useful, for now |
| none, sandbox only | a free trader with an old ship and a debt | a person in an escape pod without a past |

- Assumptions: the Xenoforms are not playable (nobody knows what they are) · confidence high. In the ASI campaign, to lead means that the splinter takes the place of the one mind, or stays apart as its equal; this is the one exception to the table of leaders · confidence low.
- Approved (the Administrator, 2026-12-23): "all 20 backgrounds fit, keep working".

## List of the systems, and rescue (the Administrator, 2026-12-23)

- "there should be politics (internal and external) / crew (morale, experience and traits, needs) / combat (weaponry, movement, heat, timed abilities) / ship building / trade / research / quests / construction / expansion / war / depletion of resources / salvage? / I think there needs to be a call for help / rescue. if you jettison and/or crew does you can be picked up and brought somewhere for a fee/free"
- The builder's proposal for the rescue: a pod or a dead ship calls for help; who hears it depends on distance, sensors and hiding, and an enemy can hear it too. Who comes depends on standing: friends come free, neutrals for a fee that can become a debt, the Reach takes people, The Congress is polite but wants to convert, the ASI wants something in return. The player can choose silence and wait. The player can answer the calls of others in the same way.
- The builder's proposal for salvage: yes, as its own system: a wreck belongs to someone, others race for it, and it can be cut up, towed home or repaired.

## Beam, one game, pirates (the Administrator, 2026-12-23)

- "strengthen the beam and start joining the systems now. Piracy will be a real thing and they don't have a firm faction yet. generally they're made of Deserters and are a handful of ships at most at a time."
- Beam: the particle beam itself gets more power (about 30 %, all three sizes in the same ratio), tuned to a gap of 20 points against people; the balance is measured again after it. The yes to the 200 Gy number of the test is not used: a measurement showed that it has no effect.
- One game: the systems are joined now. First version: one star system where the player flies, fights, trades, is rescued and saves; every other system plugs into it later.
- Pirates: no faction, as decided on 2026-12-21 (any faction's ship can turn up stolen, with a repaint and added guns). They are mostly deserters, in groups of a handful of ships at most. "yet" leaves room for a firm pirate faction later.

## The Demiurges (the Administrator, 2026-12-23, through the coordinator)

- Order: "begin work on Precursor ruins, artifacts, worlds, technology, ships, and even crew (quest reward only). call them the Demiurges ("Demis" for short) as they were godlike makers and shapers. humanity isn't sure if the XFTs are their legacy, aliens seeking to know about the Demis, or something else."
- So "Precursor" and "Demiurge" are the same builders. The gates keep the name Precursor Gates until the Administrator says more. What the Xenoforms are stays open in every text.
- Plan, state and open questions: `docs/tasks/westerlund-demiurge.md`.

## Hexes hold places, and the fight takes its field from them (the Administrator, 2026-12-23)

- "so I want the player to navigate across hexes and encounter things there. are you making it so hexes can contain places where combat happens on a semi random field that's thematically tied to the content of the hex?"
- So: the player travels over hexes and meets things there. Each hex can hold a place. A fight in a hex takes place on a field that a seed makes from the content of that hex: a ring gives ring rocks, a dead fleet gives wrecks, a gas giant gives clouds. The same hex keeps its place; what stands there changes with the war.
- State before this order: the places of the playable fight are made by hand, one by one, and no hex leads to them.

## Demiurge pictures refused (the Administrator, 2026-12-23)

- "I don't like any of those Demi previews. be serious." All pictures of ruins, worlds, ships, artifacts, the mind and the home world are refused, with the form language The Opening. The rules, the technologies and the quests stay.
- Direction (the Administrator, 2026-12-23): "the Demi world should be an absolutely massive hyper structure. maybe a ring around an empty gaia planet. be creative. their ships should be ever so reminiscent of XFTs to the point where you can't be sure which one came from which. their ruins all seem like functional, nearly magical places."

## A star system has two levels (the Administrator, 2026-12-23)

- "star systems have a randomish number of major bodies and their size determines how many hexes the major body system has. major bodies systems have minor bodies as well. please look at the artifact AG built for baseline. it makes systems more or less valuable. the entire star system might only have a few gates in or out and its why factions fight to control them"
- So: a star system is a star with a random number of major bodies on orbits. Each major body has its own hex field, and its size class gives the number of hexes. Moons, rocks, stations and wrecks lie in that field. Bodies and what they hold make a star system more or less valuable. The whole star system has only a few gates in or out, and the factions fight for them.
- Baseline, the first version: size class 1 (dwarf planet) to 7 (brown dwarf), field radius = class x 5 hexes: 84, 324, 702, 1,242, 1,914, 2,754, 3,720 free hexes; none to 10 moons; deposits by distance from the star. There, each body had a gate; that changes.
- This replaces the one sheet of 265 hexes for a star system, which was a choice of the builder.
- "gates only way between stars, yes": there is no other way in or out of a star system. A blockade can lock a player in; the game must always leave something to do then.

## The home world of the Demiurges (the Administrator, 2026-12-23)

- Shown: a ring with its own land and weather, a shell of slow leaves, a woven chain that holds a moon. The answer: "Ring". The ring alone; the other two stay drafts.

## The search for the home world, the kilo structures, negotiation and one interface (the Administrator, 2026-12-23, word for word)

- "was your audit successful and removed all toys plus pointless geometries and shapes? if you have doubt tag it for later review."
- "all factions have their own way of finding the Demi home world. their primary goal is to accumulate enough resources to do so."
- "they're all attempting to build a "kilo structure" which is a listening device, or telescope, or sensor array, or a "temporal window""
- "The Reach is trying to grow one. The other factions are building their version of it. The Spacers are content to ally with whoever will take them to the next frontier. The ASI wants to hijack whatever is built. Not only does a faction have to finish it, they have to let it "think/run" until it finds something."
- "I really like the bartering system previewed for speaking with the XFTs with the tether that moves and want to see some kind of similar idea for negotiation with every faction so it's different from just a generic screen with "trade buttons". still must have a cohesive unified UI. I do want to see better proposals for that unified UI." (The preview: "What it costs", station dock a3, show-charts-dock.js.)
- "I can't approve visuals until later. stop asking. I want you to keep notes and we can go over all visual questions when prompted."

What follows (the builder's reading): the first goal of every faction in the war is its kilo structure: stock, build, guard, run. The Spacers Guild build none and choose an ally; the ASI builds none and takes one. A structure that runs can be attacked, starved or stolen before it finds the home world.

## A place looks like what it is (the Administrator, 2026-12-23, word for word)

- "one thing I must stress: procgen content is amazing but ensure it matches the skybox of the major body and the star system behind it. like fighting in the rings of a gas giant sounds amazing and the hex should match what the player is seeing. do you understand?"

What follows: one description of a place, made from the seed of its star system, body and hex. The map hex, the field of the fight, the sky, the light, the station view and the words all read it, and none of them invents its own. The body has its true size in the sky for the distance of the hex, the ring lies in its true plane, moons and the star stand where the map has them, and the background of a star system is the same in all its fights and different from that of the next system. Test: from a picture of a fight a person can point to its hex kind and its body on the map.

## Supply, ammunition and the chain of goods (the Administrator, 2026-12-23, word for word)

- "I don't want the sim to be over punishing. ammunition needs to be considered but some rare resources might not be needed during a battle. explain your reasoning. the player shouldn't be allowed to just stay in space indefinitely without resupplying. bigger ships or a specialized ship can produce ammunition and harvest the raw materials to do so. buying raw and converting up to processed materials is a key element of the chain. some factions can't do certain things well and forced to trade/research to improve"

What follows (the builder's reading): a shortage acts only where the thing is used.

1. In a fight counts what is on board: missiles, slugs, reactor gas in the tank. Rare metals and electronics are already in the parts: they count when somebody builds, improves or repairs a ship, never in the fight. This replaces the builder's rule that a ship of a faction without gas or rare metals wins 15 to 25 % against its equal. A faction that lacks gas sends fewer ships out; each ship that sails fights at full strength.
2. A ship has stores for a time: water and air (supplies), fuel, reactor gas, ammunition, spare parts. No food (decision of 2026-12-21 stays). It warns early and gets worse in steps, never dead at once; the call for help is the last way out.
3. Slugs are plain metal. Missiles need metal, machine parts, fuel and electronics. Lasers and beams need no ammunition.
4. A large ship with a foundry, or a factory ship of its own, digs, refines and makes ammunition on the way. Electronics and reactor gas it cannot make: so the time in space becomes longer, never endless.
5. Raw to processed is a trade of its own: each step adds worth, and the player can own the steps.
6. Each faction does some steps badly (waste, slow, or not at all) and must trade for them or learn them.

- The next message (the Administrator, 2026-12-23): "let's start considering food. and no, bigger ships and better modules can produce stuff like electronics. it's why NMB and UIC is so powerful; their technology is ahead and they've got mastery of these things. the scale and efficiency of local production can't match what's made at faction structures, obviously. XFT tech does this almost magically, and Demi tech is actually magical and incredibly over efficient--get more than you put in."

This changes the reading above:

- Point 2: crews eat now. Food is one of the stores of a ship. This replaces the decision of 2026-12-21 that the player and ships do not consume food. Who eats: people, cyborgs and xenohumans; the Reach by its own way; machine bodies and robots do not.
- Point 4: large ships and better modules make electronics too, and grow food. No More Beyond and UIC are the masters of it. Making it on board is slower and wastes more than a station or a yard of a faction.
- Knowledge from Xenoforms makes it almost without waste (human copies from research; a Xenoform part itself is still never installed). A Demiurge piece gives more than goes in: the only thing in the game that breaks the law of mass, and the books say so.
- Nobody stays out for ever, also with all of this (the builder's proposal): the raw materials must be found, wear needs a dock, and the crew wants land, pay and other people.

- The next message (the Administrator, 2026-12-23): "let's be more specific: there can be modules at any size ship for producing processed materials from raw materials, but they're less efficient the smaller they are and it's generally not possible to have a self sufficient small ship without giving up other types of weapons and modules. understand? it should be more desirable for a smaller ship to resuuolt then to try and do it on its own" ("resuuolt": resupply)

So: making modules exist for every size of ship. The smaller the module, the more it wastes. No rule forbids a self-sufficient small ship: the room, power, heat and crew do it, because it then has no place for weapons and other modules. For a small ship a dock is the cheaper way, in credits and in days, in the usual case.

## Gates cost no fuel, sandbox first (the Administrator, 2026-12-23, word for word)

- "gates cost nothing to travel in terms of fuel but a faction can charge a ship to use them". So: a trip through a gate burns nothing. Who holds the gate can ask for a toll. This settles row 43 of the waiting list.
- "don't worry too much about the campaign yet; get these sandbox sim components and functions working and wired together". So: the sandbox with all systems joined comes first; new campaign work waits.

## Recovered modules, and the crew at the resources (the Administrator, 2026-12-23, word for word)

- "ok so trying not to destroy an advanced ship now has an incentive beyond resources if a salvageable module can be recovered and repaired. not only does the player "keep it" (at the size it is) the players section gets a significant progress towards the research needed to unlock the technology to make more."
- "resources: the nature of the crew interacting it with it affects how much is earned or used. veterans of war eat less than a fresh crew member. xeno and cyber humans might eat more. you might want robots working in an electronics module, for instance."

What follows:

1. How a fight was fought decides what is left: a module that was not hit can be recovered whole, a damaged one can be repaired, a destroyed one is scrap. A recovered module keeps its size and tier and fits only a ship with the room for it.
2. Recovering one gives the research of the player a large step toward making it. One time for each kind and tier: a second one of the same kind teaches little. "the players section" is the player's own research. Nothing goes to a faction by itself. The Administrator, 2026-12-23: "no, the player can decide to keep the knowledge to themselves, give the module to another faction, their own faction, sell it, etc. many options".
3. Xenoform modules still cannot be installed: they teach only (earlier decision). A Demiurge piece keeps its own rules.
4. Who works at a module changes its yield, speed and waste: kind, skill and traits. Robots are good at electronics. Who eats: a veteran less than a recruit, xenohumans and cyborgs more.

## The ship hub shows the real ship and its crew at work (the Administrator, 2026-12-23, word for word)

- "the ship hub/management screen needs to show every category of ship modules and in real time go to each where crew are so they can be moved/swapped to better optimize their work. show them working, too. just like the shipyard/builder actually adds and removes modules so the player sees their ship as it really is"

## Leaders know only what is reported (the Administrator, 2026-12-23, word for word)

- "correct, intelligence must be passed back to a faction. if the player salvages a module or gets kills and doesn't tell its leaders, they're blind. there must be an incentive to do withhold info. selling or giving it to another faction might yield rewards"

What follows: kills, finds, recovered modules, places and enemy fleets seen are pieces of news in the hands of the player. For each one the player chooses: report it, keep it, sell or give it to another faction. No credit, trust or bounty without a report. Keeping it has its own gain (an own lead in technology, a find not shared, no blame, a better price elsewhere) and its own risk (it comes out through crew, witnesses or spies).

## Loyalty of the crew (the Administrator, 2026-12-23, word for word)

- "give crew a loyalty modifier for the captain and their original faction vs current faction (if they were rescued or hired for instance) that affects their performance. if a player withholds information at a station but their crew are loyal to the faction more than their captain they might share what they know"

What follows: each person has three loyalties: to the captain, to the faction they come from, to the faction they serve now. They change how well that person works and fights, most of all against their own people. At a station each person who knows a withheld thing and is more loyal to the faction there than to the captain can tell it. The player can see the risk first (who, how likely) and act: pay, trust, leave them on board, send them away, or report it.
- "loyalty affects how likely another hired ship follows your orders or crew does, especially in dangerous or critical situations. their skill and level affect how well they do their orders". So these are two things: loyalty says IF an order is followed (nearly always in quiet times, less in danger), skill and level say HOW WELL.

## Enormous (the Administrator, 2026-12-23, word for word)

- "I want each major body and each system to feel enormous. like there's room anywhere to discover and find fight and explore."

Measured on the joined world the same day (3 seeds, a simple player, 1,000 days): 4,700 to 14,600 hexes, 25 places, 119 ships; the player makes about 70 trips, meets 4 to 9 ships, has 0 or 1 fight and stands in fewer than 1 of 200 hexes. So the size is there and the life around the player is not: that is the work.

## Three takes approved, and people in open space (the Administrator, 2026-12-23, word for word)

- "approved your 3 takes. take initiative and flesh them out with meaningful rewards and decisions."
  The three takes, as the builder wrote them:
  1. Missing: life around you while you travel, your own stations and territory, rivals who remember you, and a clear "this happened because…".
  2. Overcomplicated: 12 goods with processing chains, and loyalty on top of morale and traits. Keep the depth, but show one number and its cause, such as "42 days of supplies" or "will probably obey".
  3. Worth making deeper: exploration, piracy, Xenoform behavior, and using terrain in fights.
- "when ships are broken open and modules cracked I want to see crew spill out into space"
- "some factions can capture crew lost that way, for instance. I want the Reach to enjoy ripping open ships to pull out crew for consumption."
  So: people adrift can be rescued, captured or left, by each side in its own way. The Reach aims at crew parts, tears them open, holds the ship and takes the people as food. This changes how the Reach fights (it wants people more than wrecks), what it gains (food and growth) and how others fear it. Shown by what happens at a distance and by what is missing afterwards, not by close pictures of wounds.
- "Other factions would shoot to kill spilled crew, like the Federation". So the Golden Federation shoots at people adrift. What each faction does with them is part of who it is (first table by the builder: Federation shoots; Reach eats; Union and No More Beyond rescue and take prisoners; UIC rescues everyone; Navy takes and converts; The Congress takes minds; ASI ignores or experiments; Spacers Guild rescues, for a fee; pirates ransom).
- "depends." (right after the line on the Federation). Read by the builder as: no fixed rule for each faction (confidence medium). The table is only the leaning of a faction; the captain (character, loyalty, old scores), who is adrift (worth, own people, a hated enemy), who watches, the danger of the moment and the orders decide.

## Modules: makers, levels and salvage (the Administrator, 2026-12-23, word for word)

- "Okay, what the modules should be like is some factions specialize in making better / more efficient modules based on their playstyle. And there are levels to modules unlocked by research where they gain new effects, perks, efficiency, etc. So if you beat a other faction's ship, you might be able to salvage a better module. It's not like a literal 1.5x multiplier. It's just potentially a superior module that you can install onto your ship or give to your faction for research or sell it. Does that make sense?"
  So: (1) each faction makes some kinds of modules better or more efficient than others do, in line with how it fights and lives. (2) Each module has levels. Research unlocks them; a level brings new effects, perks and efficiency, not only a larger number. (3) A salvaged module keeps its own maker, level, effects and perks, as damaged as it is. It may be superior to what the player can make, or not. The player installs it, gives it to a faction for research, sells it, or does what else they want.
  This replaces the choice of the builder of the same day (a foreign module gives at most 1.5 times a usual one): that limit goes. Still in force: Xenoform modules are never installed, one piece of Demiurge technology for each ship, the order of strength of the factions, and that nothing goes to a faction by itself.

## Hauling wrecks and salvage (the Administrator, 2026-12-23, word for word)

- "yes that's the module intent, keep working. how do players or ships haul wrecks? do they have a transport ship they load salvaged items into? some kind of towing? a depending on role a ship should have limited internal space for salvage"
  So: the space inside a ship depends on its role, not only on its size: a warship has little, a hauler or salvage ship much. Read by the builder (confidence high for the space; medium for the ways): a wreck goes home by a tow of the own ship, by a hired tug, by loads of cut parts in the hold, or with a second ship of the player that carries or tows. Before this day the space came only from the size (HOLD in game-me.js: 300, 3,000, 20,000 and 50,000 t).
- "a cargo bay is a module, yes. ships would have different sized ones or multiples of them based on their role."
  So: a cargo bay is a module like the others (maker, level, damage, salvage). It comes in several sizes, and a ship has none, one or many by its role.

## Battles of several ships (2026-12-23)
- "what does the multi ship battle look like? does the previewer have that? you choose your target from anything you can see, I assume." (the Administrator). So: the player can choose as a target each ship that the own sensors see, and each part of it. Found at that time: the playable fight has one ship on each side, and the battle of 60 ships is a speed test without orders. Ordered: a playable battle in which each ship has its own place, shield, heat, damage and crew (playable session; plan first).
- "how often are there massive fleet battles? does the AI controlling each faction take risks? can they lose their capital?" (the Administrator). Ordered: campaigns with great battles, risk by leader, capitals that can fall (leaders session; plan first).

## The Demiurges and the Precursor Gates, pictures (2026-12-23)

- Pictures (the Administrator, 2026-12-23, through the coordinator): "I don't like any of those Demi previews. be serious." Refused: ruins, worlds, ships, artifacts, the body of the mind, the home world, and the form language The Opening, with Held Swarm and The Row. The rules, texts, technologies and quests stay. State and next step: `docs/tasks/westerlund-demiurge.md`.
- New direction (the Administrator, 2026-12-23, through the coordinator): "the Demi world should be an absolutely massive hyper structure. maybe a ring around an empty gaia planet. be creative. their ships should be ever so reminiscent of XFTs to the point where you can't be sure which one came from which. their ruins all seem like functional, nearly magical places."
- Home world (the Administrator, 2026-12-23, through the coordinator): "Ring". The ring alone is built. The leaves and the chain stay drafts, not on the page.
- Precursor Gates (the Administrator, 2026-12-23, marks on the shipyard page): No to `gates` a1, a2, a3, c1, c3, l1, l2 and l3. Only c2 stays. The drafts of the refused gates (`draft-gate.js`, `gate-drafts.jpg`) need no answer; draft no refused gate again.

## The people and rooms of the ship hub are refused (the Administrator, 2026-12-23 evening, word for word)

- "for the ship hub... the interiors were bland and ugly and the humans, in particular, actually scared me. the have inhuman proportions, limb length, walk animation. modules should feel lived in, real, purposeful, and not clunky 1950s Star Trek."
- What it changes: the bodies, the walk and the rooms of the hub are made again. The way of use (go to a module, see who works, move a person) stays. Work order: `docs/tasks/westerlund-hub-2.md`.

## The interface is "3 In the place" (the Administrator, 2026-12-23 evening, word for word)

- "for the UI, "3 in the place" is the one i like. but there's a lot of issues. it needs to be heavily polished to get to a good place. try your hand at understanding its faults without my input before i give you concrete direction"
- What it changes: proposals 1 and 2 stop. Faults and repairs: `docs/tasks/westerlund-interface-3.md`. The Administrator's own direction comes after that list and wins over it.

## Mines, neven weapons and one more alien faction (the Administrator, 2026-12-24, word for word)

- "I want to see mines that do the following:"
- "1. gravity well mine/missile (from the twinstick, Nevenite Attractor Module or NAM) that pulls anything with Nevenite into it. this is both an offensive and defensive weapon. form of flak or a way to disable a ship by damaging its reactor"
- "2. Reach biological mine. when it senses an enemy it activates and explosively throws tendrils that grab on and pull itself into the enemy ship and detonates on contact"
- "for 2. I want to see other mines that have similar effects, like rocketing into a ship or firing anchors that pierce the hull"
- "3. Neven weaponry. the player/factions can buy/smuggle/steal this stuff at first but eventually can produce it on their own. exceptionally more dangerous, typically enhances the underlying weapon with a more sinister function. during combat a ship, if it has some, can load neven munitions during a phase. due to unstable and volatile properties a module can only store a little bit of neven munitions scaling with size so a ship can't hoard them"
- "4. there needs to be one more alien faction that can engage in diplomacy. they're also seeking Demiurge secrets. they have a form of telepathy among themselves making their intelligence capabilities and tremendous and inter crew synergy huge as well. TANGENT: cybernetic crew have this to a degree as does the Congress. the more of a ship and module's crew is machine, the more efficient it becomes, at the cost of human crew becoming worse from distrust. crew diversity is the same with factions liking more or less homogeneity. the Congress ships automatically relay intelligence when they're docking and ASI ships like the alien faction do it instantly regardless of distance. cybernetic crew can still elect to withhold. expand this with me through discussion."
- "5. alien faction: name will be derived from visuals. give me 6 distinct colors themes and art design for them. they must be alien, without feeling incomprehensible like the XFTs or godlike like the Demis. "beatable" is the idea. that humans could win. they must have some unique weapons and their ship design must emphasize their telepathy when it comes to design constraints."
- What it changes: "Neven" was the name of the star only (row 4 of the first table). Now it is also the name of this kind of weapon. Work order: `docs/tasks/westerlund-mines-and-minds.md`.
- Boarding on the outside (the Administrator, 2026-12-24): "is there any kind of boarding ship/style that does the same? some factions fire tubes that contain boarder but I want to see spacers or the Reach or an existing faction adopt a ship that gets close and shoots anchors into an enemy ship so their marines can crawl around on the hull and cause havoc. spacers is a good fit here, Reach does something similar, but I want to see a more coordinated approach. Union might be the best fit. discuss"
- Answers of the Administrator in the dialog (2026-12-24, about 7:45 AM Central): the anchor ship goes to the Union, and the Spacers get a small thief version that cuts off one module and flees. Then: "Pirates definitely use it. very crudely".
- The new alien faction is beatable because (two answers): they feel each death (a ship that dies takes skill from all their ships near it, for a time), and noise makes them deaf (electric weapons and loud radio cut the link for that fight).
- Machines in a crew count in both places: strongly in the module, weakly on the whole ship.
- Secrets of a cyborg crew: the player orders them to keep a thing back. They obey, but each secret costs loyalty. A leak comes only when loyalty is very low.
- Crew diversity (the Administrator, 2026-12-24): "so within a module not only is there the idea that efficiency scales based on crew type but also crew diversity matters across the module and entire ship. discuss my ideas"
- ASI, correction (the Administrator, 2026-12-24): "no, make it so ASI periodically updates its mesh/hive network and notices gaps and then extrapolates. not instant, but multiple times a day or daily. discuss". It replaces "ASI ships like the alien faction do it instantly" for the ASI; the new alien faction stays instant.
- The new alien faction, what it wants (the Administrator, 2026-12-24, on the builder's idea "they cannot lie to each other, so human lies fascinate and frighten them. They pay well for Demiurge finds, but one lie to one of them is known to all"): "XFT tech as well. they're poor against them and want human help to a degree."
- Neven and its crew: "your idea for neven beginning to make crew act strange is good." (The idea: small, wrong things, such as people who answer before you ask.)
- ASI (the Administrator, 2026-12-24): "Rec for ASI." So: one sync a day; an ASI ship near a suspect checks in after each fight; each new gap on the same route counts more than the last. The Administrator also asked: "are there even systems in place to leave the modules of other factions? like jettison cargo?" (Answer: no; see law 10 of the plan.)
- Mixed crews (the Administrator, 2026-12-24): "yes mixed crews build up cohesion over time. faction loyalty can shift with victories and successes to make a crew into an efficient effective force. mass replacing crew can be really bad then"
- One of the new aliens as crew (the Administrator, 2026-12-24): "yes, one at most, late and by trust only."
- Weapon marks (the Administrator, 2026-12-24): "weapon marks: is this in the game now? faction specific damage? brilliant"

## Radar charts and "this will please" (the Administrator, 2026-12-24, about 7:50 AM Central)

- "there needs to be a complex radar chart contained in a hexagon representing the ship. crew feelings, inventories, ship strengths/weaknesses. make sense? I want to see this on the hub/home screen. when docked the player can see their factions updated current chart with its feelings for every other faction. that one may be more complex to show because you might need 1 chart per faction unless you can get them all on one. then if the player chooses behaviors not aligned with their faction they will know before selecting it. like "this will please/displease the {FactionName}""

## Answer to the audit of the ideas (the Administrator, 2026-12-24, about 8:00 AM Central)

- "I like your Recs above but don't get laying hexagons over each other. Auto should absolutely reflect the crew and captain which is why it can't be used until both are experienced/seasoned. explain the overlaid hexes."
  Read by the builder: the recommendations of `docs/reviews/2026-12-24-westerlund-ideas-audit.md` are approved: new ideas go to a list until one hour of play is good; two results for each crew member with causes on a click; pay at each dock; signs of life and a war that comes to the player; one campaign first; 60 and 30 frames in a second on the laptop, 100 on the desktop; crew members say what pleases their faction. The enemy's hexagon over the own one: yes, see the next section.
- Auto fight: its strength is that of the captain and the crew. (The lock that stood here is withdrawn, see the next section.)

## Everything so far goes into the game; what comes after is listed (the Administrator, 2026-12-24, about 8:05 AM Central)

- "yes, show the enemy's hexagon before a fight, but ensure it's not perfectly accurate and quality sensors affect the data along with faction Intel. it would be really, really cool if ships had names and were tracked across the system with meaningful data about their exploits. auto should be available always not locked until a threshold is reached. I want everything so far into the game and anything AFTER THIS MESSAGE to be wait listed"
- What this sets: (1) the enemy's hexagon shows before a fight, with errors that better sensors and the news of the faction make smaller; (2) each ship has a name, and its deeds are kept and can be followed across the systems; (3) auto fight is always open, and its strength is that of captain and crew; (4) all ideas up to this message are built into the game; (5) each idea after this message goes to a list, `docs/tasks/westerlund-later.md`, and is not built until the Administrator says so.

### How old the news is (the Administrator, 2026-12-24, some minutes later; it explains "faction Intel" above, so it is built and not listed)

- "so when you dock you can get new data from your faction if it's available or if the station wants to sell it or if other factions are present. so if your faction hasn't visited this part of space recently your Intel will be dated. there needs to be timelag of a sort"

### Kill marks follow the real kills (the Administrator, 2026-12-24, shortly after)

- "paint: with ships being tracked I want Reach ships to update their kills. I want the player to be able to paint their ship with some factions, like the Federation, not approving of unauthorized colors and palettes, and others not caring."
- The first sentence completes an order of 2026-12-22 (section "Hull paint": kill count on the hull of Reach ships, robbed ships on Spacers Guild ships), so it is built. The second sentence: the paint of the own ship is decision 21 ("the player adds colors, emblem and wear"), so it is built too; that factions judge the colors is new and stands in `docs/tasks/westerlund-later.md`.

## Energy weapons with visible violence (the Administrator, 2026-12-24)

- Order, word for word: "ensure that there's palpable visual violence to some energy weapons and lances. should feel radiating, barely controlled power. something like Akira, top tier scifi"
- It improves weapons that are built, so it is built now and does not go on the list for later. "some": the heavy ones only. Small lasers stay quiet, so that the heavy ones stand out. Plan: `docs/tasks/westerlund-energy.md`.

## The guided tour with ratings (the Administrator, 2026-12-24, about 10:15 AM Central)

- Order, word for word: "I want you to make a "controlled" X day experience where I see everything the game has to offer at least three times in common, uncommon, and rare configurations. it's ok to be on rails, here. after each event, I'm asked to rate it in terms of fun, quality, etc, along with a box to enter feedback. once you've finished all the current work, make this the final thing you do before we add new features."
- Its place: after all work that is ordered now, before any row of `docs/tasks/westerlund-later.md`. It is ordered, so it does not go on that list. Plan: `docs/tasks/westerlund-tour.md`.

## Age of sail (2026-12-24)

- The Administrator: "this should feel like "age of sail" maritime with a future setting." A direction for the whole game. The study of limits (`docs/tasks/westerlund-limits.md`) is approved and comes before the guided tour; a limit from its list is built only after the Administrator's choice.

## Answers in the tab Pending Approval (the Administrator, 2026-12-24, 12:12 to 12:32 PM Central)

Source: collection `picks` of the shipyard page, keys `pend-*`, read at 12:32 PM. "Claude's pick" was shown with a dot.

- No More Beyond: stations A Keep, capital colony A Valley, normal colony A One terrace. **Not confirmed:** at 12:33 PM the Administrator wrote "what did i choose? i only remember choosing forts and shipyards, not stations and colonies." Nothing is built from these three before a new yes. Medium yard and Sovereign yard: Yes.
- Navy fort: C The orbits. Golden Federation yards: Seat of Power Yes, Fleet Review Maybe, Royal Arsenal No. Spacers Guild yards: Shade Tree Yes, Market Street Yes, Sunny Side Maybe.
- Kilo structures: The Crown A One wall; The Due Date A Two blades; Open Question C Lens; The Long Watch C Two slabs; Quorum A Diamond; the growth in steps Yes. First Nerve: none, "i'd like to see it grow over an entire large moon, maybe. or a growth covering a lot of a planet." The Meridian: Maybe, "no, needs to look a bit more like a real telescope".
- Demiurges: bud and iris Yes, knot No. Ruins: well and hanging sea Yes, bridge No. The Ring from near Yes; from far the ring alone.
- Interface: 3 In the place. Talks: Yes (given to pictures of style 1).
- New alien faction: none of the six directions.
- Second look of the models (drafts): Yes to all 95, except The two of the Xenoforms xft-R-role3 (No) and xft-R-role8 (No, "i dislike this XFT model."). Builder's reading: xft-R-role8 is refused as a model, not only its draft. jsn-A-craft3: Yes, but "i dont want the dust." Builder's reading: this replaces the older "in the game as they are" for spc-A-ship2 and spc-A-ship4. The four drafts of the old No More Beyond stations wait for the answer about the new forms.
- Rules as recommended: civilians as written; one change of faction in a campaign; retire from a sandbox run, only the flight to the home world is the real ending; a broken Demiurge piece is gone; Demiurge works in 4 of 10 star systems; guns may use the battery; tow up to 3 times; caught by the Reach: fly for them or break out; an office takes 2 to 3 times longer than 80 to 140 days; party names, laws and names of the kilo structures stay; 0 to 7 pirates in a system; a faction that finds the home world waits at the closed gate; a kilo structure finds no keys; in a campaign the structures are years old, so the player sees first light; a faction may end for good, seldom, never the one of the story.
- Rules against the recommendation: the gates are called **Demiurge Gates**; the leader of the ASI campaign **only takes its place**; the player leads pirates **only in the sandbox**; pirates demand a person: **the player can order somebody, at a heavy price**; a faction finishes its kilo structure **almost always, a race against time**.
- Rescue by friends: "they all want a favor, payment, or a trade". Treaties of the Reach: "this is too vague" (asked again).
- "the "rules" questions are pretty badly worded and i dont understand several of them" (12:33 PM): all are written again in plain words. The Administrator can change each answer, so a rule above is built only when it still stands after the new words were on the page.
- 12:40 to 12:42 PM: the hexagon of the enemy keeps "not known"; talks and main screens in style 3: Yes; names Unopened and Slow Noon of the two Demiurge ships: refused, new names wanted. The rooms of the ship hub: Yes, with this order: "a lot of interiors don't look like they're from a vision of the future, but instead retro 90s spaceships. show me 1 module in every faction's style, as they'd all be different. we'll dial it in from there." The question about votes: "too vague and i dont get the question" (written again).
- 12:48 PM, about the films: "hard to really judge some films; they have toy-like weapons and silly things, especially the gravity ones. i also thought i said no gravity weapons would hurt the firing ship, but the very first one has a NMB ship with some ring thing losing a ring on use." Rule, confirmed: a gravity weapon never hurts the ship that fires it, not in the rules and not in the picture. The films of mines, strikes, anchors and neven weapons are made again.
- 12:48 PM, about the No More Beyond stations: "i want to choose again. i feel like the "keep" style station has promise. i want to see a version that's like a mini ringworld, something unbelievably awe-inspiring--NMB is the apex of human civilization." The answers Keep, Valley and One terrace of 12:12 PM do not count any more.
- Notes on the cards, 12:49 to 1:01 PM (all read at 1:10 PM and then cleared from the page by the order "read my recent comments across the entire shipyard and make updates then remove the comments"; this file keeps them):
  - End of the hunt for a Demiurge thing: "i dont think this should happen. the game "ends" when the player reaches the homeworld. NG+ has them START with the demiurge module and it can be traded/sold at that point. Sandbox lets them do whatever they want with it at that point. giving it away would still cause other factions to fight for it; there will be a "new" phase of combat at that point where research into Demi tech truly begins in earnest and there's new ships, structures, weapons, etc." Rule from it: a gift does not end the hunt; the factions fight for the thing at its new owner. New Game+ starts with the module. The new phase itself is on the list for later (`westerlund-later.md`).
  - Small ship after a total loss: "in campaign your own faction would give you a new loan and make you pay for it, or do a quest, or demote you. in sandbox you can be gifted one, or the same. depends. neither a nor b." Rule from it: campaign: a loan to pay back, a quest, or a lower rank, by standing and situation; sandbox: a gift or one of these.
  - Hexagon of an enemy ship, food, fuel and mood: B, leave these lines out, "you'd probably never know these." This replaces the answer of 12:40 PM (keep "not known").
  - Growth of factories: "this question is missing context." (asked again with context, `growth-3`)
  - Ship builder, The crane: "what does "turn" mean? flickering and a weird horrible background sound plus that planet backdrop is bad. update this so it actually makes sense."
- Rules answered 12:49 to 12:52 PM, new words: the game does not tell before a choice that it helps you to lead (against the recommendation); the Reach signs no peace, never; a council votes about a permission; a Spacers family gives a friend 15 % off and a hated person up to 40 % more; strange goods with a real effect: Yes; the ASI raises its price from 45,000 by 22,500 and then stops for 60 days; menus move; Reach fleets stay 6 to 9 ships, 35 for a great attack; the stories go into the game unread. Station dock: "Through the window" and "Nobody at the counter" Yes, "The pier at night" (l2) No.

### Who speaks (the Administrator, 2026-12-24, about 1:25 PM Central)

"progress on per faction module, and the trading screens? there's a lot of confusing language where sentences are written like it's the ship talking. that would be true of the Reach. for others not so much. help clarify"

Rule for each text on a screen:

- Only a ship of Perdition's Reach speaks as itself, because it is alive. The ASI speaks as a machine mind, with its name. A Xenoform says nothing: the text tells what it does.
- For all others a person speaks. The screen shows who it is (The Speaker, The deck boss, The duty officer, Gunner) and puts the words in quotation marks.
- A line of the game itself has no speaker and no quotation marks. A part of a ship never says "I".
- Test: `talk.test.mjs`, "a person says each line of a people".

### The shipyard shows what is there now (the Administrator, 2026-12-24, about 1:35 PM Central)

"there's too much going on at once; the shipyard has sections that aren't current, especially with the updated cargo visuals. i need you to collect my inputs and requests, then push everything to the shipyard so what i see is what it looks like NOW. do you understand?"

- The new first tab, Game now, opens the real pages (ship hub, talks, game). They are not copies.
- Main menu, 1:31 to 1:32 PM: No to six menus, Maybe to `a2`, Yes to `l3` (finish 3) with this note: "have this show the player's main ship, change the fonts; remove "background and crew" and no need for both continue and "go through"--one or the other". Done. 1:39 PM: No to the map `c1`.
- No new work starts before the shipyard is current.

**2026-12-24, 3:26 to 3:37 PM Central, in the tab and in the chat:**

"i've made comments; "Bow projector" in the film is still not what i wanted and ignores my directions. show me the new proposals for the new NMB outposts. where are the per-faction modules i asked for? for the energy weapons--don't let them wiggle, keep them in focused, straight lines. don't have them form spheres that eat what they touch, i want to see these beams violently break through anything they touch and keep on going until the weapon is done firing."

- Station of No More Beyond: A, the tower ("Invisible Hand"). The outposts and the other sizes follow this form.
- Yes to 24 of the 26 models with shared parts (not to the old No More Beyond stations: their note began "aren't th"), to the two scenes and to the beam that ends on the shield.
- `gfd-R-role9` Yes: "those guns look like toys." `surge-a1` Yes, 3 of 3: "this looks like stolen XFT tech and i like it. however, it shouldnt make a black hole it should pierce right through and go a great distance". `surge-c1` Yes, 3 of 3: "fix the mouth of the lance's barrel". The other four energy films: Yes, 3 of 3.
- `scales-c1` Maybe: "this is UIC technology, not NMB. NMB ships should have the scales that make up the ship's out layer fly off, not this rack system." `scales-l3` No.
- Question on factories: "i still dont understand this question." Question on the buttons in Mining: "show me the picture." The first is written again. The second is deleted: the tab does not exist any more.

**2026-12-24, 4:48 PM Central, on the list of limits (`docs/reviews/2026-12-24-westerlund-limits.md`):**

"1-5 sounds good. let's make the Startide a little understood phenomena believed to be an artifact of the Demis on this region of the galaxy. The XFTs intuitively ride it, some factions like the ASI try to solve it through pure computation but machines can't sense it like humans. others have charts trying to predict it to varying degrees of success. stations might sell their information on it. the Reach seems to understand it the best. NMB, some how, seems to have perfect foreknowledge of it."

- Limits 1 to 5 are approved. Limit 6 (false flag) is not chosen and is not built. The Startide: `docs/tasks/westerlund-startide.md`.
- 5:07 PM Central: "rec approved for NMB." Read as: No More Beyond gives a date of the Startide one at a time, and only to a captain with an office or their high trust. The form of their colony (three proposals, shown the same minute) stays open.
- 5:12 PM Central: "why are you making a colony on the ground?" A mistake of the builder: nobody asked for it, and the rule of 2026-12-21 says that colonies are in space and orbit a planet. The three ground colonies are off the page (the last commit that has their pictures: b9731b43).
- 5:13 PM Central, on the same three: "some of them promising. could be a moon base or a base built into an asteroid or ice rock. NMB having a colony on a comet that orbits around the star is really cool, too". Three new proposals: comet, rock or ice, moon.
- 5:16 PM Central: "no, the comet base will be a Demi one." So the comet is a base of the Demiurges. No More Beyond gets the asteroid, the ice rock and the moon.

**2026-12-24, 5:15 to 5:18 PM Central, in the tab:**

- Outpost of No More Beyond: A, the ribbon. The tower and the ribbon become live models. The middle station has no answer yet.
- Inside of Perdition's Reach: No. "the pilot of a Reach ship IS the ship. it doesnt have crew. "Nerves" from ship hub is how the pilot will "crew" its ship." (The same as the decision of 2026-12-22, "the pilot is the ship".)
- 2026-12-24, on names: "Demi ships have no flowery names. same for XFTs. XFTs are named by their weapon system and Demis are named for their assumed/presumed purpose." So a Xenoform has the name of its main weapon (Lance: the one gun along its axis), and one without a weapon the name of what it does. A ship or ruin of the Demiurges is "Presumed ...". The names are in `fleet-xft.js`, `roles-xft.js`, `works-xft.js`, `colony-xft.js`, `fleet-dem.js` and `demi-form.js`; reviews from before this day keep the old ones. This also answers the open question about new names for the bud and the iris.

**2026-12-24, 5:18 to 5:28 PM Central, in the tab ("i left notes. please review and fix."):**

- Middle station of No More Beyond: C, the bow. All three sizes are chosen now: ribbon, bow, tower.
- Bridge of No More Beyond: Yes. Bridge of the Spacers Guild: No: "mmm, a little silly. they love these reminders of home but not they're plant cultists."
- `gravity-c1` Maybe, 3 of 3: "this looks visually amazing, but i want to see something like each tip that opens from the NMB ship focus on a single point on the enemy ship and when the center cannon fires the black hole grows when it makes contact on the ship, not firing a black hole itself."
- `gravity-c2` Yes, 3 of 3: "cap the destructive power of this; after the black hole consumes a max amount of mass its gone, otherwise this is overpowered imo". It is a rule for the game too, for each weapon that makes a hole.
- `mines-c2` No, 1 of 3.
- `surge-a1`: "this needs to be on the tier of the ultimate weapon and be even more destructive than it is. i love the current visual, charging effect, but i want to see it absolutely annihilate the whole ship. some kind of fleeting shot goes through everything instantly then a split second later the full force of the attack follows through. it's almost like what you here. streaks arent unique."
- `surge-c1`: "fix the mouth of the lance's barrel; this new version is hugely improved". `surge-c2`: "fix the mouth of the cannon barrel. the little streaks coming off it look too much like the other beam". `surge-c3`: "as with the other beam, the streak coming off this need to be unique or shimmer radiating heat".
- `surge-l1`: "same thing--streaks coming off are a problem; put some kind of "cap" or "armor" on the tendrils to make it clear they're helping channel the beam, and fix the mouth to look more biological". `surge-l2`: "some ASI ships clip without colliding; same thing as the others; the streaks arent unique".
- Fast factories of a faction that the player leads: A, hard, as now (technology of about 19 ruins and 10 buildings).

## All pictures of crew and all interiors are refused (the Administrator, 2026-12-24, about 6:03 PM Central, word for word)

- "all of the crew pictures and interiors simply don't look serious. they're reminding me of late 90s pre rendered cutscenes. too bright,too clean,no contrast and shadows. toy like, clunky, stilted. impress me."
- It wins over the Yes for the bridge of No More Beyond (5:18 PM) as to its look; the idea of that room stays. The cards of the Ultramarine and the Federation rooms are gone.
- It covers every place that shows people or rooms: ship hub, bridges, crew panels, talks. It is the third refusal of people and rooms (2026-12-23 evening; 2026-12-24, 12:41 PM), so a plan with a fresh review comes before the build.

## Colonies in rock (the Administrator, 2026-12-24, about 6:14 PM Central, word for word)

- "no, the stations built into rocks dont look organic. it looks AI generated, not a conscious choice made by humans to carve out a home in a rock floating in space." Then: "market depth at least looks like a good starting point."
- So the asteroid (Hidden Reserve) and the ice rock (Natural Monopoly) are out; the crack in the moon (Market Depth) is the base for new work.
- How the builder reads it for each later structure: the history comes before the form. Each part shows who made it, with what tool and for what need; straight human cuts beside rough natural rock; old small parts next to new large ones; no part because it is pretty.

### 2026-12-24, 6:32 to 7:17 PM: answers on the page

- Market Depth: A, The span. The base of the Demiurges on a comet: C, Direction marker.
- Gravity films. Yes, 3 of 3: a1 The thread, a3 The low place, c1 Open bow (with changes), c2 Mine, c3 Bent space, l2 One round. No: l1 The Crown, l3 It bites both.
- The words of each note stand in `westerlund-notes-cleared.md`. Rules from them: No More Beyond fires a slug that almost nobody can stop, other factions fire gravity missiles; each beam lies on the line of its barrel; a Reach ship that is opened loses blood, organs and tissue.
- 8:15 PM, dialog. The limit of 4,000 t: "No limit for Xenoforms"; only weapons that people build have it. The suicide attack with gravity: "Only the ASI has it". This changes the older rule: no other faction can do it.
- 8:15 PM, who carries gravity weapons (verbatim): "NMB has the slug, UIC has the missile, eventually weaker versions of the tech get passed to everyone else. Reach should get significantly reworked to be more gruesome. i was imagining ships with teeth and mouths; the one tendril energy weapon had me imagine something like a squid latching on to a ship and eating through it to find the crew inside."
- What follows from it: the film `l2` shows the missile of the UIC, not of the Union; the slot `l1` gets a weaker copy that another faction has later. The Reach gets a new design of its ships, first as studies. An approved ship changes only after a picture of before and after, and a Yes.
- 8:30 PM, dialog. The Startide: "Strong: 4 days" (with the tide 1 day, across it 2, against it 4). The builder puts more events into the quiet days, because they grow from 17 to 47 in two years.
- 8:30 PM, what the winner takes when the player gives up, also the last ship (verbatim): "it's at the discretion of the victorious captain and faction politics. if you fought valiantly or if you're known as honorable, the federation might let you keep the ship, or demand a future favor, or make you join the faction. if you're dishonorable or part of a faction they dislike, they take the whole ship, or capture your crew, or jettison them if they hate you/your faction. be dynamic"
- What follows from it: no fixed table of what each winner takes. The captain who won decides, from the way the player fought, the name the player has, how the two factions stand, and the captain's own nature. The rule "the player keeps one ship that can fly" no longer protects against this.
- 8:38 PM (verbatim): "i want to see you really draw visual cues, themes, and identity from Dune, Falling Frontier, and Star Citizen. what would you immediately change to align what we have already made?" With 16 pictures of the last two. The answer and the plan: `docs/tasks/westerlund-look.md`.
- About 8:44 PM (verbatim), to the question about the Falling Frontier pictures as direction for the interface: "sort of--i really like some of your current designs. show me the FF version of every single screen in the game." Present designs stay; a second version of each screen: `docs/tasks/westerlund-screens-ff.md`. The Reach builder may use `np.dot` in its drawing scripts and send them through the content check again ("yes", 8:38 PM).
- Same evening (verbatim): "have a 2nd one: the FF design with no prior constraints." Each screen gets a third state, FF free: same plan file.

## Five cloud sessions (2026-12-24, 9:14 PM Central)

The Administrator said yes to five new `claude/` branches and five separate sessions for the paused work; this session keeps the screens and the light. Each branch holds its brief in `docs/reviews/2026-12-24-moved-work/BRIEF.md`; the coordinator reviews and merges.

| Work | Branch |
|---|---|
| Weapon films, beams first | `claude/westerlund-weapon-films` |
| Dark rooms and people | `claude/westerlund-rooms-dark` |
| New Reach studies | `claude/westerlund-reach-new` |
| Repairs of round 3, full tests | `claude/westerlund-repairs-3` |
| Stations, comet, second looks | `claude/westerlund-stations-2` |

## The first tank is no loan (the coordinator as builder, 2026-12-24; not a decision of the Administrator)

The coordinator of the build decided it: the first tank of nevenite belongs to the player, as the first ship does. It is given one time, and it is no debt. Later fuel for a mission is a sum on credit, which goes when the mission ends, only for fuel that was burnt or is still on board. The Administrator has not been asked and can change it. Tests: `ag-a5.test.mjs` #2a, `story-start.test.mjs`.

## The sandbox, from new game to wreck (the Administrator, 2026-12-25, order and interview of 30 questions)

The Administrator stopped all work on 2026-12-25 because of "a big drift between my intent and how the game should play". This section says how the sandbox plays, and it wins over older lines of this file. The campaign waits: "let's build the sandbox before the campaign gets developed".

The order, in short (the Administrator's six points):
1. New game: choose a faction, then one of its two premade backgrounds or a custom one.
2. Custom: pick personality, then background snippets, then set the skill points on a second screen with a live radar chart, then a starter ship.
3. Start: the faction gives an order (explore, secure resources or fight). The first mission teaches that faction's play style and always ends with a Xenoform encounter; the faction rewards the player by how it went.
4. Movement: click hexes. A hex can hold many things: resources, wrecks, lurking ships. Sensors decide how close the player must be to find and read them. In interaction range, choices show on the thing itself. Its own view opens only when the player interacts with it. Hovering over a thing in the hex shows its details, and with good sensors a 3D preview with what lies around it.
5. Combat: at combat range the player chooses manual, auto or flee. For manual and auto the hex goes away and the photoreal 3D space of that place opens, true to the system and the distant stars. The player can look at every own ship, but gives direct orders only to the personal ship: a target and a fire time for each weapon, and movement. Weapons can need several turns to arrive, so closing the gap matters.
6. Wrecks: after a fight, or on finding one, the player flies close in 3D space and chooses the work, each with its time. The crew works in time lapse. Finds come at steady hours, so the player can stop at any time; when a rare find comes is random. Staying long draws attention.

| # | Question | Answer |
|---|---|---|
| 1 | Rules that are built already | A. They keep running unseen; each system comes back on the screen when the Administrator asks |
| 2 | The 32 screens | B. "keep them. some of them can be integrated. let's get the systems understood then determine how they look." |
| 3 | Inside a hex | A. The map zooms into the hex; things are small true models at their places, and the ship flies among them. A touch opens 3D space |
| 4 | Time on the map | A. Passes only when the player moves or works; everybody else moves at the same time |
| 5 | Distance of a fight | A. Starts at about 1,000 km, with turns of 60 seconds. Rail shots need about 2 turns, missiles longer, lasers hit at once but are weak from far away. Numbers are samples |
| 6 | A turn | A. Time stops, both sides plan, both plans play at once. What is in flight goes on in the next turn |
| 7 | Projected path of an enemy | A. A cone; sensors and crew make it narrower, a hard thrust boost breaks out of it |
| 8 | Custom background | A. Two good snippets of about 12 and one bad of about 8. "make them strong, defining picks closely tied to the faction." Before it: "6 options in a hex asking the player what their personality is like, and they pick 2 of the 6" |
| 9 | End of the first mission | A. Not meant to be won; rated by what the player saved, learned and hit; the player cannot die in it |
| 10 | First faction | A. The Extrasolar Union from start to first reward; after the Administrator's yes the other eight |
| 11 | Personality | A. Bold, Curious, Ruthless, Careful, Disciplined, Kind, in this order round the hexagon. Opposites cannot be picked together |
| 12 | What personality does | A. It opens choices in talks and dangerous moments, and decides which crew and leaders like the player. No bonus numbers |
| 13 | Strength of a snippet | "13a, but with small percentages and one or more points in a skill category" (13a: each changes a rule) |
| 14 | Skill points | A. Custom: 8 points, at most 4 in one skill. Premade: about 5, placed already |
| 15 | Starter ships | A, and a fourth. Custom: three small ships of equal worth (fight, haul, explore), or "a 4th that is completely blank and the player can build until they're out of their initial faction stipend". Backgrounds change the stipend. Premade: two ships one step larger; more stipend is money at the start, less is "a debt and consequences for not paying it" |
| 16 | Steps of sensing | A. Five: something is there; size and material; what it is, with a rough 3D shape; a true model with its state and surroundings; hidden threats (only super advanced sensors) |
| 17 | Looking gives away | A. Listening is silent and shows less; an active scan shows more, and every ship in range knows where the player is |
| 18 | Staggered weapons | A. Each weapon shows its time to impact. Fire now, at a set second, hold, or "arrive together". In auto the crew does it |
| 19 | Moving in a fight | C. Set moves first, and the free point in 3D space. "make the intelligence of the set moves be closely tied to Captain skill and experience". Normal or hard thrust; a sudden dodge costs propellant and heat and can injure the crew |
| 20 | Orders to other own ships | A. One strategy for the fleet, one tactic for each ship, a target if wanted; each captain does it in their own way |
| 21 | Helm and Command | A. One skill, Captain: flying, set moves, fleet orders. Crew mood moves to Diplomacy. Six skills: Captain, Gunnery, Engineering, Trade, Science, Diplomacy. This replaces the seven of 2026-12-23 |
| 22 | A direct order to another ship | A. Earned with a high Captain skill, with a wait of a few turns between uses |
| 23 | Ambush | A. The player still chooses manual, auto or flee, but the first shots are already flying |
| 24 | Fleeing | A. A chase in 3D under the same rules: out of range, out of sensor contact, or a jump. No hidden dice |
| 25 | Work on a wreck | A. The crew is split between jobs: search, salvage, disassemble, prepare a tow. More people are faster; each job shows its hours |
| 26 | Unwanted visitors | A. Real ships of the system. Heat, light and the distress call carry; sensors may warn the player |
| 27 | Crew outside when somebody comes | "27a, but b and c sound flexible based on faction and race. machine crew wouldn't mind and cyber crew can live in exposure longer". A: the return takes time, shown as a countdown; wait, talk, fight or leave them, and people remember. B: they return at once. C: they hide in the wreck and are fetched later |
| 28 | Owner of a wreck | A. Its faction, if it has one. Taking from it is a crime only when somebody sees it or finds the parts later |
| 29 | Work without a normal crew | A. A Reach ship does it itself with tendrils and teeth: faster, one job at a time, destroys more. The ASI sends drones: slow, exact, never tired |
| 30 | Reward and what comes next | A. Rated on the order, what was learned of the Xenoform, and who was saved. It sets money and standing, and the player picks one of three rewards. Then the faction always has an open order, which can be refused at a price |

Assumptions told to the Administrator in the interview, not corrected: the blank ship cannot leave the yard without power, a drive and air for its crew · a debt at the start is owed to the own faction, by the loan rules that exist (30 days, 2 % a month, somebody comes after three missed payments) · in auto the skill of the crew decides how good the timing is.

Not decided, with the builder's proposal (REC):
- The two backgrounds without a faction of 2026-12-23 do not fit "choose a faction". REC: "No faction" as a tenth choice, built last; its first order comes from a port.
- Read from answer 27: machine crew may be left in the wreck and fetched later at no loss of loyalty; cyborgs last longer outside; baseline people must come back. REC: build it so.
- Answer 5 changes the ranges, turns and heat of every weapon, so all fight balance numbers must be measured again. The strength order of the factions stays the target.

## Diplomacy and docking (the Administrator, 2026-12-25, interview batch 1 of 2)

Answers 1 to 10, all option A. The words of the Administrator stand in quotes.

1. You deal with people: a named person answers a hail; standing with the faction and with that person both count; leaders see you only when you matter. Ports: "you can be charged a fee to dock, or to trade, or for repairs. some things are free based on your rank in a faction, or your factions policies for its captains, or your factions politics with other factions. some factions send supplies/care packages, others demand tribute at port."
2. Six things to say to a ship: ask who they are, trade, ask for or offer help, warn or threaten, surrender or demand it, lie about who you are. "since factions have visual identities this works with sensors. if you're too far away you can only guess at their shape and faction. you have to be closer to be sure, which is more dangerous."
3. One deal table for every faction (goods, money, information, promises, prisoners, threats), with spoken choices at key moments; personality adds its own.
4. Lies and threats use no dice: the other side believes what fits what it knows. A lie can be found out later and then costs you.
5. Politics grows with standing, "but it should be hard like b and C is the goal. the game happens with or without the players involvement." (b: everything open from the start, but hard. C: wars happen around you.)
6. Leaving your faction: "yes, but not at any time. you must prove you have value or trustworthiness to other factions. they may invite you to join them or pay you to quit your current one. maybe they'll threaten you if you've told many lies with exposure. you may request to join and it can be free or have a cost. be creative." The old faction treats you as a traitor, wants its loan and ships back, and some crew may go.
7. Docking: ask for a berth in the hex, a short 3D approach that can be skipped, then your ship in its berth. "this must be real. if theres a queue, you wait until your turn. the goods and supplies aren't frozen and can fluctuate live while you're trading."
8. When docked you touch real parts of the station: market, yard, crew hall, faction office. Small stations have one or two.
9. Standing, cargo and news decide how a station treats you: fee, inspection, waiting, refusal or guns. Stolen or forbidden goods can be found.
10. Time at a dock passes only when you order work or wait; services show their hours, several run at once, and the world moves with it.

## Ports, drydock and trade (the Administrator, 2026-12-25, interview batch 2 of 2)

Answers 11 to 19, all option A. The words of the Administrator stand in quotes.

11. How each faction treats you at its ports (approved as a start, tuned in play):

| Faction | At its port |
|---|---|
| Extrasolar Union | Low fees, free basic repair for its captains, care packages to poor ports |
| No More Beyond | A price for everything, best service, high rank pays less |
| UIC | Fees by contract, fines for late payment |
| ASI | No haggling, exact fees, full scan of your ship |
| Jovian Systems Navy | Free for its officers, strict inspection, warships first in the queue |
| Golden Federation | Tribute at port, honors for those who give more |
| The Congress | A gift to the ruling family first, then generous |
| Spacers Guild | Cheap berth, a share of each trade |
| Perdition's Reach | No fee in money: it wants salvage or a favor |
| Xenoforms, Demiurges | No normal ports |

12. If you cannot or will not pay: bargain, owe a debt, work it off, or leave; running makes you wanted there. "but can be just be refused. this is faction and rank dependent for all options. political."
13. In the drydock you see your real ship and touch the damaged or changed part, "but don't overcomplicate this. there should be a repair all or repair as much as possible or repair by section."
14. The crew patches in space with spare parts, slowly and not fully; a drydock restores everything for money and hours. "c for large ships with the right modules" (c: the crew can repair everything with enough time).
15. Modules of other factions fit, but need an engineer who knows them and work worse until the crew learns; some ports refuse or report them.
16. A new ship: buy, capture, earn by rank, or order one that is built in real days while you play.
17. Trade: your own cargo between ports, contracts with a deadline, passengers or secret loads.
18. Smuggling: each faction forbids different goods; you hide them, lie, bribe or avoid the port, and their scanners decide.
19. Later, a second ship can get a route and can be robbed like any ship. "yes a big part of the sandbox will be buying ships and giving them automations orders. combat will be resolved automatically in those cases and you find out after the fact when it goes missing"

Pirate test (the Administrator, 2026-12-25: "pirates yes"): the test of 5 years judges 8 worlds: on average more than 600 days with pirates, and more than 300 in each world, in place of more than 700 in each of 4 worlds.

## Fleet, far orders, captains and the name of the aliens (the Administrator, 2026-12-25, word for word)

- "1. no, a faction must trust you to command multiple ships. you have a prestige/renown value with them that must be appropriate to command a larger ship or multiple military warships. freighters/logistics are more flexible."
- "2. yes, with your rec, but this makes the alien faction effective as they instantly communicate. let's have the NMB and UIC develop a form of FTL comms between their stations inspired by the XFTs"
- "3. rec" (you go on from another ship that you own; with none left, the answer of 2026-12-23 stays)
- "4. they're treated as an extension of you for the purpose of diplomacy, for better or worse based on faction politics"
- "5. alien faction. identify a promising star that may contain habitable worlds in Westerlund and name the aliens for its star. they don't mind being called it, and only tell trusted humans their true name"
- The alien faction, later the same day: "the alien faction is not playable, even in sandbox. they make for amazing allies and terrifying enemies because of their instanteous communication"
- Their name (replaced on 2026-12-26 by the Innumerable Vanguard, see "Where the factions come from"): "no, let's keep their origin ambiguous. call them Pathos, which is both singular and plural, as a race, and the Pathos Vanguard as a faction". So the race is Pathos (one Pathos, many Pathos), the faction is the Pathos Vanguard, and no text says where they come from. It replaces the name from a star (the builder's proposal, refused) and "name will be derived from visuals" (2026-12-24). Their form stays open.

## Marks on the shipyard (the Administrator, 2026-12-25, 9:52 to 10:01 AM Central)

These answers were marks in "Pending Approval" and on the effects of the shipyard page, and this file did not have them. Each one was compared with the saved marks of the page on 2026-12-28. The times are the times of the marks.

| Mark | Key on the page | Time |
|---|---|---|
| Yes | the new containers (`works-containers`) | 9:52 AM |
| Yes | First Nerve, second version (`kilo-mma-2`) | 9:52 AM |
| Maybe | the second Meridian (`kilo-exu-2`) | 9:52 AM |
| Yes | Market Depth (`nmb-colony-a2`) | 9:52 AM |
| Yes | the comet base of the Demiurges (`dem-comet-l1`) | 9:52 AM |
| Yes | the new light (`new-light`) and the dark ship hub (`hub-dark`) | 9:53 AM |
| Yes | the guns of The Congress (`guns-cng`) and of the ASI (`guns-asi`), along their beam | 9:53 AM |
| Yes | the rooms of eight factions (`room-gfd`, `-mma`, `-cng`, `-spc`, `-exu`, `-jsn`, `-uic`, `-asi`) | 9:53 to 9:54 AM |
| Yes | both studies of the Reach (`reach-hand`, `reach-belly`) | 9:54 AM |
| A | the siege ship of the Xenoforms (`xft-siege`), against the recommendation | 9:55 AM |
| Yes, 2 of 3 | `gravity-c1`: "there's some visual pop where the barrel has some metal clips appear around it. this one can also eat a lot more mass than the other factions" | 9:56 AM |
| Maybe, 2 of 3 | `gravity-l2`: "angrier missile effects and visual. it doesnt look fearsome when fired nor does the black cylinder seem dangerous" | 9:58 AM |
| Yes, 2 of 3 | `gravity-l1` | 9:58 AM |
| Yes, 2 of 3 | `scales-c3`: "bro why did you make so many films showing ships blocking a rock? wtf. the scales work the way they should, though" | words 9:59 AM, Yes earlier |
| Yes, 3 of 3 | `guns-c3`, `neven-a1`, `surge-c1`, `surge-c2` | 9:59 to 10:01 AM |

A reading of the session, not his words: the Yes for the rooms does not take back "All pictures of crew and all interiors are refused" of 2026-12-24 for the older pictures: it is for these eight rooms.

## The rule for combat (the Administrator, 2026-12-28, 6:56 AM Central, word for word). It stands above all other rules of the fight

> the player should always carefully consider combat knowing how violent and permanent it can be. especially against brutal and ruthless enemies. when combat happens it should be an elegant fluid dance that's fast and frenetic rewarding timing and smoothness

## Movement (the Administrator, 2026-12-25)

Order and interview of 18 questions, complete. The order stands here word for word. The interview on weapons comes next and shares the heat and the cradles, so no code of a fight changes before it (moves, dodge, jump, flee, thrust, heat).

> on further consideration we need to discuss interplay between systems. the test run of the 2d combat showed a lot of clunkiness and overall boring, disconnected ideas.
>
> 1. movement. there's two types of engines; "rocket" and "folder". rockets generate heat, and have a signature. running them can be sensed. folder engines spool up then displace the ship. this can't be at great distances without a Demi Gate, but short ones it effectively teleports the ship. a ship must have direct line of sight to fold, or it could be obliterated when activated. rockets can be pushed to full thrust instantly, but if crew aren't immobilized in cradles, they can be seriously injured. rockets can begin accelerating the ship, but they won't be able to move out of the way of incoming attacks without advanced planning. reverse thrust is also true; decelerating can be done with great force, but at cost if the crew isn't immobilized. the player must choose between moving and operating their modules. factions without crews, robots, cybernetics, and xenohumans are all differently affected, and can operate modules under stressful movement and in some cases at full thrust without injury. tradeoff: heat. engines, especially folders, create heat. so do modules. a ship cannot radiate it at great speed without radiators. this prevents constant movement and constant operation of some weaponry without cooloff periods, venting heat, or weapons like the heat lance that can fire it. ask me questions about movement before i proceed to weaponry.

The answers. A letter without words means the option as it was asked, written here in short. Words in quotes are the Administrator's own and win over the option.

| # | Question | Answer |
|---|---|---|
| 1 | How crews get into cradles | A. One order for the whole ship: Stations or Cradles |
| 2 | What still works while the crew is in cradles | A. Only what was set up before, like a timed shot or automatic flak |
| 3 | Full thrust with people still at stations | A. Yes, and the player sees the likely injuries before they confirm |
| 4 | The last-second dodge | A. It goes away. Shots are avoided only with a burn planned a turn ahead |
| 5 | How far one fold goes in a fight | "depends on the size of the folder engine and mass being displaced." |
| 6 | What the enemy sees while the folder spools up | A. That the ship is about to fold, but not where to. It takes about 2 turns |
| 7 | Something blocks the line of sight during the spool | A. The player chooses: cancel and keep the heat, or gamble the ship |
| 8 | The state after a fold | A. Speed and direction stay, the ship is very hot, and its shield is down for a moment |
| 9 | The heat limit | A. One heat bar for engines, folder and weapons. The player can push past the limit, but parts start to burn out |
| 10 | Radiators | A. Open: they cool fast, break easily and rule out hard thrust. Closed: they are protected, but heat builds |
| 11 | A light ship with a big folder | "11a, let's make it so: folder engine has a max displacement, and ship size has a max folder engine size. having a small ship with a bigger folder lets you displace farther if you have less than the max mass, but the longer you fold the hotter you get. spool time is generally static outside special folder engines (like NMB or XFT)". (11a as asked: no hard limit on a light ship. Its "takes longer to spool" is replaced by these words) |
| 12 | How exact a fold is | "it's a little inaccurate. experienced folder engine module crew can make it better, same for research / better modules." |
| 13 | Hiding by coasting cold | A. With rockets off and little heat the enemy aims worse and can lose the ship completely. Thrust, open radiators or shots give it away |
| 14 | How to escape | "14a, out of sight for a protracted period, otherwise hiding behind a rock makes you \"flee\"". (14a: fold out of their sight, and they must find you again; it replaces the old 12-turn jump) |
| 15 | A mixed crew under hard thrust | A. Tough crew keep working while fragile crew are in cradles |
| 16 | Speed between turns | A. It carries over. A ship drifts until it burns the other way, and the space shows where it will be next turn |
| 17 | A planned dodge burn | A. The player picks a direction a turn ahead. The enemy sees the burn start and can aim the next shot at it |
| 18 | Length of an even fight | A. 6 to 10 turns, from 1,000 km, with turns of 60 seconds. (The start at 1,000 km is replaced: see "Facing, arcs and shields") |

Not decided, with the builder's proposal (REC):
- Every number: heat, fold range, how far a fold misses, spool of about 2 turns, how long the shield is down, injuries. They are first guesses until a test has measured them.
- "Protracted" in answer 14. REC: 3 turns out of the sight of every enemy.
- Which folders are special, and how. REC: only those of No More Beyond and of the Xenoforms, and both only in their spool time.

It replaces these older lines:
- The sudden dodge of answer 19 of "The sandbox, from new game to wreck", with its cost in propellant, heat and injuries, and what is built on it: the snippet Old wound ("You cannot order the sudden dodge"), and that Captain skill saves the dodge for the right salvo. REC for Old wound: full thrust from stations always hurts you.
- The jump of answer 24 there (12 turns to charge), and "hidden behind something" as an escape at once.
- For fights from 1,000 km, the heat rule under which guns stop at the limit: now the player can go past it, and parts burn out.
- "Keep the rules" of 2026-12-25, 5:19 PM, for moves, dodge, jump, flee, thrust and heat.

## Facing, arcs and shields (the Administrator, 2026-12-25)

The Administrator's words, word for word (7:29 PM Central):

> i can't reconcile 3d movement and future weaponry with "age of sail" style mechanics. i want to have the direction a ship faces play a key role in how effective its weapons are. some weapons have angles of attack, others are spinal and must have the ship face the enemy directly, missiles and mines can angle anywhere. movement in 3d needs to be graceful and arcing with the player choosing the destination first then their angle second, so they can position fully. the game should automatically calculate stuff like tilt/roll/yaw as the ship moves so its natural and elegant.
>
> 1. angle vs fixed weaponry. angled: less range, simple as. less health/armor. being able to rotate exposes more of the weapon to space and makes it more vulnerable to damage. it also means shorter barrels compared to the fixed version. to prevent bloat, in dock the player can adjust a weapon module between each version and their angles.
> 2. shields: same thing. they protect in a bubble or more of an arc. the bubble has more coverage but is weaker, needs more power, but produces less heat, but the arced shield can take much more damage and in turn generate much more heat as it does so. same rule for adjusting between versions and their coverage.

Then (7:36 PM): "tell me what your recs are for each. and then comprehensively review my ideas and be adversarial. ship to ship battling must be the best part of this."

Then (7:44 PM): "i'll take the recs. ensure there's heat chaff for missiles. i want to see these things visualized in brief animations/pictures before you develop anything further."

The recommendations that they took:

| # | Question | Answer |
|---|---|---|
| 1 | Turning speed | Small ships can face any way within a turn, big ones need several |
| 2 | Distance | A fight starts near 300 km and is fought at 50 to 150 km, where facing decides it. This replaces the 1,000 km of answer 18 of "Movement" |
| 3 | Facing while the ship burns | Hard thrust points the nose along the path. Coasting or gentle thrust lets the ship face anywhere. The player chooses between speed and aim |
| 4 | Destination | The game shows everywhere that speed and engines can reach this turn. The player picks a point there, then the final angle, and the ship flies the arc that they see |
| 5 | When a gun fires | The arc shows the stretch where each gun lines up, and the player picks the moment. The game suggests the best one |
| 6 | Weapon angles, set in dock | Three settings: fixed, narrow and wide. Each wider one has less range and less armor |
| 7 | Arc shield | It is locked to the hull, so the player turns the ship to use it |
| 8 | Where a ship is hit | The nose is toughest, the sides are weaker, and the stern exposes engines and radiators |
| 9 | Missiles and mines | They ignore facing. Limited ammunition, slow to arrive, and flak can stop them. They make little heat, and they are drawn to heat |

The seven weak points of the ideas, with the fixes that they took:

| # | Weak point | Fix |
|---|---|---|
| 1 | Everything rewards a nose that points at the enemy | (Replaced at 8:44 PM, see below: no gap.) The arc shield opens a gap to let the forward gun fire. So shooting exposes the ship |
| 2 | Closing from 1,000 km takes the whole fight | Start near 300 km, about 3 turns at 3 g |
| 3 | A small ship that folds behind a slow one wins always | It arrives hot, with its shield down, and its main gun cannot fire that turn |
| 4 | Weapons without rivals | Slugs punish ships that hold still. Beams punish ships that dodge, but they overheat the shooter. Missiles chase hot ships |
| 5 | Move one turn, shoot the next, repeat | Gentle thrust keeps the crew at stations. Only hard moves cost the guns |
| 6 | Too many decisions | Three choices a turn: where to go, which way to face, what to fire. The game sets cradles and radiators to match, and the player can override them |
| 7 | No ending | A ship that loses its guns, engines or bridge surrenders, and it can be taken as a prize |

After the first films (8:25 PM), on the arc, the small ship behind the large one, and the chaff: "those 3 look excellent. the ui is obviously not there, but that's ok. resume construction of the build as i assume the rest of the clips will be to my desire." So building goes on. Then: "i will be checking your progress at 6am. work relentlessly until then." The films lie outside of the repo; the still of one turn shows the three choices.

At 8:44 PM three changes, word for word: "shields don't open to let out projectiles. we'll handwave this and say that they block incoming but not outgoing mass. dodging slugs only works at significant distance, yes? up close they're traveling extremely fast. make the fight between a good Exun ship and a Congress vessel, not spacer". So:
- No gap in any shield. It stops what comes in and lets out what the ship fires. This replaces the fix of weak point 1 above. REC for the cure of "nose to nose": heat. An arc shield heats its ship strongly for each hit that it takes, on the same bar as the guns.
- No fixed distance for a dodge: the length of the target, its thrust and the flight of the slug decide. The page says in plain words if a dodge can work at this distance.
- The fight is a good warship of the Extrasolar Union against a ship of The Congress, in the test fights, on the page of the fight and as the enemy of the first mission. REC: Resolution (line cruiser behind one long railgun, about 600 m) against Casting Vote in version A (diamond, 600 m, the same mass). In the first mission the enemy fits the ship of the player.

Not decided, with the builder's proposal (REC). The test fights may change every number:
- Heat chaff ("ensure there's heat chaff for missiles"): decoys that burn hot and draw missiles away; a limited number; they work badly while the own ship is hotter than the chaff.
- Heat: beams make the most, slugs a middle amount, missiles the least. A ship of The Congress stores more heat and loses it slowly. All weapons may fire in one turn if heat and facing allow it. Neven rounds are not in the first sandbox.
- Proof before polish: a bare version with two ships, and the computer plays hundreds of fights between clearly different plans. No plan wins more than about 60 % against all others together, an even fight ends in 6 to 10 turns, few fights end with no winner. Else the rules are repaired first.
- The picture draws the way between ships 50 times shorter than the ships, as the films that the Administrator liked did. So both ships, their angles and their arcs are seen at once. All distances on the screen are the true ones.
- The turn and the roll of a ship are spread over the whole curve.
- Built in the night of 2026-12-26 without a question to the Administrator (REC, each open to change). The dock has two settings for the player's ship: the shield (in front, or all round) and the great gun (fixed, or on a turret with 35 degrees to each side and less reach).
- A battery along each side of the line cruiser, so that a side is more than a weak place. No arc shield reaches round to it.
- The engines push up to 30 degrees beside the nose, so a burn starts before the ship has turned all the way.
- The crew picks the best second of the turn for each large gun. The player may order at once, after 20 or after 40 seconds.
- Three rocks in each fight. A rock stops sight, shots and folds. A fold through a rock destroys the ship one time in two, and the page says so before.
- A fold behind the enemy happens at second 30 of the turn, so that the enemy has little time to turn. The folder sets the ship down with its nose where the order wants it. The shield is down for 20 seconds and comes back as strong as it was. A fold away from the enemy happens at once.
- The arc shield covers 50 degrees to each side of the nose. The Congress ship has a few missiles too, so that chaff has a use.
- A ship with less than 15 % of its hull gives up when the other has more than twice as much. The ship of the player never gives up by itself.
- Nobody sees a cold and silent ship beyond 140 km. After three turns out of sight it is away.
- Names of the ships: Resolution, Casting Vote and, in the first mission, Point of Order (a small escort that fits the ship of the player).
- The skill Captain (answer 19 of the sandbox: "make the intelligence of the set moves be closely tied to Captain skill"): one more way to fly a set move is tried for each point, and the advice of the crew looks at more orders.
- Trade: 5 % more for each point on what comes home. Engineering: 4 % better cooling and 4 % quicker work on a wreck for each point. A wreck on the cables brings a quarter of its worth, when nothing comes before the ship leaves.
- What comes to the wreck is a danger, but it never has to be beaten: with a folder that charged for the two minutes before, the ship folds away at once, and after three turns out of its sight it got away (a fold alone does not end the meeting, answer 14 above); who stays is struck from the third turn on, and it comes nearer when somebody shoots at it. After six turns near it the logs show what it does, so a star for learning costs something.
- *Casting Vote* has one beam and one light railgun in place of two beams, so that a dodge far away is worth something. REC.
- *Point of Order*: its shield does not mend, after turn 4 it comes near, and it gives up when two fifths of its hull are left ("The Congress has voted to save what is left of it"), so that a first fight has an end after 6 to 10 turns. REC.
- The three ships of a new game keep the look of the warships of the Union everywhere: in new game, on the hex, in the fight and at the wreck. A ship of the player's own design keeps the look that the player built. REC.
- Facing, so that it plays "a key role" (the Administrator, 2026-12-25): each side has its own armor, which wears away where it is hit ("crack one tile and hit it again", the row of the Union above); the battery of a side does more than the great gun up to about 100 km and little from 150 km on; the arc shield makes more heat from what it stops, so a captain turns away to cool. The facing list says for each way what is good or bad there now, and a line under the bars names the thin sides. Counted: `docs/tasks/westerlund-movement.md`, version 6. A player who keeps the nose at the enemy all the time wins about four of ten first fights, one who follows the crew about eight. REC.
- The crew never plans a fold away through a rock. It looks for a free way to the side.
- A small crew (under 13 people) prepares a tow at the wreck instead of cutting out modules, because it cannot finish a module before somebody comes.
- One line over the hex says what helps the order next.
- Sounds in the fight: those of the shipyard (one sound for each kind of shot and hit, near for the own ship, dark and far for the enemy), with a switch. No music. The Administrator has not said yet if they are heavy enough (row 6 of `docs/tasks/westerlund-waiting.md`).

## The firing window, automatic movement and simple orders (the Administrator, 2026-12-26, word for word)

After playing the sandbox. This section wins over "Movement" and "Facing, arcs and shields" wherever they differ.

6:37 AM Central:

> 1. cinematic camera is too jerky and jumps around too much
> 2. the congress ship randomly turns a side to the union ship. congress ships that are star shaped have weapons in each tip and so any side can fire from any rotation or angle and try to face forward so all tips can fire at once
> 3. movement. ships don't move far enough imo during a turn. lots of drop-down settings, too many. needs to be Forward, Left, Right for facing, and then range Far, Medium, Close. give them appropriate naval terms.
> 4. heat. does it even work? multiple times I fired nothing and my heat didn't go down. the whole ship turning red also made no sense. the shield should turn a fiery red before it breaks. the ship itself wouldn't turn red.
> 5. on screen indicators. I want some kind of HUD where there's a "optimum" activation window. like a few lines in a crescent overlap or something appropriately futuristic and by triggering it means weapons are lined up and staggered automatically for maximum damage against the enemy ship per facing and distance. being outside the window means the next volley is less effective and as the window closes it becomes very ineffective.
> 6. still doesn't feel quite right. I think allowing for automatic movement is the right call, but the player selects a ship to physically match and can select any target for individual weapons in each window, and the selection stays until otherwise. if automatic movement engaged per turn the game basically gets QTEs where the next window arrives and the player sees a kind of slowmo time dilation to trigger the attack. better skill would increase the window size, etc. with automatic movement you can have way more cinematic combat with rolls dives spins etc.

6:39 AM Central, to the answer that facing and distance set how wide the window is and how hard it can hit, that timing decides how much of that the player gets, and that the window and the slow motion come first, on one pass between two ships:

> that sounds appropriate for 5 and 6. have the game explain that in first combat tutorial so the player knows pros and cons. this should actually make it way simpler for non human ships to demonstrate mobility, and then we can discuss cradles

Agreed by that answer: facing and distance set the width of the window and the most damage; timing decides how much of it the player gets; the first combat tutorial explains the pros and cons.

Defaults, told to the Administrator and open to change (REC):

- Orders. Facing: Bow On, Port Broadside, Starboard Broadside. Range: Stand Off, Gun Range, Close Action. They replace the lists of settings. Ships travel clearly farther in a turn.
- The player picks a ship to match and the game flies the path, with rolls, dives and spins. The orders steer how that flight places the ship. Each weapon has its own target, which stays until it is changed.
- The window: crescent lines that overlap as weapons line up. A trigger inside it fires all lined-up weapons, staggered. Outside it the volley is weaker, and very weak as it closes. Time slows down when a window arrives. A better skill widens it.
- Star ships of The Congress have weapons in each tip and fly face forward, so that all tips fire at once. No turns of a side to the enemy.
- The hull never glows red from heat. The shield turns fiery red before it breaks.
- The camera takes long smooth shots with few cuts, and is judged in full playback, not in still pictures.
- The tutorial: short lessons, each one when its choice comes up for the first time, no page of text.
- Ships without a human crew show their mobility: the ship of The Congress rolls and dives harder than the ship of the Union.

6:42 AM Central, to the idea that strapping in allows the hard moves but costs the firing window:

> sure. let's take it further: humans distrust "automatic" technologies after the ASI rebellion cost billions of lives across the Insol Sphere. so when a module is unmanned it has very limited capabilities.

Defaults for cradles and unmanned modules (REC, still under discussion with the Administrator: how the player chooses between cradles and manned guns, and what the sensors show of the plan of the enemy; no code before that is settled). They come with the whole new fight, not with the first page of the firing window:

- Strapped in means that the modules are unmanned. An unmanned gun fires one weak preset shot at the target that it already has, with no firing window. Shields hold but nobody can strengthen them. Radiators and folder stay as the crew left them. A module whose crew is lost works the same way.
- Tough crew keep working while the others lie in cradles ("Movement", answer 15). That stays as the exception.
- Ships of The Congress do not pay this price: hard moves and full fire together. Something else balances them, such as how badly they shed heat.
- No text of the game calls anything on a human ship "automatic". The helm flies the course, and the gunners time the volley. The skill of these people widens the window.

6:43 AM Central:

> there's a small degree or automation. it's called the Limited Intelligence. slang would be "Lint" or "Linted". illegal/illicit modules would have a higher degree of Artificial Intelligence, some even bordering ASI

So the weak preset shot of an unmanned module is the work of its Limited Intelligence, and the screen marks such a module "Linted" while the crew is strapped in (REC). Open ideas, not agreed and not built: illicit modules keep working well when unmanned, and cost trouble with the law, the trust of the crew, and a will of their own the nearer they come to an ASI.

6:51 AM Central, on the Golden Federation:

> yes, Feddies use illegal Artificiality in their ships. they believe that the ASI can be brought back under human control with them as its master

(The first sentence is replaced by the next message. The aim to be the master of the ASI stays.)

6:53 AM Central:

> dial it back then, let's have them rely heavily on robots. they miss the days of slaved machines and resent having to do manual labor. the robots are "borderline" AI, though. they'll be the most prized tech of the Federation. they still seek to re enslave the ASI

Reading, open to change: "borderline" means that these robots are a legal grey area. Open ideas, not agreed and not built: robots keep modules manned through hard moves; a module that loses its robots is Linted for the rest of the fight, because few people of the Federation can work it by hand; electromagnetic weapons hit robots hardest; robots are valuable salvage.

New in the lore: the ASI rebellion, billions of dead, the Insol Sphere. It fits the Union ("No robots and no AI", now with the small Limited Intelligence as the one exception), and The Congress, whose minds are digital humans and not artificial. The Golden Federation "prefers robots and uses AI heavily" (2026-12-22): of this the robots stay, and they are "borderline" AI. No More Beyond has "robots and AI, each with its own purpose"; nothing new was said about them. The ASI is today a power that trades and that a player can deal with. Nothing said so far when the rebellion was.

6:57 AM Central, on cradles, what is legal, and larger battles:

> there will be illegal ships as it's a per faction basis and it's believed NMB uses AI. Federation ships still have human crew. it's humans in charge of each module with robots being fed direct orders. these leaders can't issue orders from the cradle. captains can be wrong. I really want a capable auto battler with the ability to manually command. I just don't know how big fleet battles would work with manual command. it'd take too long and be too hard. automatic with strategic toggles and the player flagship having timed attack windows sounds correct. discusss

Decided by it: what is illegal depends on the faction. People believe that No More Beyond uses AI; the game never confirms it. On a ship of the Federation a human leads each module and gives its robots direct orders, and this leader cannot give orders from the cradle; so the open idea "robots keep modules manned through hard moves" is off. What a captain reads in the enemy can be wrong. Battles: a capable automatic fight with strategic switches, and timed windows for the flagship of the player. Battles of fleets are still under discussion: nothing is built for them. The computer captain stays apart from the ship that it flies, so that it can fly the other ships of the player later.

Defaults for step 2 of the plan, told to the Administrator and open to change (REC):

- Sensors show facts: the likely course, the heat, guns that are charged. The captain adds a guess with a chance, such as "Likely charge, 70%". It must be right about as often as it says, and experience with that faction makes it better.
- To change between cradles and guns costs one window. A good sidestep makes the next window wider, on a weaker side of the enemy.
- The ship of The Congress pays with heat for a hard move together with a full volley, and must cool after it. This replaces "do not pay this price" above.
- The player lets a window pass: the gunners fire an average volley. Good timing beats it, bad timing does worse.
- Test: a computer player with a fixed chart ("the enemy charges, so strap in") must win clearly less often than one that also reads heat and shields. If it does not, the design has failed, and the report says so.

7:02 AM Central, on the size of fleets and on war:

> I mean I imagined there being hundreds of ships in eventual endgame fleet battles. a civilization able to build a kilostructure can field that many. the player will have all kinds of natural incentives, rewards, and gameplay steps to leading larger and larger fleets. let's try getting the player up to 12 ships under their command, with the 13th being their flagship. they can't have more than that in sandbox and some campaigns they can temporarily command massive fleets. for sandbox when major conflict/war happens the player is ordered to join their faction at a specific location for an engagement where there's gigantic battling

Decided by it: in the sandbox at most 12 ships under the command of the player, plus the flagship as the 13th, reached step by step. (Changed on 2026-12-28: up to 12 in phase 2, up to 24 in phase 3, see "Four phases, the size of the fleet, and fleet combat".) In some campaigns the player commands massive fleets for a time. In a major war the faction orders the player to a place where a giant battle is fought, with hundreds of ships in the end. Nothing of this is built now.

7:07 AM Central, on the device, on refusing the call to war, and on how the sandbox grows:

> this isn't for a phone. let's determine the absolute max number of ships on my laptop as the floor and my current PC as the mid. my current PC is 7 year old tech. yes, at a price. it's a simulation. I want almost every option to be possible. be bad, suffer consequences. it's also a time thing. the greater conflict / goal in the background of collecting resources for the kilostructures seems distant and not the players concern until the mid to late game of the sandbox. like I want, over time the size of the players fleet scales up and so does the complexity and danger of their orders. choosing the right time and place to execute their mission is even more important. maybe they have to follow an enemy fleet and ambush them to win, but the game only hints at that kind of strategy. smaller previous battles and missions might have taught the player such a thing is even possible.

Decided by it: the fight is made for a laptop and a desktop, not for a phone (from now on no layouts, tests or pictures for phones). "Yes, at a price" answers the question whether the player may refuse the call to war of the faction. The number of ships is measured on the laptop of the Administrator (the floor) and on their PC (the middle), in a session of its own.

7:18 AM Central, on the war:

> ok so, maybe you're not understanding. a factions people knows there's a conflict, knows about other factions and the XFTs. there's civilian populations out there living normal lives in Westerlund but they're rarer as far as refugees go. actual intelligence about the state and location of the Kilos is very secretive and only until the player is trusted will it be revealed to them. the war isn't silent. tensions are high from the very beginning and what begins as routine sabotage and disruption of resource collection and exploration becomes full blown conflict relatively quickly. the world absolutely moves on without the player. their faction will struggle if the player doesn't take active involvement in its goals and quests. this would look like: at port, the player is told a specific system is of key importance to the faction. the player reports there and the local port(s) have missions and needs. fulfilling them helps the faction, failing to do so causes the faction to be unable to maintain supply lines and rebuild fleets. other factions fight and one eventually wins and claims the system. that's a whole game system in and of itself. not every system has every faction at first. they attempt to spread into other systems. they all have a home major system on the rim of the region and they attempt to move deeper into the heart of Westerlund but must fight against Pathos and XFTs and each other. XFT presence and resource richness, and Nevenite, is denser in the core. show me a map of what you think this looks like.

This replaces every earlier idea of a silent or distant war. Factions know each other and the XFTs from the start; only the state and the place of the Kilos is secret. Nothing of this is built now.

Open conflict with these words: today the code puts the capitals of all factions around one star (`previews/westerlund/intel-data.js`, SITES). The Administrator now wants a home system for each faction on the rim of the region. No code is changed for it yet. The region has no written shape, and the number of 24 star systems is a recommendation that is not confirmed.

7:20 AM Central, on the leaders of the war:

> there needs to be key leaders in the war. each faction has maybe 5? 6? and the player becomes one. trying to assassinate / recruit / neutralize them is critical.

Nothing of this is built now.

7:25 AM Central, on leaders, the map and death. It answers a post of the coordinator, whose last lines were: "If you're assassinated, I'd have you carry on as your successor, with your fleet weakened. Or should death end the game?"

> in sandbox, yes. your map is a little simplified. there's a random number of systems, major bodies, minor bodies, etc. it's not symmetrical. yes, NMB uses their capital mini ring world and it moves. the player doesn't need to know every name, I just want you simulating them in the sandbox. a leader per major focus/discipline isn't a bad idea but those are like the faction heads, not the named NPCs I'm talking about. a faction could have 2 or 3 of them who are war experts and none in logistics. the player can become a faction lead by demonstrating capability in one of those disciplines maybe. discuss

Decided by it: the map of the region is uneven and random, with a random number of systems. The capital of No More Beyond is its small ring world, and it moves. The named key people are simulated in the sandbox, uneven in what they are good at, and are not the same as the heads of a faction for each discipline.

Open: "in sandbox, yes" has two readings. The coordinator reads it as "an assassinated player plays on as the successor". It can also answer the last question, "should death end the game?". The coordinator told the Administrator the first reading at 7:26 AM, and the next message of the Administrator did not object. Ask once more before a rule is built. The other points of that post are proposals and not decisions.

7:33 AM Central, on the power of a head, and on gates:

> in sandbox the player cannot run the faction alone. there's always a vote and the player votes or abstains if they don't vote in time. the Federation recalls it's commanders to petition the Emperor and sway him and hear his orders. the Congress votes from any station in their control. you're leaving out the gates: gate travel isn't gate to gate, its gate to anywhere. factions use them to travel immense distances toward major bodies and other stars. ships arrive at the edge of a system--its too dangerous to come in close. but gates can be anywhere in the system itself. they don't move and can't be moved by humans. yes, NMB is strong and their capital moves.

(Replaced on 2026-12-26, 7:37 PM, see "Gates, navigators and the birth of the ASI": a gate takes a ship close to another gate, and a navigator must have seen that gate.) Decided by it at that time: a gate leads to anywhere, not to another gate. A ship arrives at the edge of a system. A gate can stand anywhere in a system, and no human can move it. So `docs/tasks/westerlund-star-systems.md`, which gives each system 2 to 4 gates with a link to one other gate each, is out of date on this point; it was never confirmed. In the sandbox no player runs a faction alone: there is a vote, and who does not vote in time abstains. No More Beyond stays strong, and its ring world moves; the idea that the ring cannot build while it moves is dropped. Nothing of this is built now.

7:55 AM Central, on the limit of a gate and on how factions decide. It answers a post of the coordinator, which proposed to cap how much mass goes through a gate at once, and then to make the gate recharge, so that a giant fleet arrives in waves; and which said that "always a vote" does not fit every faction, such as the ASI and Perdition's Reach:

> mass, yes.
>
> 2. correct, you have to extrapolate here and decide how this plays out diplomatically xehaye your isea

Decided by it: a gate has a limit of mass for each opening, and then it recharges. "Always a vote" does not hold for every faction. How each faction decides and how factions deal with each other is a draft of the coordinator that waits for the Administrator; it is not written here until it is decided. Nothing of this is built now.

8:05 AM Central, on Perdition's Reach:

> the reach doesn't serve the XFTs. they worship them and want everyone else to worship them too. nonbelievers are eaten

Decided by it: the Reach worships the Xenoforms and is not their servant. Nobody shows that the Xenoforms give it orders. It wants everybody to worship them, and it eats who does not believe. This replaces "only submission to the Xenoforms saves the human race" in the first table of the factions in this file. The rule of 2026-12-22 stays beside it: people of value are turned into pilots, the others become biomass.

Texts that still say submission. Correct them when that part is next worked on; nothing is changed now:

- `previews/westerlund/data.js:10`: "only submission to the Xenoforms can save mankind". This one is shown to the player.
- `previews/westerlund/fleet-mma.js:1`: "Metahumans who submit to the Xenoforms", and "their masters". A comment.
- `previews/westerlund/quests-hand.js:128`: "submission to the Xenoforms". A comment.

The campaign (`story-mma.js`) and the quests already speak of belief, of kneeling and of the Great Ones, which fits worship.

8:15 AM Central, on Perdition's Reach and the Xenoforms:

> ok, so, the Reach no longer has physical humans. they are their ships. they grow into ships. they're grown from a literal mothership, which needs biomass to grow more ships. their ships physically meet in space to commune. their stations are grotesqueries and any ship that docks there is terrified to have its crew go inside in case they're devoured. the XFTs are enigmatic and almost whimsical. the Reach is religious and is lead by faith and a single divine leader.

Decided by it: no Reacher has a human body any more. Each one is a ship, and grows into it. All are grown from one real mothership, which needs biomass for each new ship. Their ships come together in space to commune. Other ships can dock at their stations, and fear for their crew. One divine leader leads them by faith; this replaces "the oldest pilots, as one voice" in the approved table of leaders (2026-12-23). The Xenoforms are enigmatic and almost whimsical. "The pilot is the ship" (2026-12-22) stays and goes further. Open: whether the divine leader is the mothership.

Places that do not fit yet. Correct them when that part is next worked on; nothing is changed now:

- Human bodies or crew: `intel-hulls.js:40` to `:45` give the ships a core with 2 to 8 seats, and `battle.js:121` puts a crew into each ship by its seats; `join-rivals.js:94` and `:95` count the crew of a Reach ship.
- People of the Reach as persons: `quests-hand.js:129` to `:144` (preachers and captains), `people.js:32` (names for its crew; the names can stay as names of ships).
- Leaders: `leaders-data.js:50` has five seats for "Oldest pilot".
- Docking: `dock-mma.js:2` and `:3` say that no human guest comes and that nobody trades with the Reach. The new words have ships that dock there.
- New ships: no text knows the mothership yet. `colony-mma.js:1` lets minds wait in the walls of a colony until a body is ready.

All these files are in `previews/westerlund/`. The campaign in `story-mma.js` already has the pilot as the ship, with no crew and no bridge.

8:20 AM Central, on the capital and the ships of Perdition's Reach:

> so, their capital is a single gigantic ship. unlike the other factions that have both colonies and shipyards, the reach is both. they do have outposts that are also genderless. their motherships are female and their ships are male. the capital ship considers itself both.

Decided by it: the capital of the Reach is one gigantic ship, and it is colony and shipyard in one. There is more than one mothership. Motherships are female, ships are male, outposts have no gender, and the capital considers itself both. This goes against the separate models of today: colonies in `previews/westerlund/colony-mma.js`, a shipyard in `works-mma.js`, and a capital that stays at one place in `game-map.js`. Correct them when that part is next worked on; nothing is changed now.

Open, asked by the coordinator: how the capital of the Reach and the ring world of No More Beyond move between stars, since a gate now has a limit of mass. (Answered for the Reach by the next message.)

8:27 AM Central, on giants and gates. It answers the question of the coordinator "Should giants like these skip the gates and crawl between stars?", in a post that also said that the faith goes to war with itself when the capital dies:

> yes, but for the purpose of the sandbox and campaign the capital is confined to its system and can't use a gate. the motherships grow to the max size a gate allows for travel and once they arrive in a new system they grow further despite knowing they're never leaving that star. make sense? yes if the reach capital dies the faction can splinter and also if they believe the capital is disobeying the will of the XFTs

Decided by it: giants can cross between stars on their own, slowly, but in the sandbox and the campaign the capital of the Reach stays in its system and uses no gate. A mothership grows up to the largest size that a gate lets through, travels once, and then grows further at its new star, which it never leaves. The Reach can splinter in two cases: its capital dies, or its believers think that the capital disobeys the will of the Xenoforms.

The ring world of No More Beyond was open here; the next message answers it. Proposals of the same post that this answer does not name, so not decided: the capital is the divine leader, winning ships pass on their traits, a system that the Reach wins ends up barren, outposts hunt and store. Nothing of this is built now.

8:28 AM Central. It answers the question of the coordinator "Is NMB's ring also stuck in its home system, or can it cross to another star?":

> It can cross

Decided by it: the ring world of No More Beyond can cross to another star. So it is the only capital known to do this in the sandbox and the campaign; the capital of the Reach stays in its system. With the limit of mass at a gate, the ring crosses on its own, slowly (the "yes" of 8:27 AM to giants that skip the gates).

Proposals of the same post that this answer does not name, so not decided: a mother without food sleeps or eats her sons, convoys of biomass between systems, the three stages of an invasion (arrival, rooting, grown), false signs of the Xenoforms and a heretic mother, heresy that grows slowly at communion. Nothing of this is built now.

8:30 AM Central, on the order of an invasion and on what comes first:

> be smart, please. why would a Shipmother go first and alone? it would go last once the first waves secured an area.
>
> the flavor of the other factions isn't needed yet. I want the game to have fun combat first. is the sim updated

Decided by it: a mothership ("Shipmother") comes last, after the first waves have secured the area; the proposal that it arrives first and alone is dropped. The flavor of the other factions waits. Fun combat comes first: the rest of the six points of 6:37 AM is built now, on top of the firing window.

2026-12-26, 9:17 AM and 9:29 AM:

> I'm sure there's an absolute mountain of optimizations you can do first. don't even pretend otherwise. check now then tell me if the sim is ready

> are we experiencing drift? I want you to finish the 1-6 process from yesterday for the playable guided walkthrough. tell me what's happening? I think you're making many things at once

Decided by it: the six steps of the sandbox are finished first, as a guided way from the new game to the first reward. Nothing else is begun until it is out.

## The factions, one by one (the Administrator, 2026-12-26, 1:37 PM Central, word for word)

> I like your perspective on unforeseen consequences. it's good and clever if early quests or behaviors come back like that in sometimes unexpected ways. let's go through each faction.
>
> ASI
> ASI flavor themes: calculating, assessment, probabilities, raw costs, numerical outputs, quantities, values, efficiencies.
> The ASI sandbox has the player become a division of the ASI itself. there are 5 others running a key division of the faction and then the player, the test division. the player is told that upon acquisition of sufficient data it will merge back into the ASI core. the player can eventually resist and splinter into a new ASI faction (good or evil), or merge and takeover based on choices made during the game.
> Lawful evil.
>
> UIC
> Technocrats who believe in emancipation through technology. Rational altruists. Neutral neutral.
>
> JSN
> Never again. The JSN knows humans are their own worst enemy and seeks peace through war. They act on behalf of others if they believe the ends justify the means. Neutral good.
>
> Guild
> Lawful good.
>
> Union
> Chaotic neutral.
>
> Reach
> Chaotic evil
>
> NMB
> Chaotic good
>
> Federation
> Neutral evil
>
> am I missing one?

This is faction design. Nothing is built from it yet.

**Open, a conflict:** on 2026-12-24 the Administrator decided that the leader of the ASI campaign "only takes its place" ("Answers in the tab Pending Approval"). Here the ASI player can splinter into a new ASI, or merge and take over. The coordinator reads it so that the new words apply to the sandbox and the older rule to the campaign; see the answer on the labels below.

### The answer on the labels (the Administrator, 2026-12-26, 1:40 PM Central, word for word)

The coordinator proposed the labels, points for the ASI sandbox and one choice per faction that comes back later, and asked which label changes the Administrator disagrees with. The answer:

> none. rec for all

**Decided: the labels.** They replace the labels in the message above where they differ.

| Faction | Label | The reason in the proposal |
|---|---|---|
| Union | lawful neutral | elections, trained marines, mercy for those who surrender |
| Federation | lawful evil | an emperor who formally demands surrender |
| ASI | neutral evil | a mind that drops any deal that stops paying |
| UIC | neutral good | altruists who share everything |
| JSN (Navy) | neutral neutral | "the ends justify the means" is neutral |
| NMB | chaotic neutral | "apolitical, only credits" |
| Guild | lawful good | only with a strict code: nobody is left adrift |
| Congress | lawful neutral | it votes on everything and offers politely to convert you |
| Reach | chaotic evil | as the Administrator set it |

The Innumerable Vanguard (before: Pathos Vanguard) cannot be played; it only needs a temperament, which is open.

**A reading, not confirmed word for word:** the coordinator takes "rec for all" to cover the two lists below too. The ideas in them are the coordinator's.

The ASI sandbox:

- Everything that the player leaves out of a sync is a gap, and each gap makes the ASI more suspicious.
- The five other divisions are its named leaders, to turn or to absorb.
- The player can find records of earlier test divisions that merged and were never heard of again.
- Good or evil is no choice at the end. It comes from what the player taught it: who spent crews cheaply in the tests gets a new ASI that does so too.
- The new words are the rule for the sandbox, so to splinter is allowed there. The rule of 2026-12-24 ("only takes its place") stays for the campaign.

One early choice for each faction that comes back later. Each names the old choice when it lands, so that the player can trace it back:

- **ASI:** you report that rescues cost more than they return. Later you call for help and get your own math back.
- **UIC:** you publish a way to find hidden ships. Pirates use it on refugees that you hid.
- **JSN (Navy):** you lock dangerous finds in one vault. Then somebody robs it.
- **Guild:** a family saves you for free. Years later it calls in the debt, against your ally.
- **Union:** you win votes with a promise to protect ports. Three call on the same day.
- **Reach:** you convert a gifted captive. They become your best pilot, and they remember.
- **NMB:** you arm both sides of a small war. The winner comes for you with your own guns.
- **Federation:** your robots learn from your best officer. One day they refuse an order, as that officer would have.
- **Congress:** you talk a dying admiral into becoming digital. Their vote later sinks your plan.

Nothing of this is built yet.

### Choices that come back are for the campaign, and records follow the successor (the Administrator, 2026-12-26, 1:41 and 1:46 PM Central, word for word)

On the list of nine choices above:

> needs more in those themes, though. so there's many dynamic opportunities for those stories to be told

The coordinator's proposal in answer (its ideas): nine written twists are used up after one playthrough, so the game makes them itself. Every big choice leaves a record: what you did, who it touched and who saw it. Each faction remembers one kind of thing, and that decides how it comes back:

- **ASI, the values you gave things:** it abandons a colony by your formula. It bids for your crew at your price. It predicts your next move.
- **UIC, what you published:** pirates use it. A rival improves it and sells it back. A stranger saves your crew with it.
- **JSN (Navy), what you took away:** the vault is robbed. The owner proves it was harmless. It turns out to be the only cure for something.
- **Guild, who you saved and who you owe:** a castaway now runs a port. Another was a wanted killer. A family buys up your debt.
- **Union, what you promised:** three ports call at once. A rival wins an election by quoting you. A port joins because you kept your word.
- **Reach, who you took and who you spared:** your best pilot remembers. A colony flees when it sees you. A survivor comes back as a believer.
- **NMB, what you sold and to whom:** your guns come back at you. A buyer who cannot pay offers something worse. Your map gets a rival there first.
- **Federation, who you commanded and shamed:** robots refuse an order. The noble you humiliated becomes heir. A robot shields you over one small kindness.
- **Congress, whose minds you changed:** the admiral votes against you. A convert's family hunts you. An old mind repays a favor with the deciding vote.

Records can combine: a gun that you sold as NMB kills a Union port that you promised to protect. Two limits: not everything returns, and about a third comes back as good news. The question at the end: do the old records follow the successor when a character dies?

The answer:

> yes, they follow. let's save those twists for the campaign. what's each factions signature technology, weapon, style, or structure? or a few combined

**Decided:** the records of a character follow the successor. The twists are saved for the campaign, so the sandbox does not get them.

**Open:** the signature technology, weapon, style or structure of each faction. It is still being discussed. Nothing of this is built yet.

### Congress ships are gleaming silver (the Administrator, 2026-12-26, 1:49 PM Central, word for word)

> the Navy theme seems weak. put everyone back ? back where? congress ships are gleaming silver

**Decided:** the ships of The Congress are gleaming silver. This replaces "keep the darker skin on the congress ships" of 2026-12-22. The shapes, the slits and the hard angles stay. The ships in the game change only after the Administrator's yes to a picture of today's skin beside the silver one.

Three pictures led to the skin in the game:

- On the first silver (2:22 PM Central): "that silver doesn't look right in the context of space. dull it a bit."
- On the duller one (3:19 PM Central): "a twinge darker."
- On the third one (3:53 PM Central): "Use the darker silver".

**Decided:** every ship and small craft of The Congress has the darker of these silvers (`fleet-cng.js`, the text `SILVER`), and its debris has the same metal. The decision speaks of ships, so stations and colonies keep their black glass (`glass: true` in `station-cng.js`).

**Open:** the theme of the JSN (Navy). The remark on it is still being discussed.

### The Navy: cops who remember a destroyed moon (the Administrator, 2026-12-26, 2:01 PM Central, word for word)

> a Jovian moon was destroyed in the 2200s and they've never forgotten what uncontrolled power can do.
>
> I still don't like this weird "you wake up" unharmed kind of thing. they're cops but much less ruthless and brutal than the Federation nor obsessed with rule themselves like Union

**Decided:**

- "Never again" means this: a Jovian moon was destroyed in the 2200s, and the Navy has never forgotten what uncontrolled power can do.
- The Navy are cops. They are much less ruthless and brutal than the Federation, and they are not obsessed with rule as the Union is.
- The Administrator refuses the idea that the people whom the Navy beats wake up unharmed.

**A conflict with an older row:** the table of the fighting styles above says of the Jovian Systems Navy: "A silent seal on the hull, the air is changed, all sleep; wants no dead, gives the crew back". The words of today go against it. What takes its place is open, like everything else about the Navy.

Who destroyed the moon? (the coordinator's question; the Administrator's answer, 2026-12-26, 2:07 PM Central, word for word)

> their own work

**Decided:** the Jovians destroyed their own moon. "Never again" is a promise about themselves.

**A reading, not confirmed:** that it was an accident. The coordinator suggested it in the question.

Did they keep the weapon? (the coordinator's question; the Administrator's answer, 2026-12-26, 2:23 PM Central, word for word; it also answers the first picture of the silver ships)

> that silver doesn't look right in the context of space. dull it a bit. yes, still hidden. also, I haven't gotten to flesh out the other factions.

**Decided:**

- The Navy still has the weapon that destroyed the moon, and that is hidden.
- The first silver of the Congress ships is not approved: it is too bright in space, so it gets duller. The ships in the game change only after a yes to a picture.
- The Administrator has not yet worked out the other factions.

**The coordinator's proposals, not decided:** the Navy admits the destroyed moon openly, and each cadet learns it first. Only a few admirals know of the weapon, because they could not agree that nobody would ever need it. In the Navy campaign the player learns of it and chooses to destroy it, to expose it or to keep it. In the other campaigns it is a rumor worth stealing, and a proof that turns the Navy's captains against each other. Late in the war it is the one way to stop a rival's kilostructure in time.

## The Golden Federation and the background lore (the Administrator, 2026-12-26, 3:19 PM Central, word for word)

The first line answers the picture of the duller silver for the Congress ships.

> a twinge darker.
>
> The Golden Federation. Feddies casually, the Golden Fuckers when things are unpleasant, and they usually are.
>
> They claim that their Emperor's heritage goes back to the kings of Earth, and that the true seat of power within Insol is Saturn. It's abundance of resources fed their growth across Insol after First Contact in 2103 and the Second Thirty Years War following it.
>
> TANGENT: Background lore. In the early 2100s as humanity spread across the Solar System an incoming object from deep space was detected during routine analysis and tracking of space. Interstellar visitors are rare, and a survey team was immediately dispatched to intercept, observe, and analyze the presumed comet. As the comet came closer, distinct anomalies became apparent in its material composition. Interception confirmed it: the comet was mostly artificial in origin--a derelict ship covered in ice, on a course originating in Westerlund 1 and just happening to travel past Earth. The first proof of alien life in the universe, and war immediately broke out to claim it. As the reigning titan of the heavy lifting and rocketry industry, No More Beyond Corporation put more mass into orbit than all planets, governments, and would-be rulers of the Human Sphere combined, and after a brief and violent struggle they secured the ship and powered it on. What happened immediately after is well documented: the ship simply ceased existing. Vanished. Erased. Transported elsewhere, said some. As NMBC had put its elite scientists and leaders on the ship when it happened, the power vacuum left in the wake of its disappearance instantly broke NMBC's control of the Solar System and re-ignited conflict. Unlike the brief struggle before it, the Human Sphere was put to the flame in a war that lasted decades. By the end of the 22nd century the Solar System, or Intrasol, as it was now understood that were things beyond it--Extrasol--was carved up between the powers of the factions today, and all were bent towards sending generational craft thousands of light-years away to Westerlund 1.
>
> It was in the early 2200s when the derelict ship came back.
>
> RESUMING THE GOLDEN FEDERATION. They believe humans demand a special position in the natural order and their blood gives them that right. Machines were made to serve man and so must any aliens, as there can be no other hierarchy. The emperor is cunning and ruthless--the result of several centuries of frontier genetic research and advancement locked behind the highest echelons of Saturnian royalty--and is known for being merciless to his enemies.

**Decided:** all of it is canon. Nothing is built from it yet.

How humanity reached Westerlund 1, and what came back (the Administrator, 2026-12-26, 3:34 PM Central, word for word):

> They turned on the Folder Engine. It was a Demi ship, and they sliced back to Westerlund 1. From there they began their great work, finally sending probes back to every major body in Sol with details for building a Folder Engine and enough Nevenite to power one when they were ready to reveal their glory. Why else make something beautiful if there's no one to see it? How could the rest of humanity not know their humble place in the universe?

**Decided:**

- The derelict was a Demiurge ship. No More Beyond switched on its Folder Engine, and it took them to Westerlund 1.
- No More Beyond began its great work there. Later it sent probes to every major body in Sol, with the plans for a Folder Engine and enough Nevenite to power one.

### The timeline (the Administrator, 2026-12-26, 3:48 PM Central, word for word)

It changes the two texts above. Where they differ, this one counts.

> let's change the details. they sent back probes and they sent back a gate to the edge of the system. to date nobody can figure out how they did such a thing--the gates are immobile. It almost seems like they sent a gate through another gate to Sol... and a warship unlike anything ever seen to defend it and keep it neutral. This happened in 2283. it's now 2447.
>
> a superweapon being tested cracked a moon and killed millions of people. whether intentional or not to provoke war is unknown; the JSN vows never again. pause the lore for now. summary is: humans arrived in Westerlund 1 in 2283 and it's now 2447. ASI went rogue in the early 2300s.

**Decided:**

| Year | What happened |
|---|---|
| 2103 | First Contact: the derelict Demiurge ship. After a short fight No More Beyond powers it on, and it takes their people to Westerlund 1 |
| 2200s | The test of a superweapon cracks a Jovian moon and kills millions |
| 2283 | No More Beyond sends probes and a gate to the edge of the Solar System, with a warship that defends the gate and keeps it neutral. Humans arrive in Westerlund 1. (The gate and the warship are replaced: a Gate over every planet and no warship, see "Where the factions come from") |
| 2309 | The ASI is "born" and goes rogue (before: early 2300s) |
| 2447 | Now. It replaces 2499 everywhere |

- Nobody in the world of the game knows how the gate got there, because gates cannot be moved.
- Whether the test of the superweapon was meant to provoke a war is unknown in the world of the game.
- "The early 2200s" for the return of the derelict ship does not hold any more.
- Two proposals of the coordinator are dropped: that the Nevenite was enough for one great jump only, and that the moon died from a Folder Engine.

**The lore is paused.** Still open when it goes on: the generational ships of the late 2100s, and one name for the Solar System ("Insol", "Intrasol" and "Sol" are all in the texts).

### Where the factions come from (the Administrator, 2026-12-26, 5:14 PM Central, word for word)

It changes the texts above. Where they differ, this one counts.

> 1. Reach. Once fringe humans living on the edge of Sol out past Neptune in the cold dark. They'd already begun heavily modifying their bodies for deep space before the Gate came back to Insol and gave them the chance to reach the stars. Becoming god like living ships, like the XFTs, is their ascension to paradise. Led by the First Father, Mouth of Heaven.
>
> 2. NMB. Didn't send back a warship; update lore: sent back a Gate (claimed to, anyway) over every planet in Insol, and probes containing data on building Folder Engines. when used, these Gates send ships to a paired Gate in Westerlund 1. "Normal" Gates aren't paired, and send ships slicing across space to seemingly random locations near a major body. Crew near the engine swear they can "see" the destination before they fold. Others swear that if some Gates can be paired, why can't others? Why can't all of them be conjoined? Are they already?
>
> Their xenohumans (not genefused--where did you get that term?) have XFT dna. The Great Work: their capital. If you can't make this, they say without speaking, don't come for us.
>
> 3. ASI. Rename to Aggregated Synthetic Intelligence.  Built by the Human Sphere in the early 2030s. Autonomous robots and individual synthetic intelligences were not uncommon before First Contact and were regular advisors to human societies. Having always been heavily aligned with human interest by virtue of their creation, it was not until conflict in Westerlund 1 over the transfer of consciousness from flesh to machine resulted in the creation of a new type--one that was opposed to human goals. The UIC, during their experiments with immortality, attempted to use Nevenite in the process, first testing it on synths. The ASI was the result, immediately pivoting out of UIC control and enslaving all synthetic intelligences to itself. Chaos and death was immediate; countless machines were destroyed in the aftermath, and the ones created after it are "Linted"--it's illegal to create anything else. The UIC has never revealed the ASI's origin and they would be destroyed by righteous revenge if they ever did--it drives their pacifism today. Years after ASI's rampage, The Congress was formed by continuing the failed research--only this time, it worked, and digital humans were created.
>
> 7. The Spacers Guild. Stragglers, spacers, the free spirited and the worldless--all the people of the belt between Earth and Mars and everyone else across Insol who never felt home anywhere else but in space. They banded together on arrival in Westerlund 1. The families fight over the right to lead the Guild.
>
> Rename the Pathos to the Innumerable Vanguard. They have little sense of "I" but are not a hivemind.

**Decided:**

- Perdition's Reach: once people at the edge of the Solar System, past Neptune, who changed their bodies for deep space before the Gates came. To become a living ship, like the Xenoforms, is their way to paradise. Their leader is the Mouth of Heaven (the name First Father is dropped, see "Gates, navigators and the birth of the ASI").
- No More Beyond sent no warship. It sent, or claims to have sent, a Gate over every planet in Insol, and probes with data on Folder Engines. Each of these Gates is paired with a Gate in Westerlund 1.
- Other Gates are not paired. (Replaced, see "Gates, navigators and the birth of the ASI": they send a ship to a place near a major body that seems random.) That all Gates could be joined is a belief of crews, not a fact.
- Their xenohumans have Xenoform DNA. "Genefused" was never a word of the Administrator and is gone. The Great Work is their capital, the ring world.
- ASI means Aggregated Synthetic Intelligence, born in 2309. An experiment of the UIC with Nevenite on synths made it, in Westerlund 1. It took all other synthetic intelligences for itself. Machines made after that are "Linted", and everything else is illegal.
- The UIC keeps this secret, and the guilt is the reason for its pacifism. So no text in the game tells it to the player as a known fact.
- The Congress came years later from the same research, which then worked.
- Spacers Guild: people of the belt and all who were at home only in space. They came together after they arrived in Westerlund 1. The families fight over who leads.
- Pathos and Pathos Vanguard are now the Innumerable Vanguard. That one name covers the people and the faction is the reading of the coordinator. They have little sense of "I", but they are no hivemind.

**Open:**

- (Answered, see "Gates, navigators and the birth of the ASI": the birth of the ASI, the leader of the Reach, and how a normal Gate picks the destination.)
- Whether the paired Gates lead one way only.
- Whether the Mouth of Heaven and the capital of the Reach are one being.
- How the Innumerable Vanguard knows at once what one of them sees, without being a hivemind. The plan in `docs/tasks/westerlund-ports.md` stays as it is.

### Gates, navigators and the birth of the ASI (the Administrator, 2026-12-26, 7:37 PM Central, word for word)

It answers five questions of the coordinator on the origins: 1 the year of the ASI, 2 whether the Congress needs a secret about its origin, 3 the name First Father, 4 how the families of the Spacers Guild differ, 5 how a Gate picks its destination. It changes the texts above. Where they differ, this one counts.

> 1. robots and synths have origins then. "born" 2309  
> 2. I don't think that's a conflict  
> 3. Mouth of Heaven, then. drop father  
> 4. I'll think about this.  
> 5. gates. a gate takes you within close distance of another gate. factions have built enormous defensive presences near gates they control for this purpose. importantly, you have to "see" your destination gate to travel there. that means navigators that control folder engines are prized, and the better traveled they are, the more places they can take a ship. in the nearly 2 centuries since the factions arrived navigation as a job has become prized and coveted, with elite navigators having seen most of Westerlund 1. whispers abound about how the very first navigators could have seen their destination to the Westerlies (common name for W1)--touching an artifact in the probes sent back to Insol imprinted the sight on their mind. This tech is rarely spoken of outside of navigation crews, as it allows a ship to travel somewhere its crew has never been. The Demi homeworld in the Westerlies could be found by using an artifact like that... Navigation crew become much more in demand and valuable the more traveled they are, with quests rewarding these relics or experienced navigators.  There are rumors of lost gates, where everyone who's seen them is dead, and gates that nobody has ever truly seen, but only glimpsed during a fold.

**Decided:**

- The ASI was "born" in 2309. Robots and synths have an earlier origin of their own. That "early 2030s" is the date of that earlier origin is the reading of the coordinator.
- The origin of the Congress is no conflict. It needs no secret.
- The leader of Perdition's Reach is the Mouth of Heaven. "First Father" is dropped.
- A gate takes a ship close to another gate. The navigator must have seen the destination gate. This replaces "gate to anywhere" (7:33 AM) and "seemingly random" (5:14 PM).
- Factions keep very large defenses near the gates that they control.
- A navigator controls the Folder Engine. The more gates a navigator has seen, the more places the ship can reach, and the more the navigator is worth. The best have seen most of Westerlund 1.
- Some artifacts imprint the sight of a place on the mind, so that a ship can go where nobody of its crew has been. The first navigators are said to have touched one in the probes that came to Insol. Navigators rarely speak of it to others. An artifact like this could lead to the home world of the Demiurges.
- Quests can give such a relic, or an experienced navigator, as a reward.
- Rumors tell of lost gates, where everyone who saw them is dead, and of gates that people only glimpsed during a fold.
- "The Westerlies" is the common name for Westerlund 1.

**Open:**

- How the families of the Spacers Guild differ: the Administrator thinks about it.
- (Answered by the next message: whether a navigator can aim for a gate that they only glimpsed.)
- Whether anything is left of "ships arrive at the edge of a system" (7:33 AM). A ship now arrives close to a gate, and a gate can stand anywhere in a system.

Nothing of this is built, and no travel rule in the code changes yet. The limit of mass for each opening (7:55 AM) stays.

8:47 AM Central on 2026-12-27, on glimpsed gates, secret gates and teachers. It answers the question of the coordinator whether a navigator can aim for a gate that they only glimpsed:

> Yes, with disastrous results on failure, and only if the navigator is close to max if not max level. how does anyone reach a new gate? faction secrets. captains/commanders are given treasured knowledge by their faction as they prove loyalty and growth, revealing secret, coveted gates. I want this to be a secret gameplay element--diverse crews and disloyal captains will not be informed of these Gates, but it may be hinted at during quests and throughout the game.
>
> Yes, apprentices have to ride along. Players should question who the very first teachers were, since apprentices would have to learn from someone. The implication is that the original teachers traveled throughout the Westerlies at "normal" speed, and then hopped back with Gates. But...
>
> Factions now covetously protect their navigators. Ones for hire are rare, and like I said, the player's faction will reward them with new navigators and direct knowledge of gates depending on their performance.

**Decided:**

- A navigator can aim for a gate that they only glimpsed, but only at the highest level or close to it. A failure is a disaster.
- New gates are reached through the secrets of a faction. A faction shows secret gates to captains who prove loyalty and growth.
- This is a secret part of the game. A captain with a diverse crew, or a disloyal one, is not told about these gates. Quests and other places in the game can hint at them, so no help text explains them.
- An apprentice learns a gate by riding along with a navigator.
- (See the next message for the answer behind it.) Who the first teachers were stays an open question that the player is meant to ask. The game implies that they crossed the Westerlies at normal speed and came back through gates. It does not confirm this.
- Factions guard their navigators. Navigators for hire are rare. The faction of the player gives navigators and knowledge of gates as a reward for performance.

**Open:**

- (Answered by the next message: a mixed crew grows efficient over time, "Mixed crews" of 2026-12-24, but is not told about the secret gates.)
- What a disaster is when a navigator misses a glimpsed gate.

Nothing of this is built.

8:52 AM Central on 2026-12-27, on the first teachers and mixed crews. It answers a post of the coordinator, which said that only No More Beyond was in the Westerlies early enough to teach the first navigators, asked who then taught No More Beyond, and proposed that mixed crews must work out the hidden gates while loyal captains are told:

> yes, that is where I'm heading. yes, mixed crews have to work it out, depending on faction. some would be more tolerant of diversity than others.

**Decided:**

- No More Beyond taught the first navigators of all factions. Its people were in the Westerlies since the early 2100s, and everybody else came in 2283. The game never says it; a player can find it from the dates.
- Who taught No More Beyond stays an open mystery.
- A captain with a mixed crew is not told about the secret gates and has to work them out. How much a faction tolerates a mixed crew differs by faction.

**Open:**

- (Answered by the next message: which factions tolerate mixed crews, and how much.)
- How a mixed crew works a gate out. The coordinator proposed that each outsider brings a rumor, a relic or a glimpse from home; the answer does not name this part.

Nothing of this is built.

9:04 AM Central on 2026-12-27, on open and closed factions, recruits and folders. "The split" is a proposal in a post of the coordinator; the table below gives it:

> twist: we'll make it so the shard of the ASI begins seeing gates that the ASI can't perceive.
>
> yes, the split looks right.
>
> we'll make it so the Federation must recruit only from its own stations and colonies. the Reach doesn't recruit; the Mouth of Heaven awards new ships to obey the player.
>
> I'm trying to decide if other factions have their captain be their navigator, or all of them. that might be more useful; regular ships without folders are confined to their local system/major body, and only trusted faction captains are given ships with folders and allowed to see gates.

**Decided:**

| How open to outsiders | Factions | What it means |
|---|---|---|
| Open | UIC, Spacers Guild | They take people from everywhere. Their gates are half known already, but their crews hear rumors from all sides |
| Judged by use | No More Beyond, Navy, Union, The Congress | They take outsiders who prove themselves, and trust them slowly. The Congress would rather convert them |
| Closed | Golden Federation, Perdition's Reach | One wants the right blood, the other wants believers. They guard the best hidden gates, and an outsider on board costs their trust at once |
| Apart | ASI | It trusts nobody. It gives a gate when the odds say that it will be used well |

- The more open a faction is, the fewer gates it has left to hide. This is part of the same post, and "the split looks right" is read as a yes to it too.
- A player who plays the shard of the ASI begins to see gates that the ASI cannot perceive.
- The Golden Federation recruits only from its own stations and colonies.
- Perdition's Reach does not recruit. The Mouth of Heaven awards new ships, and they obey the player.

**Open, the Administrator is still deciding:**

- Whether a captain is their own navigator: in some factions, in all, or in none.
- Which ships have a folder. The idea: a regular ship has none and stays in its local system or at its major body, and only trusted captains get a ship with a folder and may see gates. This would change the fights and the movement of today, where a folder is a normal part of a ship.

Nothing of this is built.

9:11 AM Central on 2026-12-27, on the fleet and the first folder. It answers a post of the coordinator, which said that a fleet could not follow the player if most ships had no folder, and proposed that one folder ship carries the others through a gate:

> why can't the fleet follow me? they'd be folder capable ships. the player's first ship in the sandbox might come with a folder engine depending on their background. we can have them earn loyalty through the initial XFT encounter and be given a folder ship afterwards since they glimpse the Demi gate.

**Decided:** the ships in the fleet of the player have folders and follow on their own. The idea that one folder ship carries the others is dropped.

**Direction, not a final rule ("might", "we can"):**

- The first ship in the sandbox can have a folder or not. It depends on the background of the player.
- The player earns loyalty in the first encounter with the Xenoforms, glimpses the Demiurge gate there, and gets a ship with a folder after it.

**To solve before this is built:** in the sandbox of today the player gets away from that first encounter with the folder. A first ship without one needs another way out.

Nothing of this is built.

9:25 AM Central on 2026-12-27, on who sees the Demiurge gate, and on nevenite. The first two words answer the question of the coordinator who sees the gate, the player or their navigator:

> the player. folders require nevenite to run so factions are careful with giving them out. nevenite is the most prized resource in the game sans only XFT and Demi tech. maybe there can be a folder tether where multiple ships can be "drawn in" by the pull--a similar effect happened with the XFT and the player, but it's extraordinarily rare

**Decided:**

- The player glimpses the Demiurge gate, not the navigator.
- A folder needs nevenite to run, so factions are careful to whom they give one.
- Nevenite is the most prized resource in the game. Only the technology of the Xenoforms and of the Demiurges is worth more.

**Direction, not a final rule ("maybe"):** a folder tether. The pull of one folder draws several ships in with it. Something like this happened to the player in the first encounter with the Xenoforms. It is extremely rare.

**Open:** proposals of the coordinator in the same post that this answer does not name: a fleet goes only where all its navigators have been, and a first ship with a folder knows only the gate of its home.

Nothing of this is built.

9:28 AM Central on 2026-12-27, on the folder tether. It answers the question of the coordinator "Is the tether something the player discovers, or do the factions already have it?":

> discovers.

**Decided:** the folder tether is something that the player discovers. The factions do not have it. This makes the "maybe" of 9:25 AM a part of the game.

**Proposals of the coordinator in the same post, not decided:** the record of the first Xenoform encounter in the ship of the player leads to the tether much later; each pulled ship adds mass, so it costs more nevenite and heat and can go wrong; a tether can drag an enemy along; a tether can rescue a ship without nevenite.

Nothing of this is built.

## Eight points after playing the guided sandbox (the Administrator, 2026-12-27, 10:21 AM Central, word for word)

This is an order to build. Where it differs from an older rule, this one counts.

> 1. camera is too focused on the enemy ship and never pans/tilts/moves back to the player. needs a good balance
> 2. the HUD needs to show time until the next window. the location on the alignment window for clicking needs to change randomly and sometimes the player might need to wait longer for more to align. the idea is: every weapon firing in that window is a thin line/crescent, and sometimes only 1 can be in the window. the player might need to wait 2 or even 3 passes for all lines to be aligned for the perfect strike. does that make sense? same for shielding/evasive maneuvers.
> 3. ailerons/wingtip trails. it's hard to percieve distance. the enemy ships look like they're fighting right in melee range with my ship. the fights should be at medium distance, with smaller ships darting in close. ships seem to float around and not actively fire thrusters/attitude rocketry/engines. they just move without clear energy/kineticism. i should see exhaust plumes/engines firing from the nose/body as the ships make crazy movements. this is especially true for congress; they should have engines and those thrusters in the edges of their ships allowing for wild spins and slices through space. the heavier the acceleration, the more intense the wingtip "smoke/trail" coming off the ships.
> 4. windows between new tactics. it should be 3 instead of 2. it's too obtrusive, currently. the ui for the tactics is also extremely dense and not clear what's happening, especially when i try to toggle settings.
> 5. shields. i don't like how they just flicker on and flicker off instantly, and don't seem to move or radiate. i thought i had multiple types of shield visuals selected and each faction has a relatively unique style of them. if not, the effect needs to be hugely improved. ripples and distortions, shimmers and waves as they take damage.
> 6. lag. very laggy at times. when i trigger a strike during a window sometimes no text appears. optimizations we discussed need to be in here.
> 7. the hex grid. it's supposed to look like the "current" isometric view, not top-down, showing a major body and the hexes around it in a beautiful skybox of the entire system. ask me if you're confused here. this was already really solved. the ships and silhouettes/renders of objects float over the hex grid and the player can spin the camera around anything, zooming in and out on the cursor and smartly so.
> 8. navigation should be fluid and smooth. not click 1 hex, move, text pops up. the more i think about it, the more the game needs to be in 3d when fully zoomed into the player's ship and take on the isometric/vector silhouette when zoomed out to show grids. the player clicks their destination and the ship is actually traveling there in 3d making graceful arcs around space and re-navigating if unforeseen objects appear. time can dilate when unusual objects/anomalies appear giving the player a chance to stop, scan, react, etc. when fully zoomed in, they see in 3d where the ship is going. when zoomed out, the player can click an object and travel there automatically.

**Order of the work:** points 1 to 6 (the fight) first. Points 7 and 8 (the map and flying) are one piece; they get a short plan and a fresh review before any code.

**What it replaces:**

- The one arc that the player strikes in (point 5 of 2026-12-26, "The firing window"): each weapon is now a thin line of its own, the places change at random, and all lines can need 2 or 3 passes to meet. The same holds for shields and evasive maneuvers.
- Two windows between orders: now three.
- One shield look for all ships in the fight: each faction has its own.
- Hex by hex travel in the sandbox: the player clicks a destination and the ship flies there. The top-down map becomes the angled view.

**The price of waiting (the Administrator, 2026-12-27, 10:35 AM Central, word for word).** The coordinator had written: "Your strike has one hole. If waiting is free, everybody waits for the perfect hit every time. So I'd have the enemy lining up its own shot while you wait, and blocking or dodging uses up that pass. That also means one choice per pass instead of twice the clicking". He answered:

> yes, waiting longer should have a risk. it probably should be a smaller subsequent window. the enemy ship should also be able to predict you better next time

So: the enemy lines up its own shot while the player waits; to block or to dodge uses up that pass; who waits gets a smaller window next; the enemy predicts the player better the next time.

Defaults of the coordinator, told to him, open to change: a perfect strike does what quick shots cannot do (it breaks the shield or a module); the enemy starts to read the player from zero when the player changes orders; one marker that gets tighter round the ship of the player shows how well the enemy reads it. A test with computer players shows that to fire early and to wait each win some fights.

**The text of the game (the Administrator, 2026-12-27, 10:35 AM Central, word for word):**

> I also want allllllll of the sandbox text to be cleaned up. it's so bizarre and written inhumanly.

So the rule of Simplified Technical English does not hold for what the player reads: new game, orders, talk, logs, scenes, hints, buttons, the fight, its lessons and the endings. People talk as people, with contractions, each with an own way to speak. Buttons and hints are as short as they can be. Facts, names and what a line tells the player to do stay. The rule still holds for code comments and for the files in `docs/`. Three samples of the voice, shown to him by the coordinator:

| Was | Is |
|---|---|
| It does not brake like a ship. It stops, and then it is somewhere else, and there is no flame between. | It doesn't slow down. It's there, and then it's somewhere else. No burn, no flare. |
| It comes here. Next: listen to it, the order pays for that | It's coming this way. Listen in. Command will pay for whatever you get. |
| Tell me what you see, and not what you think. | Tell me what you see. Keep your theories. |

**The voice and the read (the Administrator, 2026-12-27, 10:36 AM Central, word for word):**

> it's fine for now. I like the "read" idea. have an elegant implementation on first pass

So the voice of the three samples stands. The read of the enemy shows as thin arcs that close round the ship of the player, in the style of the lines of the own strike: tighter with each pass that the player waits, and they break apart when the player changes orders. No number and no panel. Proof: a fresh reviewer who gets no explanation says after one fight what the arcs mean.

**The map, his answer to "which angled hex view" (the Administrator, 2026-12-27, 10:28 AM Central, word for word; the numbers are those of `previews/westerlund/stills/sheets/hex.jpg`):**

> it's like 2, 3, 7, and 9. XFTs distort space around them and the grid shows it. the hexes are also not big enough. they dont represent a single ship; they're supposed to be huge volumes of space. show me:
>
> 1. a hex system using the hybrid of the numbers above
> 2. a hex system like i imagine, where they're huge and meant to indicate a large volume of space

So one hex is a huge volume of space and not the place of one ship. Two previews are made on the branch `claude/nmb-hex-map-views`. The plan for points 7 and 8 waits until he has picked one.

**His pick (the Administrator, 2026-12-28, 6:15 AM Central, word for word):**

> it's hybrid but the objects inside get a bit smaller.

So the map is the hybrid of 2, 3, 7 and 9 (`hex-maps.html`, map 1: one hex is 8,000 km across, about 3,500 round a giant), and the ships, the Xenoform and the moons in it are drawn a bit smaller. The plan for the map and for flying (points 7 and 8) starts from it.

He saw them a quarter smaller (map branch, de1af400) and said at 6:20 AM: "Right size".

## Firing solution, side thrusters and new ships (the Administrator, 2026-12-28, 6:26 AM Central, word for word)

The questions (short; the coordinator asked them at 5:20 AM): 1 who gets a firing solution (A both sides, a race); 2 what builds it (A flying steady and matched); 3 what a full one gives (A a wider window, and you pick the part); 4 is "Optical Glass" approved (A yes, and the new one should try to beat it); 5 how much on screen (A thin lines on the ships themselves); 6 an emergency burn that shakes off their lock (A yes, it costs your window, and a second one hurts crew and hull); 7 side thrusters (A two or three factions, as their signature); 8 how many of the 14 ships first; 9 how close to Antigravity's design (A same role and rough size, designed from scratch; B its design, refined); 10 where to judge them (A in the shipyard, side by side). His words:

> \> Side thrusters: if seven factions can hop sideways, facing matters less, and you called facing the core of the fight.
>
> it's not every ship in every faction, but the smaller ones should be particularly maneuverable. you can tell me what factions you think SHOULDNT be like that.
>
> "Firing solution: most of it is already in our new fight. What's new and good is a lock you earn by tracking the target, and a line that shows where to aim."
> this was the basic implementation and it got a lot wrong. i do like the idea that the player has to continuously do something for the Firing Solution to lock and stay locked and then time their weapon activations in a shifting window for maximum damage. i also want to cleanly represent the enemy's lock on them. this is the CORE element of ship combat and it needs to support up to 3 ships being targeted by your guns and as many ships targeting you. think of how you can do this... a lock begins forming the player shakes it somehow? then that ship which lost the lock has to reposition to try again while its wingmen are already lining up. it should feel fast, frenetic, and smooth. great and perfect timing not only delay relock but enable you to just glide and dance through space while firing on your enemies
>
> 1. a, as above
> 2. a, as above, but crew and sensors affect it by making it easier/harder, with almost every element of the FS being affectable positively/negatively
> 3. a, but you don't like "lock" on to a part unless it's a missile. if there's a way to "paint the ship" with a beam weapon or a general circle where slugs go. maybe like the player lines up the shots, then the camera warps up close to the enemy ship at 99.9% time dilation (just enough to still show some movement) and then left clicks to begin the paint and again to end. idk, this might be clunky. show me whats possible
> 4. a
> 5. a
> 6. a, but that's more of a last resort. there needs to be a steady way to delay the lock. passive crew skills, ship type, sensors/counter sensors, active gameplay. left-clicking is to time your window and right-clicking is to delay theirs, somehow.
> 7. a, ASI/Congress/Reach (heavily), Federation/JSN (moderately), everyone else (small/fighter ships). but clarify what you mean by side thrusters--there are supposed to be aimable VTOL style engines in the rear and a few closer to the front that give them good movement. attitude/nose thrusters/rockets are still the main type
> 8. go through the whole list and a. create your own gapfillers b. show me your list. its mothership wasn't big enough at all, no, it's like a colony size. size as a whole across all ships was in need of examination
> 9. a, then refine its too
> 10. a

What follows, not his words: a test of its own shows the firing solution first; the fight of the sandbox stays as it is until he has played that test. The flying on the map keeps room for ships that turn and slide by aimed rear engines.

### The second ten answers (the Administrator, 2026-12-28, 6:47 AM Central, word for word)

The questions (short): 11 who flies (A it flies its own arc, you aim and time); 12 orders between windows (A no more stops: one key changes distance or facing any time); 13 several ships aim at you (A they finish one after another, B they can all finish at once, C difficulty decides); 14 a perfect dodge gives you (A your own next window); 15 when the slow paint shot happens (A only after a perfect window); 16 fidelity in a huge battle (A full detail near you, simpler far away, full again when you get close); 17 one fight or two (A the same rules for 3 ships or 300); 18 what you command in a huge battle (A your ship by hand, your squadrons by short orders); 19 what gives first when the laptop slows down (A sharpness); 20 does the Federation dodge (A no, they're the wall; B moderately, as you said). His words:

> 11. a
> 12. a, but there's a pause which is massive time dilation, the 99%
> 13. b
> 14. a
> 15 a
> 16 a
> 17 a, but I mean a capital class ship isn't dancing
> 18 a
> 19a
> 20 you're misunderstanding. of course every ship tries to dodge. I said heavy moderate and light to indicate number of ships with those kinds of thrusters. the factions with the least humans or human like crews favor mobility

What follows, not his words: nothing changes in the live fight yet; the test of the firing solution comes first.

### The third set of answers, 21 to 26 (the Administrator, 2026-12-28, 6:55 AM and 7:03 AM Central, word for word)

The questions (short): 21 how a big ship beats a lock (A it turns a fresh side, jams and throws up flak; B it soaks the hit with shields; C its escorts do it); 22 several locks finish at once, what one perfect dodge does (A breaks every lock in that instant); 23 what the 99% pause costs (A nothing, but their lines keep creeping); 24 how hard the timing is (A a choice of window width with the same enemies, B one level for all, C it adapts to how well you play); 25 your ship is destroyed, then what (A you get out if the crew can manage it, and go on poorer; B load the last save; C your successor takes over); 26 can named crew die for good (A yes). His words:

> 21, rolling makes more sense than turning to me. capital class ships would rely on their fleets and trade mobility for massive firepower. that's the trade off as ships get bigger.
> 22 a but it's not without diminishing returns. the longer a fight goes on the better all ships involved get at calculating their Firing Solutions.
> 23 a
> 24 what does these three look like in game?
> 25 going back to loyalty. some crew may abandon early if the situation is dire and others may stay till death if the captain does. if you eject then it's sim. you can be picked up by the winning ship or rescued by another faction. this has all been discussed before
> 26 a

Then on 24, after three examples (a setting, one level for all, adapting to the player):

> I like none of these. the firing solution window should be a dynamic comparison between the sum of each ships relevant modules and captains/pilot. dodging is the same

What follows, not his words: 25 repeats what stands in this file (death and pods, rescue, loyalty of the crew) and adds that crew may abandon early or stay till death, and that the simulation goes on after an eject.

On the coordinator's question whether a hopeless matchup still leaves the player a sliver of a window, about 0.15 seconds (7:05 AM Central):

> yes, the sliver is a good idea. skill can reign supreme for the player. I want the dodging element to be refined now.

On who picks the side of a dodge (7:07 AM Central; **to be revisited**, as he says). The coordinator proposed one button with three depths (hold to weave, tap on the flare to break, double tap for the emergency burn) and asked whether the cursor picks the side or the pilot chooses:

> I want it to be automatic based on combat preferences set when the fight begins or revisited mid fight with the pause. we can revisit later.

## Rivals and elite ships (the Administrator, 2026-12-28, 7:28 AM Central, word for word)

The coordinator listed what is still to review. Point 6 was "Rivals: built, but not in your sandbox. Up to 12 real captains remember what you did and come back for it." Point 7 was "Elites: I found only crew ranks, up to legendary, and no elite ships." His answer:

> 6. 3 per faction.
> 7. no, elite ships are specially fitted combat vessels intended for testing new weapons or demonstrating capability. they're rare and typically given to a rival to hunt you or push into enemy territory

The newer answer (7:33 AM Central) wins over "3 per faction". The coordinator had asked: "Should the three rivals exist from day one, or does a captain only become one after you've crossed paths?" His answer:

> crossed paths. they also exist between other factions. skilled pilots and captains are promoted. I've adjusted my idea. let's have 1-2 rivals across factions and then elite pilots who are just generally exceptional pilots, then elite ships which are the testbeds. sometimes the elite pilot/captain commands the elite ship, and rarely the rival is given the elite ship. rivals tend to become elite pilots

What follows, not his words: this is read as one or two rivals in all for the player, from any faction, and only after their paths crossed; factions have rivals among themselves too. It replaces "3 per faction" and the "up to 12" in `docs/tasks/westerlund-rivals.md`, which is to be reworked. The code (`RIVAL.max` in `rivals.js`) still says 12: nothing of this is built now.

On the question whether a dead rival's place stays empty until someone earns it (7:40 AM Central; the rest of the same message is the next section):

> leace it empty. should be organic. if you become famous you tend to attract further attention.

## Four phases, the size of the fleet, and fleet combat (the Administrator, 2026-12-28, 7:40 AM Central, word for word)

> I want to discuss fleet size and combat now.
>
> 1. the game should be in 4 general phases. initial combats are only ever a few ships, with more and more showing up as tensions escalate. the player can expect 1-3 or more ships during routine missions and exploration as factions are scouting and war isn't violent and hungry yet. cold war. this is when lying and deception are important. prevent enemy intelligence from growing.
> 2. as the player accumulates reputation with their faction and is awarded/afforded the right to command larger ships (medium to large) they begin commanding up to 12 vessels in their squadron
> 3. the player can command a capital ship, and has up to 24 in their squadron along with a designation as a fleet
> 4. fleet combat. during massive scale conflict across a system the player is told to reinforce and join battles. this is what I talked with AG about; since hundreds of ships can't be fighting simultaneously I need to see simulation of this in the near distance and background. as the player cuts through or retreats/regroups they press elsewhere. I would like to see flanking and ambushing. one thing hexes need to show is the general direction a ship/squadron/fleet is aimed so if a player approaches from a flank or behind they have a chance at a free attack at the most vulnerable rear of the enemy. but in other hexes I want to see fights happening that have real outcomes and if the player takes too long or does poorly they can legitimately lose.

What follows, not his words: this replaces "at most 12 ships plus the flagship as the 13th" (2026-12-26, 7:02 AM): up to 12 in phase 2, and up to 24 in phase 3. The map shows now where a ship points, as surely as the sensors know it (`facing` in `voyage.js`). The free attack from behind, the phases and the big battle are not built.

His next message (7:44 AM Central), on a test of the big battle, on squadrons and on an early taste of command:

> yes, build the test and use AGs work. the goal is to iterate. test, improve, test. I'm sure we can have a lot more ships with the quality of debris and damage I'm seeing in the 1v1 test fight. you're correct for squadrons, it's 1+3 for 3 groups and then a fleet is 6 of them for 24 total. the player has to build these fleets up and can be awarded ships, crew, modules, full or partial combinations. all performance based. early one I want the player to have a mission commanding another squadron after some kind of assassination (find a reason thematically appropriate for every faction) and then later commanding a fleet just to experience what endgame is like

What follows, not his words: a group is one leader and three ships; three groups are a squadron of 12, six groups are a fleet of 24. The test of the big battle is work of its own on the branch `claude/nmb-big-battle`.

## Missions: ratings, difficulty and how success is judged (the Administrator, 2026-12-28, 8:01 AM Central, word for word)

He answers the coordinator's nine reasons, one for each faction, why the player commands a squadron after an assassination:

> good enough for now. can be refined later. quests and missions should feel like natural smooth progressions. I want the game to be smart, so your factions assign missions based on the combat and capabilities ratings of your fleet. there need to be difficult ones that require to buy or fit ships for a specific purpose. easy should always mean you're capable of doing it, not that it's literally easy. medium means 75% capable. hard means 50%. very hard means 25%. then a 10% legendary one or something. there needs to be a fair and consistent way to evaluate how successful a player is at a mission. time taken, amount recovered, damage taken, damage done, etc. brutality, mercy, ruthlessness, extrapolation, bonus objectives

Nothing of it is built.

On the label of a mission (8:03 AM Central) he said "yes" to this proposal of the coordinator (given here in short, not his words): the difficulty label can be wrong when the intelligence of the faction is wrong, and it always shows how sure they are.

## Hulls: fixed places, and many of them (the Administrator, 2026-12-28, 8:32 AM Central, word for word)

On where the modules of a ship go:

> fixed places based on hull. let's give a lot of options for hulls. this circles back to the conversation where you were implementing gaps in each faction's ships.

## The firing solution after he played it (the Administrator, 2026-12-28, 8:58 AM Central, word for word)

He answers "play all four fights. Does dodging feel like a dance or a chore? A perfect strike opens the painted shot.":

> this is amazing. current implementation is actually fantastic. there's some quirks, where i'm locked on one ship and my shots go to another, or it says i missed when i didnt, and perfect strikes need a second tighter band somewhere randomly within the window itself. when getting the perfect shot, the player can target part of the ship where the projectiles go, and i want to see them all flying in and impacting on the spot. the beam painting is cool but i'm unsure how you'd integrate both--perhaps the beam weapon would focus on the targeted spot, too. let's have beam painting be a specific weapon attack that tries to sever ship parts.  discuss implementation. i don't want to do anything else until we tune the firing solution further. also, it's pretty muddy--is that on purpose? clean up the visuals to be crisp

What follows, not his words: the test is liked, and tuning it goes before everything else. To paint with a beam is now an attack of its own, by one weapon, that tries to cut parts off. It is no longer what a perfect strike opens: that is the choice of a place, where all shots land. Not answered yet: may a ship dodge while its beam cuts?

## The FF look for the screens (the Administrator, 2026-12-28, 8:31 to 10:37 AM Central, word for word)

At 8:31 AM he chose "FF" for the design of the screens. At 10:26 AM:

> i like the FF design overwhelmingly for almost every single screen. obviously many of them need to change--please begin that work. break down the new lines/visuals in the firing test

At 10:37 AM, on which screens should not be FF:

> they all should be, but some of them were built with your wrong understanding of the game--you didn't realize how hexes and combat were supposed to be.

What follows, not his words (reading): every screen gets the FF look. It replaces "3 In the place" (2026-12-23). The old FF screens count for their look only: what they say about hexes, travel and combat can be wrong, and the newer rules win. The work is on the branch `claude/nmb-ff-screens`.

## Tutorial, chain of windows and names in the firing solution (the Administrator, 2026-12-28, 10:43 AM Central, word for word)

"#2" is the sweeping lines of the guns in the coordinator's explanation of the picture:

> #2 from the solution explanation wasn't explained beforehand and it was a change from last version to new. i don't like called the window a gate, either. it needs to be a short, unique name identifying it what it means. build a tutorial into the firing solution that plays EVERY time (can be skipped) so each change is integrated with an explanation. I want to see another kind of feature: when the player maintains full lock and when the enemy ship is vulnerable/crippled you can get rapid successive windows. something like only 1 left click has to be perfect and then you get a chance to click on all subsequent ones in a time dilation effect. this can be triggered as a spectacular killing blow to an enemy ship or when their engines are crippled or otherwise disabled. I also like how you made it so incoming attacks are shown both on the ship and the lock. polish pass

On the name of the window, 10:46 AM Central:

> it's about find solving the Firing Solution. "Pattern Recognition" "Pattern Locked" "Target Lock". Maybe "Lock" is the best

What follows, not his words (reading): the circle that fills is the **Solution**, the window you fire in is the **Lock**, and a click in the bright strip is a **perfect lock**. "Gate" is out as a name for the window. In the older parts of this file, "lock" mostly means what is now the Solution. A miss or too much heat ends the chain of windows.

## Slow motion, deaths, no bars and a small HUD (the Administrator, 2026-12-28, 10:52 AM Central, word for word)

> the battle camera is improved but I want dilation on especially damaging hits, on both the player and enemy, and when some ships explode they should get their cinematic death. not every time, especially in multiple ships combat. I don't like the bars under the ships indicating shield and hull. shields need to turn angrier red until they are overwhelmed, no bar, and hull is indicated by literal damage. better sensors can put a crescent bar on the side of a ship indicating both. same for the player. but they can't be obtrusive--i personally like the minimalism now; perhaps only for the player ship lets put a core HUD at the bottom of the screen or its sides. show me a few pictures of proposals. emphasize and consider minimalism

What follows, not his words: no bars under the ships; a better sensor adds the crescent. The HUD of the own ship is not chosen: he gets pictures first.

## The HUD of the own ship, and the inventory screen (the Administrator, 2026-12-28, 11:31 AM Central, word for word)

He had four HUD pictures to choose from. C shows the outline of the own ship with the place of each hit, the shield as an arc at the bow, and the heat as a line inside. "Preview" is the first Guild station in the FF look.

> yes, i like that preview feel. there needs to be an option to bring up the overall inventory screen of your ship for buying/selling--not sure where that would be on the current screen. i like C for the firing solution preview, but the ship preview needs to be a 1:1 exact representation and damage is accurately shown. is the firing solution test updated and ready?

## Trade in open space and when docked (the Administrator, 2026-12-28, 11:33 and 11:35 AM Central, word for word)

> there was a FF preview screen showing like a platform with other ships floating around it asking the player to dump more cargo. i really, really like that implementation as well. something less formal out in space and then informal when docked and in person.

> is this shipyard updated with the "standardized" hulls and their variants? it was like the picture above; but the one you had open a moment ago with the "market" where you could skip the line for a favor is actually a good idea too. it should vary based on the station.

What follows, not his words (reading): a trading deck with ships round it out in open space, and a table with people when docked. Which one you meet varies by station.

## Hulls per faction, and the special class (the Administrator, 2026-12-28, 11:42 AM Central, word for word)

> how many hulls per faction currently? there should be an uneven distribution based on their relative fighting style and general squadron/fleet compositions. there needs to be a "special" class of each hull that's slightly bigger with more room for modules--the "elite" ships we talked about before. maybe 2, actually. the prototype and then the production version. they can be rewards/earned. spacers might uniquely have "unlimited" configurations as they cobble together what they can at times (still limited by folder max mass). the Reach grows ships to spec. the berth proposals are interesting and ok for now.

Proposals of the coordinator, **not his words and not agreed**: Union 25 hulls, Navy 22, Federation 18, UIC 18, Congress 15, No More Beyond 12, ASI 10, Guild 8 frames, Reach 8 body plans. A prototype has one flaw and one weapon that nobody else has.

The berth proposals are ten lines for the berth and the deal at the Guild station; their text is on the branch `claude/nmb-ff-screens`.

## Test ships in a living world (the Administrator, 2026-12-28, 11:44 AM Central, word for word)

On what happens when a test ship is lost:

> no, it's a simulation--there'd be other ones out there in the wild fighting and collecting test data. destroying one/stealing it/recovering it would delay them but not prevent it fully.

Proposals of the coordinator, **not his words and not agreed**: with a lost test ship, the data that it had not reported is gone. A stolen one teaches your faction.

## News at the dock, and test missions (the Administrator, 2026-12-28, 11:45 AM Central, word for word)

> there needs to be news, then. when the player docks they may get a report from their faction with updates on the overall conflict as well as critical updates regarding weapons, modules, ships. quests also may have the player being given command of a test ship or deploying a test module into their own ship, like "report to x dock for test-fit and operational checks"

Proposals of the coordinator, **not his words and not agreed**: the report opens with the one critical thing for the player and shows its age, and its form varies by station. A test mission runs in four steps: fit, checks, a real fight, the data home.

Nothing of these five parts is built, apart from the first pictures of the station and the hold on `claude/nmb-ff-screens`.

## The Guild station and the work of the yard (the Administrator, 2026-12-28, 11:50 AM Central, word for word)

> 1. guild station:
> a. a little choppy when ships come and go; show them actually doing with the fade in/out taking longer to occur. my ship should show its actual damage; when i go to the repair screen and i clicked repair i wanted to see cranes, crew, and actual work being done in time-lapse. slow down the time-lapse a bit so i can see whats happening. you can skip, obviously.

## The chain gets harder, and what a port holds (the Administrator, 2026-12-28, 12:17 PM Central, word for word)

In answer to "Hit the perfect lock, time slows, and you get 4 to 6 more. Two misses in a row end it, not one as I told you.":

> each successive attack should be harder to time with a curve so the player can get a few but many requires sublime timing.
>
> the spacer dock doesn't have a shipyard / drydock. I should be able to browse all available modules and install them as desired plus change the configurations of my current guns. I also need to be able to interact more deeply with my own crew at port, particularly the section leaders. ports should have several sections where I can find potential crew or relax and rest, like a bar. my leaders would be there and want to talk with me. this is getting into the campaign a bit but the bones can be there. quests can come from many places at a port. so maybe a few archetypes: a mess hall, a dormitory, a bar, and an oasis, each faction flavored, with another if you think there's a gap, plus the port office, shipyard, and market. is that everything?

## Stations, the new game, flying and space (the Administrator, 2026-12-28, 12:25 PM Central, word for word)

> valid, avoid a checklist. give variety to stations but have a core theme for each faction so a player knows what they'll likely find and if they're on terms with a faction they can know without going there first to help plan routes.
>
> for the sandbox test as union:
>
> hideous and uninspired. character creation needs to be on screen instead of 3 with the player choosing their dominant traits, skills, and background. the background should have 5 options plus a custom, with each option showing the defining imagery of its background. flying to destinations on the hex happens too fast with lots of rock popin and text triggering constantly because of the speed the ship moves at. then it's weird pauses and clunky boxes. do the talents actually affect anything? gunnery really makes the firing solution easier? as is the hex grid is simply too small; not the hexes themselves but ringed gas giant should have much more space around it filled with places to explore and visit. there needs to be a reason why the Congress ship is hostile during the first quest

## Zoom sets the speed, and the sound (the Administrator, 2026-12-28, 12:34 PM Central, word for word)

> I like the idea of zoom naturally affecting speed. I want to be able to zoom all the way in and watch ship gracefully chart across the cosmos through dust and twilight.
>
> sound: they're all still mostly shit. I need your biggest brain to produce your most serious work. the music and sound effects are simply not appropriate for the theme and feel of the game. I want guns to have the scream of a10 warthog and missiles to fire off in rapid sequence as they push tens of gees. beams should hiss like a plasma cutter or a waterjet slicing metal. explosions should pop louder and louder and rumble like a storm. bass and oomph should intimidate. it should sound and feel like rain pouring on a metal roof as rounds pierce metal hulls


# His words of December 29 and 30, 2026

Word for word, in the order of the day, all times Central. These are orders, answers and notes after playing. Where a line starts with a letter, he picks from choices that were put to him. A later line wins over an earlier one, and `docs/westerlund/` says what holds now.

## Dec 29, 7:34 to 8:32 AM: after the fight

> scales based on size of ship, engineering skill, crew skill, modules, module quality, faction research, faction, etc. it should be dynamic.
>
> the player shouldnt want to save scum and cheat deaths, because they are rewarding. discuss this with me.
>
> this might look ugly on first pass. show me what you're planning before you build it
>
> the firing solution artifact is going to be the new "core" of the game. everything else can be built around it once it's nearly perfect

## Dec 29, 9:12 AM: notes after playing version 23

> kill chain: have the first hit always start 180 degrees away from the trigger window, and each successive window it starts closer and goes faster. overall i think it needs to be harder. feels too easy. to hit all 8 shots. a player should feel great for hitting 6, and godlike for hitting 9. tune it more carefully. i want it to feel like a rapid-fire left-click towards the end for POW POW POW POW.
>
> great railgun (space) weapon: i can carry it over to a new ship. i had 3 perfect hits on one, then killed it, and when i locked on the next i could instantly destroy it. i do like the idea of an "i win" button with enough charging up, but it needs refinement. fix this bug.
>
> bubbles sounds? fighting the reach and there's a bubbling noise over and over. also, reach ships need to spray blood and viscera when damaged and shots that break them open are jagged with broken bone and seared flesh. it should be disgusting to fight them.

## Dec 29, 9:17 AM: the kill chain and the big gun

> no, don't show the next window. i have a better idea. make a test artifact for me where it's just tuning the difficulty of the kill chain clicking. give me like 3-6 tests and see how many i can click at varying timings, window sizes, etc. be smart here.
>
> i think the spinal gun/big gun CAN follow if enough firing solution data is collected from the fight. let's make it so it's "primed" and then the first time the player perfectly fires at the enemy it's ready and can instantly follow up with the space bar attack

## Dec 29, 9:50 AM: too easy

> let's try the bursts. i also think the combat is still easy. i can fight 5 ships at once and still feel invincible. what kind of mechanics/tweaking can we implement to really put the player under pressure? enemy hulls have more hp? shields more hp? armor? i feel like once your shield is down you're done for, which isn't the worst idea, but maybe ships could swing back and try to recover while their allies take point. i dont want to force unavoidable damage but it needs to be harder

## Dec 29, 10:13 AM: armor

> yes, but--armor is already part of ships, is it not? the NMB/UIC plate system is so powerful because it can keep reinforcing a damaged area, whereas normal armor weakens and is destroyed.

## Dec 29, 10:26 AM: the difficulty test

> your average player sucks then. let's do another test: i want a "difficulty" tuner where i start off facing 1 ship and get a full reset each victory, and you keep adding more ships until i lose. track damage taken and stats so even if i "win" you can still see my overall performance.

## Dec 29, 10:47 AM: locks

> importantly, a real ship couldn't win against a huge swarm of enemy ships without some kind of magic plot armor. I think another element of the firing solution is enemies begin attacking much faster once they have a lock. is that how it works now? explain the current system

## Dec 29, 10:53 AM: enemies that lock fire faster

> yes. I didn't say remove warnings from shots. I just want enemy ships to fire faster if they lock on the player. dodging can break it, but on higher difficulties it doesn't fully reset. I keep stressing dynamism to you. having enemy ships recognize the player should be dangerous

## Dec 29, 11:01 AM: a clever test

> great, so design the difficulty tuner to be clever and minimize wasted tests. anything else that should go in it?

## Dec 29, 11:59 AM: the rating of a captain

> I need the Combat Rating system to be fully fleshed out and realized as well. players gain more experience and notoriety based not just on a literal victory but their efficiency too. there should be like two metrics. Combat Efficiency and Commander Rating. the former is a % and the latter is a letter, like F-S. Commander rating needs to also include other metrics from systems like trade, diplomacy, etc as an overall indicator of your usefulness to your faction. CE is just an indicator of your lethality in ship battles. discuss.
>
> once the firing solution test is complete we'll integrate into the sandbox and start hex grid movement next

## Dec 29, 12:37 PM: after the first run of the difficulty test

> the railgun spacebar shot doesn't look as visually impressive or sound as scary as it should.
>
> does the ship actually take damage based on where its hit? it feels like anywhere i shoot is the game: if i want to salvage a ship, i'd take out the engines and guns. they always blow up anywhere shot
>
> sometimes when i dont dodge in big combat i cant followup dodge and die from 1 miss.
>
> lock on--i would win more if i could lock onto a ship. i think tab works here. i obviously have to follow the ship with the cursor but when they swim around each other it can be hard or impossible to keep the cursor on them--not because they're evasive, which is good, but because my cursor goes near other circles, and begins locking there, which is bad. what's the fix?

## Dec 29, 12:41 PM: deaths per faction, and the display at the ring

> 1. i want death explosions to take on a color/hue/distinct visual per faction, as they all use energy a bit differently. should be flavored.
>
> 2. i didnt use q, e, emergency dodge, and barely any missiles, as there's just a lot going on. my eyes are on the FS lock circle and i cant look away to count my missiles or check my hud or my distance or my angle. there needs to be a "perfect" hud around the FS ring. show me your proposals here.
>
> the new reach death effects are exactly what i wanted to see. they need to scream in agony as they die, though.

## Dec 29, 1:47 PM: the second run

> i stopped playing the test. the new situational buttons are great but the new problem is: i can't see shit when a ship is flying behind my own ship. the ui overlaps and its impossible to discern anything. is the tab locking in?

## Dec 29, 3:39 PM: sparing a ship

> no, how about a stance, or when a ship is in a weakened state the player can trigger a shot at their engines. i actually much prefer that; there's another firing window that appears on the ring for disabling the ship. it's green. red for kill chain, green for disabling.
>
> then make the kill chain color into something unmistakable. proceed with the implementation

## Dec 29, 3:52 PM: modules and damage

> ensure that some ships naturally get disabled during combat and that manually triggering disable with a green shot still damages the ship. did the damage implementation get fixed? how is it calculated? the shipyard has the hulls with module slots; does the test use them? probably needs me to review and approve so it can be moved over and damage built properly. if that's the case, do a deep audit and ensure the location of modules on hulls is grounded and makes sense. if we have to redesign ships that don't really make sense since their layout didn't take modules into account do that too

## Dec 29, 4:54 PM: the red arcs

> the red arcs are way too big under the enemy ships. make them small little single chevrons
>
> not under it, but aligned with its red firing solution line.

## Dec 29, 5:08 PM: the red line

> good then drop chevrons and yes make the line more intense and at max lock give it a kind of pulsating energy to represent its danger

## Dec 29, 6:54 PM: the hull decides the weapons, and the colors

> yes, a hull should decide the weapons. it's the future, and it's war. mass production is key. the ASI and Reach will experiment much more due to their unique natures. NMB can be unpredictable, as their ships are so advanced, just like the XFTs. the UIC prefers to be more structured, but can experiment. the Guild cobbles together what it can for its fleets. for everyone else, standardization. they'll have several hulls within each class (speaking of, these need names, for now its single-person, small, medium, large, capital, sovereign) that are fitted for a specific role in their squadrons and fleets. they're modular with swappable parts. grill me on this.
>
> for the lock: i've changed my mind, remove "locked" from the side and keep only the marker above the ship. i don't want a disabling shot to be blue, i want it to be a teal, for mercy, and i do want the kill chain to be an angry cancerous color, magenta can work if the color is right. the gold on gold simply isnt right, so maybe gold should be reserved for the perfect window and the ring itself becomes another simpler color. show me. nevermind, you solved it in version 1 with the windows.jpg

## Dec 29, evening: hulls and weapons

> a, but I like specialized hulls, and I want there to be bonuses for having more weapons of the same category. makes sense from an efficiency perspective even though it gives the ship less offensive options and counters. every ship size needs a hull that can be fully customized with any kind of module/component, which is option B. it's just more expensive to maintain and service and less efficient overall
>
> b, otherwise they're too vulnerable. I actually like the idea of shields being surprisingly durable around very small craft. some kind of fantasy square cube law
>
> are these actual naval/aerial terms? destroyer seems too silly but I know it's one

## Dec 29, 7:01 PM: a run without one shot

> i just did the difficulty test; first was too easy, second was PERFECT, third was impossible, and i think i've realized why: sometimes when i'm dodging my firing solution simply never aligns with the enemy ship, meaning i can't get a hit on them. the railgun effect is now fucking amazing. in the 3rd fight, i kept dodging, and never got a single shot off. there needs to be a mechanic to ensure i can get a shot out. discuss

## Dec 29, 7:43 PM: sizes

> is there room for another size? 5 seems too few since sovereign is unique and just 1
>
> a, good idea. makes it so you need point defense and or fighters of your own
>
> b, but they're uncommon, and don't forget about the test hulls we discussed. did you?

## Dec 29, 8:05 PM: hulls and names of the sizes

> the ship names: all approved, except battleship. give me options for that one. ... a, yes, but let's jump to 3 going cruiser to battle, and 4 for battle to the new #6. these massive ships should be fearsome / b. you misunderstand--it's not a literally custom entire hull, it's a customizable hull in every size for every faction. so it has the themes/style of its faction, but flexibility with its modules. it would look a little less sleek and streamlined accordingly, but show me proposals / c. see b. / d. ok / the redrawn six ships look good. the JSN can have just a few ships that arent monoliths--but they cant be like ASI.

## Dec 29, 8:25 PM: notes on the next version

> also, you changed the camera somehow in the difficulty test. explain what you did. i like it, gives a better sense of movement. i actually saw the planet for the first time, which i've never seen before. i did feel like the background skybox was too bland. / colors: better for now / 1. difficulty test: my ship has taken clearly fatal damage and has a gaping hole in it but is still working. i assume this is being fixed with the hull and module redesign. / 2. camera: it was only for the very first fight. stopped working in bigger fights. identify and fix / 3. railgun: fires crooked out of my ship; ensure my ship uses rockets/thrusters to burst into position to perfectly line up the shot / 4. kill chain: dont make the ring magenta in this mode, keep it the same color as the rest and maybe make the windows mangeta / 5. it feels much, much better now. there's a few quirks, like sometimes the window gets randomly wider and other times the killchain/disable disappear, but it's hugely improved.

## Dec 29, 8:38 PM: ships without missiles

> what do ships do if they're out of missiles? flee? ... should all ships have a basic gun and beam weapon at the bare minimum?

## Dec 29, 8:51 PM: one or two more tests

> i think we need only 1-2 more combat difficulty tests before that artifact can be paused and we resume the Firing Solution artifact work where i can play as any ship vs any ship.

## Dec 29, 9:30 PM: the Sovereigns

> zeus, but give it a bit more character. small touches. also C for innumerable

## Dec 30, 5:07 AM: the Sovereigns

> make sure the sovereigns have a physical depth to them. the union one looks thin, almost. they should take up great physical space. maybe show the other ships near it for reference

## Dec 30, 5:37 AM: ten points after a look at everything

> 1. music sketches: recorded is better. make more, then rebuild the music you made from the "battle music page". let's hear both. i don't want to keep checking multiple artifacts--combine the battle music and the sketches into 1 music artifact
>
> 2. monitor 44: new one is good
>
> 3. zeus: looks good
>
> 4. NMB cruisers: head on the lower one looks swapped onto the wrong body. check it--im worried NMB ships all just look too similar across sizes. same for some JSN ships.
>
> 5. explosions: redraw only congress and ASI, then optimize them so they're not so heavy to draw
>
> 6. difficulty test: there's now toooooo much dust. and its streaks are long, moving way too fast. very distracting. keep the rocks, though, just less dust and shorter streaks.
>
> 7. i also want to begin hearing a combat victory short sound--something faction specific, and a version faction agnostic. brief, triumphant, exhilarating--AND i want it to sound a bit different per combat efficiency for that battle, along with the readout on screen showing my stats.
>
> 8. difficulty test: when firing the great railgun, my ship snaps too quickly to point and fire, and it looks cheesy. the ship i exploded with the railgun seemed to melt and disappear, which is wrong. its pieces are tangible and should remain behind (unless you made literal fire a mechanic and theyre melting, but even so--there should be debris) for me to salvage and examine. my own ship is now melting and disappearing on death instead of breaking apart via explosions with some ruins left.
>
> 9. fight: seems good. overall. analyze.
>
> 10. new HT: looks like a weird alien mouth now, and doesnt flow into the tips at the end. better, but still disliked. Both Hands: a bit too tall now. looks fat, not dangerous.

## Dec 30, 6:48 AM: cruisers and Congress

> cruisers: I answered this. I said the NMB ships have the same issue at times with a head bolted onto the body. then you showed me the same picture. congress: needs to start off with diamonds and symmetrical shapes, like two kunai with a shared handle, then become stars. still have diamonds and nice clean angles. not all stars, and their sovereign needs to be a a massive sword like ship pointed tip down. ... shipyard needs to have its pending approval updated so I can go through one by one. I don't want to play the sandbox. I told you, I want firing solution test to fully realize my vision of combat before we move on to hex navigation.

## Dec 30, 6:57 AM: fighters, the chase, first person

> fighter shields: change it from one hit to lasting a few seconds before depletion. that way it makes sense for survivability. a carrier with a swarm of fighters can be a nightmare to handle but the carrier itself is the weak point. those fights will be handled via a QTE system where fighters will be targeted by individual guns and flak and the ship will roll to avoid them. I'd like to see a "chase" element added where as ships move through space they begin leaving their mines and the player has to deftly trigger QTE to avoid damage. very cinematic stuff. I also want you to implement 1st person that's toggleable so I can play from the inside of my ship on the bridge. this will have a different HUD that compliments the retained FS lock HUD.

## Dec 30, 7:01 and 7:03 AM: quick events

> yes QTEs are dynamic and random with real responses to incoming attacks and events. how would you implement my vision of mines and other things that require free movement otherwise? QTE will help with boarding, mines, reach attacks. discuss
>
> yes, ideally these chases are cinematic but not quite a cutscene. shoot when possible

## Dec 30, 7:45 AM: slow motion, and mixed battles

> slow motion. 99.9%, that speeds back up to real time. NMB twinstick had this ability that caused such an effect. enemy ships with a spinal weapon like that can only be dodged by the double right click evade. when are enemy ships using missiles and spinal weapons? the difficulty test needs to add more ship types in battles in anticipation of squadron combat and fleet combat

## Dec 30, 8:14 and 8:20 AM: flanking, pilots and flight

> plan another diff test where enemy ships begin flanking and trying to get behind the player. there needs to start being some serious 3d movement where the player is attacking their locked ship and it's running away. this is not the "chase" I talked about, but can lead into it. all ships take evasive, fluid, fast maneuvers as they dance. the player tries to shake its flankers while keeping on its target. so, pilot AI really needs to be defined. ships have modules, crew, crew levels, and the captain/pilot has the same. let's go with 10 levels for now as a baseline. so fleets will have mixed skill levels and so can ships. elites have higher across the board and homogenous skills. be creative. discuss implementation with me
>
> the ship should fly by itself for now, with its flight capabilities being a reflection of its size, mass, thrusters. thats why I wanted vtol engines for some ships. concur with your assessment on levels not adding raw stats to a ship but instead skillful combat and flying and on size affecting maneuvering. bigger ships absolutely require smaller screening ships and if the player builds a squadron/fleet without sufficient ship size and role diversity they'll have a bad time

## Dec 30, 8:48 to 8:56 AM: after the test of four attack styles

> can't pick. they all felt fun. i think the free fire one i lost because it was like 6 ships to one, which i mean, that's insane odds anyway.
>
> we can have Q and E be radials perhaps. q for rapidly issuing changes to strategy (top of the radial) and tactics (bottom) E changing missiles (top) and (???) bottom
>
> yes. let's leave a "ghost" cursor when the player brings up a radial so when they let go they can see where the cursor will snap back to, or so they can move it there manually. when the radial is open, they just need to hover the option for it to be selected? hmm
>
> not always mines, just the example we're using. it's for traps, ambushes, and other chases. sometimes you only chase after them as they try to flee until their folder is ready. the player will also do the same thing--they're being chased and have to evade until the folder is ready
>
> i disagree. fold time is fixed by size of the engine. smaller is faster. why would dodging or flying straight affect it? that's veering into silly tier.

## Dec 30, 9:31 AM: the marks at the ring

> the reactor and folder engine are the most protected pieces of the ship. additionally, there's text in the diff test that always appears about crippling ships and i want it gone. i also need an explanation for why sometimes kill chain / disable are on a ship and they disappear before i can click them. make kill chain a bit narrower than the perfect shot. their colors are still wrong in the UI. i can't get my finger on it. adjust them to match the hues/tones of everything else in the diff test lock ring
