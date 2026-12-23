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

**Shape** (`leaders-sides.js`, table `SIDES` in `leaders-data.js`)
- Sides: Union parties (Order, Homes, Open Hand), Federation (the Sword, the Purse, the Old Houses behind different heirs), the four families, Navy (Shield, Envoys), No More Beyond departments (Salvage, Security, Trade), UIC (Archive, Wards), The Congress (Openers, Keepers), the Reach (Hungry, Devout), the ASI (its own open calculations; no player can back one, except the splinter).
- Each side has values and what feeds it: losses, victories, trade, peace, Xenoform finds, all only from news that is home. Strength moves slowly; a side far down falls out of the seats at the next choice; the one far up tries for the top: vote of no confidence, plot, split of a family council, walk-out.
- The player: `back(C, f, side, { money })`, deeds that a side likes, `expose(C, f, side)` with a known deed as proof, `incite(C, f, a, b)`. All leaders hear of open backing; secret backing can come out. The side that loses by it works against the player (this replaces the lone rival's words, same `harm`).
- In office the player sees the strength of the sides and pays for each decree that a strong side hates: unrest, which replaces the plot of the Federation alone; at 1 the form of rule removes the player in its own way.

**What can go wrong.** Two systems for one thing: so `harm` and `plot` move into this one. A side wins for good: strength has a floor of .1 and a pull to the middle. Leaks: it reads only `C.news`, `C.weary` and own losses.

**Test.** Sides rise and fall in each faction over 40 games and none leads in all; backing raises the backed one and changes the next succession more often than chance; the harmed side acts against the player; a player in office who serves no side falls, one who balances holds two years; unseen backing moves nobody.
