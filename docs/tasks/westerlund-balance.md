# Combat balance, round 3: why timing does not pay, and the plan

Status: reviewed on 2026-12-22 (5 MAJOR, all accepted). The part "After the review" at the end wins over the text before it. Laws: `docs/tasks/westerlund-battle.md`. Code: `previews/westerlund/`.

Part 1: measurements and plan. No live file is changed (the 7 core files are byte-identical to round2-final). All probes ran in scratch (`scratch folder `: `measure`, `m-old`, `m-gun`, `m-gunold`, `m-guard`), with new seeds: 12001+, 12101+, 12201+, 12301+, 13001+. "Points" = wins minus losses in %, with a 2-sigma error. Equal ships, 60,000 t, hull on. My first guesses (slower cooling, wrong beam aim, a gap in the guard rule) were all wrong; the controls showed it.

**Measured: timing** (30 fights for each pair, means for each fight)

| | stagger v now, nobody defends | full v now with the same defences |
|---|---|---|
| Window, middle value | 20.7 s | 20.7 s |
| First window opens at | 18.6 s | 18.4 s |
| First salvo leaves (waiting ship / other) | 2.2 / 0.4 s | 2.2 / 0.4 s |
| Rail charge ready at opening (full = 2,100 MJ) | 833 MJ (40%) | 810 MJ (39%) |
| Missiles in flight at opening (waiting ship) | 21.5 | 24.8 |
| Own gun power left at opening | 87% | 99% |
| Energy that arrives on the live shield / in the window | 4,722 / 3,301 MJ | 7,169 / 2,515 MJ |
| Energy into the hull through the live shield / in the window (slugs and missiles) | 0 / 353 MJ | 0 / 313 MJ |
| Slug energy in the window that the plate stops | 84% | 85% |
| Damage that needs no window | 0% | 36% (the enemy had dropped its own shield) |

**PLAN**
1. **Cause A: the two ships do nearly the same thing.** The flight takes 10 to 35 s, the shield fills in 18 s. So 12 of the 13.7 missiles that `now` lands arrive in the window anyway.
2. **Cause B: a full salvo makes its own window.** 30 missiles carry 3,420 MJ, the shield holds 2,200 MJ.
3. **Cause C: against defences, the flak decides.** Its barrage shoots 25 of 30 missiles for both ships, so about 1 gets through. Shield timing is worth 0 points (+-21).
4. **What timing does pay for today: the reload of the flak** (20 s of silence after a barrage). `feint` v the same defended ship: +32 (+-20), 8.4 missiles through against 1.3. Control, the barrage never reloads: -29 (+-20). `swarm` (+73) wins for the same reason: its first 5 missiles draw the barrage.
5. **Beam cause 1:** 54% of its time goes into a live shield.
6. **Beam cause 2:** it is too slow. One gun crew: 11 s to 200 Gy, then 10 s until they fall = 21 s, and the window is 20.7 s.
7. **Beam cause 3:** hits remove 38.5% of the enemy's rail power, empty seats 0.7%. Both work on the same guns. The planner also aims it at the citadel for 21 of 26 useful seconds.
8. **Dose by hand:** 40 MW on a 5 m radius = 509 kW/m2 = 112 Gy/s in the open. Behind 0.275 m of plate 20.8 Gy/s; the model gives 17.5, because it adds a quarter of the machinery. It agrees.
9. **My dose fix is not the cause.** With the old rule the beam puts out 6.3 people instead of 4.8, and the result is the same (17-11 / 17-12).
10. **Machines are safe:** 0 put out by dose. The highest dose seen earlier was 822 Gy, the limit is 5,000.

**Designs for timing**
11. **T1, simplest, my choice: attack the reload.** No new rule. `look()` shows a barrage and its reload (muzzle flashes are plain to see). A new plan `timed` sends a few missiles first, then lands the main salvo while the flak is silent and the shield is off.
12. T1, second half: the defender may answer. It can keep its barrage for a large salvo. With that guard `feint` still gains +27 (+-20) against `full`, but only +13 (+-20) against `now` with defences, and `swarm` drops from +87 to +52 (the +87 is with a guard that fires early).
13. **T2: capacitors that save gun power for the window. Rejected.** A ship that uses extra power at once beats one that saves it, 28-1.
14. **T3: a live shield breaks up the jet of a missile, and the store is 3,300 MJ. Rejected.** +51 when nobody defends, but -23 when both do.
15. Other shield numbers do not help: cooling 120 or 160 MW makes waiting worse (6-22, 1-22 for `full`); return at 70% gives +1 and -6.

**Designs for the beam**
16. **B1, simplest, my choice: a charge store.** The beam charges while the shield is up and fires at 4 times its power in the window. The price: it no longer helps to fill the shield (40 of 220 MW). The total energy stays the same.
17. B1 also moves on to the next gun at 200 Gy. Probe: empty seats 0.7% to 3.5%; +7 against people, -7 against machines (+-20 each). The direction is right, but it is **not proven**.
18. **B2: the slugs take other targets, so that the beam has the guns alone. Rejected:** 17-41.
19. **B3: a stronger beam (x4 all the time). Rejected:** machines lose to it too (+57), because it fills the shield.
20. For capture, its real job, the beam does nothing yet: 20 captures against people, 23 against machines. With B1: 23 against 18 (90 fights each, not proven).

**Steps, and the red test that each must turn green**
21. Step 1: T1 with the guard of line 12. Goal: the half "both defend" of the red timing test. The test must use `timed` in place of `full`; the limit of 20 points stays.
22. Step 2: B1. Goal: "the particle beam decides fights" (20 points between people and machines). I expect about 14, so it can stay red. Then I report it and do not raise the power.
23. Step 3: measure the plan circle and all faction counters again, because the guard changes for everybody.
24. Proof: seeds from 20001, 200 fights for each pair. With 40 fights the error is about +-30 points, too much for a limit of 20.

**What can go wrong**
25. A good guard may cancel T1. Then timing is a guessing game between two captains. That is fair, but it may stay under 20 points.
26. `timed` may become the best plan against everybody, or `swarm` may stay it.
27. The usual enemy gets a better guard, so `careful` can lose some of its wins.

**What this plan does not fix**
28. The half "nobody defends" of the timing test (`stagger` v `now`) stays red, because of causes A and B. No design that I tried turns both halves green.
29. Item 3 (machine ships taken) has another cause: boarders. Items 4 and 5 are not explained by these causes.
30. Item 6: I did not measure `screen` v gfd here. The guard may change it.

**Questions for the reviewer**
- Is "land it while the flak reloads" the timed attack that the owner means? The window alone gives nothing to time. All damage still needs the shield off.
- Should the half "nobody defends" stay as a red goal, or is it a wrong question? I do not remove it myself.

## After the review (this part wins)

Reviewer's runs: new seeds, both sides, 2 sigma in brackets.

1. **The red tests stay as they are.** The timing test keeps `full` and `stagger` and its limit of 20 points. `timed` gets its own test, "attack the flak reload", with a control in which the flak never reloads. Only the Administrator removes a red goal or changes its limit.
2. **B1 (charge store for the beam) is dropped.** It costs the ship about 27 points against people (+28 to +2). The beam that moves on to the next gun at 200 Gy stays: it does no harm (+29).
3. **New first step: the pulse weapon at the shield cores.** It cannot reach them through a live shield; after the overload it stuns them for 30 s. Measured against a pulse at the flak: +23 (19) with `full`, +30 (18) with `stagger`. This is the order that the Administrator asked for: a shield breaker first, then a weapon that disables, then the killers. It loses to `swarm` by 40, so it is no best plan. It needs a test for the order and a counter (plate on the cores, or a spare core).
4. **The shield numbers are samples, and line 15 did not test them fairly.** A store of 4,400 MJ with the same 80 MW of cooling makes waiting pay when nobody defends (+28 (18)), but `full` then loses against defenses (-53 (15)). Sweep the store alone from 2,200 to 4,400 MJ, find the cause of that loss, then choose. The Administrator wants the shield as a real deterrent, so a stronger store is welcome if both halves hold.
5. **Limits before step 1**, measured first and written down: wins of `careful`, whole captures, the faction counters, and `swarm` against each plan. Stop if one of the first three falls below its limit, or if `swarm` (or `timed`) beats every other plan by more than 20 points.
6. **Statistics.** 400 fights or more for each pair (about 10 points of error), pass rule stated before the run, confirmation once on seeds from 20001. Long statistics run by hand; the tests of each push stay short.

**Order:** limits (5); pulse at the cores (3); `timed` with the flak guard (1); sweep of the store (4); everything measured again.
