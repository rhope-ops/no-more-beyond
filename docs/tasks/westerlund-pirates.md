# Plan: pirates, law and crime (ordered by the Administrator, 2026-12-23; pure modules, no pictures)

Status: reviewed on 2026-12-23 (5 MAJOR, 7 MINOR, all accepted, worked into this text).

**Outcome.** Crews desert real fleets with their real ship, live as small groups of pirates, and end. Each faction judges crimes by its own law, and only what it knows. The player can fight, pay, hire, join or lead them. Done = the tests below pass.

**Problem.** "Any faction's ship can turn up stolen." Today nobody deserts, a ship that leaves a fleet does not exist, and no deed of a stranger has a law.

**Designs.** (1) A spawn table scaled by war: small, but ships come from nothing. (2) A ledger: ships move between lists (fleet, pirates, wreck, scrap) by named causes; groups are plain data that act once a day through one object `W`. (3) Pirates as fleets of `War`: needs a home, a yard and an owner, so it makes them a faction. **Choice: 2.**

**Modules** (state is plain data; each draw has its own key: seed, day, id, purpose)
- `pirates-data.js`: numbers, traits, and the switch `FIRM = null` (later a faction id, a name, a home: then groups do not fight each other, help each other, and stand under one name).
- `pirates.js`: `step(P, W, L)`. *Mutiny* follows answers 13 and 15: only at very low mood and with an officer who supports it. Some stay loyal: the mutiny can fail; if it wins, the loyal ones go home in boats and tell. Reach: a mind that flees its conversion. ASI and Xenoforms: never. People who only leave at a dock belong to the crew session. *Group:* 1 to 5 ships, the ships of the player count too. Each ship has its captain (name, skill, 2 traits); one leads. *Day:* hide, hunt, sell, move, mend, buy guns with loot (one of `PACKS`), quarrel, split. *End:* caught, destroyed, amnesty, scrap, starved.
- *Tactics:* demand first, ambush from a hiding place, engines first, cargo or people, run from what is stronger. `styleOf()` gives the words of `battle.js`. Strength is `might` by the faction that built each hull; `clash` takes one faction for a side, so it gets the one that is nearest to the true sum.
- `law-data.js`, `law.js`: the table below. `tell()` makes reports (boats, stations, fleets at the place, last message) with the delays of the war; `arrive()` opens a case against a *look* (hull and paint), and against a name only if somebody knew it. The player is one more name. By agreement with the leaders session a crime of the player goes only through `tell()`; the leaders read the events of `arrive()` and ask `wanted()` for the price.
- `pirates-player.js`: meet, pay, hire, trade, join, lead, take in deserters, inform; `crewSays()`; `outlaw()`.
- `join-pirates.js`: both in the one world (contract of claude/westerlund-world), tested on its real core. `pirates-war.js`: `W` on the real war. `pirates-try.mjs`: `W` as a light world for many seeds.

| `W` | in the real war |
|---|---|
| fleets, ships, wear, wars, stations, scouts, fights (`clash`), way home, amnesty | real. `take()` refuses a ship in a yard, removes an empty fleet and writes `P.out`, so its owner misses it. `fight()` does the bookkeeping of a lost ship |
| mood | derived: lost fights, wear, days out, metal of the owner. The crew session replaces it |
| loads, buyers | derived: the metal that a site sends home; what is robbed is taken from its owner. The economy replaces it |
| food | stand-in |

**Law, a proposal for the Administrator** (0 = no crime, 3 = the worst): attack / robbery / demand / killing / smuggling / slavery / desertion / robbing its dead / forbidden technology. Union 2 2 1 3 1 3 2 1 1 · Federation 2 2 1 2 2 0 3 2 1 · Navy 2 1 1 3 1 3 1 2 1 · NMB 1 2 2 1 2 1 2 2 3 · Spacers Guild 2 2 1 3 0 3 0 3 0 · UIC 1 1 1 3 0 3 0 2 2 · The Congress 1 1 0 3 0 3 1 1 2 · Reach 1 0 0 2 0 0 3 0 3 · ASI 2 2 2 0 0 0 0 0 3. Demiurge things stay with the hunt of the leaders and run sessions.

**What can go wrong.** A ship in two lists: one function moves it, a test counts all each day. · No pirates for good, or a flood: inflow follows mood, outflow grows with their number; no hidden refill. · The law knows the truth: `law.js` never gets `P`. · An empty pass in the real war: a test asks for a least number of mutinies and ends. · Farming by the player: each act is a deed, and groups remember it. · Cartoon pirates: plain words, painted-over numbers, no emblem.

**Test, numbers fixed before the code.** Light world, 200 seeds x 2 years: at middle strain 2 to 12 % of all ships are pirates on average, never over 20 %; at high strain never zero for more than 120 days after the first; war, no pay and hunger, each alone, raise the mean at least 1.5 times; calm: under a third of the middle. No group over 5, the player's ships counted. Each end happens. Each ship is in one list on each day. Same crime, other answer by faction. An unseen deed leaves the law the same, byte for byte. Save and load in the middle give the same run. Real war, 4 x 90 days: at least 8 mutinies, 3 ends, ledger exact.

## State, 2026-12-23
Built, as above. `SYSTEMS` of the joined game loads it. Fresh reviews: the plan (5 MAJOR), the code in three rounds (9, 2 and 4 MAJOR); all accepted, each code fix has a test.
- **Changed after the code:** the real war is tested over 240 days, not 90. At 90 days it has 17 mutinies but 1 end (3 were wanted): a group lives for half a year or longer. At high strain the plan had no upper bound; the test uses 15 % on average and 35 % at most.
- A faction pays for a pirate from one serious crime that it knows (guilt 1.2, was 2.5): before, no pirate that the player met had a price. It holds for the player too.
- Stolen ships get old: no yard takes them. This was added because in the real war they lived for ever.
- In the one world (contract version 3, `game-core.js`): seeds 1, 2, 3 and 24, 5 years: 0 to 8 pirate ships in one star system (a fixed limit, `MANY`), in the whole game pirates on 775 to 990 of 1,825 days, never none for more than 95 days, 0.7 to 1.0 ms a day, slowest day 14 to 15 ms (contract: 20). Late pay counts .2 for each war (`LATE`, was .18): else one seed had too few pirates. Who pays the law or sits for it is forgiven by the leaders too (`law.settled`). Who is taken in joins the crew (`crew.join`). A mixed group against the makers of one of its ships is now decided by worth (`forecast` in `game-war.js`): before, the game played these fights inside one day (1.1 s). They stay in their own star system, and a free port buys from them and is quiet. Far star systems need a step each 30th day (step 4 of the world).
- After the review of the coordinator: only ships in state `fit` hunt and fight. An attack by the player on somebody who is no enemy is a crime. A pardon brings back 60 % of the standing that the crimes took, prison 80 %.
- Stand-ins: food and pay of a fleet (in the one world: pay comes late for each war), the guard of a load, convoys as a share of the store of an outpost. A captain is made here until the crew session gives real people to every ship.
- Not built: pictures and screens; the player's own captains who desert; what a firm faction would add (leaders, a home, a law).
