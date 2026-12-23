# Plan: three weak ships are repaired, and the ASI answers one enemy at a time (2026-12-23, second form after review)

**Order of the Maintainer.** "I change the ships and fleets until both checks pass as they are." No line of any test changes. The rank table (`worth`, MATCH), the hull outlines and the start ship `nmb-P-role5` stay.

**Problem 1: "worth the same is an even fight".** The check takes the first large model of each faction. Two first causes were wrong and are refused: "a great gun fills the shield" (it was luck of 24 seeds: .58, with other seeds .19) and "the lance is weak" (the trial had made the ship heavier). The clean method: the ship takes ONE group of parts from its sister, 32 to 48 fights with fresh seeds.
- **Syrtis Major** (`exu-P-role5`): 3 against 1 No More Beyond win .08. Only the railguns of its sister Baikonur change that (.38); shield, flak, laser, beam, missiles, drive, bridge, tanks, body and reactor do nothing (.08 to .11). Its four bow guns stand open in front and are shot away: 38% of its guns are left at the end, of a gun near the stern 90%. More armour, other crews or bigger bow guns do not help (.02 to .11). Repair: 4/5 of the gun mass are two inner guns side by side near the stern. Then .47 against No More Beyond, and .50 against four Jackals (before: .27). One inner gun, the first form, made it no better against small ships (.27 to .31) and turned check 4 red.
- **Ganymede** (`jsn-A-ship2`): 2 against 3 Syrtis Major win 0 of 40. All missiles are in one magazine. Only the six groups of its sister change that (.35). Repair: the block keeps 1/6, five inner magazines have the rest: .54.
- **Economies of Scale** (`uic-A-ship3`): the same fault (.27, with the three groups of its sister .61). Repair: 1/4 stays, three inner magazines.
- **Levels** of the large size, measured again (96 fights a seed): nmb 3.66 to 3.82, cng 2.75 to 3.15, asi 1.79 to 1.9, jsn 1.6 to 1.7, gfd 1.66 to 1.78 (all 46 to 53% in 192 fights). xft, uic, mma, spc, the other sizes and SIZE stay.

**Problem 2: the ASI yards.** 4 refits, 5 needed; over six groups of 5 wars 4, 5, 3, 4, 6, 5 (reviewer). Cause: its people "build for the enemy that they meet" (`HABITS.asi`), but its yard tests each drawing against a mix of five draws from ALL its enemies, as every other staff does, so the middle answer wins. Repair: `one: true` in its style: each order is made against one enemy. Trial with the present fleets of 2 to 4: 5, 5, 4, 5, 5, 5; share of all strength .093 (now .091), fields won 3.6 (3.3), lost 3.8 (4.1). Fleets of 4 to 6 are refused: a stronger faction has a smaller fleet (`intel-data.js`, the Maintainer).

**Where.** `FITOUT` in `shipdata.js`: full id -> [kind, name, share that goes inside, size, places], with the reason; read in `shipFrom()`, so page, playable fight and war have the same ship. Not `intel-hulls.js` by hand (the generator would lose it), not the rule that shares a salvo (it moves every fight).

**Steps.** 1. FITOUT; `intel-hulls.js` written again: only these three ships differ. `play-ships.js` holds copies of Syrtis and Ganymede: written again. `battle-ships.js` has none of them. 2. Levels of size 1 and SIZE, 160 fights each; `strength.mjs check`. 3. `one` in `answer()`. 4. Odds table, films (chain and trail searched again), stills. 5. All tests, also balance, play, field, training, boarding and the long hand and start-ship tests, before and after.

**What can go wrong.** Auto and hand results move, because enemy ships change: measured before and after; out of the owner's range means a report, not a tuned test. A pair of the check can pass by its 12 seeds: 96 fights with other seeds for each of the six pairs.

**Not in this order, reported:** the two large Federation ships are .94 to .06 against each other, the small ones .90; small Union .83; small No More Beyond .19. Ten tiny guns protect a ship from a salvo as well as ten real guns.

**Tests.** The two checks as they are. New: FITOUT keeps the total mass of arms; both models are between .2 and .8 against their sister; the ASI makes an order against one enemy.
