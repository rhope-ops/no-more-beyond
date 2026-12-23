# Plan: pirates, law and crime (ordered by the Maintainer, 2026-12-23; pure modules, no pictures)

Status: reviewed on 2026-12-23 (5 MAJOR, 7 MINOR, all accepted, worked into this text).

**Outcome.** Crews desert real fleets with their real ship, live as small groups of pirates, and end. Each faction judges crimes by its own law, and only what it knows. The player can fight, pay, hire, join or lead them. Done = the tests below pass.

**Problem.** "Any faction's ship can turn up stolen." Today nobody deserts, a ship that leaves a fleet does not exist, and no deed of a stranger has a law.

**Designs.** (1) A spawn table scaled by war: small, but ships come from nothing. (2) A ledger: ships move between lists (fleet, pirates, wreck, scrap) by named causes; groups are plain data that act once a day through one object `W`. (3) Pirates as fleets of `War`: needs a home, a yard and an owner, so it makes them a faction. **Choice: 2.**

**Modules** (state is plain data; each draw has its own key: seed, day, id, purpose)
- `pirates-data.js`: numbers, traits, and the switch `FIRM = null` (later a faction id, a name, a home: then groups do not fight each other, help each other, and stand under one name).
- `pirates.js`: `step(P, W, L)`. *Mutiny* follows answers 13 and 15: only at very low mood and with an officer who supports it. Some stay loyal: the mutiny can fail; if it wins, the loyal ones go home in boats and tell. Reach: a mind that flees its conversion. ASI and Xenoforms: never. People who only leave at a dock belong to the crew session. *Group:* 1 to 5 ships, the ships of the player count too. Each ship has its captain (name, skill, 2 traits); one leads. *Day:* hide, hunt, sell, move, mend, buy guns with loot (one of `PACKS`), quarrel, split. *End:* caught, destroyed, amnesty, scrap, starved.
- *Tactics:* demand first, ambush from a hiding place, engines first, cargo or people, run from what is stronger. `styleOf()` gives the words of `battle.js`. Strength is `might` by the faction that built each hull; `clash` takes one faction for a side, so it gets the one that is nearest to the true sum.
- `law-data.js`, `law.js`: the table below. `tell()` makes reports (boats, stations, fleets at the place, last message) with the delays of the war; `arrive()` opens a case against a *look* (hull and paint), and against a name only if somebody knew it. For the player no second witness: `fromNews(L, C)` reads `C.news` of `leaders-know.js`; standing and the bounty on the player stay there, sentence, fine and pardon are here.
- `pirates-player.js`: meet, pay, hire, trade, join, lead, take in deserters, inform; `crewSays()`; `outlaw()`.
- `pirates-war.js`: `W` on the real war. `pirates-try.mjs`: `W` as a light world for many seeds.

| `W` | in the real war |
|---|---|
| fleets, ships, wear, wars, stations, scouts, fights (`clash`), way home, amnesty | real. `take()` refuses a ship in a yard, removes an empty fleet and writes `P.out`, so its owner misses it. `fight()` does the bookkeeping of a lost ship |
| mood | derived: lost fights, wear, days out, metal of the owner. The crew session replaces it |
| loads, buyers | derived: the metal that a site sends home; what is robbed is taken from its owner. The economy replaces it |
| food | stand-in |

**Law, a proposal for the Maintainer** (0 = no crime, 3 = the worst): attack / robbery / demand / killing / smuggling / slavery / desertion / robbing its dead / forbidden technology. Union 2 2 1 3 1 3 2 1 1 · Federation 2 2 1 2 2 0 3 2 1 · Navy 2 1 1 3 1 3 1 2 1 · NMB 1 2 2 1 2 1 2 2 3 · Spacers 2 2 1 3 0 3 0 3 0 · UIC 1 1 1 3 0 3 0 2 2 · Congress 1 1 0 3 0 3 1 1 2 · Reach 1 0 0 2 0 0 3 0 3 · ASI 2 2 2 0 0 0 0 0 3. Demiurge things stay with the hunt of the leaders and run sessions.

**What can go wrong.** A ship in two lists: one function moves it, a test counts all each day. · No pirates for good, or a flood: inflow follows mood, outflow grows with their number; no hidden refill. · The law knows the truth: `law.js` never gets `P`. · An empty pass in the real war: a test asks for a least number of mutinies and ends. · Farming by the player: each act is a deed, and groups remember it. · Cartoon pirates: plain words, painted-over numbers, no emblem.

**Test, numbers fixed before the code.** Light world, 200 seeds x 2 years: at middle strain 2 to 12 % of all ships are pirates on average, never over 20 %; at high strain never zero for more than 120 days after the first; war, no pay and hunger, each alone, raise the mean at least 1.5 times; calm: under a third of the middle. No group over 5, the player's ships counted. Each end happens. Each ship is in one list on each day. Same crime, other answer by faction. An unseen deed leaves the law the same, byte for byte. Save and load in the middle give the same run. Real war, 4 x 90 days: at least 8 mutinies, 3 ends, ledger exact.
