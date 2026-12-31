# Westerlund: crew, who works where (plan, 2026-12-23, version 2 after its review; no code before the coordinator says yes)

**Order** (the Administrator, 2026-12-23, sent by the coordinator): "resources: the nature of the crew interacting it with it affects how much is earned or used. veterans of war eat less than a fresh crew member. xeno and cyber humans might eat more. you might want robots working in an electronics module, for instance." The player chooses who works where; an automatic choice must be good enough. Agreed by message with the hub session (moves people between modules) and the economy session (`westerlund-supply.md`: food, goods).
**Problem.** A place on a ship is given by `aboard()` only for a fight, and nobody keeps it. The kind of a person changes nothing outside a fight.
**Designs.** A. A fixed bonus for each kind and module: a small table, but skill, leader and mood would not count. **B (chosen). One pure function on the numbers that exist: skill with traits (`able`), team factor, mood (`will`), times a table kind x work and what the place asks.** C. Each hour simulated for each person: rich, but 640 people each day, and nobody could predict it.

**Rules** (every number is a sample)
1. `work.js`: `work(crew, ids, what, { need, place, player })` -> `{ good, speed, waste, risk, mood }`. No dice. what: the words of the modules (command, drive, reactor, gun, missiles, shield, sensor, cargo, farm, lab, medical, rest, hangar) and of the trades (mine, refine, make, electronics, repair, wreck).
2. q of a person = fit x place x (.7 + .1 x skill) x team x `will`, from .4 to 1.8. Skill and team use only the traits that show (`known()`, as `wage()` does), so the player can read nothing hidden in a preview, a result, a food number or the automatic choice. A hidden trait works in a fight and after it shows.
3. Team = factor of the whole department on that ship, not of one room, so four rooms of two people give no trick. Department of a work: gun, missiles = Gunnery; reactor, drive, shield, make, refine, electronics = Engineering; repair = Damage control; sensor, lab = Sensors; medical, rest = Medical; cargo, farm, mine, wreck, hangar = Deck; command = Command. A closed one: its parent.
4. speed = sum of q / need, at most 1.3; each person over need counts a quarter; nobody = 0 where hands are needed. good = mean over `need` seats, an empty seat counts .4, so one expert alone does not get the best waste.
5. Share lost = 1 - (.80 + .15 x good), from 2 to 14%; waste = that share / 5%. good over 1.2 gives no better share, but more speed and less risk. So in = out + waste, always.
6. risk: 1 = average = .0005 for each person and day; more in heat, load or strange matter that the kind does not bear, less with a medic. An accident is a bed for 5 to 15 days, never a death. The caller rolls.
7. A lab needs ideas: its result is at most .4 + 2.8 x the share of people who are no robots, so from half on there is no limit; no discovery with robots only.
8. Posts: `my.posts[ship][person id] = [key, day]`, only those that the player gave. A new post counts half for 2 days. Acts `post { ship, id, to }` (null = free) and `assign { ship }` (frees all; the act `auto` is the pay). In bed: the post stays, the work does not count. A key that is gone frees the person.
9. `assign(crew, places, posts)` gives the places of all others when somebody asks; nothing of it is saved. Order: command, reactor, drive, guns, then trades; best q first, then swaps of two while the sum gets better.
10. `aboard()`: a person with a post at that part goes there first, then all as today. The automatic choice does not touch a fight, so without posts of the player a fight is equal to today, bit by bit.
11. View: the people as columns.
12. Food for each person and day, `eats(crew, i)`: used only when `westerlund-supply.md` is approved.

| Fit, 1 = baseline human | person | cyborg | xenohuman | robot | Congress | Reach |
|---|---|---|---|---|---|---|
| mine / refine / electronics | 1 / 1 / 1 | 1.25 / 1.15 / 1 | 1 / 1 / 1 | 1 / 1.2 / 1.3 | 1.1 / 1 / 1.15 | 1.1 / .9 / .6 |
| farm / repair / wreck / lab | 1.15 / 1 / 1 / 1.1 | .8 / 1.1 / 1.25 / .9 | 1 / 1.1 / 1.1 / 1.25 | .8 / .8 / .8 / .4 | .6 / 1 / 1.1 / 1.2 | 1.2 / .8 / 1.2 / .8 |
| lost at most: heat / load / strange matter | .35 / .35 / .4 | .05 / .05 / .3 | .15 / .1 / 0 | .1 / 0 / .3 | .15 / 0 / .2 | .1 / .1 / .1 |
| food, kg a day | 1.8 | 2.1 | 2.6 | 0 | 0 | 2.6 nutrient |

**From others.** `key` = '<part>.<x>.<t>' on each part of `ship.parts`: done by the hub session (claude/westerlund-hub 28a2deff, `keyOf()`); armour and hulls that no builder made have none, so nobody can have a post there. A post can name a part without a station: in a fight that person is in the reserve (`at: -1`). A design says person or machine for a part (`op`): a post of the player wins, `op` only guides `assign()`. Farm and lab need seats in the design, else they have no place.
**What can go wrong.** One kind is best at everything: a test wants each kind best in fewer than half of the works · 640 people: `assign` under 20 ms (measured by the reviewer on random data: 11 ms) · two rules for one thing: `pace()` stays the rule in a fight, `work()` outside of it.
**Test.** By hand: an average person where fit, place and team are 1 gives exactly 1, 1, 1, 1. Goods in balance for each q. Two crews that differ only in a hidden trait give equal numbers everywhere. `assign` reaches 90% of the best choice, found by trying all, for 200 crews of 6. A post survives save, load and a refit that keeps the place. Fights: equal to today without posts; with posts each person stands at the chosen part.

**State, 2026-12-23.** Built: `work.js`, posts in `join-crew.js`, `aboard()` with posts, people as columns. `work.test.mjs` 10 pass. The automatic choice: at least 97% of the best in 200 small crews; 640 people to 57 places in 26 ms. Reviewed; its findings are repaired. In bed: the post stays, somebody else covers it. With few people a post holds, only an empty bridge takes everybody. Not built: `eats()` (waits for the supply plan). No system reads `work()` yet.
