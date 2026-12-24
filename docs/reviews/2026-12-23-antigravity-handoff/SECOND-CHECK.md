# Second check of ag/westerlund, 497fea0e (findings of the reviewers, not yet repaired)
Referee 25/25 (my run). Method: three fresh reviewers, each with the diff and the work order only. "Ran" findings were reproduced on the real modules with small scripts.
## Fights (review 2026-12-23 9:37 PM Central)
MAJOR
1 B9: shareK only when prof.mass<1 (play-world.js:141-147): patrol/war/xft enemies not shared after SOFT off. Auto vs Union patrol 0/20,0/19,0/14; pirates 17/20,15/20,8/20.
2 B10: "who saw whom first" always me (danger.js:211-215 looks for "sensor" in mods; faction hulls have none there): 1380/1380, start 20-26 km. Dust dead (game-me.js:184 w.hexes[h].dust never written), rocks/sensorQuality never passed. Auto goal 25-30% missed: 79/54/13.5/0. Sign ignores number of ships.
3 B4: join-crew.js fight.end else-branch ("ignore") does not check state==='left': false news + standing -2 when enemy saved its own people. "exchange" only puts people in cells.
4 B3: told() play-world.js and result() game-arena.js read setup.sides only, never setup.late: late ship's result lost; cap drops 4th enemy, it takes the slot of the late friend (den path). gather() does not cap a longer given list.
5 B0/B0b: wrapStage() still show-field.js:100-160, sides.slice(0,2), shots of ships 3+ not drawn; g.aim line missing; 3v3 5-turn test missing. (local/westerlund-preview has my merge with drawMany.)
MINOR
B1: play-choice.js gives own 2nd ship the player's skill (1.2), page gives .6. B2: patrol game-me.js:149 calls x.go directly, escorts stay; no message when escort lacks nevenite. melee-world #1 expects escort at:null to join (B2 forbids): test decision. Source-regex tests: b11 #2, b8 B8b B8f parts. melee-page 2 hidden half checks nothing. No test for enemyProfile/strengthSign/startDistance.
Right: B5 B6 B7 B8 B11.
## Great war (review 9:38 PM Central)
MAJOR (all G7, "Join")
M1 joined battle fought twice: fight() game-war.js opens player's fight, returns without m.fought; meet() loop n<4 finds the pair again, x.clash settles whole battle same day; fight.end clashes survivors again. g7-join.test never checks `fights`.
M2 dead campaign catches the player: advancePlans() leaders-great.js deletes plan on peace/break/timeout without great.done; war.joined stays; any battle at J.place with J.side counts. No leave order, no end date.
M3 Join teleports: x.halt(w.me.ship,p) from anywhere; me.trip stays open. Ship must travel with the host.
MINOR m1 supply moves goods, ignores x.pay result (10 cr purse, 100 t taken, paid 0). m2 trust too cheap (30 orders of 5 t/day → 17.3; plain sale 0). m3 joinPlan returns secret aim. m4 nothing reads p.peaceOffer. m5 returnGuests takes a station of any faction. m6 march timeout says no news.
Right: G1 G2 G3 G6 G8 G10 G11 G12. Half: G4 G5 G9 (5 of 6 seeds).
## Panels, pirates, economy (review 9:39 PM Central)
MAJOR
1 W7 tow never arrives: join-salvage.js:223 sets `paused` at first stop, nothing reads it, no act resumes; takes nevenite for whole trip (seed1 p3->p5 250 kg). Old tow test red for this: test is right.
2 W7 cut tow line: join-salvage.js:253 stops[max(0,n-1)] = NEXT stop when n=0 (tug to p8 day 0 → wreck in p8 at once).
3 W13 salvagers fill once, never unload (16,200 t held for ever), ensureSalvagers :146-158 free ships, replaced when lost. Test does not assert plateTaken.
4 W3 escort treated as beaten enemy: join-pirates.js:146 fight.end beaten() for each pirate group either side; trust -2; escort dies → player +1,500, group destroyed. :334 distant escort ships jump to player.
5 W14 "Move goods" loses minus sign (data() game-panels.js); "Assign ship Guard/Haul" H.ships join-holdings.js:185 only read by view().
6 W9/P10 free by force: no fight, cost, risk, +4 standing, also on own group (farm). "Carry ransom" carried never read. Page says day 66, sold day 19 (captives() pirates.js 12 days).
7 W4 den guards fight from anywhere (pirates-deals.js take); store ship free (116,376 cr), new one each den within 6 days; orphan store ships.
8 W15 Hide beats Fly on in 342/342 (game-life.js:74), never worse than Fly around. Must be a real choice.
MINOR W5 betrayal ships from any place, +5 even with none, heardBetrayal unread. W6 hired rival not the named one; gift by letter across stars. W10 bait almost never works. W1 stolen parts sell on Trade tab without crime, mark lost → Fence pointless. W12 tow/tug rows ignore chosen port; tug day differs from promise. Den Trade does nothing. clear.js `|| 1` war. REPORT.md old table.
Tests: clear.test weaker (war count repeats formula; rival check no secret data) → restore. melee-page if(hiddenRow). game-life 3 outdated by W8. W5b, W10b, W13 prove little. 
Right: P1-P9 P11 T1 T2 W1 W2 W8 W11 W12. Half P10 W4 W5 W6 W9 W10 W14 W15. Wrong W3 W7 W13.
