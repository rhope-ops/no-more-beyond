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

## Part 3: who holds the gates (the Maintainer, 2026-12-23: "gates only way between stars, yes"; "its why factions fight to control them")

**Outcome.** The holder of a gate decides who passes and for how much, by the word of its leaders. Gates are matters of decrees, treaties and war aims. Done: the tests below pass in the stand-in, and in the world as soon as it has gates with a holder.

**Problem.** Today a gate has no owner, a war has no aim, and a peace says nothing about a way through.

**Designs.** (1) The war system decides by standing alone (friends free, neutrals pay, enemies not): simple, but no leader, side or treaty has a say. (2) A small rule for each gate, set by the leaders of its holder; one question answers for all: may this one pass, and what does it cost. (3) Bargains over each gate one by one, as a market: rich, but nobody can read it. **Choice: 2, with (1) as the rule when no leader has said more.**

**Shape** (`leaders-gates.js`, table `GATE` in `leaders-data.js`, state `C.gates[id]` = only what differs from the usual rule: { toll, shut: [names], since })
- The gate has the form of the world session: a place with `own` and `link`. Raids and forts change the holder in the world; these rules only read `own`. A new holder starts with its usual rule.
- `pass(C, war, from, to, who)` gives { ok, toll, why, by }. The holder of the far end `to` decides, and there is one toll. A gate without a holder is free. A blockade is a fleet at the near end: it stops exits there, and it is the work of the war, not of this answer.
- In this order: 1 the own people: free. 2 war: no. For the player "war" is a faction that hunts the player now (`hunts(C)`), or a stance below the row `pass` of the gate table. 3 shut by name: no. 4 a right of passage, an ally, a vassal or its lord: free. 5 all others: the toll.
- **Assumption, not approved: a toll.** The decision of 2026-12-22 calls gates free; the world plan asks the Maintainer (its question 2). So the toll is one switch, `GATE.toll`; off means free for all who may pass.
- The usual toll follows the policy of the holder: profit raises it, openness lowers it. Small numbers, so that a trip still pays.
- Treaties: a right of passage is an own list (`C.passage[pair]` = until day). An alliance has it. It ends with `war` and `free`. Shutting a gate to somebody with that right is a breach: trust falls in all factions as in `turn()`, but no war starts (the loss of trust becomes a function of its own).
- Decrees: `toll`, `shut`, `admit`, `passage`; the 10 days of rest count for each gate; rows in `taste()` (The Purse and Trade like traffic, The Sword and Security like shut gates) and in `vote()`. A question to a leader: `passage`, for the player and for a time.
- A toll that the player cannot pay goes on `C.debts[f]`: the sum grows, the day stays; a new debt gets 180 days.
- Second step, when the war of the world reads `orders`: aims (a war names a gate; when it is taken, or after a year, the will to peace rises) and blockades, both worked out from `C` each day.

**What can go wrong**
- The player is locked in by all. Then the world gives a port with work and an attempt to slip through; here a leader must be able to say yes to `passage`. So a leader who holds a gate always answers a call about passage, for a price, except the Reach and hunters.
- Nobody can pass and trade stops: `shut` takes names only, never everybody.
- A leak: a gate knows the player by `C.sees` and news, as each other door.
- 24 star systems have up to 96 gates: only differences are saved.

**Test.** 40 games in a stand-in with 12 gates: own people, friends and rights pass free, enemies and hunters do not; the toll is higher under leaders who love profit (paired seeds, same gate, other leaders); a new holder has its own rule on the same day; a breach costs trust and starts no war; one debt for each faction; a player whom all hate can still buy a passage in each game from at least one holder; the save stays under 100 KB with 96 gates. In the world: the adapter answers `pass`, with an empty list as long as no gate has a holder.

## Part 4: the leaders and the kilo structures (the Maintainer, 2026-12-23: "their primary goal is to accumulate enough resources to do so")

**Outcome.** The structure of a faction is the first aim of its leaders. How much they give to it, whom they help, whom they fear and what the player in office orders follow from who rules and which side is strong. Done: the tests below pass in a stand-in, and in the world as soon as `join-kilo.js` runs.

**Problem.** The kilo session (plan 1f6bde3) owns goods, stages, the run, strikes, thefts and the ally of the Spacers. It has no person in it: a careful Assembly and a hungry Emperor would build in the same way.

**Designs.** (1) Nothing: the structure takes all that lies above the reserve. (2) One small answer for each faction, worked out from policy, sides and news: how much, against whom, with whom. (3) The leaders plan the whole race. **Choice: 2.** (3) would be a second owner of strikes.

**Shape** (`leaders-kilo.js`, table `KILO`; state `C.kilo`: structures with builder, holder, stage and who was told; ally of the Spacers; shares; quarrels; orders). Repaired after a fresh review (6 MAJOR, all taken in).
- `x.ask('leaders', 'kilo', { f })` gives { will, spare, aim, shares, by }. will, .4 to 1: the part of what lies above the reserve that goes in. Each faction has a motive of its own (the Federation: glory; the company: profit; the UIC: openness …): a leader with more of it than the faction has on average gives more. A tired faction gives less, a side that wants the goods for something else gives less, a rival that is ahead gives more. A builder with no leader system uses 1.
- spare: allies, vassals, its lord, partners in a share, and partners in a peace when its leaders have honour. aim: whose structure it wants to break or take first. It is a wish: who strikes whom stays with the kilo session. The ASI spares nobody; when it takes from a partner, that is a betrayal and a war.
- What a faction knows of others: stage 3 and later is seen by everybody; stages 1 and 2 only when the kilo session says who was told (`kilo.rumour`). They never go into the log, which the player can read.
- Fear: who has no share in a structure that runs (or nearly runs) makes no NEW alliance with its holder so easily (at most .2). It never breaks a treaty: most treaties stand less than .2 above the line where they break. The UIC is feared by nobody, because its results are public.
- Quarrels: who holds what a structure lacks and does not sell is less of a friend (.1), who sells is more of one. It counts between those without a treaty only. A strike or a theft by somebody who is known is a push that fades, and between partners a betrayal.
- `share`: two partners share what one structure finds. It is kept apart from the treaty and ends with it. The player in office who takes it back has broken a word: it costs the player trust, and starts no war.
- The sides: a stage feeds the sides that wanted the structure, a fall or a false lead feeds the others and hurts the side in the first seat, which can cost that seat by the way that `rise()` has.
- The Spacers: their choice comes from the kilo session. I sign it as an alliance with a mark: `politics()` leaves it alone, and only this one ends when they choose anew (the treaty from before comes back). The answer gives `likes`, without the bonus of the alliance, so that the choice cannot lock itself. No mark when they are vassals, at war with that faction, or led by the player; a faction that the player leads gets an offer.
- Decrees: `works` (0 to 1; more than the leaders want makes unrest, less than they want too, again each 30 days), `share`, `spare`.
- The player's acts at a structure are deeds, said one time (`kilo.deed`). A find brings no hunt.

**What can go wrong**
- Two owners of one fact: `will` is a wish, the goods stay with the kilo session.
- `will` can only slow the race: the mean over factions and seeds is .8 or more, and both sessions tune their numbers together, with my answer on.
- Mass wars: the count of wars and treaties with and without structures is a test.

**Test.** Paired seeds: other leaders, other `will`; the mean; the count of wars with it on and off; fear with and without a share; an early stage that nobody was told changes nothing for others; the choice of the Spacers changes and leaves no trace; unrest above and below; strengths of the sides stay numbers; save and load.

## Part 5: news in the hands of the player (the Maintainer, 2026-12-23: "intelligence must be passed back to a faction … they're blind … selling or giving it to another faction might yield rewards")

**Outcome.** A faction knows only what its own people saw or what somebody told it, and to tell, sell or keep is a choice with a price each way. Done: tests over 20 seeds and more; no path gives credits, trust, rank or a bounty for a deed that nobody told; each choice is the best one in some measured case.
**Problem.** `news()` sends each deed "for" a faction home by itself (`t.for`, line "the player reports what was done for them"). Checked by reading: this is the only path that needs no witness, no public word and no party. Stations, probes and fleets of a faction are its own people; allies, the Navy and the UIC share what they saw; a victim with survivors tells its own side.
**Designs.** (1) Only delete that line: blind, but nothing to decide. (2) A list of news items; an item is told to a faction by an act, and goes in as a normal report (`arrive()`), so opinion, promises, routes and hunts work as they are. (3) News as goods on a market. **Choice: 2.** (3) makes a pump.
**Shape** (`leaders-news.js`, table `NEWS`, state `C.hand`, 60 items at most, the least worth goes first)
1. Item: { id, d, kind, about, ref, place, size, proof, told: { f: day }, kept: { f: day } }. Kinds: kill, module, drawing, find, place, fleet, xeno, demi. proof 0 to 1: a record of the own guns .7, a witness .8, a wreck or a module 1. A deed makes its item; other systems make items by events (`module.saved`, `lesson`, `find`, `demi.found`, `report` to the player).
2. worth(f, item) = base of the kind x size x proof x half after some days x (what f knows already: nothing left) x .7 for each other faction that knows x how much f wants it (a kill of its enemy, a fleet of its enemy) x .8 for each item that f bought in 30 days. A drawing asks the research session for its worth.
3. Acts, at a port of f or in an audience: `report` (own faction or employer: 40 % of the worth and trust), `sell` (all of it, little trust), `give` (no money, most trust). Each item goes to each faction one time. The deed itself then counts by the reasons that exist: who hates the victim is glad, a friend of the victim is not.
4. Leave out or lie: `part` leaves the ref or the place out (half the worth, the rest stays in hand); `claim` makes a kill larger or gives it another victim (more pay). Each has a chance to come out, more when f gets its own report of the same deed. A lie that is found is the deed `broke`.
5. Why keep: a lead (nobody else learns the drawing or empties the find), no blame for a deed against a friend, a better price from a rival, and no order: a leader who hears of a module, a Xenoform or a Demiurge thing can want it handed over in 30 days; to refuse costs trust. Why report: pay, trust, the steps of an office that count known deeds, and the faction acts: `news.passed` { id, kind, ref, about, place, to, how, credits } goes to research and war.
6. How it comes out that the player kept something: crew who talk (the crew session decides who and when, and says `crew.told { person, to, item }`; it asks `kept { f }` for what is there to tell), spies (a small chance each 30 days), a buyer who tells (its allies, or by its nature). Then f learns the item and the new deed `withheld`, as large as the item mattered to f. Only a faction to which the player belongs or that has the player in its pay can blame for it. A sale to its enemy is worse (`sell`).
7. The view shows for each item: age, proof, who knows it as far as the player can know, a rough price of who is here. Never what a faction knows from its own people: a price of 0 says "we know that".
8. Tests that play for a faction report at its port: the helper does it with the act, not the rules.
**Factions among each other (after that):** the same worth decides what a faction sells or keeps from another; today they share all.
**What can go wrong.** A pump by many small kills: one bounty for each kill, .8 for each more, and size by the worth of the ship. The routes to office become too slow: measured before and after, `pace` test. A save over 100 KB: 60 items of about 150 bytes. A double count: a deed that f knows from its own people brings no pay and no second opinion, because the key is the same.
**Test.** Nothing told: standing, money, doors and routes equal to a game without the deed, unless a witness was there. Report, sell, give, keep: each wins in one case. Nothing twice. 200 random chains bring no more than the sum of the worths. Kept news comes out in some seeds, and costs more when it mattered more. Save and load.

## State (2026-12-23)

- Built: part 1 (`leaders.js`, `leaders-know.js`, `leaders-talk.js`, `leaders-rise.js`, `leaders-war.js`) and part 2 (`leaders-sides.js`). Tables: `leaders-data.js`. Tests: `leaders*.test.mjs`; `LEADERS_SEEDS=200` for the long run.
- Other than planned: `expose()` needs proof that the player pays for (`dig()`), not a known deed. `conf` below .3 is blamed on nobody. Vassals follow their lord each day.
- Seams that are agreed: rescue and law send facts to `report()`; the law of the pirates session gives the price on the player (`source.wanted`) and takes a pardon (`source.pardon`); the run session reads `hunts(C)` and decides what the hunters do; the campaigns session calls `questStep()` and `seat()`.
- `join-leaders.js` joins the leaders to the one world (contract version 2): the standing of the player, treaties, hunts, offices, and leaders as people. The world session adds its line to `game-systems.js`.
- Open: the war of the world does not read `x.ask("leaders", "orders", { f })` yet, so an order about raids or yards has no effect there; names and traits of the crew session (`source.person`); a screen. All numbers are samples.
- Part 4 is built (`leaders-kilo.js`), against a stand-in: `join-kilo.js` is not there yet. It hears `kilo.stage | rumour | hit | taken | fall | lead | find | lacks | ally | deed` (fields: top of `leaders-kilo.js`).
- Part 3, first step, is built: `leaders-gates.js` (pass, toll, shut, passage, decrees). A toll is NOT approved: one switch, `GATE.toll`. Not built: war aims and blockades (they wait for a war that reads `orders`). Built as recommended and not decided: `PACE` (an office takes about twice as long as before), `SPLINTER`, no treaty with the Reach.
