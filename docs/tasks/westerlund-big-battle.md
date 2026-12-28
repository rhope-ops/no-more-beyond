# Plan: a battle across a system, a playable test

Date: 2026-12-28 · State: plan, reviewed by a fresh reader before code (6 MAJOR, 4 MINOR, all taken in) · Order of the Maintainer: `docs/specs/westerlund-decisions.md`, "Four phases, the size of the fleet, and fleet combat", and his message of 7:44 AM Central: "yes, build the test and use AGs work. the goal is to iterate. test, improve, test. I'm sure we can have a lot more ships with the quality of debris and damage I'm seeing in the 1v1 test fight. … it's 1+3 for 3 groups and then a fleet is 6 of them for 24 total". A page of its own, `previews/westerlund/big.html`, on `claude/nmb-big-battle`. No live fight changes.

**Problem.** He fights by hand in one fight, other fights go on near him with real ends, he can come from the side or from behind, and he can lose. Three things break that easily: far fights that are only scenery, far fights that end in another way than near ones, and a picture that is too slow.

**Found.** The rules are cheap: a lock is some lines of arithmetic for each ship, so 300 ships cost less than one picture of one hull. The dear part is the picture. The fleet path (`fleet-draw.js`) draws a ship in one draw and breaks it into some thousand true pieces; the one-on-one fight uses a slower path that only burns places on a hull. Antigravity's `scale-battle.js` is a second rule set (guns, tracks, six shields) in which facing changes nothing.

| Design | For | Against |
|---|---|---|
| A. Near fights by the lock rules, far ones by a sum of strengths | The usual way | Two rule sets that must agree; a fight changes its luck when the player comes near |
| **B. One world in one space on one clock. It owns each ship: place, nose, hull, shield, parts. Captains fight by the law of the lock (lock, flare, dodge by `match()`, the side that is seen). The player's hands are a view on at most five ships of that world, by `Fight`** | A fight that you see from far is the one that you enter: same ships, same wounds | Two resolvers (a captain has one gun, the player five): they must be measured against each other for each kind of ship |
| C. `scale-battle.js` for all | It is there, 300 ships | A third fight beside the two; no facing, no lock, no dodge as he knows it |

**Choice: B.** `Fight` cannot simply grow (six foes break its constructor, `T` means "against the player", its enemies always show the bow), so it does not own the ships. From Antigravity: orders that arrive late through a captain, nerve that breaks, formations and roles, the doctrine of each people, far streaks and flashes in one draw, wrecks that stay. Not taken: its shots and shields (they are not his firing solution), the panels, the random sectors of `bg-theater.js` (scenery). The reviewed faults: facing (here it decides), distance, ships that only die (here they give up too).

**Rules** (each number is a sample in `big-law.js`).
1. *One space.* A hex is 30 km of the picture, so a fight in the next hex stands on the horizon where it is, at its true bearing. Between hexes a group runs some 10 s. No cut, no loading: the far fight grows until you are in it.
2. *Captains.* Nose, turn rate by size, a target. The lock grows only while the nose bears. Flare, dodge (a hand with an error, by crew), hit. Steps of 1/30 s, always, near or far.
3. *One `sideHit()` for all*, the player's guns too: bow: the shield holds. Side: no shield. Stern: no shield, 1.35 times, the engines go first.
4. *Heading.* Who comes from the side or from behind is noticed late, and the others must turn first: the comer's lock is half built, or from behind full: one free strike. It falls out of the noses, and it is the same for both sides. Capital ships turn slowest, and they roll, they do not dodge aside.
5. *Ambush.* Dust hides a group that lies still in it. The enemy has one such group from the start; you can do the same.
6. *The way round.* On the map you pick a hex and the edge by which you come in. The back of the enemy costs a longer way, and time is what the others there do not have.
7. *Your fight*: `Fight` with the eye on at most five; who leaves it flies on in the world, and the next one comes in from there. The end of a fight is decided by the world.
8. *Nerve, defeat.* Losses, a dead leader and hits from behind break a group: it runs, and who broke it goes on to the next fight, or comes for you. Lost: the enemy holds the yard, or our line is gone, or you are. Won: their flagship is out, or they run. Later: the flag moves on.
9. *Orders*, late by some seconds: with me, go there. In (d) also: on my target, hold, fall back.

**The battle.** One order opens it: a place that must hold, and how long until it falls. Squadron: 12 of ours against 16, one side of the line already losing. Fleet: 24 are yours in a battle of about 200.
**Picture.** The ships that are largest on the screen are true hulls that break; the others are the same ships in one draw for each kind, with true shots and losses. Sharpness gives first, then the number of true hulls. Mark for his laptop (its last measure: 22 full ships at 60/s): 12 true hulls and 200 far ones at 60, 24 at 30; else fewer true hulls. A readout behind one key, with Copy. Map: the picked hybrid look; opening it slows the clock to 1 %.
**Rounds.** (a) the picture, measured. (b) four against four with two true fights to see and enter, noses, one rear strike, defeat; private page. (c) dust, a line that breaks, retreat, help. (d) 24 with orders. **Later:** surrender and prizes, a doctrine for each people, blurred headings.
**What can go wrong.** Too much to read: five at most have lines. A dance that never comes because allies win it: enemies like the flagship. Waiting between fights: 10 s, with fights in sight.
**Test** (seeds nobody tuned on). 2,000 duels a row: equal ships 50 % within 3 points; side at least 10 and rear at least 20 points over head on, for both sides · a captain and a robot with a fair hand win the same duel within 15 points, for each kind of ship · whole battles, 400 a row: an observer whom nobody can aim at changes nothing; a fair hand wins 50 to 75 %, a poor one 25 to 50 %, who hides at least 10 points less than the poor one; a minute of the battle late costs at least 8 points; 5 to 12 minutes · no NaN, no jump in a way. Then pictures from a real browser, and a fresh player without help.
