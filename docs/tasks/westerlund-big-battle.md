# Plan: a battle across a system, a playable test

Date: 2026-12-28 · State: plan, before code · Order of the Maintainer: `docs/specs/westerlund-decisions.md`, "Four phases, the size of the fleet, and fleet combat", and his message of 7:44 AM Central: "yes, build the test and use AGs work. the goal is to iterate. test, improve, test. I'm sure we can have a lot more ships with the quality of debris and damage I'm seeing in the 1v1 test fight. … it's 1+3 for 3 groups and then a fleet is 6 of them for 24 total". A page of its own, `previews/westerlund/big.html`, on `claude/nmb-big-battle`. No live fight changes.

**Problem.** He fights by hand in one fight, other fights go on near him with real ends, he can come from the side or from behind, and he can lose. Three things break that easily: far fights that are only scenery, far fights that end in another way than near ones, and a picture that is too slow.

**Found.** The rules are cheap: a lock is some lines of arithmetic for each ship, so 300 ships cost less than one picture of one hull. The dear part is the picture. The fleet path (`fleet-draw.js`) draws a ship in one draw and breaks it into some thousand true pieces; the one-on-one fight uses a slower path that only burns places on a hull. Antigravity's `scale-battle.js` is a second rule set (guns, tracks, six shields) in which facing changes nothing.

| Design | For | Against |
|---|---|---|
| A. Near fights by the lock rules, far ones by a sum of strengths | The usual way | Two rule sets that must agree; a fight changes its luck when the player comes near |
| **B. One rule for each ship, everywhere, on one clock: the lock of `lock.js`. A captain has a hand with an error, as a test player has. Only the picture differs** | Near and far agree because they are the same; a fight that you see from far is the one that you can enter | The captains must be tuned to the hands of people |
| C. `scale-battle.js` for all | It is there, 300 ships | A third fight beside the two; no facing, no lock, no dodge as he knows it |

**Choice: B.** From Antigravity: orders that arrive late through a captain, nerve that breaks, formations and roles, the doctrine of each people, far streaks and flashes in one draw, wrecks that stay. Not taken: its shots and shields (they are not his firing solution), the panels, the random sectors of `bg-theater.js` (scenery). The reviewed faults: facing (here it decides), distance, ships that only die (here they give up too).

**Rules** (each number is a sample in `big-law.js`).
1. *Place.* 19 to 37 hexes beside a giant; a group (leader and three) stands in a hex or is between two, and has a heading. One clock for all. While the own fight runs slower for the hand, the whole system does.
2. *A captain's fight.* Lock on a target, flare, the target dodges when the hand meets the moment (`match()`), else the hit lands on the side that it sees. Bow: shield. Side: none. Stern: 1.35 times, and the engines go first.
3. *Heading.* The first contact compares the heading of each group with the bearing of who comes. Ahead: nothing. Side: the comer's locks begin half built. Behind: one free strike at the engines, and the others need time to turn, a large ship longer. The enemy does the same to you. The map draws a heading only as sure as the sensors are.
4. *The own fight* is `Fight` of `lock.js` with the ships of this hex in it. At most five of them hold the player's eye (those who aim at the player, and those that the player aims at); all others fight each other beside it.
5. *Nerve.* Losses, a dead leader and hits from behind cost nerve. A group that loses it leaves for the next own hex: the line breaks, and who broke it goes on to the next fight, or comes for you. A ship with a torn hull and no way out gives up and is a prize.
6. *End.* Lost: the enemy stands on the port, or half of the line is gone. Won: their flagship is out, or they run. The own ship gone: the flag moves to the next ship of the group, and with none left it is over.
7. *Orders* for each group, short and late by some seconds: with me, on my target, go there (a hex; the captain picks the side), hold, fall back.

**Picture.** Own hex: true hulls that break, detail by size on the screen. Other hexes: the same ships in their true bearing, nearer than they are, one draw for each kind, with their true shots and losses. Coming near turns them into full ships. Sharpness gives first, then edges, shadows and glow. A readout behind one key: pictures a second, ships, what gave, and a Copy button.
**Map.** The picked hybrid (`hex-maps-*.js`): a giant, thin hexes, silhouettes with a nose. Opening it slows the clock to 1 %.

**Rounds.** (a) `big-stage.js`: many full ships, measured. (b) four against four with two true fights to see and enter; page. (c) facing on the map, flank, rear, help that arrives, a line that breaks, defeat, retreat. (d) 24, orders.
**What can go wrong.** Too much to read: five at most have lines. A dance that never comes because allies win it: enemies like the flagship. Waiting between fights: a hex takes about 12 s, with fights in sight. The laptop: nothing is claimed before his readout.
**Test** (seeds nobody tuned on, 400 a row): steps of .1 and .5 s give the same shares within 4 points · a fight with the player's ship near and idle ends as without it · a captain with a steady crew and a robot with a fair hand win the same duel within 15 points · side at least 10 and rear at least 20 points over head on, for both sides · a player who hides loses at least 70 %, a fair one wins 45 to 70 %, a poor one 20 to 45 % · a minute late costs at least 10 points · 6 to 12 minutes · no NaN, no jump in a way. Then pictures from a real browser, and a fresh player without help.
