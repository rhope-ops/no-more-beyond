# Westerlund: crew, who works where (plan, 2026-12-23; no code before the coordinator says yes)

**Order** (the Maintainer, 2026-12-23, sent by the coordinator): "resources: the nature of the crew interacting it with it affects how much is earned or used. veterans of war eat less than a fresh crew member. xeno and cyber humans might eat more. you might want robots working in an electronics module, for instance." The player chooses who works where; an automatic choice must be good enough. Agreed by message with the hub session (moves people between modules) and the economy session (`westerlund-supply.md`: food, goods).
**Problem.** A place on a ship is given by `aboard()` only for a fight, and nobody keeps it. The kind of a person changes nothing outside a fight.
**Designs.** A. A fixed bonus for each kind and module: a small table, but skill, leader and mood would not count. **B (chosen). One pure function on the numbers that exist: skill with traits (`able`), team factor, mood (`will`), times a table kind x work and what the place asks.** C. Each hour simulated for each person: rich, but 640 people each day, and nobody could predict it.

**Rules** (every number is a sample)
1. `work.js`: `work(crew, ids, what, { need, place, player })` -> `{ good, speed, waste, risk, mood }`. No dice. what: the words of the modules (command, drive, reactor, gun, missiles, shield, sensor, cargo, farm, lab, medical, rest, hangar) and of the trades (mine, refine, make, electronics, repair, wreck).
2. q of a person = fit(kind, what) x place x (.7 + .1 x skill) x team x will, from .4 to 1.8. good = mean of q. speed = sum of q / need, at most 1.3; each person over need counts a quarter. Nobody there: 0 where hands are needed.
3. waste: 1 = average = 5% of the material; share lost = 1 - (.80 + .15 x good), from 2 to 14%. So in = out + waste, always.
4. risk: 1 = average = .0005 for each person and day; more in heat, load or strange matter that the kind does not bear, less with a medic. An accident is a bed for 5 to 15 days, never a death. The caller rolls.
5. A robot has no ideas: a lab with robots only gives at most .4 and no discovery.
6. Posts: `my.posts[ship][person id] = '<part>.<x>.<t>'` in `join-crew.js`; acts `post { ship, id, to }` and `auto { ship }`. A place that is gone frees the person. In bed: the post stays, the work does not count.
7. `assign(crew, places)`: the automatic choice. Seats in the order of importance (command, reactor, drive, guns, then trades), the best q first, then swaps of two people while the sum gets better, at most one round for each person.
8. `aboard()`: a person with a post at that part goes there first, then all as today. Without posts nothing changes, bit by bit.
9. View: the people as columns. The numbers that the player sees before a move come from known traits only, else a hidden trait would show.
10. Food for each person and day (`eats(crew, i)`): by kind, years of service and known or hidden traits. It is used only when the supply plan is approved.

**What can go wrong.** One kind is best at everything: a test looks for a winner in fewer than half of the works for each kind · moving people each day for the best place: a new post needs 2 days until it counts in full · 640 people: `assign` under 20 ms · a bad automatic choice: compare with the best of all choices on small crews · two rules for one thing: `pace()` stays the rule in a fight, `work()` outside of it.
**Test.** By hand: an average person at an average place gives exactly 1, 1, 1, 1. Goods in balance for each q. `assign` reaches 90% of the best choice, found by trying all, for 200 crews of 6 people. A post survives save, load and a refit that keeps the place. Fights without posts equal to today.
