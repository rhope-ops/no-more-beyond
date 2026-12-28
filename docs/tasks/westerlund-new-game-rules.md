# The past of a Union captain: what each rule does today (2026-12-28)

The old new game offered 12 strengths and 8 burdens. This list says for each one what the sandbox really does with it, and what the rest would need. The new screen (`previews/westerlund/new-game.html`, rules in `start-self.js`) offers only the ten rules that work. The small effects (5 %) are not on the screen.

## On the new screen

| Rule | What it does today | When the player sees it | Checked by |
|---|---|---|---|
| Naval intelligence | at the dock you hear what the Congress ship carries, in the hex one line about its manner; sensors listen 5 % farther | at the dock | `union-mission.test.mjs` |
| Freight family | 15 % more stipend, 5 % more room for wreck goods | at the start, at the wreck | `start-union.test.mjs` |
| Surveyor | 2,500 credits for each scan more than 30,000 km from the last ones, up to 8, also where no rock is; scans reach 5 % farther | at the end of the order | `union-mission.test.mjs` |
| Prize officer | one whole module of a ship that you beat, 5 % more for wreck goods | at the end of the order, after a won fight | `union-mission.test.mjs` |
| Friends in the assembly | swap the next order one time, 10 % more stipend | at the end of the order | `union-mission.test.mjs` |
| Open beacon | every ship in the hex knows where you are, sensors listen 5 % less far | in the hex | `start-self.test.mjs` |
| In debt | 30 % less stipend and a loan of a tenth of it | at the start | `start-self.test.mjs` |
| Enemy in the assembly | each order pays 5 % less. The rule "you can't turn down two orders in a row" does nothing | at the end of the order | `union-mission.test.mjs` |
| Old wound | thrust 2.4 in place of 3. The fight uses it only for one thing: who gets the distance that they want. It does not make the ship easier to hit | in the fight | `start-self.test.mjs` |
| Pressed crew | at the payday each one decides to stay or to go, work goes 5 % slower | at the end of the order | `union-mission.test.mjs` |

## Not on the new screen

Kind has a second effect that shows only with a pressed crew: fewer people quit at the payday. The screen does not promise it.

| Rule | Today | It needs |
|---|---|---|
| Academy command: a wingman | nothing | a second ship of your side in the fight (`pass.js` has one own ship) |
| Spine gunner: two shells at once | nothing; 5 % quieter eyes only | a charge that can be held, in the new firing solution |
| Veteran of Line Nine: the crew stays | nothing | a crew that leaves the ship in a fight |
| Marine: board fast ships | 6 marines on the list, no use | boarding in the fight |
| Ship's engineer: half power without a yard | only its 2 points of Engineering | dead modules that stay dead between scenes |
| Yard hand: foreign modules at full strength | nothing | modules that lose strength in a foreign ship |
| Rescue service: nobody shoots at you | nothing | a flag that the ships of the hex read |
| Court-martialed: no warship weapons | works, but only for an own hull | a yard in the campaign |
| Wanted by the Golden Federation | nothing | a ship of the Federation in the hex |
| Left your post: no Union captain follows | nothing | captains that can be hired |

## Skills

| Skill | One point does today |
|---|---|
| Captain | the plan that the crew makes for a fight has 15 % less guesswork |
| Gunnery | the window for a shot is 6 % wider. Until today it was 1.2 %: the hex gave a share of five points and `pass-set.js` took it for points. In time it is about 11 ms at 60 km |
| Engineering | the ship cools 4 % faster, work on a wreck goes 4 % faster |
| Trade | wreck goods sell for 5 % more |
| Science | sensors reach 4 % farther |
| Diplomacy | from 2 points on you can talk a ship into leaving: 15 % + 13 % a point. A threat (ruthless): 40 % + 8 % a point |

## How the skills can feed the new firing solution

The firing solution (branch `claude/nmb-firing-solution`) replaces the window of today. This is a proposal, nothing is built.

- **Gunnery**: how fast the pieces of the solution come to rest. This is the skill that the player feels in the hands.
- **Science**: how much of the target is known at the start, so fewer pieces are missing.
- **Captain**: one better first guess of the crew, and it says how sure it is.
- **Engineering**: how long the gun can wait with a full charge before heat ends it.
- **Diplomacy, Trade**: no part in it. A skill that does something everywhere says nothing about you.
