# Westerlund: rules for the red long tests (plan, 2026-12-23)

**Order** (coordinator): tests 3, 8, 10, 11, 12 and 25 of `balance.hand.mjs`. Designs only where a rule must change; build what the owner's words cover; the rest are questions. No test and no limit changes. Tests 16, 17 and 24 wait for the owner. All numbers: light model, both sides of a pair, 120 to 300 fights, if the line does not say "hull model".

**Built now**

*25, boarders come too late (goal: 15% of the fights of Federation, Union, No More Beyond).* A captain sends boarders when the other ship is quiet (65% of its guns are out) AND half of its flak is out. Owner's words: the Federation sends "ten rams at one time", the Union "two armored rams"; a ram already passes flak nine times in ten. Designs: A, a ram does not wait for the flak (one condition in `plan()`); B, boarders leave when the enemy is only half quiet; C, a dash in the first window, as the Reach does. **A is chosen**: it fits the words and moves no win rate (all 12 pairs within 1 point). Fights with rams of 120, against auto: Federation 55 to 81, Union 1 to 13, Spacers 0 to 35. Against a good plan: Federation 1 and 4, Union 0. The test will stay red, because in its fights a good player beats these ships before they silence a gun: see question 1.

**Questions for the owner** (the words do not decide; my recommendation first)

1. *Test 25.* When should a losing Federation or Union ship board? REC: never; count boarders only in fights that the faction wins or in fights against auto. Else design C, which makes both factions into chargers like the Reach.
2. *Test 3, no defenses on both sides.* To fire all at once wins 54%, to wait for the window 38%; with defenses on both sides, waiting wins 25 to 15 (40 fights). REC: accept it: waiting is the lesson for ships that defend. Else: a shield that falls to timed fire stays off longer.
3. *Test 8, prizes are wrecks.* With the hull model 32 of 48 prizes are whole (goal 80%); the bow breaks and takes the shield and the bridge with it. A captain who stops all guns when the enemy is quiet did not help (26 of 37). REC: count a prize as whole at 60% of its parts. Else: a stronger frame for all ships, which also makes fights longer (question 6).
4. *Test 10, the beam.* Crews of people lose 60%, crews of machines 48% (goal: 20 points apart, now 12). REC: a stronger beam only together with a new measurement of the Reach, The Congress and the ASI. Else accept 12 points.
5. *Test 11, machines on board.* A ship with machines only is taken in 31 of 120 fights, with people in 45. To let all machines come together: 27. To make them never give up: 42 of 160 in place of 45. So only numbers count. REC: machines lock the ship, so boarders must also take the bridge room and a ship of machines is worth less as a prize. Else accept.
6. *Test 12, length of a fight.* 135 of 292 fights take 8 to 15 turns, 123 are shorter. REC: ask a person who plays it first: most short fights are plans that defend nothing. Else more plate for all, and a new measurement of all levels.

**What can go wrong.** Spacers use rams too, so they board more often (their table says "second-hand rocket craft", so it fits) · the levels of `strength.js` and the odds table come from duels with habits: A changes who boards, so 6 group lines are measured again before the push, and the intelligence session must know it.

**Test.** `battle.test.mjs`: a captain with rams and a quiet enemy with all its flak orders `board`; the same captain with pods does not. All suites, group lines for gfd, exu, spc, asi.
