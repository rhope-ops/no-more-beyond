# Plan: pirates, law and crime (ordered by the Maintainer, 2026-12-23; pure modules, no pictures)

**Outcome.** Crews desert real fleets with their real ship, live as small groups of pirates, and end. Each faction judges crimes by its own law, and only what it knows. The player can fight, pay, hire, join or lead them. Done = the tests below pass over many seeds, in a light world and in the real war of `intel-run.js`.

**Problem.** "Pirates are not a faction: any faction's ship can turn up stolen." Today nobody deserts, a ship that leaves a fleet does not exist, and no deed has a law or a witness.

**Designs, simplest first**
1. A spawn table: every N days a group appears, scaled by war. Small, but ships come from nothing, and a victory changes nothing. Against the order.
2. A ledger of ships with two rates: ships move between lists (fleet, pirates, wreck, sold), driven by named causes. Groups are plain data with a leader; each acts once a day through one object `W` (the world port). Law is a second module that reads reports only.
3. Pirates as more fleets of the war (`War.fleets`, an own faction id). Reuses hunts and scouts, but the war needs a home, a yard, a purse and an owner for each fleet, and it would make them a faction.
**Choice: 2.** Every ship has a past, thousands of days run in seconds, the war file stays as it is, and the joined game or the economy replaces one function of `W` at a time.

**Modules** (all state is plain data, so a run can save it; each draw has its own key: seed, day, id, purpose)
- `pirates-data.js`: numbers, traits, tactics, and the switch `FIRM = null` (later: a faction id, a name, a home; then groups help each other and have a standing. Nothing else changes).
- `pirates.js`: `step(P, W, L)`. *Desert:* strain of a ship = no pay, low mood, lost battles, hunger, days from home, conversion (Reach), each 0 to 1; the chance is steep above a threshold, so a content fleet loses nobody. ASI and Xenoforms never. The same ship object leaves the fleet with its wear, packs and people. *Group:* 1 to 5 ships, one leader (name, kind, skill, 2 traits). Lone ships look for a group nearby. *Day:* hide, hunt, sell, move, repair with loot, quarrel (shares, losses, traits), split. *End:* caught, destroyed, amnesty (home to a fleet), sold for scrap, starved out, hired.
- *Tactics* follow the real strength (`might`) and the believed one of the prey: threat first (most take a payment), ambush from a hiding place, engines first, take cargo or people, run from anything stronger. `styleOf()` gives the plan words of `battle.js` for a fight by hand.
- `law-data.js`, `law.js`: nine crimes x factions: how grave, only in own space or against own people everywhere, punishment, bounty, price of a pardon, how long it is remembered. `deed()` gives the truth to nobody; `witness()` makes reports with a delay by hops, relay and pods as in the war; `arrive()` opens a case against a *look* (ship and paint), and a name only if somebody knew it. A repaint breaks that link until somebody recognises the ship. Bounties send real fleets. `opinion()`: what others think of it.
- `pirates-player.js`: what the player can do with a group and what it costs, deserters as crew, outlaw state, `crewSays()`: opinion of each crew member from faction, traits and the deed.
- `pirates-world.js`: `W` on the real war. `pirates-try.mjs`: `W` as a small stand-in for tests (fleets with pay, mood, hunger; traffic with real cargo; yards that build from metal).

**What can go wrong**
- Ships from nothing or in two lists. One function `move()` changes the list; a test counts every id each day.
- They die out for good or flood. Inflow follows strain; outflow grows with their number (less prey each, more bounties). No hidden refill: in a rich peace there may be none for a year, and they come back with the next hard war.
- The law knows the truth. `law.js` has no access to `P`; test: an unseen deed leaves its state byte for byte the same.
- The war changes for tests that exist: no edit in `intel-run.js`; without a call to `step()` a war is the same.
- Too slow: a real fight (`clash`, about 0.1 s) only where a fleet meets a group; robbery of a hauler is a rule, not a battle.
- Goods from nothing: loot leaves the hauler, the sale goes through `W.sell()` (economy later).
- Cartoon pirates: words, names and paint are plain: painted-over numbers, no emblem, no costume.
- Farming by the player (hire, betray, take the bounty): each act is a deed, and the group and the law remember it.

**Test** (`pirates.test.mjs`, `law.test.mjs`): 200 seeds x 3 years in the light world, 4 real wars x 120 days. War, no pay and hunger each raise the number alone; peace with pay lowers it. No group above 5; share of all ships stays under a bound; after zero they return when strain returns. Each end happens. Every ship id is in one list on every day. Same crime, different answer in the Reach, The Congress, ASI, Spacers and Union. Unseen = unknown. Save and load in the middle give the same run.
