# Plan: ships of one size are equal, and the ASI gets fewer and larger fleets (2026-12-23)

**Order of the Maintainer.** "I change the ships and fleets until both checks pass as they are." No line of any test changes. The rank table stays (Xenoform 5, No More Beyond 3, The Congress 2.5, UIC 2.5, ASI 2, Navy 1.5, Federation 1.25, Union 1, Reach .8, Spacers .6; 4 ships of a size = 1 of the next). The hull outline stays. The start ship (`nmb-P-role5`) is not touched.

**Problem 1, measured** (one property changed at a time, 24 to 64 fights each). All models of a size have the same mass of each kind of part, but split it in other ways. Share of wins of the two models of one size against each other, .5 is equal:
| Models | Now | Cause | Repair (in the fit-out) | After (trial) |
|---|---|---|---|---|
| Union large: Syrtis Major / Baikonur | .44; against 1 NMB (3 ships) .10 / .38 | five equal guns: no slug fills a strong shield. Splits of shield, flak and beam change nothing | its stern gun is the great gun: weights 1, 1, 1, 1, 3. This is the motto of the Union | .52; .50 against NMB |
| Navy large: Ganymede / Aitne | .13 | against the Union: all missiles in one magazine, one hit takes them all (graft of the six groups of the sister: Union share .92 to .56) | the same block in groups with bulkheads | to tune: 4 groups give .27 |
| Federation large: Long Parade / State Salute | .94 | ten small broadside guns take the hits of a salvo (it goes to up to 8 parts); at 1/20 of their power they help as much | the broadside guns are flak guns, the five real railguns keep the mass | .77 |
| Federation small: Colour Party / Stylus | .90 | the same | the same | .42 |
| Union small: Jackal / Tranquility | .83 | place and number of the guns (graft of the guns: .44) | to find by trial, same method | |
| NMB small: Small Print / Penalty Clause | .19 | size of the sensor in the model (2.6 m to 7 m: .37). The mechanism is not known yet | to find; left as it is if no reason is found | |
Others are between .27 and .73 and stay (Spacers small .27 and ASI small .33 are named in the report).

**Problem 2, measured** (12 wars of 80 days). ASI now: fleets of 2 to 4, 4 doctrines, share of all strength .091, fights 7.9, fields won 3.3 and lost 4.1. Fewer ships in a fleet lose more ships for each fight (6.1 lost, 1.8 destroyed), so its yards replace and do not answer.
Trial: fleets of 4 to 6, the same 6 ships at the start and at most 8 in all: 6 doctrines, share .106, won 3.8, lost 2.8, lost ships 4.2.

**Designs.** A: numbers in `intel-hulls.js` by hand. Lost at the next run of the generator, and the playable fight would have other ships. B: one table `FITOUT` in `shipdata.js` (model -> part -> weight, groups or other use), read by `shipFrom()`, so the page, the playable fight and the war have the same ship. C: change the rule that shares a salvo over 8 parts. It moves every fight of the game; that is not asked. **Choice: B**; C is reported to the owner of `battle.js`.

**Steps**
1. `FITOUT` with a reason for each line; total mass of each kind stays (test). Hulls written again; only the named models change (diff).
2. Tune each repair against its sister AND against 3 other factions, seeds for the choice and for the judgement apart. Target .35 to .65.
3. The Union is the yardstick, so `strength.mjs level` again for each faction and size that changed or meets a changed ship; `check` for all. This changes `STRENGTH.level`, never `worth`.
4. `STYLE.asi`: fleets 4 to 6, `start` (ships of a fleet at the start) and `most` (ships in all) as data; the yard slower until the share is .091 +- .01 over 24 wars.
5. Odds table, films (chain and trail again, all sentences by the test), stills.

**What can go wrong.** A repair helps against one enemy and hurts against another (step 2 tests four). New levels move the 25 to 30 % of auto and the 75 % by hand: balance, play, field, training and start-ship tests, long runs too. Test 2 can pass by luck of its 12 seeds: I also give 96 fights for each of its six pairs. If a pair is red after an honest repair, I report it and do not tune to the seeds.

**Test.** The two checks as they are; a new test: no two models of one size further apart than .25 to .75 in 48 fights, with the exceptions named above; mass of each kind equal; the ASI share in the report, before and after.
