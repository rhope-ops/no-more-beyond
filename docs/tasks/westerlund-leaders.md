# Plan: faction leaders (ordered by the Administrator, 2026-12-23)

**Outcome.** Each faction has leaders with names, values, aims and memory. They judge the player only by what they know, open or close things, can be reached in the way of their faction, and the player can become one of them where that is possible. Done: the tests below pass over many seeds, in the stand-in and in the real war of `intel-run.js`.

**Problem.** Today a faction has one fixed list of enemies (`WAR`) and no person. No deed of the player has a witness, a memory or a price, and nobody can stop a war.

**Designs**
1. One number for each faction, with thresholds. Simple, but an emperor, four families and an assembly would be the same thing with other words, and "who knows it" has no place.
2. Leaders as plain data, one table for each faction (seats, values, contact, path, gates) and a small set of functions for each form of rule. The player's deeds are facts; each faction gets news of them through the present rules of intelligence (eyes, `spot()`, hops, sharing). Opinion is worked out from the news that a leader has.
3. Leaders as agents that plan (search over treaties, plots, elections). Rich, but slow, hard to test, and the player cannot read why.

**Choice: 2.** The Administrator can change a row without code, each form of rule has its own code for succession and decision, and each opinion can name its reasons.

**Shape** (pure, no three.js; one state object `C` of plain data, so that a run can save it)
- `leaders-data.js`: the table of the decisions file as data (approved by the Administrator, 2026-12-23, relayed by the coordinator).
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

## Part 2: politics inside each faction (the Administrator's list, 2026-12-23: "politics (internal and external)", relayed by the coordinator)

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

## Part 3: who holds the gates (the Administrator, 2026-12-23: "gates only way between stars, yes"; "its why factions fight to control them")

**Outcome.** The holder of a gate decides who passes and for how much, by the word of its leaders. Gates are matters of decrees, treaties and war aims. Done: the tests below pass in the stand-in, and in the world as soon as it has gates with a holder.

**Problem.** Today a gate has no owner, a war has no aim, and a peace says nothing about a way through.

**Designs.** (1) The war system decides by standing alone (friends free, neutrals pay, enemies not): simple, but no leader, side or treaty has a say. (2) A small rule for each gate, set by the leaders of its holder; one question answers for all: may this one pass, and what does it cost. (3) Bargains over each gate one by one, as a market: rich, but nobody can read it. **Choice: 2, with (1) as the rule when no leader has said more.**

**Shape** (`leaders-gates.js`, table `GATE` in `leaders-data.js`, state `C.gates[id]` = only what differs from the usual rule: { toll, shut: [names], since })
- The gate has the form of the world session: a place with `own` and `link`. Raids and forts change the holder in the world; these rules only read `own`. A new holder starts with its usual rule.
- `pass(C, war, from, to, who)` gives { ok, toll, why, by }. The holder of the far end `to` decides, and there is one toll. A gate without a holder is free. A blockade is a fleet at the near end: it stops exits there, and it is the work of the war, not of this answer.
- In this order: 1 the own people: free. 2 war: no. For the player "war" is a faction that hunts the player now (`hunts(C)`), or a stance below the row `pass` of the gate table. 3 shut by name: no. 4 a right of passage, an ally, a vassal or its lord: free. 5 all others: the toll.
- **Assumption, not approved: a toll.** The decision of 2026-12-22 calls gates free; the world plan asks the Administrator (its question 2). So the toll is one switch, `GATE.toll`; off means free for all who may pass.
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

## Part 4: the leaders and the kilo structures (the Administrator, 2026-12-23: "their primary goal is to accumulate enough resources to do so")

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

## Part 5: news in the hands of the player (the Administrator, 2026-12-23: "intelligence must be passed back to a faction … they're blind … selling or giving it to another faction might yield rewards")

**Outcome.** A faction knows only what its own people saw or what somebody told it, and to tell, sell or keep is a choice with a price each way. Done: tests over 20 seeds and more; no path gives credits, trust, rank or a bounty for a deed that nobody told; each choice is the best one in some measured case.
**Problem.** A faction gets what it should not: `news()` sends a deed "for" a faction home by itself, the routes read finds from `C.me.found`, and the page pays a prize for each kill (`game-me.js`, not my file: the coordinator is told). And nothing in the world makes an item that the player could tell, sell or keep.
**Designs.** (1) Only delete these lines: blind, but nothing to decide. (2) A list of items; to tell one is an act, and a deed goes in as a normal report (`arrive()`). (3) News as goods on a market: a pump. **Choice: 2**, repaired after a fresh review (12 MAJOR, all taken in), in two steps.

**Step 1** (`leaders-news.js`, table `NEWS` with all numbers; state `C.hand`, 20 items at most, the least worth goes first; `C.visits`)
1. An item: kind (kill, module, drawing, find, place, fleet, xeno), day, about, ref, place, size, who was told, and for a deed its report. Kills and finds come from `deed()`; the rest from events: `module.new`, `lesson`, `news.new` { kind, about, ref, place, size } for all other systems. One item for each subject.
2. Price = base x size x half after some days x how much f wants it (enemy more, friend little) x .25 for each other faction that the player told. A drawing: the price of the research session. A buyer pays 120,000 cr in 30 days at most, and never more than it has: no credit is made. Who knows it already says so after the offer, and pays nothing.
3. `report`, `give`: at a place of f, or in an audience. `sell`: also needs an open dock. Report pays 40 % and trust, sell pays all and little trust, give pays nothing and most trust. Only a deed goes into the files as itself (who hates the victim is glad, its friend is not). News that is sold does not go on to others by itself, and says nothing about the strength of the player.
4. Kept: f can blame when the player belongs to it, had the item on an earlier visit and said nothing. It learns it from crew (`crew.told`) or from a buyer who talks (5 % each 10 days, 15 % when the buyer is a friend of f or sells news). Then: the deed `withheld`, or `sell` when a rival had it first, as large as the item mattered. Both go straight to f, because no witness is needed.
5. `news.passed` goes to research (drawings) and to the war (fleets, places). `player.deed` { to, deed, size } goes to the crew.
6. The view shows a price from what the player can know, never what a faction knows. A promise shows the last day on which it can be proved.
| Best choice | Case |
|---|---|
| report | a kill of an enemy of the own faction: pay, trust, a step of an office |
| sell | news that a rival wants much more than the own faction |
| give | a faction that likes the player little, news of small price |
| keep | a kill of a friend's ship (blame), a drawing or a find (nobody else has it) |

**Step 2** (built 2026-12-23, repaired after a fresh review of the plan: 7 MAJOR, all taken in). Numbers: `NEWS`.
1. *Leave a part out* (`less: true`; find, place, fleet): .25 of price and trust, no place and no name in `news.passed`. The rest can follow one time for .75. It counts as told for the price of others. Crew and spies can still tell the rest: half the blame. Not for a module or a drawing: half the money for nothing would be a gift to the player.
2. *Lie* (`claim: { size, about }`; a kill that the player really made): price and thanks by the claim. It never enters the files, so it counts for no route, promise or duty, and it waits in `C.lies` for a year. It comes out by any report of the same deed, by crew, by chance (4 % each 10 days), and at once when f knows the deed already: `broke`, .6 to 2. Measured over a year with 12 reports (10 seeds): truth 69,120 cr and standing 85, lies 138,240 cr and standing -67.
3. *Hand it over*: who reports a module to the own people can be asked for it (`news.claim` { f, id, ref, until }). `module.gone` { to: f }: `kept`, in place of the thanks for a gift. On the last day without it: `broke`. `lost`: forgiven. f does not learn before the last day that it went elsewhere.
4. *Thieves and spies*: one throw for each faction in 10 days. Thieves take a drawing (.3 x `TRADE[f].steals` of research.js: the ASI in 17 of 20 games in a year). Spies of the own faction find what matters most among what is kept (3 %: 14 of 20 games in a year with news that matters).
5. *Factions among each other*: a faction keeps from its friend what its own man did to that friend. One that lives by profit (No More Beyond; the Federation under greedy rulers) gives no report away: each 9 days it sells the best one to each friend or payer, never to an enemy, for 5,000 cr of real money (`news.trade`).
6. *The ASI buys Xenoform parts* (asked by the interface session): ask `bid { f }`, acts `hold { f }` and `part { f, n }`. 45,000 cr for a part, half of that more for each silence, after 2 to 5 silences it wants no more; 3 parts in 60 days.
Also: tolls (`C.tolls`) and loans (`C.debts`) are two debts with two days. `game-me.js` still keeps its own book of tolls: the world session changes that.

## State (2026-12-23)

**PAUSED on the order of the Administrator (2026-12-23, 1:19 PM Central). Resume here.**
1. `docs/tasks/westerlund-great-war.md` (great campaigns, risk, capitals that fall): the plan is written, its fresh review was stopped before it reported. Start that review again, repair the plan, then build step A (risk, ask `home`). No code of it exists. Asked and not answered: who writes the lines in `game-war.js` (the world session), and may a faction end for good (the Administrator; REC: seldom, never the one of the story).
2. The repairs of news step 2 (`git diff e5d4590c..359f6731 -- previews/westerlund`) have no review of their own yet: the same review had to read them.
3. Merge the next joined head of the coordinator; keep its line `bid` in the view of `join-leaders.js`.
4. Tests of the other files of the folder on 20f85d5b: 10 of 51 have a result. Red: `game-long` and `intel` (table of odds), `join-pirates` (4 tests), `join-rescue` (3 tests). `game-long` is also red without this work; the others are not compared with a joined head yet.
5. `game-me.js` still keeps its own book of gate debts (the world session).

- Built: part 1 (`leaders.js`, `leaders-know.js`, `leaders-talk.js`, `leaders-rise.js`, `leaders-war.js`) and part 2 (`leaders-sides.js`). Tables: `leaders-data.js`. Tests: `leaders*.test.mjs`; `LEADERS_SEEDS=200` for the long run.
- Other than planned: `expose()` needs proof that the player pays for (`dig()`), not a known deed. `conf` below .3 is blamed on nobody. Vassals follow their lord each day.
- Seams that are agreed: rescue and law send facts to `report()`; the law of the pirates session gives the price on the player (`source.wanted`) and takes a pardon (`source.pardon`); the run session reads `hunts(C)` and decides what the hunters do; the campaigns session calls `questStep()` and `seat()`.
- `join-leaders.js` joins the leaders to the one world (contract version 2): the standing of the player, treaties, hunts, offices, and leaders as people. The world session adds its line to `game-systems.js`.
- Open: names and traits of the crew session (`source.person`); a screen. All numbers are samples.
- The war of the world obeys the leaders (`leaders-aims.js`; `game-war.js` asks `orders { f }` and `treaty { a, b }`): peace (no raids), likes (yards), watch, aims (a faction or a place), block (a fleet holds a gate for 24 days), led (chance starts and ends no war of a faction that the player leads, and breaks no treaty). Decrees: `aim { with | place, what }`, `block { gate, what }`. A game without the leaders is the same as before.
- Part 5, step 1, is built (`leaders-news.js`). In the world: acts `report | sell | give { id, to }`, ask `kept { f }`, view `hand`; hears `news.new | module.new | module.gone | lesson | find | crew.told | dock`; says `news.passed { what, id, ref, about, place, to, how, credits }` and `player.deed { to, deed, size }`. Not built: step 2. Not in the hands of this session: the prize that `game-me.js` pays for each kill, and a war or a research that reads `news.passed`.
- Part 4 is built (`leaders-kilo.js`), against a stand-in: `join-kilo.js` is not there yet. It hears `kilo.stage | rumour | hit | taken | fall | lead | find | lacks | ally | deed` (fields: top of `leaders-kilo.js`).
- Part 3, first step, is built: `leaders-gates.js` (pass, toll, shut, passage, decrees). A toll is NOT approved: one switch, `GATE.toll`. Not built: war aims and blockades (they wait for a war that reads `orders`). Built as recommended and not decided: `PACE` (an office takes about twice as long as before), `SPLINTER`, no treaty with the Reach.
