# Plan: faction leaders (ordered by the Maintainer, 2026-12-23)

**Outcome.** Each faction has leaders with names, values, aims and memory. They judge the player only by what they know, open or close things, can be reached in the way of their faction, and the player can become one of them where that is possible. Done: the tests below pass over many seeds, in the stand-in and in the real war of `intel-run.js`.

**Problem.** Today a faction has one fixed list of enemies (`WAR`) and no person. No deed of the player has a witness, a memory or a price, and nobody can stop a war.

**Designs**
1. One number for each faction, with thresholds. Simple, but an emperor, four families and an assembly would be the same thing with other words, and "who knows it" has no place.
2. Leaders as plain data, one table for each faction (seats, values, contact, path, gates) and a small set of functions for each form of rule. The player's deeds are facts; each faction gets news of them through the present rules of intelligence (eyes, `spot()`, hops, sharing). Opinion is worked out from the news that a leader has.
3. Leaders as agents that plan (search over treaties, plots, elections). Rich, but slow, hard to test, and the player cannot read why.

**Choice: 2.** The Maintainer can change a row without code, each form of rule has its own code for succession and decision, and each opinion can name its reasons.

**Shape** (pure, no three.js; one state object `C` of plain data, so that a run can save it)
- `leaders-data.js`: the table of the decisions file as data (approved by the Maintainer, 2026-12-23, relayed by the coordinator).
- `leaders.js`: people from a seed, relations, time: elections with terms, an emperor with court and heirs, four families, retiring admirals, a board with shares, chosen peers, voting minds, oldest pilots, one mind. Policy of a faction = its form of rule applied to the leaders of today.
- `leaders-know.js`: `deed(C, war, {...})` writes the truth; `news()` decides who saw it and on which day it is home. Opinion = nature + sum of known deeds x values x fade + known power. `open(C, f, what)` gives yes or no, who decides and why.
- `leaders-talk.js`: reach, audience, ask, offer, promise. `leaders-rise.js`: ways to leadership and decrees. Each faction has its own campaign, so the player has an own faction (`C.me.of`) and can lead that one or another one. Campaign: one way for each faction, its quest line with certain choices (written by the session of claude/westerlund-campaigns); it calls `seat()`. Sandbox: several routes for each faction (election, money, force, marriage or adoption, service, coup, discovery: what fits). Xenoforms: none. ASI: none for others; a player who is a splinter of the ASI can take its place or stay apart as an equal (one switch, `SPLINTER`, an assumption of the coordinator). `leaders-war.js`: treaties, betrayal, vassals, the Demiurge hunt; it sets `war.foes`.
- Others: names and traits come through one function (`C` keeps the result), stand-in until the crew session pushes. Hooks in `intel-run.js`: `staff()`, `hunts()` and `choose()` read `F[f].orders` over `STYLE` (peace, likes, sizes, courage; `watch` = whom to plan against when there is no enemy), and `choose()` leaves a pair alone that is in `war.keeps` (a treaty that still holds). Foes are always set on both sides. Without orders the log stays byte for byte the same.
- The player is never in `war.foes` (`fight()` cannot run that ship). A hunt is an order that the run reads: `hunts(C)`. A faction that has the thing goes into `war.foes`.
- Ways of a witness, each with its delay, as in `ways()`, `watch()` and `trade()`: station or probe (same day), a fleet at the place (its way home), survivors (way home), pod (8 days and the way), last message (1 day, weak), a caught pod (the enemy learns), shared by the Navy and the UIC (next day), an alliance (2 days), sold by the Spacers (each ninth day, weaker), told by the player.
- Respect, fear and envy are three numbers, not one. Each route has a price, a rival with a name and duties of the office. `seat(C, f, proof)`: campaign only, needs the binding choices of the line; the sandbox uses routes only.
- A vassal pays metal, gets its lord's enemies, and does not raid alone; `site.own` does not change.

**What can go wrong**
- A leak: a leader reacts to the truth. Only `news()` reads the truth; all other code reads news. The truth is in `C.truth`, apart from the rest.
- Chance moves when an unseen deed happens. No shared dice: each draw has its own key (seed, day, person, purpose).
- A path by accident. Each step is an act that the player confirms after the price is shown; a deed alone never takes a step.
- A path that cannot end (an emperor who never dies, no free seat). Each path has a second way, and a test plays it in each seed.
- All factions like or hate the same player. Test: seven ways to play, and the standing must differ by faction.
- Peace ends the living war. Test: wars without the Reach go on in most seeds. The Reach signs nothing (data, an assumption); a player who leads it chooses whom it hunts first.
- The hunt makes the game unplayable. It starts only with knowledge, and its form is data (`HUNT`), also whether giving the thing away ends it (not confirmed).

**Test** (`leaders*.test.mjs`): 200 seeds with the stand-in; the real war with 3 seeds and 120 days (a year takes 20 s). Different play, different standing; each sandbox route finished in each seed by a player who works for it, never by one who does not confirm, and never by one who confirms everything but has not earned it; in the campaign only the quest line with the right choices works; no leader has a memory without a witness; an unseen deed leaves leaders, news and gates the same; a dead leader changes policy; a decree changes `war.foes` and the real war obeys; a broken promise costs; save and load of `C` give the same leaders. Campaign: own faction, another one (No More Beyond to UIC), routes shut and open again after "stay", both values of `SPLINTER`.

## Part 2: politics inside each faction (the Maintainer's list, 2026-12-23: "politics (internal and external)", relayed by the coordinator)

**Outcome.** Each faction has two to four sides that want different things, rise and fall, and pull the policy. The player can back one, set two against each other, or become their victim; in office the player has the same sides below. Done: the tests below pass.

**Problem.** Leaders have values, but nobody stands behind them, so a death changes policy by luck and a rule has no pressure from below.

**Designs.** (1) Labels on leaders only: cheap, but nothing rises or falls. (2) Sides as data with one number, strength (sum 1 in each faction); leaders belong to a side, and strength weighs in votes, successions and policy. (3) Sides with own people, money and plans: a second system, against the order. **Choice: 2.**

**Shape** (`leaders-sides.js`; table `SIDES` in `leaders-data.js`, all names a proposal; state `C.sides[f][side]` = strength, plain numbers with sum 1)
- Sides: Union parties (Order, Homes, Open Hand), Federation (the Sword, the Purse, the Old Houses), the four families themselves, Navy (Shield, Envoys), No More Beyond departments (Salvage, Security, Trade), UIC (Archive, Wards), The Congress (Openers, Keepers), the Reach (Hungry, Devout), the ASI (none: one mind). `person()` gives a new leader the side by chance, weighted by strength, and mixes its values in. Births are counted for each faction, so one faction cannot move the luck of another.
- What feeds a side, and from where: own losses and own victories (`known` events of the war, in `losses()`), treaties and wars of the own faction (`C.ties`, `war.foes`), and the player's deeds that are in `C.news[f]`. Nothing else.
- What strength changes, by form: assembly, peers, admirals: who gets the next free seat. Throne: which heir the court backs. Families: weight in the common policy, and who follows a head; all four must still agree. Board: which departments fill a seat; shares still decide. Minds: strength of a new mind. Reach: only the values inside; outward it stays one voice.
- The player: `back()` with money raises a side at once and is secret; opinions and counter-moves need news of it (it comes out by chance, as a deed `backed`). `expose()` needs a known deed. `incite()` lowers two sides and costs both.
- One system: `harm`, `RIVAL`, `buyOff` and `plot` stay as the only counters; the harmed side feeds `harm`, and `plot` becomes `unrest` for each form of rule. Exceptions without unrest: ASI and `apart`.

**What can go wrong.** A side wins for good: strength has a floor of .1 and a pull to the middle. More changes of leaders break offices that are held: the two-year test and the test of the living war run again.

**Test.** Paired games with the same seed: with backing the side is stronger by at least .1 and gets more of the next free seats, in each faction; secret backing changes no opinion until it is out; a change in one faction leaves the leaders of the others the same; the harmed side acts against the player; in office, who angers the strong side falls and who balances holds two years.

## State (2026-12-23)

- Built: part 1 (`leaders.js`, `leaders-know.js`, `leaders-talk.js`, `leaders-rise.js`, `leaders-war.js`) and part 2 (`leaders-sides.js`). Tables: `leaders-data.js`. Tests: `leaders*.test.mjs`; `LEADERS_SEEDS=200` for the long run.
- Other than planned: `expose()` needs proof that the player pays for (`dig()`), not a known deed. `conf` below .3 is blamed on nobody. Vassals follow their lord each day.
- Seams that are agreed: rescue and law send facts to `report()`; the law of the pirates session gives the price on the player (`source.wanted`) and takes a pardon (`source.pardon`); the run session reads `hunts(C)` and decides what the hunters do; the campaigns session calls `questStep()` and `seat()`.
- `join-leaders.js` joins the leaders to the one world (contract version 2): the standing of the player, treaties, hunts, offices, and leaders as people. The world session adds its line to `game-systems.js`.
- Open: the war of the world does not read `x.ask("leaders", "orders", { f })` yet, so an order about raids or yards has no effect there; names and traits of the crew session (`source.person`); a screen. All numbers are samples.

## Part 3: who holds the gates (the Maintainer, 2026-12-23: "gates only way between stars, yes"; "its why factions fight to control them")

**Outcome.** The holder of a gate decides who passes and for how much, by the word of its leaders. Gates are matters of decrees, treaties and war aims. Done: the tests below pass in the stand-in, and in the world as soon as it has gates with a holder.

**Problem.** Today a gate has no owner, a war has no aim, and a peace says nothing about a way through.

**Designs.** (1) The war system decides by standing alone (friends free, neutrals pay, enemies not): simple, but no leader, side or treaty has a say. (2) A small rule for each gate, set by the leaders of its holder; one question answers for all: may this one pass, and what does it cost. (3) Bargains over each gate one by one, as a market: rich, but nobody can read it. **Choice: 2, with (1) as the rule when no leader has said more.**

**Shape** (`leaders-gates.js`, table `GATES` in `leaders-data.js`, state `C.gates[id]` = { own, link, toll, shut: [factions, or 'me'], since }; `own` is read from the world each day)
- The gate has the form of the world session: a place with `own` and `link`. A raid on its fort changes the holder; these rules never do that.
- `pass(C, id, who, { with })` gives { ok, toll, why, by }. Own people, allies, a vassal and its lord, and who has a right of passage: free. At war, or shut by name: no. Others: the toll. The Demiurge hunt: hunters shut their gates to the player when they know.
- Toll and closing come from the policy of the holder: profit raises the toll, openness lowers it, weariness and fear close. Sides differ: The Purse and Trade want traffic, The Sword and Security want gates shut and new ones. Both feed `taste()` and unrest.
- Treaties: a right of passage is a clause (`C.passage[pair]`). An alliance has it; a peace can bring it, and the side that wants it more pays for it. Closing a gate to somebody with that right is a breach, as a broken treaty.
- War aims: a war can name a gate (`C.aims[pair]`). It is chosen when a faction has no gate of its own, or few, or one is shut to it. When the attacker holds it, or after a year without success, its will to peace rises. The war system reads aims and blockades from `orders`: { aims: [gate], block: [gate] }.
- Decrees of the player in office: toll, shut, let in, passage, aim, blockade. The present votes hold for them. A question to a leader: `passage` for the player, for a time.
- Money: a toll goes through `x.pay` from the one who passes to the holder. Who cannot pay gets a debt in `C.debts` (one for each faction, as now).

**What can go wrong**
- The player is locked in. Then these ways stay: a toll as a debt, a question to any leader who answers calls, the two ways of the world plan (slip through, work in the port). Test: with all gates shut to the player, at least one of the first two is open in each game, or the system has a port that is not at war with the player.
- All gates shut for all, and the economy stops: a holder shuts only to enemies and to names, never to everybody.
- War without end over one gate: an aim ends after a year, and the same pair takes it up again only after another year.
- A leak: a gate reacts to the player by what its holder knows (`C.sees`, news), not by the truth.
- The world has no gate with a holder yet (its step 2): the rules run in a stand-in with 6 gates, and the adapter gives an empty list until then.

**Test.** 40 games: the holder's people and friends pass free, enemies do not; the mean toll is higher under leaders who love profit; a new holder brings its own rule on the same day; a breach of passage counts as a betrayal; wars with an aim end more often in the year in which the aim is reached; no player is locked in; the save stays under 100 KB with 60 gates.
