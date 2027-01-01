# Westerlund: what "everything so far" is (inventory of orders against the code)

Checked 2026-12-24, from 14:05 UTC, by reading only: no test, page or browser was run. Local HEAD `810d81f4` (branch local/westerlund-own; it moved from `bb42ebf8` during the work, and at the end to `7eb80033`, documents only). AG = `origin/ag/westerlund-3`, last commit `a02bb71e` (14:10 UTC), not merged here.
IN = reachable on game.html at HEAD (rule and control read in code). AG work that is committed but not merged is AG3, not IN. † = the page side was not checked fully. Paths: `previews/westerlund/`; "panels" = game-panels.js. Orders are those of rules, systems and controls; art and sound taste are left out. "AG file" = the plan leaves that file to AG until round 3 is merged.
Counts (rows): HALF 15, NOT 18, AG3 12, PICTURE 0 of its own (3 looks that belong to counted rows), IN 35.

## 1. HALF and NOT

| # | Order | State | Proof | What is missing | Files | Size |
|---|---|---|---|---|---|---|
| 1 | Enemy's hexagon before a fight, wrong by sensors and faction news | NOT | Only one word for strength: danger.js:195, shown game.js:116, show-field.js:159. No radar or hexagon in any code | Six values, errors from sensors, news age, drawing beside or over the own one | new radar.js; danger.js, play-world.js, show-field.js, game-me.js (AG file) | M |
| 2 | Ships have names; deeds tracked across systems | HALF | game-me.js:26 `nameOf`; war ships are made without a name (game-war.js:73, 384). Counts only on AG (G5) | Own names, register of deeds, "seen" places, page of a ship, mark on the map | new ships-log.js, join-ships.js; game-core.js, game-war.js, panels (AG files) | L |
| 3 | Auto as strong as captain and crew (always open) | HALF | Always open: show-field.js:160. Crew data enters: join-crew.js:188, staff.js:86. See answer c | Captain's skill is a constant; world `auto()` has fixed dice; no reason in words | game-core.js (AG file), show-field.js:380, play-choice.js, battle.js `AUTO` | M |
| 4 | News has an age; dock gives, sells, or other factions carry it | HALF | Factions' reports have day and travel time: game-war.js:316–317. The Powers tab shows the last four world news lines (panels:76) without age or source | Age for each dock and faction, buy and swap, source and age in the offer | new news-age.js; game-war.js, panels (AG files), leaders-news.js | L |
| 5 | Own ship as a hexagon chart on the hub (feelings, stores, strengths) | NOT | Order only in commit `079be411` (local/westerlund-radar), **not in the decisions file at HEAD** | All of it; the order text must be merged | radar.js, hub-view.js, join-hub.js | M |
| 6 | At a dock: chart of a faction's feelings for all others | NOT | Same commit. Powers tab has words in a table (panels:76) | Chart, updated only at a dock | radar.js, panels (AG file), join-leaders.js | S |
| 7 | "This will please/displease" before a choice; a crew member of that faction says it | NOT | Same commit, and the approved audit. No such text in panels or join-leaders.js | Forecast from leader tastes; guess when nobody from there is on board | leaders-aims.js, join-leaders.js, panels (AG file) | M |
| 8 | Neven munitions: load in a phase, small store, sinister second effect | NOT | No neven weapon in battle.js, melee.js, join-supply.js | Loading, limits, effects, explosion of a hit store | battle.js, melee.js, play-plan.js, show-field.js, join-supply.js | L |
| 9 | Buy, smuggle, steal neven weapons; later make them | NOT | No such good; nevenite itself is traded | Good, black market, law, research step | eco-data.js, join-economy.js, pirates-deals.js, law.js, research.js | M |
| 10 | Neven makes its crew strange | NOT | Nothing in mood.js, people.js, join-crew.js | Exposure for each person, steps, care | people.js, mood.js, join-crew.js (AG file) | M |
| 11 | Gravity well (NAM): pulls only what carries nevenite; harms reactors | NOT | Nothing in battle.js or melee.js. AG-G8 says just "gravity", see answer a | Carrier table, pull, Folder shutdown answer | battle.js, melee.js, field-battle.js | L |
| 12 | Mines that act: Reach tendrils, rocketing in, anchors, drill | NOT | Field mines belong to the place: show-field.js:61, field-battle.js. G8 "mines" is generic | Sleep/wake/act law, owner, friend sign, mines stay on the hex and in the save | battle.js, melee.js, field-battle.js, game-hex.js | L |
| 13 | Anchor ships: teams on the hull (Union), module thieves (Spacers), crude (pirates) | NOT | No tether or anchor in battle.js (`S.held` there is a shield timer, :177); floor of 3 km battle.js:277 | State `held`, teams, cut-off module, answers | battle.js, melee.js, intel-data.js, arms data | L |
| 14 | New alien faction: linked minds, diplomacy, wants Demiurge and Xenoform technology | NOT | Ten powers in code; no entry for it | All rules; name and look wait (P1) | intel-data.js, leaders-data.js, game-war.js, battle.js | L |
| 15 | News speeds: ASI daily sync and guess, Congress at dock, aliens instant | NOT | One rule for all: game-war.js:316 (survivors, distance). loyal.js:76 covers only crew who talk | Table of ways, ASI gaps and guesses | game-war.js (AG file), intel-run.js, leaders-know.js | M |
| 16 | More machines: module better, humans distrust; diversity by faction | NOT | work.js rates kind and skill of a person, no mix; battle.js the same | Mix, distrust, faction taste, weak effect on the whole ship | work.js, crew.js, mood.js, hub-view.js | M |
| 17 | Crew cohesion grows with time; mass replacement hurts | NOT | No such value. (Loyalty from victories exists: loyal.js:42) | Pairs who know each other, use in work and fight | people.js, staff.js, work.js | S |
| 18 | Cyborg crew keep secrets on order; each costs loyalty | HALF | Leak chance and warning exist: loyal.js:83, clear.js:356; `wipe` for robots panels:47 | The order, the cost of 2, the question before a dock | loyal.js, join-crew.js, panels (AG files) | S |
| 19 | Throw out cargo or modules; lay false evidence; enemies jettison | NOT | `unload` only in a port: join-supply.js:83; pirates' record says `look: null` join-pirates.js:158 | Act anywhere and in a fight, float as a find, evidence | game-me.js, join-supply.js (AG files), join-salvage.js, law.js | M |
| 20 | Weapon marks: a wreck tells who shot it | NOT | battle.js knows the cause of a hit; salvage.js and join-salvage.js keep nothing of it | Marks kept, reading with a confidence, both by factions and player | battle.js, salvage.js, join-salvage.js, law.js | M |
| 21 | Pay at each dock, not one day a year | HALF | One payday a year: mood.js:58. Buttons "Pay them now", "Pay by itself" panels:45 | Bill at each dock for the days since the last | mood.js, join-crew.js (AG file), clear.js | S |
| 22 | Each person: works how well, obeys how surely, causes on a click | HALF | List shows level, mood, traits: panels:47; `loyal` is in the data (join-crew.js:69) and not shown | Two words and their causes, in the list and the hub | panels (AG file), hub-view.js, work.js, loyal.js | S |
| 23 | Signs of life near the player; the war comes to the player | HALF | Contacts on a trip: game-life.js, choices panels:128. Sieges stop trade: join-economy.js:103 | Front is marked on the map (game-look.js:49, clear.js:475); no text for a siege, no signs in most hexes † | game-life.js, clear.js, game-war.js (AG file) | M |
| 24 | Campaigns for nine factions; one campaign first | HALF | campaign.js, join-story.js and texts exist; story is not in SYSTEMS (game-systems.js:25). On AG it is, but only as sandbox | Start of a campaign and mission screen on game.html | join-story.js, game.js, panels (AG files) | L |
| 25 | Meet and fight Xenoforms by hand | HALF | They live in the war (game-war.js:327), but game-me.js:47 skips them: "no data for a Xenoform yet" | Fight data, meeting, sound; AG-X1 does not name it | shipdata.js, game-me.js (AG file), play-world.js | L |
| 26 | Mining in first person: aim the laser, or walk in a suit | NOT | Button "Mine here, n days": game.js:121 | Both ways of mining | new view; game-me.js, field-make.js | L |
| 27 | Ship builder in the game that shows the real ship | HALF | Yard tab is a table of parts: panels:53–67. The hub shows the real ship (game.js:83) | The 3D builder of the shipyard page joined to the yard | ship-yard.js, yard view, game.js (AG file) | M |
| 28 | Each faction negotiates in its own living way, no generic trade buttons | HALF | talk.js, talk-forms.js, talk-view.js exist for one.html; no game file imports them. Game: buttons and lists panels:74–81 | Join to leaders and trade | talk*.js, join-leaders.js, join-economy.js, game.js (AG file) | L |
| 29 | Interface "3 In the place" | HALF | one-place.js, only in one.html | The desk of game.html still has tabs; polish and the Administrator's direction are open | one-*.js, game.js, panels (AG files) | L |
| 30 | Kill marks on Reach hulls (asked again today), robbed marks on Spacers hulls, from real fights | HALF | Paint only in the gallery: app.js:99. Numbers come with AG-G5 | Paint from the counts in map, hub and fight | game-models.js, livery code | S |
| 31 | Player paints own fleet: colors, emblem, wear (decision 21, asked again today) | NOT | livery.js paints by faction only, in the gallery; yard acts have no color: join-yard.js:94–104 | Choice, save, paint in all views | join-yard.js (AG file), game-models.js | M |
| 32 | Replay after a fight shows where the hidden enemy was | HALF | "See it again" only in trial fights: show-field.js:319. A fight of the world ends at "Go on": show-field.js:316, 318 | The button in a fight of the world | show-field.js | S |
| 33 | Construction and expansion with real times, faster as a faction grows | HALF | War fleets found outposts: game-war.js:73; own holdings: I32. No game or join file imports build-*.js | Join the building rules (stages, supply chains, cities) to the world | build-*.js, game-war.js (AG file), join-economy.js | L |

Not counted: builder's proposals without a yes (shield cover for a second ship, repair drones, probes, Folder anchor), taking a gate with own fleets (builder's note, game-me.js:139) and retiring from a sandbox (question 13 of the waiting list; no code). The speed targets 60, 30 and 100 frames were not measured here.

## 2. AG3 (round 3 of AG)

| Task | Order | State |
|---|---|---|
| G1 | Who works and who eats changes goods and food | committed `3bdb8fc6` |
| G2 | Gravity, room and recreation change mood | committed `a90d3637` |
| G3 | Start with one of 20 backgrounds; save, continue, New Game+ share | committed `8fec7792`; sandbox only |
| G4 | Xenoform knowledge nearly without waste; Demiurge pieces give more than goes in | committed `afd3d53e` |
| G5 | Kills and robberies counted for each ship | committed `c741ca17` |
| G6 | One Sovereign for each faction, only for war, can be lost and rebuilt | open |
| G7.1 | Boarding order for the player, by faction style | committed `d587f34f` during this check. At local HEAD: rule battle.js:192, no control |
| G7.2 | Aim at weak junctions of haulers and small ships | committed `a02bb71e` during this check |
| G7.3 | Suicidal strikes of the ASI | open |
| G8 | Fighters and carriers, tethers, mines, jamming, gravity, plasma, thrown rocks (generic; see rows 11 to 13) | open |
| G10 | Minds of the Reach return in a new body | open |
| X1 | Xenoforms: five equal ships match one; factions raid them for technology | open |

"Committed" is not "merged" or "verified". AG's report calls G1 to G5 proved; I did not repeat its tests, and I did not read the code of G7.

## 3. PICTURE (only the look waits; the orders are counted in the rows named)

| # | Order | Waits on |
|---|---|---|
| P1 | Name and form of the new alien faction | choice of six directions (rules: row 14) |
| P2 | Ruins and ships of the Demiurges to visit in the game | questions 34, 36, 48; rules are IN (row I25) |
| P3 | Kilo structures as things to see | forms for seven factions; rules are IN (row I26) |

## 4. IN

| # | Order | Rule | Control |
|---|---|---|---|
| I1 | Turn fight: time stops, then both sides act | battle.js | show-field.js:155 |
| I2 | Aim each weapon at a part and set its second | battle.js:23 | show-field.js:182 |
| I3 | Dodge, roll, overcharge, vent, decoy, sand, barrage, seal | battle.js:181 | show-field.js:26 |
| I4 | Move in 3D, hide behind, over and under bodies | field-battle.js:93–97 | show-field.js:33, 248 |
| I5 | Unseen enemy stays hidden; scan | sight.js:10, 16 | show-field.js:182 |
| I6 | Fight, auto or flee, with chance and price | play-choice.js:8–11 | show-field.js:160 |
| I7 | Several ships; target anything seen | melee.js | show-field.js:97, 275 |
| I8 | Orders to own captains in a fight; obey by loyalty, quality by skill | melee.js:81–83 | show-field.js:120 |
| I9 | Field of the fight comes from the hex | field-make.js, game-arena.js:10 | each fight |
| I10 | People adrift: save, take, shoot, leave | adrift.js:61 | show-field.js:322 |
| I11 | Two-level star systems, gates the only way, toll, no gate fuel | game-map.js, game-gates.js | game.js:107, panels:169 |
| I12 | Trade by local stock, need and war | join-economy.js:199 | game.js, `trade()` |
| I13 | Stores, ammunition, making on board, resupply | join-supply.js:81 | panels:32 |
| I14 | Call for help, silence, fee or debt; answer others | join-rescue.js:105 | panels:101, 163 |
| I15 | Salvage: cut, tow, tug, repair, refit, bodies | join-salvage.js:239 | panels:85 |
| I16 | Modules with maker, grade, perk; recovered ones kept, sold, studied or given | makers.js:2, join-yard.js:98 | panels:53–67 |
| I17 | Buy, build and change ships; reactor and bridge limit size | join-yard.js:94 | panels:53 |
| I18 | Research laboratory | join-research.js:78 | panels:68 |
| I19 | Crew with names, nine departments, leaders, traits, rare people, hire, prisoners | join-crew.js:160 | panels:43–49 |
| I20 | Pay, mood, leaving, mutiny with talk, pay, fight, give up | mood.js:21, 75 | panels:45, 157 |
| I21 | Loyalty to captain and factions; leaks; victories raise it | loyal.js:42 | panels:47, clear.js:356 |
| I22 | Player levels, seven skill lines, perks, free points | deeds.js, perks.js | panels:51 |
| I23 | Hired captains: trade, mine, guard, escort | join-crew.js:188 for fights, captains.js | panels:49 |
| I24 | Quests and patrol | join-quests.js:138 | panels:71 |
| I25 | Demiurge search, one piece for each ship, hunters, home world, leave or stay | join-demis.js:44, join-run.js:85 | panels:82 |
| I26 | Kilo structures: build, guard, spy, hijack | join-kilo.js:204 | panels:89 |
| I27 | Leaders, sides, offices, several ways to lead in the sandbox | join-leaders.js:107 | panels:74–81 |
| I28 | Report, keep, sell, give or lie about what the player knows | leaders-news.js:26 | panels:80 |
| I29 | Great campaigns; capitals can fall; the player joins or supplies † | game-war.js:151, 177 | panels:76 |
| I30 | Survivors teach their faction; fleets are intercepted (no control needed) | game-war.js:316–335 | world only |
| I31 | Pirates, talk, law, price on the head, own pirate group | join-pirates.js:160 | panels:52, 160 |
| I32 | Own stations and territory | join-holdings.js:190 | panels:102 |
| I33 | Rivals who remember; layered finds | join-rivals.js:108, game-life.js:152 | panels:130 |
| I34 | One number and its cause; ship hub with people moved between modules | clear.js, join-hub.js | panels:26, game.js:83 |
| I35 | Resources run out (no control needed) | join-economy.js:86, 209 | world only |

## 5. Answers

**(a) Laws of section 3 against AG's open tasks (texts differ here)**

| Law | Task | Exact difference |
|---|---|---|
| 1 Gravity well | G8 | G8: only "gravity" with cost, counter, faction use. Law: pulls only carriers of nevenite, never slugs, light or plain hulls; at most 40 missiles in a phase; a live shield halves it; the shooter's ship feels nothing, its own missiles do. A usual pull breaks the law |
| 1, 8 | X1 | Law 1 counts Xenoform parts as carriers and law 8 adds a buyer of Xenoform technology; X1 knows neither. No contradiction |
| 2 Mines | G8 | G8: no owner, no friend sign, nothing about staying. Law: owner, sign (stolen one works 30 days), mines stay on hex and in save |
| 3 Neven | G8, G7.3 | Law needs the explosion of a hit store in battle.js. G7.3 only has a reactor blown up by choice; G8 has no loading |
| 4 Outside boarding | G7.1 | G7: boarders enter and can take the ship, crew to prisoners. Law: teams stay outside, no door stops them, they never take the ship; new state `held` goes below 3 km. The name `S.held` is already the shield timer (battle.js:177), so choose another |
| 4 | G7.2 | G7: joints only on haulers and small ships with visible joints; the part leaves with all in it. Law: weapon, radiator, sensor or shield projector on any ship; module whole and undamaged |
| 4 | G8 tethers | Law fixes them: no dodge or jump while held; over 8 times the mass breaks the cables. G8 is silent |
| 6 Noise | G8 jamming | Law: loud radio also blinds the sender and its missiles and shows its place. G8 says none of it |
| 5 News | G10 | Law: the Reach learns only "by survivors". A core that gets away is a survivor, so that part agrees. G10 says a pilot who "dies" can return; the decision says only the loss of the core kills for good. G10 must name the core |
| Tests | G8, G7 | G8: no weapon over 60 % against an equal who knows the counter. Laws: a ship with neven charges up to 70 % against an equal without (another opponent, so both must be written down); linked aliens 65 % |
| 7, 9, 10, 11 | none open | No overlap with an open task. Laws 10 and 11 touch the record of G5 |
| all | G6 | No contradiction; the mass rule of law 4 makes a Sovereign nearly free from anchors |

The table compares with block G of README.md. While I worked, somebody else wrote a section 6 "New rules for G8" into ROUND-3.md (at 14:14 UTC not committed, so AG cannot see it yet). It wins over README and settles gravity, mines (owner, sign, save), tethers (`held`), jamming, G10 as an exception, and "G7 stays". Still open after it:
- It does not say that the shooter's own ship feels nothing and its own missiles do (law 1).
- Mines: only pull, fly in, grip; drill and deceive of law 2 are missing. Teams on the hull and stolen modules wait for the next round (row 13).
- Explosion of a hit neven store (law 3) has no task. The name `held` is in use (battle.js:177).

**(b) Names and deeds.** A ship can have a name (`name` in `x.ship`), but war ships get none, so the page shows the name of the design, the same for all of that design. Own ships have one ("Second Shift", or the name of the design from the yard); traders and salvagers are all "Convoy" or "Salvager". On AG (`c741ca17`): `kills`, `robbed` and `was` (one earlier owner), kept in save and at a change of owner, raised by war battles, own fights and robberies, shown as "Record: n kills, n ships robbed" on the Ship tab. No victim, day, place, witness, list, or tracking. `deeds.js` is experience of people, not of ships.

**(c) Auto.** Two different things:
1. `auto()` in game-core.js:109 (button "Let the crew fight", only when the fight page fails): one die from the seed. 30 % win (+.2 wear), 25 % flee (+.3 wear), 45 % ship lost. It reads the first ship of each side only. Captain, crew, ship and enemy change nothing.
2. The Auto card runs the real fight with `auto()` of battle.js:419 (5 orders at most, late, random parts); the chance shown comes from up to 24 small fights (play-choice.js). The crew changes it: kind, skill, mood, wounds and the player's perks enter by join-crew.js:188 and staff.js:77–91 as speed and spread. The command skill does not: the player's ship always gets .7 + .5, every other ship .6 (show-field.js:61, 380), and that number sets aim and number of orders (battle.js:131, 136, 181). Only a dead bridge crew lowers it to .1. A hired captain's loyalty and skill count only for mate ships (melee.js:81–83, show-field.js:134). The size of the crew effect was not measured.
